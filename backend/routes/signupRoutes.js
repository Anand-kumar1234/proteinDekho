



import express from "express";
import { SignupUser } from "../controllers/signupControllers.js";
import { loginUser } from "../controllers/loginControllers.js";
import authMiddleware from "../middleware/authMiddleware.js";

const router = express.Router();

// Signup
router.post("/signup", SignupUser);

// Login
router.post("/login", loginUser);

// Verify token and get logged-in user
router.get("/me", authMiddleware, (req, res) => {
  return res.status(200).json({
    success: true,
    user: {
      id: req.user._id,
      name: req.user.name,
      email: req.user.email,
      phone: req.user.phone,
      age: req.user.age,
    },
  });
});

export default router;