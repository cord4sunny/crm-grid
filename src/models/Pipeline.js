import mongoose from 'mongoose';

const pipelineLeadEntrySchema = new mongoose.Schema(
  {
    leadId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Lead',
      required: true,
    },
    position: { type: Number, default: 0 },
  },
  { _id: false }
);

const stageSchema = new mongoose.Schema({
  name: { type: String, required: true },
  position: { type: Number, default: 0 },
  leads: [pipelineLeadEntrySchema],
});

const pipelineSchema = new mongoose.Schema(
  {
    teamId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Team',
      required: true,
    },
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
    },
    name: { type: String, required: true, trim: true, default: 'Pipeline' },
    position: { type: Number, default: 0 },
    stages: [stageSchema],
  },
  { timestamps: true }
);

pipelineSchema.index({ teamId: 1 });
pipelineSchema.index({ teamId: 1, position: 1 });
pipelineSchema.index({ teamId: 1, projectId: 1 });

export default mongoose.models.Pipeline ||
  mongoose.model('Pipeline', pipelineSchema);
