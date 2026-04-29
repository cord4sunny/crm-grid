const mongoose = require('mongoose');

// --- Config ---
const MONGODB_URI = 'mongodb+srv://cord4herat_db_user:31ymgueXIC7rXd9h@cluster0.qgqwkmo.mongodb.net/';
const USER_ID = '69c52fd3270cc870b924feb0';
const TEAM_ID = '69c52fd4270cc870b924feb4';
const ORG_ID = '69c52fd3270cc870b924feae';

// --- Schemas (inline to avoid ESM import issues) ---
const leadSchema = new mongoose.Schema({
  teamId: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', required: true },
  ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  title: { type: String, required: true, trim: true },
  email: { type: String, lowercase: true },
  phone: { type: String },
  website: { type: String },
  value: { type: Number },
  source: { type: String, default: 'Manually created' },
  sourceChannel: { type: String },
  nextActivity: { type: String },
  expectedCloseDate: { type: Date },
  labels: { type: [String], default: [] },
}, { timestamps: true });

const activitySchema = new mongoose.Schema({
  teamId: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', required: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  leadId: { type: mongoose.Schema.Types.ObjectId, ref: 'Lead' },
  type: { type: String, required: true },
  description: { type: String, required: true },
  metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
  createdAt: { type: Date, default: Date.now },
});

const emailSchema = new mongoose.Schema({
  teamId: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', required: true },
  accountId: { type: mongoose.Schema.Types.ObjectId, ref: 'EmailAccount' },
  messageId: { type: String },
  subject: { type: String },
  senderName: { type: String },
  senderEmail: { type: String, required: true },
  recipientEmail: { type: String, required: true },
  preview: { type: String },
  body: { type: String },
  category: { type: String, enum: ['INBOX', 'DRAFTS', 'OUTBOX', 'SENT', 'ARCHIVE'], default: 'INBOX' },
  isRead: { type: Boolean, default: false },
  isStarred: { type: Boolean, default: false },
  hasAttachment: { type: Boolean, default: false },
  labels: { type: [String], default: [] },
  attachments: [],
  sentAt: { type: Date },
  createdAt: { type: Date, default: Date.now },
});

const onboardingItemSchema = new mongoose.Schema({
  teamId: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', required: true },
  leadId: { type: mongoose.Schema.Types.ObjectId, ref: 'Lead', required: true },
  text: { type: String, required: true },
  completed: { type: Boolean, default: false },
  day: { type: Number, default: 1 },
  position: { type: Number, default: 0 },
}, { timestamps: true });

const dashboardSnapshotSchema = new mongoose.Schema({
  teamId: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', required: true, unique: true },
  totalLeads: { type: Number, required: true },
  activeDeals: { type: Number, required: true },
  pipelineValue: { type: Number, required: true },
  wonDeals: { type: Number, required: true },
  revenueByMonth: [{ month: String, value: Number }],
  leadSources: [{ name: String, value: Number, color: String }],
  pipelineStages: [{ name: String, value: Number }],
  changes: { type: mongoose.Schema.Types.Mixed, default: {} },
  computedAt: { type: Date, default: Date.now },
});

const pipelineLeadEntrySchema = new mongoose.Schema({ leadId: { type: mongoose.Schema.Types.ObjectId, ref: 'Lead', required: true }, position: { type: Number, default: 0 } }, { _id: false });
const stageSchema = new mongoose.Schema({ name: { type: String, required: true }, position: { type: Number, default: 0 }, leads: [pipelineLeadEntrySchema] });
const pipelineSchema = new mongoose.Schema({
  teamId: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', required: true },
  name: { type: String, required: true, trim: true, default: 'Pipeline' },
  position: { type: Number, default: 0 },
  stages: [stageSchema],
}, { timestamps: true });

const Lead = mongoose.models.Lead || mongoose.model('Lead', leadSchema);
const Activity = mongoose.models.Activity || mongoose.model('Activity', activitySchema);
const Email = mongoose.models.Email || mongoose.model('Email', emailSchema);
const OnboardingItem = mongoose.models.OnboardingItem || mongoose.model('OnboardingItem', onboardingItemSchema);
const DashboardSnapshot = mongoose.models.DashboardSnapshot || mongoose.model('DashboardSnapshot', dashboardSnapshotSchema);
const Pipeline = mongoose.models.Pipeline || mongoose.model('Pipeline', pipelineSchema);

