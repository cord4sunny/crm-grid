import mongoose from 'mongoose';

const dashboardSnapshotSchema = new mongoose.Schema({
  teamId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Team',
    required: true,
    unique: true,
  },
  totalLeads: { type: Number, required: true },
  activeDeals: { type: Number, required: true },
  pipelineValue: { type: Number, required: true },
  wonDeals: { type: Number, required: true },
  revenueByMonth: [
    {
      month: { type: String },
      value: { type: Number },
    },
  ],
  leadSources: [
    {
      name: { type: String },
      value: { type: Number },
      color: { type: String },
    },
  ],
  pipelineStages: [
    {
      name: { type: String },
      value: { type: Number },
    },
  ],
  changes: { type: mongoose.Schema.Types.Mixed, default: {} },
  computedAt: { type: Date, default: Date.now },
});

export default mongoose.models.DashboardSnapshot ||
  mongoose.model('DashboardSnapshot', dashboardSnapshotSchema);
