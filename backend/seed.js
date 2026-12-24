import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import { fileURLToPath } from "node:url";

dotenv.config({ path: fileURLToPath(new URL("./.env", import.meta.url)) });

import connectDB from "./config/db.js";
import User from "./models/User.js";
import Equipment from "./models/Equipment.js";
import Operator from "./models/Operator.js";
import Booking from "./models/Booking.js";
import Payment from "./models/Payment.js";
import Review from "./models/Review.js";
import MaintenanceRecord from "./models/MaintenanceRecord.js";
import Notification from "./models/Notification.js";

const seedData = async () => {
  await connectDB();

  // Remove old pilot city records if present so Dera Ghazi Khan is clean
  await Equipment.deleteMany({
    location: { $regex: /Sahiwal|Okara|Pakpattan/i },
  });

  const passwordHash = await bcrypt.hash("123456", 10);

  const admin = await User.findOneAndUpdate(
    { email: "admin@kissanmarkaz.pk" },
    {
      name: "Kissan Markaz Admin",
      email: "admin@kissanmarkaz.pk",
      password: passwordHash,
      phone: "0300-0000001",
      role: "admin",
      province: "Punjab",
      district: "Dera Ghazi Khan",
      tehsil: "Dera Ghazi Khan City",
      address: "Model Town, Dera Ghazi Khan",
      location: { type: "Point", coordinates: [70.6455, 30.0489] },
      isVerified: true,
      accountStatus: "active",
    },
    { upsert: true, returnDocument: "after" },
  );

  const owner = await User.findOneAndUpdate(
    { email: "owner@kissanmarkaz.pk" },
    {
      name: "Ghazi Agro Machinery Hub",
      email: "owner@kissanmarkaz.pk",
      password: passwordHash,
      phone: "0300-1234567",
      whatsappNumber: "0300-1234567",
      fatherOrBusinessName: "Ghazi Agro Enterprises",
      cnicNumber: "32102-4455667-1",
      role: "owner",
      province: "Punjab",
      district: "Dera Ghazi Khan",
      tehsil: "Kot Chutta",
      address: "Indus Highway, Kot Chutta, Dera Ghazi Khan",
      location: { type: "Point", coordinates: [70.6497, 29.8889] },
      ownerBusinessDetails: {
        businessName: "Ghazi Agro Machinery Hub",
        yearsInBusiness: 9,
        deliveryAvailable: true,
        deliveryRatePerKm: 120,
      },
      kycStatus: "approved",
      kycReviewNote: "Verified hub in Kot Chutta",
      isVerified: true,
      accountStatus: "active",
    },
    { upsert: true, returnDocument: "after" },
  );

  const farmer = await User.findOneAndUpdate(
    { email: "farmer@kissanmarkaz.pk" },
    {
      name: "Sardar Bilal Leghari",
      email: "farmer@kissanmarkaz.pk",
      password: passwordHash,
      phone: "0301-7654321",
      whatsappNumber: "0301-7654321",
      fatherOrBusinessName: "S/O Sardar Karim Leghari",
      cnicNumber: "32102-8877665-3",
      role: "farmer",
      province: "Punjab",
      district: "Dera Ghazi Khan",
      tehsil: "Choti Zareen",
      address: "Mouza Choti Zareen, Dera Ghazi Khan",
      location: { type: "Point", coordinates: [70.5025, 29.8394] },
      farmDetails: {
        farmName: "Leghari Agricultural Farm",
        totalAcres: 45,
        primaryCrops: "Wheat, Cotton, Sugarcane",
        irrigationType: "Canal + Tubewell",
      },
      kycStatus: "pending",
      kycSubmittedAt: new Date(),
      isVerified: true,
      accountStatus: "active",
    },
    { upsert: true, returnDocument: "after" },
  );

  const operatorUser = await User.findOneAndUpdate(
    { email: "operator@kissanmarkaz.pk" },
    {
      name: "Tariq Mehmood",
      email: "operator@kissanmarkaz.pk",
      password: passwordHash,
      phone: "0302-9876543",
      role: "operator",
      province: "Punjab",
      district: "Dera Ghazi Khan",
      tehsil: "Taunsa Sharif",
      address: "Taunsa Sharif Road, Dera Ghazi Khan",
      location: { type: "Point", coordinates: [70.6508, 30.7036] },
      isVerified: true,
      accountStatus: "active",
    },
    { upsert: true, returnDocument: "after" },
  );

  const operatorProfile = await Operator.findOneAndUpdate(
    { user: operatorUser._id },
    {
      user: operatorUser._id,
      skills: ["Tractor Driving", "Laser Land Leveling", "Wheat Harvesting"],
      machineryTypes: ["tractor", "harvester", "seeder"],
      experienceYears: 7,
      cnicNumber: "32103-5544332-9",
      licenseNumber: "DGK-LTV-78412",
      emergencyContact: "0300-5544332",
      bio: "7 years operating Massey Ferguson tractors and combine harvesters across DG Khan division.",
      languages: ["Urdu", "Saraiki", "Punjabi"],
      pricePerHour: 400,
      pricePerDay: 2500,
      pricePerAcre: 300,
      serviceArea: "Dera Ghazi Khan, Kot Chutta, Taunsa Sharif, Jampur",
      isAvailable: true,
      verificationStatus: "approved",
    },
    { upsert: true, returnDocument: "after" },
  );

  const equipmentCatalog = [
    {
      owner: owner._id,
      name: "Massey Ferguson 275 Tractor (75 HP)",
      category: "tractor",
      brand: "Massey Ferguson",
      model: "MF 275",
      manufacturingYear: 2023,
      horsepower: "75 HP",
      registrationOrSerialNumber: "DGK-2023-3851",
      conditionNotes: "New rear tires, recently serviced engine, 950 operating hours.",
      compatibleCrops: ["Wheat", "Cotton", "Sugarcane", "Maize"],
      deliveryAvailable: true,
      deliveryFee: 1500,
      description:
        "Heavy-duty 75 HP tractor ideal for deep plowing, rotavator, and trolley haulage in Dera Ghazi Khan and Kot Chutta.",
      pricePerHour: 1800,
      pricePerDay: 9500,
      pricePerAcre: 2200,
      operatorIncluded: true,
      fuelIncluded: false,
      province: "Punjab",
      district: "Dera Ghazi Khan",
      tehsil: "Kot Chutta",
      location: "Kot Chutta, Dera Ghazi Khan",
      locationGeo: { type: "Point", coordinates: [70.6497, 29.8889] },
      images: [
        "https://images.unsplash.com/photo-1621884615781-6efdf78611dc?auto=format&fit=crop&w=900&q=80",
      ],
      status: "available",
      verificationStatus: "approved",
    },
    {
      owner: owner._id,
      name: "CAT Combine Wheat Harvester",
      category: "harvester",
      brand: "Caterpillar",
      model: "Lexion 480",
      manufacturingYear: 2022,
      horsepower: "130 HP",
      capacity: "12 acres/day",
      description:
        "Clean grain separation combine harvester ready for wheat and rice harvesting across Dera Ghazi Khan division.",
      pricePerHour: 5500,
      pricePerDay: 32000,
      pricePerAcre: 4500,
      operatorIncluded: true,
      fuelIncluded: true,
      province: "Punjab",
      district: "Dera Ghazi Khan",
      tehsil: "Dera Ghazi Khan City",
      location: "Dera Ghazi Khan City",
      locationGeo: { type: "Point", coordinates: [70.6455, 30.0489] },
      images: [
        "https://images.unsplash.com/photo-1533241242276-46a506b40d66?auto=format&fit=crop&w=900&q=80",
      ],
      status: "available",
      verificationStatus: "approved",
    },
    {
      owner: owner._id,
      name: "Precision Multi-Crop Seed Drill",
      category: "seeder",
      brand: "Great Plains",
      model: "SD-11",
      manufacturingYear: 2024,
      capacity: "11-Row",
      description:
        "Accurate row spacing seed and fertilizer drill suitable for wheat, maize, and cotton sowing in Taunsa Sharif.",
      pricePerHour: 1200,
      pricePerDay: 6000,
      pricePerAcre: 1400,
      operatorIncluded: false,
      fuelIncluded: false,
      province: "Punjab",
      district: "Taunsa Sharif",
      tehsil: "Taunsa Sharif",
      location: "Taunsa Sharif, Dera Ghazi Khan",
      locationGeo: { type: "Point", coordinates: [70.6508, 30.7036] },
      images: [
        "https://images.unsplash.com/photo-1500937386664-56d1dfef3854?auto=format&fit=crop&w=900&q=80",
      ],
      status: "available",
      verificationStatus: "approved",
    },
    {
      owner: owner._id,
      name: "Boom Field Crop Sprayer (600L)",
      category: "sprayer",
      brand: "PakAgro",
      model: "BS-600",
      manufacturingYear: 2023,
      capacity: "600 Liters",
      description:
        "Tractor-mounted boom sprayer for uniform pesticide and liquid fertilizer application across DG Khan cotton & wheat fields.",
      pricePerHour: 1000,
      pricePerDay: 5000,
      pricePerAcre: 900,
      operatorIncluded: false,
      fuelIncluded: false,
      province: "Punjab",
      district: "Dera Ghazi Khan",
      tehsil: "Sakhi Sarwar",
      location: "Sakhi Sarwar Road, Dera Ghazi Khan",
      locationGeo: { type: "Point", coordinates: [70.3136, 29.9854] },
      images: [
        "https://images.unsplash.com/photo-1794418096344-5d88c4d3c9e6?auto=format&fit=crop&w=900&q=80",
      ],
      status: "available",
      verificationStatus: "approved",
    },
    {
      owner: owner._id,
      name: "High-Flow Diesel Irrigation Water Pump",
      category: "water_pump",
      brand: "Kissan Power",
      model: "WP-40",
      manufacturingYear: 2024,
      horsepower: "12 HP",
      capacity: "4-inch delivery",
      description:
        "Portable borewell and canal-side diesel irrigation pump set for rapid field watering near Jampur and Rajanpur.",
      pricePerHour: 700,
      pricePerDay: 3500,
      operatorIncluded: false,
      fuelIncluded: false,
      province: "Punjab",
      district: "Jampur",
      tehsil: "Jampur",
      location: "Jampur, South Punjab",
      locationGeo: { type: "Point", coordinates: [70.5949, 29.6423] },
      images: [
        "https://images.unsplash.com/photo-1743742566156-f1745850281a?auto=format&fit=crop&w=900&q=80",
      ],
      status: "available",
      verificationStatus: "approved",
    },
    {
      owner: owner._id,
      name: "Heavy Disc Moldboard Plow",
      category: "plow",
      brand: "Al-Ghazi",
      model: "MB-3",
      manufacturingYear: 2023,
      capacity: "3-Furrow",
      description:
        "Deep tillage plow attachment for breaking hardpan soil before wheat and sugarcane planting in Choti Zareen.",
      pricePerHour: 1100,
      pricePerDay: 5200,
      pricePerAcre: 1300,
      operatorIncluded: false,
      fuelIncluded: false,
      province: "Punjab",
      district: "Dera Ghazi Khan",
      tehsil: "Choti Zareen",
      location: "Choti Zareen, Dera Ghazi Khan",
      locationGeo: { type: "Point", coordinates: [70.5025, 29.8394] },
      images: [
        "https://images.unsplash.com/photo-1721594489120-880ba23d61dd?auto=format&fit=crop&w=900&q=80",
      ],
      status: "available",
      verificationStatus: "approved",
    },
    {
      owner: owner._id,
      name: "Massey Ferguson 135 Utility Tractor",
      category: "tractor",
      brand: "Massey Ferguson",
      model: "MF 135",
      manufacturingYear: 2021,
      horsepower: "45 HP",
      description:
        "Compact utility tractor awaiting admin verification — useful for testing Admin Moderation.",
      pricePerHour: 1300,
      pricePerDay: 6800,
      operatorIncluded: false,
      fuelIncluded: false,
      province: "Punjab",
      district: "Multan",
      tehsil: "Multan Saddar",
      location: "Multan Road Hub",
      locationGeo: { type: "Point", coordinates: [71.5249, 30.1575] },
      images: [
        "https://images.unsplash.com/photo-1527847263472-aa5338d178b8?auto=format&fit=crop&w=900&q=80",
      ],
      status: "available",
      verificationStatus: "pending",
    },
  ];

  const savedEquipment = [];
  for (const item of equipmentCatalog) {
    const doc = await Equipment.findOneAndUpdate(
      { name: item.name, owner: owner._id },
      item,
      { upsert: true, returnDocument: "after" },
    );
    savedEquipment.push(doc);
  }

  const tractor = savedEquipment[0];
  const harvester = savedEquipment[1];
  const seeder = savedEquipment[2];

  const completedBooking = await Booking.findOneAndUpdate(
    { bookingNumber: "KM-DGK-1001" },
    {
      bookingNumber: "KM-DGK-1001",
      farmer: farmer._id,
      owner: owner._id,
      equipment: tractor._id,
      startDate: new Date("2026-11-10"),
      endDate: new Date("2026-11-12"),
      rentalUnit: "day",
      quantity: 2,
      fieldLocation: "Mouza Choti Zareen, Dera Ghazi Khan",
      operatorIncluded: true,
      fuelIncluded: false,
      priceBreakdown: {
        rental: 19000,
        operator: 0,
        platformFee: 950,
        total: 19950,
      },
      totalPrice: 19950,
      status: "completed",
      paymentStatus: "paid",
      completedAt: new Date("2026-11-12"),
      statusHistory: [
        { status: "pending", changedBy: farmer._id, reason: "Booking requested" },
        { status: "accepted", changedBy: owner._id, reason: "Confirmed by owner" },
        { status: "in_progress", changedBy: owner._id, reason: "Work started" },
        { status: "completed", changedBy: farmer._id, reason: "Job finished" },
      ],
    },
    { upsert: true, returnDocument: "after" },
  );

  await Payment.findOneAndUpdate(
    { booking: completedBooking._id },
    {
      booking: completedBooking._id,
      payer: farmer._id,
      payee: owner._id,
      amount: 19950,
      currency: "PKR",
      method: "cash",
      transactionId: "CASH-DGK-1001",
      status: "completed",
      paidAt: new Date("2026-11-12"),
    },
    { upsert: true, returnDocument: "after" },
  );

  await Review.findOneAndUpdate(
    { booking: completedBooking._id },
    {
      booking: completedBooking._id,
      equipment: tractor._id,
      reviewer: farmer._id,
      reviewee: owner._id,
      rating: 5,
      comment:
        "Strong tractor, arrived on time in Choti Zareen and finished 10 acres smoothly.",
    },
    { upsert: true, returnDocument: "after" },
  );

  const existingMaint = await MaintenanceRecord.countDocuments({
    equipment: tractor._id,
  });
  if (existingMaint === 0) {
    await MaintenanceRecord.create({
      equipment: tractor._id,
      description: "Engine oil, hydraulic filter, and tire pressure inspection",
      maintenanceDate: new Date("2026-11-01"),
      cost: 6500,
      performedBy: owner._id,
      nextMaintenanceDate: new Date("2027-02-01"),
    });
  }

  await Booking.findOneAndUpdate(
    { bookingNumber: "KM-DGK-1002" },
    {
      bookingNumber: "KM-DGK-1002",
      farmer: farmer._id,
      owner: owner._id,
      equipment: seeder._id,
      operator: operatorProfile._id,
      startDate: new Date("2026-12-28"),
      endDate: new Date("2026-12-30"),
      rentalUnit: "day",
      quantity: 2,
      fieldLocation: "Indus Highway Farm, Taunsa Sharif",
      operatorIncluded: true,
      fuelIncluded: false,
      priceBreakdown: {
        rental: 12000,
        operator: 5000,
        platformFee: 850,
        total: 17850,
      },
      totalPrice: 17850,
      status: "pending",
      paymentStatus: "unpaid",
      statusHistory: [
        { status: "pending", changedBy: farmer._id, reason: "Booking requested" },
      ],
    },
    { upsert: true, returnDocument: "after" },
  );

  await Booking.findOneAndUpdate(
    { bookingNumber: "KM-DGK-1003" },
    {
      bookingNumber: "KM-DGK-1003",
      farmer: farmer._id,
      owner: owner._id,
      equipment: harvester._id,
      startDate: new Date("2027-01-05"),
      endDate: new Date("2027-01-06"),
      rentalUnit: "day",
      quantity: 1,
      fieldLocation: "Kot Chutta Bypass, Dera Ghazi Khan",
      operatorIncluded: true,
      fuelIncluded: true,
      priceBreakdown: {
        rental: 32000,
        operator: 0,
        platformFee: 1600,
        total: 33600,
      },
      totalPrice: 33600,
      status: "accepted",
      paymentStatus: "unpaid",
      statusHistory: [
        { status: "pending", changedBy: farmer._id, reason: "Booking requested" },
        { status: "accepted", changedBy: owner._id, reason: "Confirmed by owner" },
      ],
    },
    { upsert: true, returnDocument: "after" },
  );

  // Clean up old demo bookings if they exist
  await Booking.deleteMany({
    bookingNumber: { $in: ["KM-DEMO-1001", "KM-DEMO-1002", "KM-DEMO-1003"] },
  });

  await Notification.deleteMany({
    message: { $regex: /KM-DEMO/i },
  });

  const notifCount = await Notification.countDocuments({ user: owner._id });
  if (notifCount === 0) {
    await Notification.insertMany([
      {
        user: owner._id,
        title: "New Booking Request",
        message:
          "Booking KM-DGK-1002 requested for Precision Multi-Crop Seed Drill in Taunsa Sharif.",
        type: "booking",
      },
      {
        user: farmer._id,
        title: "Booking accepted",
        message:
          "Booking KM-DGK-1003 for CAT Combine Wheat Harvester in Dera Ghazi Khan is accepted.",
        type: "booking",
      },
    ]);
  }

  console.log("Seed complete for Dera Ghazi Khan Launch Hub & National listings!");
  console.log("Demo accounts (password for all: 123456):");
  console.log("  Admin   :", admin.email);
  console.log("  Owner   :", owner.email);
  console.log("  Farmer  :", farmer.email);
  console.log("  Operator:", operatorUser.email);
  process.exit(0);
};

seedData().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
