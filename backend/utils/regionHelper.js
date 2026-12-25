export const DG_KHAN_DIVISION_DISTRICTS = [
  "dera ghazi khan",
  "dg khan",
  "taunsa",
  "taunsa sharif",
  "kot chutta",
  "kot chutta (dg khan)",
  "muzaffargarh",
  "kot addu",
  "layyah",
  "rajanpur",
  "jampur",
];

// Approximate geographic bounds covering Dera Ghazi Khan Division (Rajanpur south to Layyah/Taunsa north)
const DGK_BOUNDS = {
  minLat: 28.3,
  maxLat: 31.7,
  minLng: 69.5,
  maxLng: 71.75,
};

const LOCKED_OUTSIDE_CITIES = [
  "lahore",
  "multan",
  "faisalabad",
  "karachi",
  "islamabad",
  "rawalpindi",
  "peshawar",
  "quetta",
  "bahawalpur",
  "rahim yar khan",
  "sahiwal",
  "okara",
  "sargodha",
  "gujranwala",
  "hyderabad",
  "sukkur",
  "dera ismail khan",
  "sialkot",
  "vehari",
  "khanewal",
  "bahawalnagar",
  "sheikhupura",
  "mardan",
  "swat",
  "gilgit",
  "muzaffarabad",
];

export const DGK_ONLY_MESSAGE =
  "Service is currently live only in Dera Ghazi Khan Division (Dera Ghazi Khan, Taunsa, Muzaffargarh, Kot Addu, Layyah, Rajanpur). Other districts are locked and coming soon.";

export function isAllowedDgKhanDistrict(districtName) {
  if (!districtName) return true;
  const normalized = String(districtName).trim().toLowerCase();
  if (!normalized) return true;
  return DG_KHAN_DIVISION_DISTRICTS.some(
    (allowed) => normalized === allowed || normalized.includes(allowed),
  );
}

export function hasOutsideLockedCity(text) {
  if (!text) return false;
  const normalized = String(text).trim().toLowerCase();
  return LOCKED_OUTSIDE_CITIES.some((city) =>
    new RegExp(`\\b${city}\\b`, "i").test(normalized),
  );
}

export function validateDgKhanDivision({
  province,
  district,
  location,
  locationGeo,
  serviceArea,
} = {}) {
  if (province && String(province).trim().toLowerCase() !== "punjab") {
    return { valid: false, message: DGK_ONLY_MESSAGE };
  }

  if (district && !isAllowedDgKhanDistrict(district)) {
    return { valid: false, message: DGK_ONLY_MESSAGE };
  }

  if (location && hasOutsideLockedCity(location)) {
    return { valid: false, message: DGK_ONLY_MESSAGE };
  }

  if (serviceArea && hasOutsideLockedCity(serviceArea)) {
    return { valid: false, message: DGK_ONLY_MESSAGE };
  }

  const coords = locationGeo?.coordinates;
  if (Array.isArray(coords) && coords.length === 2) {
    const [lng, lat] = coords.map(Number);
    if (
      !Number.isNaN(lat) &&
      !Number.isNaN(lng) &&
      (lat < DGK_BOUNDS.minLat ||
        lat > DGK_BOUNDS.maxLat ||
        lng < DGK_BOUNDS.minLng ||
        lng > DGK_BOUNDS.maxLng)
    ) {
      return {
        valid: false,
        message:
          "GPS coordinates fall outside Dera Ghazi Khan Division. Other regions are coming soon.",
      };
    }
  }

  return { valid: true };
}
