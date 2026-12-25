import dotenv from "dotenv";
import { fileURLToPath } from "node:url";

dotenv.config({ path: fileURLToPath(new URL("./.env", import.meta.url)) });

import connectDB from "./config/db.js";
import User from "./models/User.js";

/**
 * Clean admin bootstrap check (no personal emails or demo listings stored in code).
 * Requires ADMIN_EMAIL in backend/.env before running.
 */
const ensureAdminOnly = async () => {
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  if (!adminEmail) {
    console.error("Set ADMIN_EMAIL in backend/.env before running seed.js");
    process.exit(1);
  }

  await connectDB();

  const existing = await User.findOne({ role: "admin" });
  if (existing) {
    console.log(`Admin already active: ${existing.userCode || existing._id}`);
  } else {
    const admin = await User.create({
      userCode: "ADM-100001",
      name: "Kissan Markaz Admin",
      email: adminEmail,
      phone: "0300-0000001",
      role: "admin",
      province: "Punjab",
      district: "Dera Ghazi Khan",
      tehsil: "Dera Ghazi Khan City",
      address: "Dera Ghazi Khan Division",
      location: { type: "Point", coordinates: [70.6455, 30.0489] },
      isVerified: true,
      accountStatus: "active",
    });
    console.log(`Clean admin created: ${admin.userCode}`);
  }

  process.exit(0);
};

ensureAdminOnly().catch((error) => {
  console.error("Admin bootstrap failed:", error);
  process.exit(1);
});
