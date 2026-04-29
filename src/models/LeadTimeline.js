import mongoose from 'mongoose';

const leadTimelineSchema = new mongoose.Schema(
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
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, trim: true, maxlength: 2000, default: '' },
    eventDate: { type: Date, required: true },
    type: {
      type: String,
      enum: ['Note', 'Call', 'Meeting', 'Email', 'Task', 'Other'],
      default: 'Note',
    },
    callLogId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CallLog',
      default: null,
    },
  },
  { timestamps: true }
);

leadTimelineSchema.index({ leadId: 1, eventDate: -1, createdAt: -1 });
leadTimelineSchema.index({ teamId: 1 });

export default mongoose.models.LeadTimeline ||
  mongoose.model('LeadTimeline', leadTimelineSchema);
