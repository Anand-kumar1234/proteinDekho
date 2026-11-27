import mongoose from "mongoose";

const connectDB = async () => {
  try {
    // Already connected
    if (mongoose.connection.readyState === 1) {
      return;
    }

    // Connection already in progress
    if (mongoose.connection.readyState === 2) {
      return;
    }

    if (!process.env.MONGO_URI) {
      throw new Error("MONGO_URI is missing");
    }

    const conn = await mongoose.connect(process.env.MONGO_URI);

    console.log(
      `✅ MongoDB Connected: ${conn.connection.host}`
    );

  } catch (error) {
    console.error(
      `❌ DB Connection Error: ${error.message}`
    );

    throw error;
  }
};

export default connectDB;