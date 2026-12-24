import Review from "../../models/Review.js";

export const getReview = async (req, res) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.max(1, Math.min(50, Number(req.query.limit) || 10));
    const skip = (page - 1) * limit;

    const filter = {};
    if (req.params.equipmentId) {
      filter.equipment = req.params.equipmentId;
    }

    const totalReviews = await Review.countDocuments(filter);
    const reviews = await Review.find(filter)
      .populate("reviewer", "name")
      .populate("equipment", "name category")
      .skip(skip)
      .limit(limit)
      .sort({ createdAt: -1 });

    const totalPages = Math.ceil(totalReviews / limit);

    return res.status(200).json({
      current_page: page,
      total_pages: totalPages,
      total_reviews: totalReviews,
      limit,
      reviews,
    });
  } catch (error) {
    console.error("Get reviews error:", error);

    return res.status(500).json({
      message: "Something Went Wrong, Please Contact Support",
    });
  }
};
