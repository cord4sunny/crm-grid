import mongoose from 'mongoose';

const leadDocumentSchema = new mongoose.Schema(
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
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    name: { type: String, required: true, trim: true },
    // Storage key for file retrieval (e.g. S3 key or local path)
    storageKey: { type: String, required: true },
    sizeBytes: { type: Number, required: true },
    mimeType: { type: String, required: true },
    fileType: { type: String, required: true }, // e.g. "PDF", "DOCX"
  },
  { timestamps: true }
);

leadDocumentSchema.index({ leadId: 1, createdAt: -1 });
leadDocumentSchema.index({ teamId: 1 });

export default mongoose.models.LeadDocument ||
  mongoose.model('LeadDocument', leadDocumentSchema);
