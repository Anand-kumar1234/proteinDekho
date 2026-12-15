import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { signupUser, verifyOtp, resendOtp } from "../authService";

function RegisterForm() {
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    age: "",
    password: "",
  });

  const [ageError, setAgeError] = useState("");
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState("signup");
  const [otp, setOtp] = useState("");
  const [timer, setTimer] = useState(60);

  useEffect(() => {
    let interval;
    if (step === "otp" && timer > 0) {
      interval = setInterval(() => {
        setTimer((prev) => prev - 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [step, timer]);

  const handleChange = (e) => {
    const fieldName = e.target.name;
    const fieldValue = e.target.value;

    if (fieldName === "age") {
      if (fieldValue.includes("-") || Number(fieldValue) < 0) {
        setAgeError("Age negative (-) nahi ho sakti!");
        return;
      }

      if (fieldValue !== "" && (Number(fieldValue) < 1 || Number(fieldValue) > 120)) {
        setAgeError("Age 1 se 120 ke beech honi chahiye");
      } else {
        setAgeError("");
      }
    }

    setFormData({
      ...formData,
      [fieldName]: fieldValue,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (ageError) return;

    try {
      setLoading(true);
      const result = await signupUser(formData);
      console.log("Signup OTP Sent:", result);

      if (result.success && result.requiresVerification) {
        alert(result.message || "OTP sent to your email!");
        setStep("otp");
        setTimer(60);
      }
    } catch (error) {
      console.error("Signup Failed:", error.message);
      alert(error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();

    try {
      setLoading(true);

      const result = await verifyOtp({
        email: formData.email,
        otp: otp,
      });

      if (result.success && result.accessToken) {
        localStorage.setItem("accessToken", result.accessToken);
        window.dispatchEvent(new Event("authChange"));

        alert("Email verified & Account created successfully!");
        navigate("/dashboard");
      }
    } catch (error) {
      console.error("OTP Verification Failed:", error.message);
      alert(error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    try {
      setLoading(true);
      const result = await resendOtp(formData.email);
      alert(result.message || "New OTP sent to your email!");
      setTimer(60);
    } catch (error) {
      console.error("Resend OTP Failed:", error.message);
      alert(error.message);
    } finally {
      setLoading(false);
    }
  };

  if (step === "otp") {
    return (
      <form onSubmit={handleVerifyOtp} className="space-y-5">
        <div className="rounded-lg bg-green-50 p-3 text-center text-sm text-green-800">
          We've sent a 6-digit verification code to{" "}
          <span className="font-semibold">{formData.email}</span>
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-gray-700">
            Enter 6-Digit OTP
          </label>
          <input
            type="text"
            maxLength="6"
            value={otp}
            onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
            placeholder="••••••"
            required
            className="w-full rounded-lg border border-gray-300 px-4 py-3 text-center font-mono text-2xl tracking-[0.5em] text-gray-900 outline-none transition focus:border-green-500 focus:ring-2 focus:ring-green-100"
          />
        </div>

        <button
          type="submit"
          disabled={loading || otp.length !== 6}
          className="w-full rounded-lg bg-green-600 px-4 py-3 font-semibold text-white transition hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? "Verifying OTP..." : "Verify & Continue"}
        </button>

        <div className="flex items-center justify-between pt-1 text-sm">
          <button
            type="button"
            onClick={() => {
              setStep("signup");
              setOtp("");
            }}
            className="font-medium text-gray-500 hover:text-gray-700"
          >
            ← Change Email
          </button>

          {timer > 0 ? (
            <span className="text-gray-400">Resend in {timer}s</span>
          ) : (
            <button
              type="button"
              onClick={handleResendOtp}
              disabled={loading}
              className="font-semibold text-green-600 hover:text-green-700"
            >
              Resend OTP
            </button>
          )}
        </div>
      </form>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div>
        <label className="mb-1.5 block text-sm font-medium text-gray-700">
          Name
        </label>
        <input
          type="text"
          name="name"
          value={formData.name}
          onChange={handleChange}
          placeholder="Enter your name"
          required
          className="w-full rounded-lg border border-gray-300 px-4 py-3 text-gray-900 outline-none transition focus:border-green-500 focus:ring-2 focus:ring-green-100"
        />
      </div>

      <div>
        <label className="mb-1.5 block text-sm font-medium text-gray-700">
          Email
        </label>
        <input
          type="email"
          name="email"
          value={formData.email}
          onChange={handleChange}
          placeholder="Enter your email"
          required
          className="w-full rounded-lg border border-gray-300 px-4 py-3 text-gray-900 outline-none transition focus:border-green-500 focus:ring-2 focus:ring-green-100"
        />
      </div>

      <div>
        <label className="mb-1.5 block text-sm font-medium text-gray-700">
          Phone
        </label>
        <input
          type="tel"
          name="phone"
          value={formData.phone}
          onChange={handleChange}
          placeholder="Enter your phone number"
          required
          className="w-full rounded-lg border border-gray-300 px-4 py-3 text-gray-900 outline-none transition focus:border-green-500 focus:ring-2 focus:ring-green-100"
        />
      </div>

      <div>
        <label className="mb-1.5 block text-sm font-medium text-gray-700">
          Age
        </label>
        <input
          type="number"
          name="age"
          min="1"
          max="120"
          value={formData.age}
          onChange={handleChange}
          onKeyDown={(e) => {
            if (["-", "+", "e", "E"].includes(e.key)) {
              e.preventDefault();
              setAgeError("Age negative (-) nahi ho sakti!");
            }
          }}
          placeholder="Enter your age"
          required
          className="w-full rounded-lg border border-gray-300 px-4 py-3 text-gray-900 outline-none transition focus:border-green-500 focus:ring-2 focus:ring-green-100"
        />
        {ageError && (
          <p className="mt-1 text-sm font-medium text-red-600">{ageError}</p>
        )}
      </div>

      <div>
        <label className="mb-1.5 block text-sm font-medium text-gray-700">
          Password
        </label>
        <input
          type="password"
          name="password"
          value={formData.password}
          onChange={handleChange}
          placeholder="Create a password"
          required
          className="w-full rounded-lg border border-gray-300 px-4 py-3 text-gray-900 outline-none transition focus:border-green-500 focus:ring-2 focus:ring-green-100"
        />
      </div>

      <button
        type="submit"
        disabled={loading}
        className="w-full rounded-lg bg-green-600 px-4 py-3 font-semibold text-white transition hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {loading ? "Sending OTP..." : "Sign Up"}
      </button>
    </form>
  );
}

export default RegisterForm;