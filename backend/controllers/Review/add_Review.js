import Review from "../../models/Review.js";
import Booking from "../../models/Booking.js";

export const addReview = async (req, res) => {
  try {
    const bookingId = req.body.booking;
    const rating = Number(req.body.rating);
    const comment = req.body.comment?.trim();

    if (!bookingId || !rating || rating < 1 || rating > 5) {
      return res.status(400).json({
        message: "Booking and a rating between 1 and 5 are required",
      });
    }

    const booking = await Booking.findById(bookingId);
    if (!booking) {
      return res.status(404).json({ message: "Booking not found" });
    }

    if (String(booking.farmer) !== String(req.user._id)) {
      return res.status(403).json({
        message: "Only the farmer who booked this equipment can leave a review",
      });
    }

    if (booking.status !== "completed") {
      return res.status(400).json({
        message: "You can only review a completed booking",
      });
    }

    const reviewExist = await Review.findOne({ booking: booking._id });
    if (reviewExist) {
      return res.status(409).json({
        message: "You have already reviewed this booking",
      });
    }

    const reviewCreated = await Review.create({
      booking: booking._id,
      equipment: booking.equipment,
      reviewer: req.user._id,
      reviewee: booking.owner,
      rating,
      comment,
    });

    return res.status(201).json({
      message: "Review Created Successfully",
      review: reviewCreated,
    });
  } catch (error) {
    console.error("Add review error:", error);

    return res.status(500).json({
      message: "Something Went Wrong, Please Contact Support",
    });
  }
};
