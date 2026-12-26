import mongoose from 'mongoose';

export const STATUSES = ['pending', 'in-progress', 'completed'];
export const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP'];
export const MAX_PLACES = 100;

const placeSchema = new mongoose.Schema({
  name: { type: String, required: true, maxlength: 80 },
  travelDate: { type: String, default: '' }, // YYYY-MM-DD, kept as text to avoid timezone shifts
  estimatedCost: { type: Number, default: 0, min: 0 },
  visited: { type: Boolean, default: false },
});

const listSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, maxlength: 80 },
    description: { type: String, default: '', maxlength: 300 },
    currency: { type: String, enum: CURRENCIES, default: 'INR' },
    status: { type: String, enum: STATUSES, default: 'pending' },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    editors: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true }],
    inviteToken: { type: String, index: { unique: true, sparse: true } },
    places: [placeSchema],
    completedAt: { type: Date, default: null },
    photoUpdatedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export const List = mongoose.model('List', listSchema);
