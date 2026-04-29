import mongoose from 'mongoose';

const onboardingItemSchema = new mongoose.Schema(
  {
    teamId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Team',
      required: true,
    },
    leadId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Lead',
      required: true,
    },
    text: { type: String, required: true },
    completed: { type: Boolean, default: false },
    day: { type: Number, default: 1 },
    position: { type: Number, default: 0 },
  },
  { timestamps: true }
);

onboardingItemSchema.index({ teamId: 1, leadId: 1 });

export default mongoose.models.OnboardingItem ||
  mongoose.model('OnboardingItem', onboardingItemSchema);
