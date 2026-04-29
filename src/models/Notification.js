import mongoose from 'mongoose';

const notificationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    teamId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Team',
      required: true,
    },
    type: {
      type: String,
      enum: ['follow_up_missed'],
      required: true,
    },
    leadId: { type: mongoose.Schema.Types.ObjectId, ref: 'Lead' },
    leadName: { type: String },
    message: { type: String, required: true },
    read: { type: Boolean, default: false },
    readAt: { type: Date },
  },
  { timestamps: true }
);

notificationSchema.index({ userId: 1, read: 1, createdAt: -1 });
notificationSchema.index({ userId: 1, createdAt: -1 });

if (mongoose.models.Notification) {
  delete mongoose.models.Notification;
}
export default mongoose.model('Notification', notificationSchema);
