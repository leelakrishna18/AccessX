import mongoose from 'mongoose';

export const ORGANIZATION_TYPES = [
  'College',
  'Apartment',
  'Gated Community',
  'Industry',
  'Office',
];

export const DEFAULT_VISITOR_CATEGORIES = [
  'Guest',
  'Parent',
  'Delivery',
  'Interview Candidate',
  'Vendor',
  'Maintenance',
  'Official Visitor',
  'Other',
];

const gateSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, trim: true },
    location: { type: String, trim: true, default: '' },
    isActive: { type: Boolean, default: true },
  },
  { _id: true }
);

const organizationSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 160 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    type: {
      type: String,
      enum: ORGANIZATION_TYPES,
      default: 'College',
      required: true,
    },
    address: { type: String, trim: true, default: '' },
    contactEmail: { type: String, trim: true, lowercase: true, default: '' },
    contactPhone: { type: String, trim: true, default: '' },
    departments: {
      type: [String],
      default: ['Administration', 'Computer Science', 'Electronics', 'Mechanical', 'Library'],
    },
    visitorCategories: {
      type: [String],
      default: DEFAULT_VISITOR_CATEGORIES,
    },
    defaultPassValidityMinutes: {
      type: Number,
      default: 240,
      min: 15,
      max: 1440,
    },
    visitingHours: {
      start: { type: String, default: '08:00' },
      end: { type: String, default: '19:00' },
    },
    gates: {
      type: [gateSchema],
      default: [{ name: 'Main Entrance Gate', code: 'GATE-01', location: 'Front Campus', isActive: true }],
    },
    requireHostApproval: { type: Boolean, default: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export default mongoose.model('Organization', organizationSchema);