// --- Dummy Data ---
const LEADS = [
  { title: 'Acme Corporation', email: 'john@acme.com', phone: '+1-555-0101', website: 'https://acme.com', value: 45000, source: 'Website', sourceChannel: 'Contact Form', labels: ['Enterprise', 'Hot'], nextActivity: 'Schedule demo call' },
  { title: 'TechStart Inc', email: 'sarah@techstart.io', phone: '+1-555-0102', website: 'https://techstart.io', value: 28000, source: 'LinkedIn', sourceChannel: 'InMail', labels: ['Startup', 'Warm'], nextActivity: 'Send proposal' },
  { title: 'Global Dynamics', email: 'mike@globaldyn.com', phone: '+1-555-0103', website: 'https://globaldynamics.com', value: 120000, source: 'Referral', sourceChannel: 'Partner', labels: ['Enterprise', 'Hot'], nextActivity: 'Contract review' },
  { title: 'CloudNine Solutions', email: 'lisa@cloudnine.dev', phone: '+1-555-0104', website: 'https://cloudnine.dev', value: 35000, source: 'Website', sourceChannel: 'Chatbot', labels: ['SMB', 'Warm'], nextActivity: 'Follow up email' },
  { title: 'DataFlow Analytics', email: 'raj@dataflow.ai', phone: '+1-555-0105', website: 'https://dataflow.ai', value: 67000, source: 'Conference', sourceChannel: 'Event Booth', labels: ['Enterprise', 'Cold'], nextActivity: 'Send case study' },
  { title: 'Green Energy Co', email: 'emma@greenenergy.com', phone: '+1-555-0106', website: 'https://greenenergy.com', value: 52000, source: 'Google Ads', sourceChannel: 'PPC', labels: ['SMB', 'Hot'], nextActivity: 'Product demo' },
  { title: 'FastTrack Logistics', email: 'dave@fasttrack.com', phone: '+1-555-0107', website: 'https://fasttrack.com', value: 41000, source: 'Cold Outreach', sourceChannel: 'Email', labels: ['SMB', 'Warm'], nextActivity: 'Pricing discussion' },
  { title: 'InnovateTech Labs', email: 'anna@innovatetech.com', phone: '+1-555-0108', website: 'https://innovatetech.com', value: 95000, source: 'Referral', sourceChannel: 'Customer', labels: ['Enterprise', 'Hot'], nextActivity: 'Executive meeting' },
  { title: 'BlueSky Media', email: 'tom@blueskymedia.com', phone: '+1-555-0109', website: 'https://blueskymedia.com', value: 22000, source: 'Social Media', sourceChannel: 'Twitter', labels: ['SMB', 'Cold'], nextActivity: 'Initial call' },
  { title: 'Pinnacle Finance', email: 'kate@pinnaclefin.com', phone: '+1-555-0110', website: 'https://pinnaclefinance.com', value: 150000, source: 'Website', sourceChannel: 'Demo Request', labels: ['Enterprise', 'Hot'], nextActivity: 'Contract negotiation' },
  { title: 'Swift Retail Group', email: 'james@swiftretail.com', phone: '+1-555-0111', website: 'https://swiftretail.com', value: 38000, source: 'LinkedIn', sourceChannel: 'Content', labels: ['SMB', 'Warm'], nextActivity: 'Send ROI analysis' },
  { title: 'NexGen Healthcare', email: 'priya@nexgenhealth.com', phone: '+1-555-0112', website: 'https://nexgenhealth.com', value: 88000, source: 'Conference', sourceChannel: 'Keynote', labels: ['Enterprise', 'Warm'], nextActivity: 'Security review' },
  { title: 'UrbanDev Studios', email: 'carlos@urbandev.co', phone: '+1-555-0113', website: 'https://urbandev.co', value: 19000, source: 'Cold Outreach', sourceChannel: 'Phone', labels: ['Startup', 'Cold'], nextActivity: 'Qualification call' },
  { title: 'Atlas Manufacturing', email: 'helen@atlasmfg.com', phone: '+1-555-0114', website: 'https://atlasmfg.com', value: 73000, source: 'Referral', sourceChannel: 'Partner', labels: ['Enterprise', 'Warm'], nextActivity: 'Technical evaluation' },
  { title: 'Bright Education', email: 'alan@brightedu.org', phone: '+1-555-0115', website: 'https://brightedu.org', value: 31000, source: 'Google Ads', sourceChannel: 'Search', labels: ['SMB', 'Hot'], nextActivity: 'Pilot setup' },
];

