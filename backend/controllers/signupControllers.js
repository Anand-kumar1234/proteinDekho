import Signup from "../models/signup.js";
import bcrypt from "bcrypt";
// OTP generate karke email par bhejne ke liye helper function import kiya
import { generateAndSendOtp } from "./otpController.js";


export const SignupUser = async (req, res) => {
  try {
    
    const { name, email, phone, age, password } = req.body;

    
    if (!name || !email || !phone || age === undefined || age === "" || !password) {
      return res.status(400).json({
        success: false,
        message: "All fields are required",
      });
    }

    const NumericAge = Number(age);
    if (!Number.isInteger(NumericAge) || NumericAge < 1 || NumericAge > 120) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid age between 1 and 120",
      });
    }

    
    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanPhone = phone.trim();

    
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(cleanEmail)) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid email address",
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 6 characters",
      });
    }

    
    const numericAge = Number(age);
    if (numericAge < 1 || numericAge > 120) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid age",
      });
    }

    
    const existingUser = await Signup.findOne({
      $or: [{ email: cleanEmail }, { phone: cleanPhone }],
    });

    if (existingUser) {
      
      if (existingUser.isEmailVerified) {
        if (existingUser.email === cleanEmail) {
          return res.status(409).json({
            success: false,
            message: "Email is already registered",
          });
        }
        if (existingUser.phone === cleanPhone) {
          return res.status(409).json({
            success: false,
            message: "Phone number is already registered",
          });
        }
      }

      
      const hashedPassword = await bcrypt.hash(password, 12);
      existingUser.name = cleanName;
      existingUser.email = cleanEmail;
      existingUser.phone = cleanPhone;
      existingUser.age = numericAge;
      existingUser.password = hashedPassword;

      await existingUser.save();
      await generateAndSendOtp(cleanEmail);

      return res.status(200).json({
        success: true,
        requiresVerification: true,
        message: "OTP sent to your email. Please verify your account.",
        email: cleanEmail,
      });
    }

    
    const hashedPassword = await bcrypt.hash(password, 12);

    const newUser = new Signup({
      name: cleanName,
      email: cleanEmail,
      phone: cleanPhone,
      age: numericAge,
      password: hashedPassword,
      isEmailVerified: false, // Shuruat me account unverified rahega
    });

    await newUser.save();

   
    await generateAndSendOtp(cleanEmail);

    return res.status(201).json({
      success: true,
      requiresVerification: true,
      message: "Account created. Please enter the OTP sent to your email.",
      email: newUser.email,
    });
  } catch (err) {
    console.error("Error during signup:", err);

    
    if (err.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Email or phone number already exists",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};