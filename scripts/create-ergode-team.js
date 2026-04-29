/**
 * Create default Team for Ergode org
 * Adds all 23 migrated members to the team
 *
 * Usage: node scripts/create-ergode-team.js
 */

const mongoose = require('mongoose');

const MONGODB_URI = 'mongodb+srv://cord4herat_db_user:31ymgueXIC7rXd9h@cluster0.qgqwkmo.mongodb.net/';

// ─── Inline Schemas ───────────────────────────────────────────────────────────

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
    role: { type: String, default: 'SALES_REP' },
    emailNotifications: { type: Boolean, default: true },
    dailySummary: { type: Boolean, default: true },
    passwordResetToken: { type: String, default: null },
    passwordResetExpiresAt: { type: Date, default: null },
  },
  { timestamps: true }
);

const teamMemberSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    role: { type: String, enum: ['ADMIN', 'MANAGER', 'SALES_REP'], required: true },
    joinedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const teamSchema = new mongoose.Schema(
  {
    organizationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    name: { type: String, required: true, trim: true },
    members: [teamMemberSchema],
    settings: {
      autoAddToPipeline: { type: Boolean, default: false },
      defaultPipelineId: { type: mongoose.Schema.Types.ObjectId, ref: 'Pipeline', default: null },
    },
  },
  { timestamps: true }
);

teamSchema.index({ 'members.userId': 1 });
teamSchema.index({ organizationId: 1, name: 1 }, { unique: true });

const Organization = mongoose.models.Organization || mongoose.model('Organization', organizationSchema);
const User = mongoose.models.User || mongoose.model('User', userSchema);
const Team = mongoose.models.Team || mongoose.model('Team', teamSchema);

// ─── Main ─────────────────────────────────────────────────────────────────────

async function createTeam() {
  console.log('\n========================================');
  console.log('  Create Ergode Default Team');
  console.log('========================================\n');

  await mongoose.connect(MONGODB_URI);
  console.log('✅ Connected to MongoDB\n');

  // 1. Find Ergode org
  const org = await Organization.findOne({ name: 'Ergode' });
  if (!org) throw new Error('Ergode organization not found. Run migrate-supabase-org.js first.');
  console.log(`🏢 Found org: ${org.name} (${org._id})\n`);

  // 2. Find all users belonging to this org
  const users = await User.find({ organizationId: org._id });
  if (users.length === 0) throw new Error('No users found for Ergode org. Run migrate-supabase-org.js first.');
  console.log(`👥 Found ${users.length} users in org\n`);

  // 3. Check if team already exists
  const existingTeam = await Team.findOne({ organizationId: org._id, name: 'Ergode' });
  if (existingTeam) {
    console.log('⚠️  Team "Ergode" already exists — skipping creation');
    console.log(`   Team ID: ${existingTeam._id}`);
    console.log(`   Members: ${existingTeam.members.length}`);
    await mongoose.disconnect();
    return;
  }

  // 4. Build members array from all users
  const members = users.map((u) => ({
    userId: u._id,
    role: u.role === 'ADMIN' ? 'ADMIN' : 'SALES_REP',
    joinedAt: u.createdAt,
  }));

  // 5. Create the team
  const team = await Team.create({
    organizationId: org._id,
    name: 'Ergode',
    members,
    settings: {
      autoAddToPipeline: false,
      defaultPipelineId: null,
    },
  });

  console.log(`✅ Team created: "${team.name}" (${team._id})`);
  console.log(`   Members added: ${team.members.length}\n`);

  console.log('Members:');
  for (const u of users) {
    const role = u.role === 'ADMIN' ? 'ADMIN     ' : 'SALES_REP ';
    console.log(`  [${role}] ${u.firstName} ${u.lastName} <${u.email}>`);
  }

  console.log('\n========================================');
  console.log('  Done! Team is ready.');
  console.log(`  Team ID: ${team._id}`);
  console.log('========================================\n');

  await mongoose.disconnect();
  console.log('🔌 Disconnected from MongoDB');
}

createTeam().catch((err) => {
  console.error('\n❌ Failed:', err.message);
  process.exit(1);
});
