import mongoose from 'mongoose';

const emailAccountSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true,
  },
  provider: {
    type: String,
    enum: ['gmail', 'imap'],
    required: true,
  },
  email: { type: String, required: true },
  accessTokenEnc: { type: String, required: true },
  refreshTokenEnc: { type: String, required: true },
  syncedAt: { type: Date },
  sentEmailCount: { type: Number, default: 0 },
  createdAt: { type: Date, default: Date.now },
});

export default mongoose.models.EmailAccount ||
  mongoose.model('EmailAccount', emailAccountSchema);