const EMAILS_DATA = [
  { subject: 'Partnership Opportunity with Acme Corp', senderName: 'John Smith', senderEmail: 'john@acme.com', recipientEmail: 'checkk@yopmail.com', preview: 'Hi there, I wanted to discuss a potential partnership...', body: '<p>Hi there,</p><p>I wanted to discuss a potential partnership between our companies. We have been looking for a CRM solution and your product looks promising.</p><p>Could we schedule a call this week?</p><p>Best regards,<br/>John Smith</p>', category: 'INBOX', isRead: false, isStarred: true },
  { subject: 'Re: Product Demo Request', senderName: 'Sarah Chen', senderEmail: 'sarah@techstart.io', recipientEmail: 'checkk@yopmail.com', preview: 'Thanks for the demo yesterday! Our team was impressed...', body: '<p>Thanks for the demo yesterday! Our team was impressed with the pipeline management features.</p><p>We would like to move forward with a trial. Can you send over the pricing details?</p>', category: 'INBOX', isRead: true, isStarred: false },
  { subject: 'Invoice #2024-0342 - Payment Confirmation', senderName: 'Billing Team', senderEmail: 'billing@stripe.com', recipientEmail: 'checkk@yopmail.com', preview: 'Your payment of $450.00 has been processed successfully...', body: '<p>Your payment of $450.00 has been processed successfully.</p><p>Invoice: #2024-0342<br/>Amount: $450.00<br/>Status: Paid</p>', category: 'INBOX', isRead: true, isStarred: false },
  { subject: 'Q3 Sales Report - Action Required', senderName: 'Mike Johnson', senderEmail: 'mike@globaldyn.com', recipientEmail: 'checkk@yopmail.com', preview: 'Please review the attached Q3 sales report before our meeting...', body: '<p>Please review the attached Q3 sales report before our meeting on Friday.</p><p>Key highlights:<br/>- Revenue up 23% YoY<br/>- 15 new enterprise deals closed<br/>- Pipeline value at $2.3M</p>', category: 'INBOX', isRead: false, isStarred: true },
  { subject: 'Welcome to the CRM Grid Community!', senderName: 'CRM Grid Team', senderEmail: 'hello@crmgrid.com', recipientEmail: 'checkk@yopmail.com', preview: 'Welcome aboard! Here are some tips to get started...', body: '<p>Welcome aboard! Here are some tips to get started with CRM Grid:</p><ul><li>Import your contacts</li><li>Set up your pipeline</li><li>Connect your email</li></ul>', category: 'INBOX', isRead: true, isStarred: false },
  { subject: 'Meeting Notes - Product Roadmap', senderName: 'You', senderEmail: 'checkk@yopmail.com', recipientEmail: 'team@crmgrid.com', preview: 'Here are the notes from today\'s product roadmap meeting...', body: '<p>Here are the notes from today\'s product roadmap meeting:</p><ol><li>Mobile app - Q2 launch</li><li>AI lead scoring - Q3</li><li>Advanced analytics - Q4</li></ol>', category: 'SENT', isRead: true, isStarred: false },
  { subject: 'Proposal: Enterprise Plan for Global Dynamics', senderName: 'You', senderEmail: 'checkk@yopmail.com', recipientEmail: 'mike@globaldyn.com', preview: 'Please find attached our enterprise proposal...', body: '<p>Hi Mike,</p><p>Please find attached our enterprise proposal tailored for Global Dynamics.</p><p>Highlights:<br/>- Unlimited users<br/>- Priority support<br/>- Custom integrations<br/>- Dedicated account manager</p>', category: 'SENT', isRead: true, isStarred: false },
  { subject: 'Follow up: CloudNine Solutions Demo', senderName: 'You', senderEmail: 'checkk@yopmail.com', recipientEmail: 'lisa@cloudnine.dev', preview: 'Hi Lisa, just following up on the demo we scheduled...', body: '<p>Hi Lisa,</p><p>Just following up on the demo we scheduled for next week. Looking forward to showing you the new features.</p><p>Best,</p>', category: 'SENT', isRead: true, isStarred: false },
  { subject: 'Draft: Case Study - DataFlow Analytics', senderName: 'You', senderEmail: 'checkk@yopmail.com', recipientEmail: 'marketing@crmgrid.com', preview: 'Working on the DataFlow case study draft...', body: '<p>Draft case study for DataFlow Analytics success story.</p><p>Key metrics:<br/>- 40% increase in conversion rate<br/>- 2x faster deal closure<br/>- 95% user adoption</p>', category: 'DRAFTS', isRead: true, isStarred: false },
  { subject: 'Conference Invitation - SaaS Summit 2026', senderName: 'Events Team', senderEmail: 'events@saassummit.com', recipientEmail: 'checkk@yopmail.com', preview: 'You are invited to speak at SaaS Summit 2026...', body: '<p>You are invited to speak at SaaS Summit 2026!</p><p>Date: June 15-17, 2026<br/>Location: San Francisco, CA<br/>Topic: The Future of CRM</p>', category: 'ARCHIVE', isRead: true, isStarred: false },
  { subject: 'Security Alert: New login from Mac', senderName: 'Security', senderEmail: 'security@crmgrid.com', recipientEmail: 'checkk@yopmail.com', preview: 'We noticed a new sign-in to your account...', body: '<p>We noticed a new sign-in to your account from a Mac device.</p><p>If this was you, no action needed. If not, please change your password immediately.</p>', category: 'INBOX', isRead: false, isStarred: false },
  { subject: 'Re: Contract Terms - Pinnacle Finance', senderName: 'Kate Williams', senderEmail: 'kate@pinnaclefin.com', recipientEmail: 'checkk@yopmail.com', preview: 'We have reviewed the contract and have a few questions...', body: '<p>We have reviewed the contract and have a few questions regarding the SLA terms.</p><p>Could we schedule a call with your legal team this week?</p>', category: 'INBOX', isRead: false, isStarred: true },
];

