import { z } from "zod";
import {
  registerUser,
  loginUser,
  getUserById,
} from "./auth.service.js";
import {
  requestPasswordResetOtp,
  verifyPasswordResetOtp,
  resetPasswordWithToken,
} from "./passwordReset.service.js";

// Validation rules for signup input.
// Notice we do NOT accept "role" here so users cannot make themselves admins.
const signupSchema = z.object({
  name: z.string().trim().min(1, "Name is required."),
  email: z.string().trim().email("Please enter a valid email address."),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters long."),
});

// Validation rules for login input.
const loginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
  password: z.string().min(1, "Password is required."),
});

const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
});

const verifyOtpSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "OTP must be a 6-digit number."),
});

const resetPasswordSchema = z.object({
  resetToken: z.string().trim().min(1, "Reset token is required."),
  newPassword: z
    .string()
    .min(8, "Password must be at least 8 characters long.")
    .regex(/[A-Za-z]/, "Password must contain at least one letter.")
    .regex(/\d/, "Password must contain at least one number."),
});

// Format Zod validation issues into a simple list of field messages.
function formatValidationErrors(zodError) {
  return zodError.issues.map((issue) => ({
    field: issue.path.join("."),
    message: issue.message,
  }));
}

// POST /api/auth/signup
async function signup(req, res) {
  try {
    const parsed = signupSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        message: "Validation failed.",
        errors: formatValidationErrors(parsed.error),
      });
    }

    const result = await registerUser(parsed.data);

    return res.status(201).json({
      message: "User registered successfully.",
      token: result.token,
      user: result.user,
    });
  } catch (error) {
    const statusCode = error.statusCode || 500;
    const message =
      statusCode === 500 ? "Something went wrong during signup." : error.message;

    return res.status(statusCode).json({ message });
  }
}

// POST /api/auth/login
async function login(req, res) {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        message: "Validation failed.",
        errors: formatValidationErrors(parsed.error),
      });
    }

    const result = await loginUser(parsed.data);

    return res.status(200).json({
      message: "Login successful.",
      token: result.token,
      user: result.user,
    });
  } catch (error) {
    const statusCode = error.statusCode || 500;
    const message =
      statusCode === 500 ? "Something went wrong during login." : error.message;

    return res.status(statusCode).json({ message });
  }
}

// GET /api/auth/me (protected by authenticate middleware)
async function getMe(req, res) {
  try {
    const user = await getUserById(req.user.id);

    if (!user) {
      return res.status(404).json({
        message: "User not found.",
      });
    }

    return res.status(200).json({
      user,
    });
  } catch (_error) {
    return res.status(500).json({
      message: "Something went wrong while fetching your profile.",
    });
  }
}

// POST /api/auth/forgot-password
async function forgotPassword(req, res) {
  try {
    const parsed = forgotPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        message: "Validation failed.",
        errors: formatValidationErrors(parsed.error),
      });
    }

    const result = await requestPasswordResetOtp(parsed.data);
    return res.status(200).json(result);
  } catch (error) {
    const statusCode = error.statusCode || 500;
    if (statusCode === 429 && error.retryAfter) {
      res.set("Retry-After", String(error.retryAfter));
    }
    return res.status(statusCode).json({
      message:
        statusCode === 500
          ? "Something went wrong while requesting password reset OTP."
          : error.message,
      ...(error.retryAfter ? { retryAfter: error.retryAfter } : {}),
    });
  }
}

// POST /api/auth/verify-reset-otp
async function verifyResetOtp(req, res) {
  try {
    const parsed = verifyOtpSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        message: "Validation failed.",
        errors: formatValidationErrors(parsed.error),
      });
    }

    const result = await verifyPasswordResetOtp(parsed.data);
    return res.status(200).json(result);
  } catch (error) {
    const statusCode = error.statusCode || 500;
    return res.status(statusCode).json({
      message:
        statusCode === 500
          ? "Something went wrong while verifying OTP."
          : error.message,
    });
  }
}

// POST /api/auth/reset-password
async function resetPassword(req, res) {
  try {
    const parsed = resetPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        message: "Validation failed.",
        errors: formatValidationErrors(parsed.error),
      });
    }

    const result = await resetPasswordWithToken(parsed.data);
    return res.status(200).json(result);
  } catch (error) {
    const statusCode = error.statusCode || 500;
    return res.status(statusCode).json({
      message:
        statusCode === 500
          ? "Something went wrong while resetting password."
          : error.message,
    });
  }
}

export {
  signup,
  login,
  getMe,
  forgotPassword,
  verifyResetOtp,
  resetPassword,
};
