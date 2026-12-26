import mongoose from "mongoose";
import Equipment from "../../models/Equipment.js";
import Review from "../../models/Review.js";
import { findConflictingEquipmentIds } from "../../utils/bookingHelper.js";
import { haversineDistanceKm } from "../../utils/geoHelper.js";
import { escapeRegex } from "../../utils/regexHelper.js";

async function attachReviewSummaries(items) {
  if (!items || items.length === 0) return [];
  const ids = items.map((i) => i._id);
  const stats = await Review.aggregate([
    { $match: { equipment: { $in: ids } } },
    {
      $group: {
        _id: "$equipment",
        ratingAverage: { $avg: "$rating" },
        reviewCount: { $sum: 1 },
      },
    },
  ]);

  const byId = new Map(
    stats.map((s) => [
      String(s._id),
      {
        ratingAverage: Number((s.ratingAverage || 0).toFixed(1)),
        reviewCount: s.reviewCount || 0,
      },
    ]),
  );

  return items.map((item) => {
    const plain = typeof item.toObject === "function" ? item.toObject() : { ...item };
    const summary = byId.get(String(plain._id)) || { ratingAverage: 0, reviewCount: 0 };
    return { ...plain, ...summary };
  });
}

export const getEquipment = async (req, res) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.max(1, Math.min(24, Number(req.query.limit) || 12));
    const skip = (page - 1) * limit;

    // Hide pending/rejected/maintenance/inactive machines from public marketplace search
    const filter = {
      verificationStatus: "approved",
      status: "available",
    };

    if (req.query.category && req.query.category !== "all") {
      filter.category = req.query.category;
    }

    if (req.query.province && req.query.province !== "all") {
      filter.province = { $regex: escapeRegex(req.query.province.trim()), $options: "i" };
    }

    if (req.query.district && req.query.district !== "all") {
      const dist = escapeRegex(req.query.district.trim());
      filter.$and = filter.$and || [];
      filter.$and.push({
        $or: [
          { district: { $regex: dist, $options: "i" } },
          { location: { $regex: dist, $options: "i" } },
        ],
      });
    }

    if (req.query.location) {
      const loc = escapeRegex(req.query.location.trim());
      filter.$and = filter.$and || [];
      filter.$and.push({
        $or: [
          { location: { $regex: loc, $options: "i" } },
          { district: { $regex: loc, $options: "i" } },
          { tehsil: { $regex: loc, $options: "i" } },
          { province: { $regex: loc, $options: "i" } },
        ],
      });
    }

    if (req.query.search) {
      const keyword = escapeRegex(req.query.search.trim());
      filter.$and = filter.$and || [];
      filter.$and.push({
        $or: [
          { equipmentCode: { $regex: keyword, $options: "i" } },
          { name: { $regex: keyword, $options: "i" } },
          { brand: { $regex: keyword, $options: "i" } },
          { model: { $regex: keyword, $options: "i" } },
          { description: { $regex: keyword, $options: "i" } },
          { compatibleCrops: { $regex: keyword, $options: "i" } },
        ],
      });
    }

    if (req.query.maxPrice) {
      const maxPrice = Number(req.query.maxPrice);
      if (!Number.isNaN(maxPrice) && maxPrice > 0) {
        filter.$and = filter.$and || [];
        filter.$and.push({
          $or: [
            { pricePerDay: { $lte: maxPrice } },
            { pricePerHour: { $lte: maxPrice } },
            { pricePerAcre: { $lte: maxPrice } },
          ],
        });
      }
    }

    if (req.query.startDate && req.query.endDate) {
      const start = new Date(req.query.startDate);
      const end = new Date(req.query.endDate);
      if (
        Number.isNaN(start.getTime()) ||
        Number.isNaN(end.getTime()) ||
        end <= start
      ) {
        return res.status(400).json({
          message: "Please provide a valid date range",
        });
      }
      const conflictingIds = await findConflictingEquipmentIds(start, end);
      if (conflictingIds.length > 0) {
        filter._id = { $nin: conflictingIds };
      }
    }

    const userLat = req.query.lat ? Number(req.query.lat) : null;
    const userLng = req.query.lng ? Number(req.query.lng) : null;
    const radiusKm = req.query.radiusKm ? Number(req.query.radiusKm) : null;
    const hasUserCoords =
      userLat !== null &&
      userLng !== null &&
      !Number.isNaN(userLat) &&
      !Number.isNaN(userLng);

    let sortOption = { createdAt: -1 };
    if (req.query.sort === "price_asc") {
      sortOption = { pricePerDay: 1, pricePerHour: 1 };
    } else if (req.query.sort === "price_desc") {
      sortOption = { pricePerDay: -1, pricePerHour: -1 };
    }

    if (hasUserCoords) {
      const allMatched = await Equipment.find(filter)
        .populate("owner", "name isVerified")
        .sort(sortOption)
        .lean();

      let enriched = allMatched.map((item) => {
        const coords = item.locationGeo?.coordinates;
        if (Array.isArray(coords) && coords.length === 2) {
          return {
            ...item,
            distanceKm: haversineDistanceKm(userLat, userLng, coords[1], coords[0]),
          };
        }
        return { ...item, distanceKm: null };
      });

      if (radiusKm && radiusKm > 0) {
        enriched = enriched.filter(
          (item) => item.distanceKm !== null && item.distanceKm <= radiusKm,
        );
      }

      if (req.query.sort === "nearest") {
        enriched.sort(
          (a, b) => (a.distanceKm ?? 99999) - (b.distanceKm ?? 99999),
        );
      }

      const total = enriched.length;
      const paged = await attachReviewSummaries(enriched.slice(skip, skip + limit));

      return res.status(200).json({
        equipment: paged,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit),
        },
      });
    }

    const total = await Equipment.countDocuments(filter);
    const rawEquipment = await Equipment.find(filter)
      .select("-ownershipDocument")
      .populate("owner", "name isVerified userCode")
      .skip(skip)
      .limit(limit)
      .sort(sortOption)
      .lean();
    const equipment = await attachReviewSummaries(rawEquipment);

    return res.status(200).json({
      equipment,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("Get equipment error:", error);

    return res.status(500).json({
      message: "Something Went Wrong, Please Contact Support",
    });
  }
};

export const getMyEquipment = async (req, res) => {
  try {
    const equipment = await Equipment.find({ owner: req.user._id }).sort({
      createdAt: -1,
    });

    return res.status(200).json({ equipment });
  } catch (error) {
    console.error("Get my equipment error:", error);

    return res.status(500).json({
      message: "Something Went Wrong, Please Contact Support",
    });
  }
};

export const getEquipmentById = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({
        message: "Equipment not found",
      });
    }

    const equipment = await Equipment.findById(req.params.id)
      .select("-ownershipDocument")
      .populate(
        "owner",
        "userCode name province district tehsil isVerified ownerBusinessDetails.businessName",
      );

    if (!equipment) {
      return res.status(404).json({
        message: "Equipment not found",
      });
    }

    const reviews = await Review.find({ equipment: equipment._id })
      .populate("reviewer", "name")
      .sort({ createdAt: -1 });

    const ratingAverage =
      reviews.length > 0
        ? Number(
            (
              reviews.reduce((sum, item) => sum + item.rating, 0) /
              reviews.length
            ).toFixed(1),
          )
        : 0;

    return res.status(200).json({
      equipment,
      reviews,
      ratingAverage,
    });
  } catch (error) {
    console.error("Get equipment details error:", error);

    return res.status(500).json({
      message: "Something Went Wrong, Please Contact Support",
    });
  }
};
