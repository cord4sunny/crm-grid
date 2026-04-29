import mongoose from 'mongoose';

const callLogSchema = new mongoose.Schema(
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
    agentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    twilioCallSid: { type: String, index: true },
    parentCallSid: { type: String },
    fromNumber: { type: String },
    toNumber: { type: String, required: true },
    direction: {
      type: String,
      enum: ['outbound'],
      default: 'outbound',
    },
    mode: {
      type: String,
      enum: ['browser', 'phone'],
      required: true,
    },
    status: {
      type: String,
      enum: [
        'initiated',
        'queued',
        'ringing',
        'in-progress',
        'completed',
        'failed',
        'busy',
        'no-answer',
        'canceled',
      ],
      default: 'initiated',
    },
    duration: { type: Number, default: 0 },
    recordingSid: { type: String },
    recordingUrl: { type: String },
    recordingDuration: { type: Number },
    startedAt: { type: Date },
    answeredAt: { type: Date },
    endedAt: { type: Date },
    errorCode: { type: String },
    errorMessage: { type: String },
  },
  { timestamps: true }
);

callLogSchema.index({ teamId: 1, leadId: 1, createdAt: -1 });
callLogSchema.index({ agentId: 1, createdAt: -1 });

if (process.env.NODE_ENV !== 'production') {
  delete mongoose.models.CallLog;
}

export default mongoose.models.CallLog || mongoose.model('CallLog', callLogSchema);
