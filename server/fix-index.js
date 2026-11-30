import mongoose from 'mongoose';
import 'dotenv/config';

try {
  await mongoose.connect(
    process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/kaamsaathi'
  );

  const db = mongoose.connection.db;
  const indexes = await db.collection('users').indexes();

  console.log('Existing indexes:', indexes);

  for (const index of indexes) {
    if (
      ['email_1', 'username_1'].includes(index.name)
    ) {
      await db.collection('users').dropIndex(index.name);
      console.log('Removed:', index.name);
    }
  }

} catch (error) {
  console.log('Error:', error.message);
} finally {
  await mongoose.disconnect();
}