async function seed() {
  await mongoose.connect(MONGODB_URI);
  console.log('Connected to MongoDB');

  const teamId = new mongoose.Types.ObjectId(TEAM_ID);
  const userId = new mongoose.Types.ObjectId(USER_ID);

  // 1. Create Leads
  console.log('Creating leads...');
  const leadDocs = await Lead.insertMany(
    LEADS.map((l, i) => ({
      ...l,
      teamId,
      ownerId: userId,
      expectedCloseDate: new Date(Date.now() + (i + 1) * 7 * 24 * 60 * 60 * 1000), // staggered 1-15 weeks
    }))
  );
  console.log(`  Created ${leadDocs.length} leads`);

  // 2. Assign leads to pipeline stages
  console.log('Assigning leads to pipeline stages...');
  const pipeline = await Pipeline.findOne({ teamId });
  if (pipeline) {
    // Distribute leads across stages: Lead(3), Contacted(4), Proposal(3), Negotiation(3), Closed(2)
    const distribution = [3, 4, 3, 3, 2];
    let leadIdx = 0;
    pipeline.stages.forEach((stage, stageIdx) => {
      const count = distribution[stageIdx] || 0;
      stage.leads = [];
      for (let i = 0; i < count && leadIdx < leadDocs.length; i++, leadIdx++) {
        stage.leads.push({ leadId: leadDocs[leadIdx]._id, position: i });
      }
    });
    await pipeline.save();
    console.log('  Leads distributed across pipeline stages');
  }

  // 3. Create Activities
  console.log('Creating activities...');
  const activityTypes = ['LEAD_CREATED', 'LEAD_UPDATED', 'PIPELINE_MOVE', 'EMAIL_SENT', 'CALL_LOGGED', 'NOTE_ADDED'];
  const activityDescriptions = {
    'LEAD_CREATED': (l) => `Created new lead "${l.title}"`,
    'LEAD_UPDATED': (l) => `Updated lead "${l.title}" - changed value`,
    'PIPELINE_MOVE': (l) => `Moved "${l.title}" from Lead to Contacted`,
    'EMAIL_SENT': (l) => `Sent follow-up email to ${l.email}`,
    'CALL_LOGGED': (l) => `Logged 15 min call with ${l.title}`,
    'NOTE_ADDED': (l) => `Added note: "Interested in enterprise plan" for ${l.title}`,
  };

  const activities = [];
  leadDocs.forEach((lead, idx) => {
    // Each lead gets 2-4 activities
    const numActivities = 2 + (idx % 3);
    for (let i = 0; i < numActivities; i++) {
      const type = activityTypes[(idx + i) % activityTypes.length];
      activities.push({
        teamId,
        userId,
        leadId: lead._id,
        type,
        description: activityDescriptions[type](lead),
        metadata: { source: 'seed' },
        createdAt: new Date(Date.now() - (idx * 24 + i * 4) * 60 * 60 * 1000), // staggered
      });
    }
  });
  await Activity.insertMany(activities);
  console.log(`  Created ${activities.length} activities`);

  // 4. Create Emails
  console.log('Creating emails...');
  const emails = EMAILS_DATA.map((e, i) => ({
    ...e,
    teamId,
    sentAt: new Date(Date.now() - i * 3 * 60 * 60 * 1000), // staggered 3hrs apart
    createdAt: new Date(Date.now() - i * 3 * 60 * 60 * 1000),
  }));
  await Email.insertMany(emails);
  console.log(`  Created ${emails.length} emails`);

  // 5. Create Onboarding Items for first 3 leads
  console.log('Creating onboarding items...');
  const onboardingTemplates = [
    { text: 'Send welcome email', day: 1 },
    { text: 'Schedule kickoff call', day: 1 },
    { text: 'Share product documentation', day: 2 },
    { text: 'Set up account access', day: 2 },
    { text: 'Conduct product training session', day: 3 },
    { text: 'Review initial setup checklist', day: 4 },
    { text: 'First check-in call', day: 5 },
    { text: 'Collect feedback survey', day: 7 },
  ];

  const onboardingItems = [];
  for (let i = 0; i < 3; i++) {
    onboardingTemplates.forEach((tmpl, pos) => {
      onboardingItems.push({
        teamId,
        leadId: leadDocs[i]._id,
        text: tmpl.text,
        completed: pos < 3 - i, // first lead has 3 done, second has 2, third has 1
        day: tmpl.day,
        position: pos,
      });
    });
  }
  await OnboardingItem.insertMany(onboardingItems);
  console.log(`  Created ${onboardingItems.length} onboarding items`);

  // 6. Create Dashboard Snapshot
  console.log('Creating dashboard snapshot...');
  await DashboardSnapshot.findOneAndUpdate(
    { teamId },
    {
      teamId,
      totalLeads: leadDocs.length,
      activeDeals: 10,
      pipelineValue: leadDocs.reduce((sum, l) => sum + (l.value || 0), 0),
      wonDeals: 2,
      revenueByMonth: [
        { month: 'Oct', value: 42000 },
        { month: 'Nov', value: 58000 },
        { month: 'Dec', value: 71000 },
        { month: 'Jan', value: 65000 },
        { month: 'Feb', value: 89000 },
        { month: 'Mar', value: 94000 },
      ],
      leadSources: [
        { name: 'Website', value: 4, color: '#6366f1' },
        { name: 'LinkedIn', value: 2, color: '#0ea5e9' },
        { name: 'Referral', value: 3, color: '#10b981' },
        { name: 'Conference', value: 2, color: '#f59e0b' },
        { name: 'Cold Outreach', value: 2, color: '#ef4444' },
        { name: 'Google Ads', value: 2, color: '#8b5cf6' },
      ],
      pipelineStages: [
        { name: 'Lead', value: 3 },
        { name: 'Contacted', value: 4 },
        { name: 'Proposal', value: 3 },
        { name: 'Negotiation', value: 3 },
        { name: 'Closed', value: 2 },
      ],
      changes: {
        totalLeads: { value: 12, direction: 'up' },
        activeDeals: { value: 8, direction: 'up' },
        pipelineValue: { value: 15, direction: 'up' },
        wonDeals: { value: 5, direction: 'up' },
      },
      computedAt: new Date(),
    },
    { upsert: true, new: true }
  );
  console.log('  Dashboard snapshot created');

  console.log('\nSeed complete!');
  process.exit(0);
}

seed().catch(e => {
  console.error('Seed failed:', e);
  process.exit(1);
});
