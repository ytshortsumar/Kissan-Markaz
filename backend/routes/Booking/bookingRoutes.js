import express from "express";
import { addBooking, quoteBooking } from "../../controllers/Booking/add_Booking.js";
import {
  getMyBookings,
  getBookingById,
} from "../../controllers/Booking/get_Booking.js";
import {
  updateBookingStatus,
  addBookingEvidence,
  assignBookingOperator,
} from "../../controllers/Booking/update_Booking.js";
import { protect, authorizeRoles } from "../../middleware/authMiddleware.js";
import { createRateLimiter } from "../../middleware/rateLimitMiddleware.js";

const router = express.Router();

const bookingSubmitLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 5,
  keyByUser: true,
  namespace: "booking_submit",
  message: "Too many booking attempts. Please wait a minute before trying again.",
});

const bookingQuoteLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 35,
  namespace: "booking_quote",
  message: "Too many price quote requests. Please wait a moment.",
});

router.post("/quote", bookingQuoteLimiter, quoteBooking);
router.post("/add_booking", protect, authorizeRoles("farmer"), bookingSubmitLimiter, addBooking);
router.post("/", protect, authorizeRoles("farmer"), bookingSubmitLimiter, addBooking);
router.get("/mine", protect, getMyBookings);
router.get("/:id", protect, getBookingById);
router.patch("/:id/status", protect, updateBookingStatus);
router.patch("/:id/operator", protect, authorizeRoles("owner", "admin"), assignBookingOperator);
router.patch("/:id/evidence", protect, addBookingEvidence);

export default router;
