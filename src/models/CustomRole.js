import mongoose from 'mongoose';
const customRoleSchema = new mongoose.Schema({
  organizationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true },
  name: { type: String, required: true, trim: true, maxlength: 50 },
}, { timestamps: true });
customRoleSchema.index({ organizationId: 1 });
export default mongoose.models.CustomRole || mongoose.model('CustomRole', customRoleSchema);
