import crypto from "crypto";
import nodemailer from "nodemailer";
import jwt from "jsonwebtoken";
import Signup from "../models/signup.js";
import Otp from "../models/otp.js";

// Reusable Transporter: Har request par naya TCP connection banane se bachne ke liye ise bahar rakha hai
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT) || 587,
  secure: Number(process.env.SMTP_PORT) === 465, // Port 465 ke liye true, aur 587 ke liye false rahega
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

// Helper: HMAC-SHA256 Hash with Secret Pepper (Rainbow table attacks se bachne ke liye email aur secret mix kiya hai)
const hashOtp = (otp, email) => {
  const secret = process.env.OTP_SECRET || process.env.JWT_SECRET;
  return crypto
    .createHmac("sha256", secret)
    .update(`${email}:${otp}`)
    .digest("hex");
};

// ==========================================
// HELPER: GENERATE & SEND OTP
// ==========================================
export const generateAndSendOtp = async (rawEmail) => {
  const email = rawEmail.trim().toLowerCase();

  // Upper bound 1000000 rakha hai taaki 999999 bhi generate ho sake (crypto.randomInt me max value exclusive hoti hai)
  const otp = crypto.randomInt(100000, 1000000).toString();
  const otpHash = hashOtp(otp, email);

  // Explicit 5-minute expiry timestamp (DB ke TTL index ke alawa code-level check ke liye)
  const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

  // Atomic Upsert: Purana OTP delete karke naya banane ke bajaye seedha replace karein (Race condition se bachne ke liye)
  await Otp.findOneAndUpdate(
    { email },
    {
      otpHash,
      attempts: 0,
      expiresAt,
      createdAt: new Date(),
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  // User ko email par 6-digit OTP bhej rahe hain
  await transporter.sendMail({
    from: process.env.FROM_EMAIL,
    to: email,
    subject: "Email Verification OTP",
    html: `
      <div style="font-family: Arial, sans-serif; padding: 20px;">
        <h2>Verify Your Email</h2>
        <p>Your 6-digit verification code is:</p>
        <h1 style="letter-spacing: 6px; color: #2563eb;">${otp}</h1>
        <p>This code will expire in <b>5 minutes</b>. Do not share this code with anyone.</p>
      </div>
    `,
  });
};

// ==========================================
// 1. VERIFY OTP & ISSUE ACCESS TOKEN
// ==========================================
export const VerifyOtp = async (req, res) => {
  try {
    const { email, otp } = req.body;

    // Strict Type Validation: NoSQL Injection se bachne ke liye check kar rahe hain ki email string hi ho (koi object nahi)
    if (typeof email !== "string" || (typeof otp !== "string" && typeof otp !== "number")) {
      return res.status(400).json({
        success: false,
        message: "Valid email and OTP are required",
      });
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanOtp = otp.toString().trim();

    // Check kar rahe hain ki OTP exact 6 digits ka number hi ho
    if (!/^\d{6}$/.test(cleanOtp)) {
      return res.status(400).json({
        success: false,
        message: "OTP must be a 6-digit number",
      });
    }

    const otpRecord = await Otp.findOne({ email: cleanEmail });

    // Explicit Expiry Check: MongoDB ka background cleanup 60s tak delay ho sakta hai, isliye time yahan bhi check kiya hai
    if (!otpRecord || (otpRecord.expiresAt && otpRecord.expiresAt < new Date())) {
      if (otpRecord) await Otp.deleteOne({ _id: otpRecord._id });
      return res.status(400).json({
        success: false,
        message: "OTP expired or invalid. Please request a new one.",
      });
    }

    // Brute-force rokne ke liye max 3 galat attempts check kar rahe hain
    if (otpRecord.attempts >= 3) {
      await Otp.deleteOne({ _id: otpRecord._id });
      return res.status(429).json({
        success: false,
        message: "Too many failed attempts. Please request a new OTP.",
      });
    }

    // Constant-Time Comparison: Timing attacks se bachne ke liye normal '===' ke bajaye timingSafeEqual use kiya hai
    const inputHash = hashOtp(cleanOtp, cleanEmail);
    const isMatch = crypto.timingSafeEqual(
      Buffer.from(inputHash, "hex"),
      Buffer.from(otpRecord.otpHash, "hex")
    );

    // Agar OTP galat hai toh atomic $inc se attempts +1 karein taaki parallel requests me count miss na ho
    if (!isMatch) {
      const updatedRecord = await Otp.findOneAndUpdate(
        { _id: otpRecord._id },
        { $inc: { attempts: 1 } },
        { new: true }
      );

      const remaining = Math.max(0, 3 - (updatedRecord?.attempts || 3));
      // 3 galat attempts pure hone par OTP record delete kar dein
      if (remaining === 0) {
        await Otp.deleteOne({ _id: otpRecord._id });
      }

      return res.status(400).json({
        success: false,
        message: remaining > 0
          ? `Invalid OTP. ${remaining} attempts remaining.`
          : "Too many failed attempts. Please request a new OTP.",
      });
    }

    // Atomic Delete: OTP sahi hone par use turant delete karein taaki ek hi OTP 2 parallel requests me use na ho sake
    const consumedOtp = await Otp.findOneAndDelete({ _id: otpRecord._id });
    if (!consumedOtp) {
      return res.status(400).json({
        success: false,
        message: "OTP already used or expired.",
      });
    }

    // Database me user ke email ko verified mark karein
    const verifiedUser = await Signup.findOneAndUpdate(
      { email: cleanEmail },
      { isEmailVerified: true },
      { new: true }
    );

    if (!verifiedUser) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    if (!process.env.JWT_SECRET) {
      throw new Error("JWT_SECRET is missing in environment variables");
    }

    // Login session ke liye 7 din valid JWT Access Token generate karein
    const token = jwt.sign(
      { userId: verifiedUser._id },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    // HttpOnly Cookie me token set karein taaki frontend JS (XSS attacks) ise chura na sake
    res.cookie("accessToken", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    return res.status(200).json({
      success: true,
      message: "Email verified successfully",
      accessToken: token,
      user: {
        id: verifiedUser._id,
        name: verifiedUser.name,
        email: verifiedUser.email,
        phone: verifiedUser.phone,
        age: verifiedUser.age,
      },
    });
  } catch (err) {
    console.error("Error during OTP verification:", err);
    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

// ==========================================
// 2. RESEND OTP (60s Cooldown + Anti-Enumeration)
// ==========================================
export const ResendOtp = async (req, res) => {
  try {
    const { email } = req.body;

    // Input validation: Email string format me hona zaroori hai
    if (typeof email !== "string" || !email.trim()) {
      return res.status(400).json({
        success: false,
        message: "Valid email is required",
      });
    }

    const cleanEmail = email.trim().toLowerCase();
    const user = await Signup.findOne({ email: cleanEmail });

    // Anti-Enumeration: User registered hai ya already verified hai, iska exact status hacker ko leak na karein
    if (!user || user.isEmailVerified) {
      return res.status(200).json({
        success: true,
        message: "If this email is registered and unverified, a new OTP has been sent.",
      });
    }

    // Email spamming rokne ke liye 60 seconds ka cooldown check
    const existingOtp = await Otp.findOne({ email: cleanEmail });
    if (existingOtp && Date.now() - new Date(existingOtp.createdAt).getTime() < 60 * 1000) {
      return res.status(429).json({
        success: false,
        message: "Please wait 60 seconds before requesting a new OTP",
      });
    }

    // Cooldown pura hone par naya OTP generate karke bhej dein
    await generateAndSendOtp(cleanEmail);

    return res.status(200).json({
      success: true,
      message: "If this email is registered and unverified, a new OTP has been sent.",
    });
  } catch (err) {
    console.error("Error resending OTP:", err);
    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};