import mongoose from "mongoose";

const otpSchema = new mongoose.Schema({
  email: {
    type: String,
    required: true,
    lowercase: true,
    trim: true,
    index: true, // Fast lookup ke liye
  },

  otpHash: {
    type: String,
    required: true, // Plain OTP kabhi DB mein store nahi karte
  },

  attempts: {
    type: Number,
    default: 0, // Brute-force rokne ke liye (max 3 attempts)
  },

  createdAt: {
    type: Date,
    default: Date.now,
    expires: 300, // TTL Index: 300 seconds (5 mins) baad MongoDB khud delete kar dega
  },
});

export default mongoose.model("Otp", otpSchema);