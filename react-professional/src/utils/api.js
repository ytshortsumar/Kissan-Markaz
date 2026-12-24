export const API_BASE_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5001"
).replace(/\/$/, "");

export async function apiRequest(path, options = {}) {
  const { method = "GET", body, token } = options;
  const authToken = token || localStorage.getItem("km_token");

  const headers = {};
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(result.message || "Request failed. Please try again.");
  }

  return result;
}

export async function uploadFile(file) {
  const authToken = localStorage.getItem("km_token");
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch(`${API_BASE_URL}/api/upload`, {
    method: "POST",
    headers: authToken ? { Authorization: `Bearer ${authToken}` } : {},
    body: formData,
  });

  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(result.message || "File upload failed");
  }
  return result.url;
}

export async function uploadMultipleFiles(files) {
  const authToken = localStorage.getItem("km_token");
  const formData = new FormData();
  Array.from(files).forEach((f) => formData.append("files", f));

  const response = await fetch(`${API_BASE_URL}/api/upload/multiple`, {
    method: "POST",
    headers: authToken ? { Authorization: `Bearer ${authToken}` } : {},
    body: formData,
  });

  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(result.message || "Files upload failed");
  }
  return result.urls || [];
}

export const CATEGORY_LABELS = {
  tractor: "Tractor",
  harvester: "Harvester",
  seeder: "Seeder",
  sprayer: "Sprayer",
  water_pump: "Water Pump",
  plow: "Plow",
  other: "Other",
};

export function formatPKR(amount) {
  if (amount === undefined || amount === null || Number.isNaN(Number(amount))) {
    return "—";
  }
  return `PKR ${Number(amount).toLocaleString("en-PK")}`;
}

export function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-PK", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function normalizePakistanPhone(phone) {
  if (!phone) return "";
  const digits = String(phone).replace(/[^\d+]/g, "");
  if (!digits) return "";
  if (digits.startsWith("+")) return digits.slice(1);
  if (digits.startsWith("00")) return digits.slice(2);
  if (digits.startsWith("0")) return `92${digits.slice(1)}`;
  if (digits.startsWith("3") && digits.length === 10) return `92${digits}`;
  return digits;
}

export function formatTelUrl(phone) {
  const digits = String(phone || "").replace(/[^\d+]/g, "");
  return digits ? `tel:${digits}` : "";
}

export function formatWhatsAppUrl(phone, text = "") {
  const intl = normalizePakistanPhone(phone);
  if (!intl) return "";
  const q = text ? `?text=${encodeURIComponent(text)}` : "";
  return `https://wa.me/${intl}${q}`;
}
