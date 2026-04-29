import mongoose from 'mongoose';

const followUpSchema = new mongoose.Schema(
  {
    scheduledAt: { type: Date },
    scheduledTimezone: { type: String },
    status: {
      type: String,
      enum: ['pending', 'completed', 'missed'],
      default: 'pending',
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    createdAt: { type: Date },
    completedAt: { type: Date },
    completedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    snoozedUntil: { type: Date },
    snoozeCount: { type: Number, default: 0 },
    notifiedAdminAt: { type: Date },
  },
  { _id: false }
);

const leadSchema = new mongoose.Schema(
  {
    teamId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Team',
      required: true,
    },
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      immutable: true,
    },
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
    },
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
    status: {
      type: String,
      enum: ['open', 'won', 'lost'],
      default: 'open',
    },
    wonAt: { type: Date },
    lostAt: { type: Date },
    lostReason: { type: String },
    comments: { type: String },
    closedFromPipelineId: { type: mongoose.Schema.Types.ObjectId, ref: 'Pipeline' },
    closedFromPipelineName: { type: String },
    closedFromStageName: { type: String },
    onboardedAt: { type: Date },
    followUp: { type: followUpSchema, default: null },
  },
  { timestamps: true }
);

leadSchema.index({ teamId: 1 });
leadSchema.index({ teamId: 1, createdAt: -1 });
leadSchema.index({ teamId: 1, ownerId: 1 });
leadSchema.index({ teamId: 1, createdBy: 1 });
leadSchema.index({ teamId: 1, projectId: 1 });
leadSchema.index({ teamId: 1, source: 1 });
leadSchema.index({ teamId: 1, labels: 1 });
leadSchema.index({ teamId: 1, status: 1 });
leadSchema.index({ ownerId: 1, 'followUp.status': 1, 'followUp.scheduledAt': 1 });
leadSchema.index({ teamId: 1, 'followUp.status': 1, 'followUp.scheduledAt': 1 });
leadSchema.index(
  { title: 'text', email: 'text', phone: 'text', website: 'text' },
  { name: 'lead_text_search' }
);

// Delete cached model in dev so schema changes are picked up on hot-reload
if (mongoose.models.Lead) {
  delete mongoose.models.Lead;
}
export default mongoose.model('Lead', leadSchema);
