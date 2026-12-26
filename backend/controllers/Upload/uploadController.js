import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import multer from "multer";
import { v2 as cloudinary } from "cloudinary";
import { reportSecurityIncident } from "../../utils/securityAlertHelper.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const UPLOADS_DIR = path.resolve(__dirname, "../../uploads");

if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

function isCloudinaryConfigured() {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME?.trim() &&
      process.env.CLOUDINARY_API_KEY?.trim() &&
      process.env.CLOUDINARY_API_SECRET?.trim(),
  );
}

function configureCloudinary() {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME.trim(),
    api_key: process.env.CLOUDINARY_API_KEY.trim(),
    api_secret: process.env.CLOUDINARY_API_SECRET.trim(),
    secure: true,
  });
}

const ALLOWED_MIMES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "application/pdf",
]);

export const uploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIMES.has(file.mimetype)) {
      cb(
        new Error(
          "Only JPG, PNG, WebP images and PDF documents (max 5MB) are allowed",
        ),
      );
      return;
    }
    cb(null, true);
  },
});

function buildSafeFilename(originalname) {
  const ext = path.extname(originalname || "").toLowerCase();
  const safeBase = path
    .basename(originalname || "file", ext)
    .replace(/[^a-zA-Z0-9_-]/g, "_")
    .slice(0, 40);
  return `${Date.now()}-${Math.round(Math.random() * 1e6)}-${safeBase}${ext}`;
}

function buildLocalFileUrl(req, filename) {
  const forwardedProto = req.headers["x-forwarded-proto"];
  const protocol = forwardedProto
    ? String(forwardedProto).split(",")[0]
    : req.protocol;
  return `${protocol}://${req.get("host")}/uploads/${filename}`;
}

function uploadBufferToCloudinary(file) {
  configureCloudinary();
  const isPdf = file.mimetype === "application/pdf";

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: process.env.CLOUDINARY_FOLDER?.trim() || "kissan-markaz",
        resource_type: isPdf ? "raw" : "image",
        public_id: path.parse(buildSafeFilename(file.originalname)).name,
      },
      (err, result) => {
        if (err) return reject(err);
        return resolve({
          url: result.secure_url,
          filename: result.public_id,
          mimetype: file.mimetype,
          storage: "cloudinary",
        });
      },
    );
    stream.end(file.buffer);
  });
}

async function persistUploadedFile(file, req) {
  if (isCloudinaryConfigured()) {
    return uploadBufferToCloudinary(file);
  }

  const filename = buildSafeFilename(file.originalname);
  const fullPath = path.join(UPLOADS_DIR, filename);
  await fs.promises.writeFile(fullPath, file.buffer);

  return {
    url: buildLocalFileUrl(req, filename),
    filename,
    mimetype: file.mimetype,
    storage: "local",
  };
}

function hasValidMagicBytes(file) {
  const buf = file?.buffer;
  if (!buf || buf.length < 4) return false;
  const mime = file.mimetype;
  if (mime === "image/jpeg" || mime === "image/jpg") {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mime === "image/png") {
    return (
      buf.length >= 8 &&
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47 &&
      buf[4] === 0x0d &&
      buf[5] === 0x0a &&
      buf[6] === 0x1a &&
      buf[7] === 0x0a
    );
  }
  if (mime === "image/webp") {
    return (
      buf.length >= 12 &&
      buf.toString("ascii", 0, 4) === "RIFF" &&
      buf.toString("ascii", 8, 12) === "WEBP"
    );
  }
  if (mime === "application/pdf") {
    return buf.toString("ascii", 0, 5) === "%PDF-";
  }
  return false;
}

export const uploadSingleFile = async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ message: "Please select a file to upload" });
  }

  if (!hasValidMagicBytes(req.file)) {
    reportSecurityIncident({
      req,
      userId: req.user?._id,
      action: "MALICIOUS_UPLOAD_BLOCKED",
      severity: "critical",
      details: `Spoofed file signature blocked: "${req.file.originalname}" (${req.file.mimetype})`,
    }).catch(() => {});
    return res.status(400).json({
      message: "Invalid or corrupted file signature. Only genuine JPG, PNG, WebP, or PDF files are allowed.",
    });
  }

  try {
    const saved = await persistUploadedFile(req.file, req);
    return res.status(201).json({
      message: "File uploaded successfully",
      url: saved.url,
      filename: saved.filename,
      mimetype: saved.mimetype,
      storage: saved.storage,
    });
  } catch (error) {
    console.error("Single file upload error:", error);
    return res.status(500).json({
      message: "Could not upload file. Please try again.",
    });
  }
};

export const uploadMultipleFiles = async (req, res) => {
  if (!req.files || req.files.length === 0) {
    return res
      .status(400)
      .json({ message: "Please select at least one file to upload" });
  }

  const invalidFile = req.files.find((file) => !hasValidMagicBytes(file));
  if (invalidFile) {
    reportSecurityIncident({
      req,
      userId: req.user?._id,
      action: "MALICIOUS_UPLOAD_BLOCKED",
      severity: "critical",
      details: `Spoofed file signature blocked in batch upload: "${invalidFile.originalname}" (${invalidFile.mimetype})`,
    }).catch(() => {});
    return res.status(400).json({
      message: "One or more files failed file-signature verification. Only genuine JPG, PNG, WebP, or PDF files are allowed.",
    });
  }

  try {
    const files = await Promise.all(
      req.files.map((file) => persistUploadedFile(file, req)),
    );
    return res.status(201).json({
      message: "Files uploaded successfully",
      urls: files.map((f) => f.url),
      files,
    });
  } catch (error) {
    console.error("Multiple file upload error:", error);
    return res.status(500).json({
      message: "Could not upload files. Please try again.",
    });
  }
};
