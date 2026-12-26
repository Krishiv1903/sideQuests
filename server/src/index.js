import { requireConfig } from './config.js';
import mongoose from 'mongoose';
import { createApp } from './app.js';

requireConfig();

try {
  await mongoose.connect(process.env.MONGODB_URI);
} catch (error) {
  console.error('Could not connect to MongoDB:', error.message);
  process.exit(1);
}

const port = process.env.PORT || 4000;
createApp().listen(port, () => console.log(`sideQuests is running on http://localhost:${port}`));
