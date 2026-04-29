import mongoose from 'mongoose';

const activitySchema = new mongoose.Schema({
  teamId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Team',
    required: true,
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  leadId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Lead',
  },
  type: {
    type: String,
    enum: [
      'LEAD_CREATED',
      'LEAD_UPDATED',
      'LEAD_DELETED',
      'PIPELINE_MOVE',
      'EMAIL_SENT',
      'EMAIL_RECEIVED',
      'CALL_LOGGED',
      'NOTE_ADDED',
      'STAGE_CHANGED',
      'LEAD_WON',
      'LEAD_LOST',
      'LEAD_REOPENED',
    ],
    required: true,
  },
  description: { type: String, required: true },
  metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
  createdAt: { type: Date, default: Date.now },
});

activitySchema.index({ teamId: 1, createdAt: -1 });
activitySchema.index({ leadId: 1 });
activitySchema.index({ teamId: 1, userId: 1 });

export default mongoose.models.Activity ||
  mongoose.model('Activity', activitySchema);
