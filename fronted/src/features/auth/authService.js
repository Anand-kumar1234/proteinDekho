import apiClient from "../../services/apiClient";

// Helper: Email ko clean aur validate karne ke liye
const sanitizeEmail = (email) => {
  if (typeof email !== "string") {
    throw new Error("Valid email address zaroori hai");
  }
  const cleanEmail = email.trim().toLowerCase();
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(cleanEmail)) {
    throw new Error("Please valid email address enter karein");
  }
  return cleanEmail;
};

// ==========================================
// 1. SIGNUP USER API
// ==========================================
export const signupUser = async (formData) => {
  if (!formData || typeof formData !== "object") {
    throw new Error("Signup details missing hain");
  }

  // Payload Whitelisting: Sirf zaroori fields hi backend bhejein (extra/unwanted fields block rahengi)
  const cleanPayload = {
    name: typeof formData.name === "string" ? formData.name.trim() : "",
    email: sanitizeEmail(formData.email),
    phone: typeof formData.phone === "string" ? formData.phone.trim() : "",
    age: Number(formData.age),
    password: typeof formData.password === "string" ? formData.password : "",
  };

  // Frontend level par basic check taaki bina wajah server par request na jaye
  if (!cleanPayload.name || !cleanPayload.phone || cleanPayload.password.length < 6) {
    throw new Error("Saari fields sahi se bharna zaroori hai");
  }

  return await apiClient("/api/signup", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include", // HttpOnly cookies support karne ke liye
    body: JSON.stringify(cleanPayload),
  });
};

// ==========================================
// 2. LOGIN USER API
// ==========================================
export const loginUser = async (formData) => {
  if (!formData || typeof formData !== "object") {
    throw new Error("Login details missing hain");
  }

  // Sirf email aur password hi extract karein
  const cleanEmail = sanitizeEmail(formData.email);
  const password = typeof formData.password === "string" ? formData.password : "";

  if (!password) {
    throw new Error("Password enter karna zaroori hai");
  }

  return await apiClient("/api/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include", // Backend se aane wali secure cookie save karne ke liye
    body: JSON.stringify({
      email: cleanEmail,
      password,
    }),
  });
};

// ==========================================
// 3. VERIFY OTP API
// ==========================================
export const verifyOtp = async ({ email, otp } = {}) => {
  const cleanEmail = sanitizeEmail(email);
  const cleanOtp = String(otp ?? "").trim();

  // Check karein ki OTP exact 6 digits ka number hi ho
  if (!/^\d{6}$/.test(cleanOtp)) {
    throw new Error("OTP 6 digits ka number hona chahiye");
  }

  return await apiClient("/api/verify-otp", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include", // Verification ke baad session cookie set karne ke liye
    body: JSON.stringify({
      email: cleanEmail,
      otp: cleanOtp,
    }),
  });
};

// ==========================================
// 4. RESEND OTP API
// ==========================================
export const resendOtp = async (email) => {
  const cleanEmail = sanitizeEmail(email);

  return await apiClient("/api/resend-otp", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({
      email: cleanEmail,
    }),
  });
};