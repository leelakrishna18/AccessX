import mongoose from 'mongoose';

const entryLogSchema = new mongoose.Schema(
  {
    visitRequestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'VisitRequest',
      required: true,
      unique: true,
    },
    accessPassId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AccessPass',
      required: true,
      index: true,
    },
    visitorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Visitor',
      required: true,
      index: true,
    },
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    gateName: { type: String, trim: true, default: 'Main Entrance Gate' },
    entryTime: { type: Date, required: true, default: Date.now, index: true },
    exitTime: { type: Date, index: true },
    entryGuardId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    exitGuardId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    status: {
      type: String,
      enum: ['ACTIVE', 'COMPLETED'],
      default: 'ACTIVE',
      index: true,
    },
    durationMinutes: { type: Number, default: 0 },
    notes: { type: String, trim: true, default: '' },
  },
  { timestamps: true }
);

entryLogSchema.index({ organizationId: 1, status: 1, entryTime: -1 });

export default mongoose.model('EntryLog', entryLogSchema);
