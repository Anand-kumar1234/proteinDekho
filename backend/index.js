import "dotenv/config";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import express from "express";
import cors from "cors";

import connectDB from "./config/db.js";

import foodRoutes from "./routes/foodRoutes.js";
import signupRoutes from "./routes/signupRoutes.js";
import nutritionProfileRoutes from "./routes/nutritionProfileRoutes.js";
import dailyLogRoutes from "./routes/dailyLogRoutes.js";
import workoutRoutes from "./routes/workRoutes.js";
import aiRoutes from "./routes/aiRoutes.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

if (!process.env.VERCEL) {
  dotenv.config({ path: path.join(__dirname, ".env") });
}

const app = express();

const allowedOrigins = [
  "http://localhost:5173",
  process.env.FRONTEND_URL, // Live Vercel frontend link yahan se aayega
].filter(Boolean);

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

app.use(express.json());

app.use((req, res, next) => {
  const start = Date.now();
  console.log(`[API HIT ->] ${req.method} ${req.originalUrl}`);

  res.on("finish", () => {
    const duration = Date.now() - start;
    console.log(
      `[API DONE <-] ${req.method} ${req.originalUrl} | Status: ${res.statusCode} | ${duration}ms`
    );
  });

  next();
});

connectDB();

app.use("/api", signupRoutes);
app.use("/api", foodRoutes);
app.use("/api/nutrition", nutritionProfileRoutes);
app.use("/api/daily-log", dailyLogRoutes);
app.use("/api/fitness", workoutRoutes);
app.use("/api/ai", aiRoutes);


app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "ProteinDekho API is running 🚀",
    aiConfigured: Boolean(process.env.GROQ_API_KEY?.trim()),
  });
});

const PORT = process.env.PORT || 5000;

if (!process.env.VERCEL && process.env.NODE_ENV !== "production") {
  app.listen(PORT, () => {
    console.log(`Server is running locally on port ${PORT} 🚀`);
  });
}

export default app;