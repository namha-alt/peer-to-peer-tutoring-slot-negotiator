const dns = require('dns');
const mongoose = require('mongoose');

/**
 * Connects to MongoDB, retrying SRV lookups with public DNS if the local
 * Node.js resolver refuses SRV queries (e.g. Windows c-ares 127.0.0.1 stub).
 */
const connectDB = async () => {
  const uri = process.env.MONGODB_URI || process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/slotsync_db';

  const attemptConnect = async () => {
    const conn = await mongoose.connect(uri);
    const sanitizedUri = uri.replace(/:([^@]+)@/, ':****@');
    console.log('====================================================');
    console.log(`MongoDB Connected: ${conn.connection.host}`);
    console.log(`Database: ${conn.connection.name}`);
    console.log(`URI: ${sanitizedUri}`);
    console.log('====================================================');
  };

  try {
    await attemptConnect();
  } catch (err) {
    const isSrvLookupFailure =
      uri.startsWith('mongodb+srv://') &&
      (err.code === 'ECONNREFUSED' || /querySrv/i.test(err.message));

    if (isSrvLookupFailure) {
      try {
        dns.setServers(['8.8.8.8', '1.1.1.1']);
        await attemptConnect();
        return;
      } catch (retryErr) {
        console.error(`MongoDB Connection Error: ${retryErr.message}`);
        process.exit(1);
      }
    }

    console.error(`MongoDB Connection Error: ${err.message}`);
    process.exit(1);
  }
};

module.exports = connectDB;
