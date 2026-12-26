import mongoose from 'mongoose';

// Stored in MongoDB because most free hosts wipe their disk on every deploy.
const photoSchema = new mongoose.Schema(
  {
    list: { type: mongoose.Schema.Types.ObjectId, ref: 'List', required: true, unique: true },
    data: { type: Buffer, required: true },
    contentType: { type: String, required: true },
  },
  { timestamps: true }
);

export const Photo = mongoose.model('Photo', photoSchema);
