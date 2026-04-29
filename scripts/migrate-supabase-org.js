/**
 * Supabase → MongoDB Migration Script
 * Migrates Suparna's Ergode organization + 23 members
 *
 * Usage: node scripts/migrate-supabase-org.js
 */

const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

// ─── Config ───────────────────────────────────────────────────────────────────

const MONGODB_URI = 'mongodb+srv://cord4herat_db_user:31ymgueXIC7rXd9h@cluster0.qgqwkmo.mongodb.net/';

const SUPABASE_URL = 'https://xqqjvhkjaplthypwpdyk.supabase.co';
const SUPABASE_SERVICE_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InhxcWp2aGtqYXBsdGh5cHdwZHlrIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2MjM0NTU1MiwiZXhwIjoyMDc3OTIxNTUyfQ.kPxskxCNDguBQtqEPLnLUq9MVg_8qmSvFvVOuf9T_Oc';

// Ergode org that Suparna (suparna.d@ergode.com) belongs to
const SUPABASE_ERGODE_ORG_ID = '48226fae-4cd5-445f-b983-a1e549b0a6d8';

// Common password for all migrated members — they will reset later
const DEFAULT_PASSWORD = 'Ergode@123';

// ─── Inline Mongoose Schemas (avoid ESM issues) ──────────────────────────────

const organizationSchema = new mongoose.Schema(
  { name: { type: String, required: true, trim: true } },
  { timestamps: true }
);

const userSchema = new mongoose.Schema(
  {
    organizationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true },
    firstName: { type: String, required: true, trim: true },
    lastName: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    avatarUrl: { type: String },
    role: { type: String, default: 'SALES_REP' },
    emailNotifications: { type: Boolean, default: true },
    dailySummary: { type: Boolean, default: true },
    passwordResetToken: { type: String, default: null },
    passwordResetExpiresAt: { type: Date, default: null },
  },
  { timestamps: true }
);

const Organization = mongoose.models.Organization || mongoose.model('Organization', organizationSchema);
const User = mongoose.models.User || mongoose.model('User', userSchema);

// ─── Supabase Fetch Helper ────────────────────────────────────────────────────

