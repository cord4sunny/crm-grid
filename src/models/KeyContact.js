import mongoose from 'mongoose';

const keyContactSchema = new mongoose.Schema(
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
    name: { type: String, trim: true, default: '' },
    email: { type: String, lowercase: true, trim: true, required: true },
    phone: { type: String, trim: true, default: '' },
  },
  { timestamps: true }
);

keyContactSchema.index({ leadId: 1 });
keyContactSchema.index({ teamId: 1 });

export default mongoose.models.KeyContact ||
  mongoose.model('KeyContact', keyContactSchema);
