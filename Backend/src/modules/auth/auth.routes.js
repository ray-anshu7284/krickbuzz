import express from "express";
import {
  signup,
  login,
  getMe,
  forgotPassword,
  verifyResetOtp,
  resetPassword,
} from "./auth.controller.js";
import { authenticate, requireAdmin } from "./auth.middleware.js";

const router = express.Router();

// Public routes (no token required)
router.post("/signup", signup);
router.post("/login", login);
router.post("/forgot-password", forgotPassword);
router.post("/verify-reset-otp", verifyResetOtp);
router.post("/reset-password", resetPassword);

// Protected route (valid JWT required)
router.get("/me", authenticate, getMe);

// TEMPORARY development/testing route for role-based access control.
// Actual admin operations will be implemented in a future phase.
router.get("/admin-test", authenticate, requireAdmin, (req, res) => {
  res.status(200).json({
    message: "Admin access granted.",
    user: req.user,
  });
});

export default router;