async function supabaseFetch(path) {
  const url = `${SUPABASE_URL}/rest/v1/${path}`;
  const res = await fetch(url, {
    headers: {
      apikey: SUPABASE_SERVICE_KEY,
      Authorization: `Bearer ${SUPABASE_SERVICE_KEY}`,
    },
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Supabase fetch failed [${res.status}] ${path}: ${text}`);
  }
  return res.json();
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function splitName(fullName) {
  const parts = (fullName || '').trim().split(/\s+/);
  const firstName = parts[0] || 'Unknown';
  const lastName = parts.slice(1).join(' ') || '-';
  return { firstName, lastName };
}

function mapRole(supabaseRole) {
  // org_admin → ADMIN, org_user → SALES_REP
  return supabaseRole === 'org_admin' ? 'ADMIN' : 'SALES_REP';
}

// ─── Main Migration ───────────────────────────────────────────────────────────

async function migrate() {
  console.log('\n========================================');
  console.log('  Supabase → MongoDB Migration');
  console.log('  Org: Ergode (Suparna\'s org)');
  console.log('========================================\n');

  // 1. Connect to MongoDB
  await mongoose.connect(MONGODB_URI);
  console.log('✅ Connected to MongoDB\n');

  // ── Step 1: Fetch Supabase data ──────────────────────────────────────────

  console.log('📥 Fetching data from Supabase...');

  const [orgRows, memberRows, userRows] = await Promise.all([
    supabaseFetch(`organizations?select=*&id=eq.${SUPABASE_ERGODE_ORG_ID}`),
    supabaseFetch(`organization_members?select=*&organization_id=eq.${SUPABASE_ERGODE_ORG_ID}`),
    supabaseFetch(`users?select=*`),
  ]);

  const supaOrg = orgRows[0];
  if (!supaOrg) throw new Error('Organization not found in Supabase');

  console.log(`   Org: ${supaOrg.name}`);
  console.log(`   Members: ${memberRows.length}`);
  console.log(`   Total Supabase users: ${userRows.length}\n`);

  // Build a quick lookup map: supabase user_id → user row
  const userMap = {};
  for (const u of userRows) {
    userMap[u.id] = u;
  }

  // ── Step 2: Create Organization in MongoDB ───────────────────────────────

  console.log('🏢 Creating organization in MongoDB...');

  const existingOrg = await Organization.findOne({ name: supaOrg.name });
  let mongoOrg;

  if (existingOrg) {
    console.log(`   ⚠️  Organization "${supaOrg.name}" already exists — skipping creation, using existing`);
    mongoOrg = existingOrg;
  } else {
    mongoOrg = await Organization.create({
      name: supaOrg.name,
      createdAt: new Date(supaOrg.created_at),
    });
    console.log(`   ✅ Organization created: ${mongoOrg.name} (${mongoOrg._id})`);
  }

  console.log();

  // ── Step 3: Create Users in MongoDB ─────────────────────────────────────

  console.log('👥 Migrating members...\n');

  // Pre-hash password once. We bypass the pre('save') hook by using insertOne via
  // Model.collection.insertOne so the hash isn't double-hashed.
  const passwordHash = await bcrypt.hash(DEFAULT_PASSWORD, 12);

  const results = { created: [], skipped: [], failed: [] };

  for (const member of memberRows) {
    const supaUser = userMap[member.user_id];

    if (!supaUser) {
      console.log(`   ⚠️  No user found for member user_id: ${member.user_id} — skipping`);
      results.skipped.push({ user_id: member.user_id, reason: 'No matching user row' });
      continue;
    }

    const email = supaUser.email?.toLowerCase().trim();
    if (!email) {
      console.log(`   ⚠️  User ${member.user_id} has no email — skipping`);
      results.skipped.push({ user_id: member.user_id, reason: 'No email' });
      continue;
    }

    const { firstName, lastName } = splitName(supaUser.name);
    const role = mapRole(member.role);

    // Check if user already exists in MongoDB
    const existing = await User.findOne({ email });
    if (existing) {
      console.log(`   ⏭️  Skipped (already exists): ${email}`);
      results.skipped.push({ email, reason: 'Already exists in MongoDB' });
      continue;
    }

    try {
      // Use collection.insertOne to bypass the pre('save') hook
      // so the already-hashed password is not double-hashed
      const doc = {
        _id: new mongoose.Types.ObjectId(),
        organizationId: mongoOrg._id,
        firstName,
        lastName,
        email,
        passwordHash,
        role,
        emailNotifications: true,
        dailySummary: true,
        createdAt: new Date(supaUser.created_at),
        updatedAt: new Date(supaUser.updated_at || supaUser.created_at),
      };
      await User.collection.insertOne(doc);
      const newUser = doc;

      console.log(`   ✅ Created [${role.padEnd(10)}] ${firstName} ${lastName} <${email}>`);
      results.created.push({ id: newUser._id, email, role, name: `${firstName} ${lastName}` });
    } catch (err) {
      console.log(`   ❌ Failed: ${email} — ${err.message}`);
      results.failed.push({ email, error: err.message });
    }
  }

  // ── Step 4: Summary ──────────────────────────────────────────────────────

  console.log('\n========================================');
  console.log('  Migration Complete');
  console.log('========================================');
  console.log(`  Organization : ${mongoOrg.name} (${mongoOrg._id})`);
  console.log(`  ✅ Created   : ${results.created.length} users`);
  console.log(`  ⏭️  Skipped   : ${results.skipped.length} users`);
  console.log(`  ❌ Failed    : ${results.failed.length} users`);
  console.log(`  🔑 Password  : ${DEFAULT_PASSWORD} (all members)`);
  console.log('========================================\n');

  if (results.created.length > 0) {
    console.log('Created users:');
    results.created.forEach((u) => {
      console.log(`  [${u.role.padEnd(10)}] ${u.name} <${u.email}>`);
    });
  }

  if (results.failed.length > 0) {
    console.log('\nFailed:');
    results.failed.forEach((u) => console.log(`  ${u.email}: ${u.error}`));
  }

  console.log();
  await mongoose.disconnect();
  console.log('🔌 Disconnected from MongoDB');
}

// ─── Run ──────────────────────────────────────────────────────────────────────

migrate().catch((err) => {
  console.error('\n❌ Migration failed:', err.message);
  process.exit(1);
});
