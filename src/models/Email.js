import mongoose from 'mongoose';

const emailAttachmentSchema = new mongoose.Schema(
  {
    filename: { type: String, required: true },
    storageKey: { type: String, required: true },
    sizeBytes: { type: Number, required: true },
    mimeType: { type: String, required: true },
  },
  { _id: false }
);

const emailSchema = new mongoose.Schema({
  teamId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Team',
    required: true,
  },
  accountId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'EmailAccount',
  },
  messageId: { type: String },
  subject: { type: String },
  senderName: { type: String },
  senderEmail: { type: String, required: true },
  recipientEmail: { type: String, required: true },
  preview: { type: String },
  body: { type: String },
  category: {
    type: String,
    enum: ['INBOX', 'DRAFTS', 'OUTBOX', 'SENT', 'ARCHIVE'],
    default: 'INBOX',
  },
  isRead: { type: Boolean, default: false },
  isStarred: { type: Boolean, default: false },
  hasAttachment: { type: Boolean, default: false },
  labels: { type: [String], default: [] },
  attachments: [emailAttachmentSchema],
  sentAt: { type: Date },
  createdAt: { type: Date, default: Date.now },
});

emailSchema.index({ teamId: 1, category: 1, sentAt: -1 });
emailSchema.index({ accountId: 1, messageId: 1 }, { unique: true, sparse: true });
emailSchema.index({ teamId: 1, isRead: 1 });

export default mongoose.models.Email || mongoose.model('Email', emailSchema);
