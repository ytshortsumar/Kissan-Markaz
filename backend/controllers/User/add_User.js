import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../../models/User.js";
import { validateDgKhanDivision } from "../../utils/regionHelper.js";
import { createUserNotification } from "../../utils/notifyHelper.js";

export const signupUser = async (req, res) => {
  try {
    const name = req.body.name?.trim();
    const email = req.body.email?.trim().toLowerCase();
    const password = req.body.password;
    const phone = req.body.phone?.trim();
    const role = req.body.role || "farmer";
    const province = req.body.province?.trim() || "Punjab";
    const district = req.body.district?.trim() || "Dera Ghazi Khan";
    const tehsil = req.body.tehsil?.trim();
    const address = req.body.address?.trim();
    const location = req.body.location;

    if (!name || !email || !password) {
      return res.status(400).json({
        message: "Name, email, and password are required",
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        message: "Password must be at least 6 characters",
      });
    }

    if (!["farmer", "owner", "operator"].includes(role)) {
      return res.status(400).json({
        message: "Invalid role",
      });
    }

    const regionCheck = validateDgKhanDivision({
      province,
      district,
      location: address,
      locationGeo: location,
    });
    if (!regionCheck.valid) {
      return res.status(400).json({ message: regionCheck.message });
    }

    const userExist = await User.findOne({ email });
    if (userExist) {
      return res.status(409).json({
        message: "User already exists",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const userCreated = await User.create({
      name,
      email,
      password: hashedPassword,
      phone,
      role,
      province,
      district,
      tehsil,
      address,
      location,
      isVerified: false,
    });

    const token = jwt.sign(
      { id: userCreated._id, role: userCreated.role },
      process.env.JWT_SECRET_KEY,
      { expiresIn: "12h" },
    );

    await createUserNotification({
      userId: userCreated._id,
      title: "Welcome to Kissan Markaz",
      message: `Your ${userCreated.role} account (${userCreated.userCode || ""}) has been created for ${userCreated.district || "Dera Ghazi Khan"}. Complete your KYC verification from your Dashboard.`,
      type: "system",
      emailSubject: `Welcome to Kissan Markaz (${userCreated.userCode || userCreated.role})`,
    }).catch(() => {});

    return res.status(201).json({
      message: "User Created Successfully",
      token,
      user: {
        _id: userCreated._id,
        userCode: userCreated.userCode,
        name: userCreated.name,
        email: userCreated.email,
        phone: userCreated.phone,
        role: userCreated.role,
        province: userCreated.province,
        district: userCreated.district,
        tehsil: userCreated.tehsil,
        address: userCreated.address,
        location: userCreated.location,
        isVerified: userCreated.isVerified,
      },
    });
  } catch (error) {
    console.error("Signup error:", error);

    return res.status(500).json({
      message: "Something Went Wrong, Please Contact Support",
    });
  }
};
