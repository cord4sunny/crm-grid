import mongoose from 'mongoose';

const leadMilestoneSchema = new mongoose.Schema(
  {
    leadId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Lead',
      required: true,
    },
    teamId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Team',
      required: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    title: { type: String, required: true, trim: true },
    dueDate: { type: Date },
    status: {
      type: String,
      enum: ['Pending', 'In Progress', 'Completed'],
      default: 'Pending',
    },
  },
  { timestamps: true }
);

leadMilestoneSchema.index({ leadId: 1, createdAt: -1 });
leadMilestoneSchema.index({ teamId: 1 });

export default mongoose.models.LeadMilestone ||
  mongoose.model('LeadMilestone', leadMilestoneSchema);
