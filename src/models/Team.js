import mongoose from 'mongoose';

const teamMemberSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    role: {
      type: String,
      enum: ['ADMIN', 'MANAGER', 'SALES_REP'],
      required: true,
    },
    joinedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const teamSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    name: { type: String, required: true, trim: true },
    members: [teamMemberSchema],
    settings: {
      autoAddToPipeline: { type: Boolean, default: false },
      defaultPipelineId: { type: mongoose.Schema.Types.ObjectId, ref: 'Pipeline', default: null },
      followUpReminder: {
        enabled: { type: Boolean, default: true },
        beforeGapMinutes: { type: Number, default: 120, min: 0, max: 1440 },
        afterGapMinutes: { type: Number, default: 120, min: 0, max: 1440 },
        intervalMinutes: { type: Number, default: 15, min: 1, max: 240 },
      },
    },
  },
  { timestamps: true }
);

teamSchema.index({ 'members.userId': 1 });
teamSchema.index({ organizationId: 1, name: 1 }, { unique: true });

export default mongoose.models.Team || mongoose.model('Team', teamSchema);
