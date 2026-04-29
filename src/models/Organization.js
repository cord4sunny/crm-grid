import mongoose from 'mongoose';

const organizationSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    setupCompleted: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export default mongoose.models.Organization ||
  mongoose.model('Organization', organizationSchema);
