import Review from "../../models/Review.js";

export const getReview = async (req, res) => {
  try {
    const page = req.query.page || 1;
    const limit = req.query.limit || 2;

    let skip = (page - 1) * limit;

    let Totalreviews = await Review.countDocuments();
    let review = await Review.find()
      .skip(skip)
      .limit(limit)
      .sort({ createdAt: -1 });

    let totalpages = Math.ceil(Totalreviews / limit);

    res.json({
      current_page: page,
      total_pages: totalpages,
      total_reviews: Totalreviews,
      limit: limit,
      reviews: review,
    });
  } catch (error) {
    console.error("Get reviews error:", error);

    return res.status(500).json({
      message: "Something Went Wrong, Please Contact Support",
    });
  }
};
