import mongoose from 'mongoose';

// Separate from the Inbox EmailAccount — scoped per user (global across teams)
const leadEmailAccountSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true,
  },
  provider: {
    type: String,
    enum: ['gmail'],
    default: 'gmail',
  },
  email: { type: String, required: true },
  accessTokenEnc: { type: String, required: true },
  refreshTokenEnc: { type: String, required: true },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
});

export default mongoose.models.LeadEmailAccount ||
  mongoose.model('LeadEmailAccount', leadEmailAccountSchema);
