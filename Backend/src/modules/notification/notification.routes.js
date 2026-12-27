import express from "express";
import { optionalAuthenticate } from "../auth/auth.middleware.js";
import { getStatus, subscribe, unsubscribe } from "./notification.controller.js";

const router = express.Router();

router.get("/status", optionalAuthenticate, getStatus);
router.post("/subscribe", optionalAuthenticate, subscribe);
router.delete("/unsubscribe", optionalAuthenticate, unsubscribe);

export default router;
