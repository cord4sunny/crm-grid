/**
 * Supabase Contacts → MongoDB Leads Migration
 * Migrates all 2,206 contacts from Ergode org into MongoDB leads collection
 *
 * Usage: node scripts/migrate-supabase-leads.js
 */

const mongoose = require('mongoose');

const MONGODB_URI = 'mongodb+srv://cord4herat_db_user:31ymgueXIC7rXd9h@cluster0.qgqwkmo.mongodb.net/';

const SUPABASE_URL = 'https://xqqjvhkjaplthypwpdyk.supabase.co';
const SUPABASE_SERVICE_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InhxcWp2aGtqYXBsdGh5cHdwZHlrIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2MjM0NTU1MiwiZXhwIjoyMDc3OTIxNTUyfQ.kPxskxCNDguBQtqEPLnLUq9MVg_8qmSvFvVOuf9T_Oc';

const SUPABASE_ERGODE_ORG_ID = '48226fae-4cd5-445f-b983-a1e549b0a6d8';
const MONGO_ERGODE_TEAM_ID   = '69cb66bcb198bd53b0a490a0'; // Ergode team in MongoDB
const MONGO_ERGODE_ORG_ID    = '69cb65e99860f9d640dedf0a'; // Ergode org in MongoDB

// Batch size for insertMany — keeps memory usage low
const BATCH_SIZE = 200;

// ─── Supabase fetch with pagination ──────────────────────────────────────────

async function fetchAllContacts() {
  const all = [];
  const pageSize = 1000;
  let from = 0;

  while (true) {
    const url = `${SUPABASE_URL}/rest/v1/contacts?select=*&organization_id=eq.${SUPABASE_ERGODE_ORG_ID}&order=created_at.asc&limit=${pageSize}&offset=${from}`;
    const res = await fetch(url, {
      headers: {
        apikey: SUPABASE_SERVICE_KEY,
        Authorization: `Bearer ${SUPABASE_SERVICE_KEY}`,
        'Range-Unit': 'items',
      },
    });

    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Supabase fetch failed [${res.status}]: ${text}`);
    }

    const rows = await res.json();
    if (!rows.length) break;

    all.push(...rows);
    console.log(`   Fetched ${all.length} contacts so far...`);

    if (rows.length < pageSize) break;
    from += pageSize;
  }

  return all;
}

// ─── Map Supabase contact → MongoDB Lead ─────────────────────────────────────

// Build a supabase userId → mongo userId map for ownerId assignment
async function buildUserMap() {
  const users = await mongoose.connection.db
    .collection('users')
    .find({ organizationId: new mongoose.Types.ObjectId(MONGO_ERGODE_ORG_ID) })
    .project({ _id: 1, email: 1 })
    .toArray();

  // We stored supabase user data but don't have supabase UUIDs saved
  // So just return Suparna's _id as the default owner
  const suparna = users.find((u) => u.email === 'suparna.d@ergode.com');
  return { defaultOwnerId: suparna?._id || null, users };
}

function mapStatusToMongo(supabaseStatus) {
  if (!supabaseStatus) return 'open';
  const s = supabaseStatus.toLowerCase();
  if (s === 'won' || s === 'closed-won') return 'won';
  if (s === 'lost' || s === 'closed-lost') return 'lost';
  return 'open';
}

function mapContactToLead(contact, teamId, defaultOwnerId) {
  const title =
    contact.business_name?.trim() ||
    [contact.primary_contact_first_name, contact.primary_contact_last_name].filter(Boolean).join(' ') ||
    'Untitled';

  const labels = [];
  if (contact.industry) labels.push(contact.industry);
  if (contact.priority) labels.push(contact.priority);

  const status = mapStatusToMongo(contact.status);

  return {
    teamId: new mongoose.Types.ObjectId(teamId),
    ownerId: defaultOwnerId,
    title,
    email: contact.primary_contact_email?.toLowerCase() || undefined,
    phone: contact.business_phone || contact.primary_contact_phone || undefined,
    website: contact.website || undefined,
    source: 'Manually created',
    sourceChannel: undefined,
    nextActivity: undefined,
    labels,
    status,
    comments: contact.notes || undefined,
    createdAt: contact.created_at ? new Date(contact.created_at) : new Date(),
    updatedAt: contact.updated_at ? new Date(contact.updated_at) : new Date(),
  };
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function migrate() {
  console.log('\n========================================');
  console.log('  Supabase Contacts → MongoDB Leads');
  console.log('  Org: Ergode');
  console.log('========================================\n');

  await mongoose.connect(MONGODB_URI);
  console.log('✅ Connected to MongoDB\n');

  // 1. Check team exists
  const team = await mongoose.connection.db
    .collection('teams')
    .findOne({ _id: new mongoose.Types.ObjectId(MONGO_ERGODE_TEAM_ID) });

  if (!team) throw new Error('Ergode team not found in MongoDB. Run create-ergode-team.js first.');
  console.log(`🏢 Team: ${team.name} (${team._id})\n`);

  // 2. Build user map for owner assignment
  const { defaultOwnerId } = await buildUserMap();
  console.log(`👤 Default owner (Suparna): ${defaultOwnerId}\n`);

  // 3. Check existing leads to avoid duplicates
  const existingCount = await mongoose.connection.db
    .collection('leads')
    .countDocuments({ teamId: new mongoose.Types.ObjectId(MONGO_ERGODE_TEAM_ID) });

  if (existingCount > 0) {
    console.log(`⚠️  ${existingCount} leads already exist for this team.`);
    console.log('   Skipping already-migrated leads and inserting only new ones.\n');
  }

  // 4. Fetch all contacts from Supabase
  console.log('📥 Fetching contacts from Supabase...');
  const contacts = await fetchAllContacts();
  console.log(`✅ Fetched ${contacts.length} contacts\n`);

  if (contacts.length === 0) {
    console.log('No contacts found. Exiting.');
    await mongoose.disconnect();
    return;
  }

  // 5. If leads already exist, skip migration
  if (existingCount >= contacts.length) {
    console.log('✅ All contacts already migrated. Nothing to do.');
    await mongoose.disconnect();
    return;
  }

  // 6. Map contacts to lead documents
  const leadDocs = contacts.map((c) => mapContactToLead(c, MONGO_ERGODE_TEAM_ID, defaultOwnerId));

  // 7. Insert in batches
  console.log(`📝 Inserting ${leadDocs.length} leads in batches of ${BATCH_SIZE}...\n`);

  let inserted = 0;
  for (let i = 0; i < leadDocs.length; i += BATCH_SIZE) {
    const batch = leadDocs.slice(i, i + BATCH_SIZE);
    await mongoose.connection.db.collection('leads').insertMany(batch, { ordered: false });
    inserted += batch.length;
    process.stdout.write(`\r   Inserted ${inserted} / ${leadDocs.length} leads...`);
  }

  console.log('\n');

  // 8. Final count
  const finalCount = await mongoose.connection.db
    .collection('leads')
    .countDocuments({ teamId: new mongoose.Types.ObjectId(MONGO_ERGODE_TEAM_ID) });

  console.log('========================================');
  console.log('  Migration Complete');
  console.log('========================================');
  console.log(`  Team       : ${team.name} (${team._id})`);
  console.log(`  Inserted   : ${inserted} leads`);
  console.log(`  Total now  : ${finalCount} leads in MongoDB`);
  console.log('========================================\n');

  await mongoose.disconnect();
  console.log('🔌 Disconnected from MongoDB');
}

migrate().catch((err) => {
  console.error('\n❌ Migration failed:', err.message);
  process.exit(1);
});
