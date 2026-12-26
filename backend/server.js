import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { fileURLToPath } from "node:url";

// Load env vars first before other imports that may use them
dotenv.config({ path: fileURLToPath(new URL("./.env", import.meta.url)) });

import connectdb from "./config/db.js";
import { expireStalePendingBookings } from "./utils/bookingExpiryHelper.js";
import { getEmailStatus } from "./utils/emailHelper.js";
import {
  getMaintenanceConfig,
  maintenanceGuard,
} from "./middleware/maintenanceMiddleware.js";
import {
  securityHeaders,
  sanitizeAndDetectAttacks,
} from "./middleware/securityMiddleware.js";
import { createRateLimiter } from "./middleware/rateLimitMiddleware.js";
import { UPLOADS_DIR } from "./controllers/Upload/uploadController.js";
import authRoute from "./routes/Auth/authRoutes.js";
import userRoute from "./routes/Auth/userRoutes.js";
import reviewRoute from "./routes/Review/Review.js";
import availabilityRoute from "./routes/Availability/availabilityRoutes.js";
import bookingRoute from "./routes/Booking/bookingRoutes.js";
import paymentRoute from "./routes/Payment/paymentRoutes.js";
import operatorRoute from "./routes/Operator/operatorRoutes.js";
import notificationRoute from "./routes/Notification/notificationRoutes.js";
import maintenanceRecordRoute from "./routes/MaintenanceRecord/maintenanceRecordRoutes.js";
import auditLogRoute from "./routes/AuditLog/auditLogRoutes.js";
import equipmentRoute from "./routes/Equipment/equipmentRoutes.js";
import disputeRoute from "./routes/Dispute/disputeRoutes.js";
import adminRoute from "./routes/Admin/adminRoutes.js";
import uploadRoute from "./routes/Upload/uploadRoutes.js";

const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1);

const clientUrls = (process.env.CLIENT_URL || "")
  .split(",")
  .map((u) => u.trim())
  .filter(Boolean);

const allowedOrigins = Array.from(
  new Set([
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "https://kissanmarkaz-website.web.app",
    "https://kissanmarkaz-website.firebaseapp.com",
    ...clientUrls,
  ]),
);

const globalApiLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 180,
  namespace: "api_global",
  severity: "warning",
  message: "Too many requests from this IP. Please slow down.",
});

app.use(securityHeaders);
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error("CORS origin not allowed"));
    },
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    credentials: true,
  }),
);
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: false, limit: "1mb" }));
app.use(sanitizeAndDetectAttacks);
app.use("/api", globalApiLimiter);
app.use(maintenanceGuard);
app.use(
  "/uploads",
  express.static(UPLOADS_DIR, {
    dotfiles: "deny",
    setHeaders(res, filePath) {
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Content-Security-Policy", "default-src 'none'; sandbox");
      if (String(filePath).toLowerCase().endsWith(".pdf")) {
        res.setHeader("Content-Disposition", "attachment");
      }
    },
  }),
);

app.use("/api/auth", authRoute);
app.use("/api/getUser", userRoute);
app.use("/api/review", reviewRoute);
app.use("/api/availability", availabilityRoute);
app.use("/api/booking", bookingRoute);
app.use("/api/payment", paymentRoute);
app.use("/api/operator", operatorRoute);
app.use("/api/notification", notificationRoute);
app.use("/api/maintenance-record", maintenanceRecordRoute);
app.use("/api/audit-log", auditLogRoute);
app.use("/api/equipment", equipmentRoute);
app.use("/api/dispute", disputeRoute);
app.use("/api/admin", adminRoute);
app.use("/api/upload", uploadRoute);

app.get("/", (req, res) => {
  res.status(200).json({ message: "Kissan Markaz API is running" });
});

app.get("/api/health", async (req, res) => {
  const maintenance = await getMaintenanceConfig();
  res.status(200).json({
    ok: true,
    service: "kissan-markaz-api",
    emailProvider: getEmailStatus().provider,
    maintenanceMode: maintenance.maintenanceMode,
    maintenanceTitle: maintenance.maintenanceTitle,
    maintenanceMessage: maintenance.maintenanceMessage,
    estimatedResumeAt: maintenance.estimatedResumeAt,
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});

// Centralized error handler (sanitized — never leaks internal DB or stack traces)
app.use((err, _req, res, _next) => {
  console.error("Server error:", err.message);

  if (err.message === "CORS origin not allowed") {
    return res.status(403).json({ message: "CORS origin not allowed" });
  }
  if (err.name === "MulterError") {
    return res.status(400).json({ message: err.message });
  }
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ message: "Invalid JSON payload" });
  }
  if (err.type === "entity.too.large") {
    return res.status(413).json({ message: "Request payload too large" });
  }
  if (err.name === "CastError") {
    return res.status(400).json({ message: "Invalid resource identifier" });
  }
  if (err.name === "ValidationError") {
    return res.status(400).json({ message: "Submitted data failed validation" });
  }

  return res.status(err.statusCode || 500).json({
    message: "Something went wrong. Please contact support.",
  });
});

connectdb().then(() => {
  console.log("Email transport active:", getEmailStatus().provider);
  expireStalePendingBookings().catch((err) =>
    console.error("Initial booking expiry check error:", err.message),
  );
  setInterval(() => {
    expireStalePendingBookings().catch((err) =>
      console.error("Scheduled booking expiry error:", err.message),
    );
  }, 5 * 60 * 1000);
});

const PORT = process.env.PORT || 5001;
app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
