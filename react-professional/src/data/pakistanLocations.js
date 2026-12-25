export const INITIAL_LAUNCH_AREA = {
  province: "Punjab",
  district: "Dera Ghazi Khan",
  tehsils: [
    "Dera Ghazi Khan City",
    "Kot Chutta",
    "Taunsa Sharif",
    "Koh-e-Suleman (De-Excluded Area)",
    "Sakhi Sarwar",
    "Choti Zareen",
  ],
  coordinates: { lat: 30.0489, lng: 70.6455 },
};

export const DG_KHAN_DIVISION_DISTRICTS = [
  {
    name: "Dera Ghazi Khan",
    lat: 30.0489,
    lng: 70.6455,
    launchHub: true,
    locked: false,
    tehsils: [
      "Dera Ghazi Khan City",
      "Kot Chutta",
      "Koh-e-Suleman (De-Excluded Area)",
      "Sakhi Sarwar",
      "Choti Zareen",
    ],
  },
  {
    name: "Taunsa",
    lat: 30.7036,
    lng: 70.6508,
    launchHub: true,
    locked: false,
    tehsils: ["Taunsa Sharif", "Vehova", "Koh-e-Suleman"],
  },
  {
    name: "Muzaffargarh",
    lat: 30.0703,
    lng: 71.1933,
    launchHub: true,
    locked: false,
    tehsils: ["Muzaffargarh", "Alipur", "Jatoi"],
  },
  {
    name: "Kot Addu",
    lat: 30.4691,
    lng: 70.967,
    launchHub: true,
    locked: false,
    tehsils: ["Kot Addu", "Chowk Sarwar Shaheed"],
  },
  {
    name: "Layyah",
    lat: 30.9613,
    lng: 70.939,
    launchHub: true,
    locked: false,
    tehsils: ["Layyah", "Karor Lal Esan", "Choubara"],
  },
  {
    name: "Rajanpur",
    lat: 29.1044,
    lng: 70.3301,
    launchHub: true,
    locked: false,
    tehsils: ["Rajanpur", "Jampur", "Rojhan", "Fazilpur"],
  },
];

export const PAKISTAN_PROVINCES = {
  Punjab: [
    ...DG_KHAN_DIVISION_DISTRICTS,
    { name: "Multan", lat: 30.1575, lng: 71.5249, locked: true },
    { name: "Bahawalpur", lat: 29.3956, lng: 71.6836, locked: true },
    { name: "Rahim Yar Khan", lat: 28.4212, lng: 70.2989, locked: true },
    { name: "Vehari", lat: 30.0442, lng: 72.3441, locked: true },
    { name: "Khanewal", lat: 30.3017, lng: 71.9321, locked: true },
    { name: "Faisalabad", lat: 31.4504, lng: 73.135, locked: true },
    { name: "Sargodha", lat: 32.074, lng: 72.6861, locked: true },
    { name: "Gujranwala", lat: 32.1877, lng: 74.1945, locked: true },
    { name: "Lahore", lat: 31.5204, lng: 74.3587, locked: true },
    { name: "Sheikhupura", lat: 31.7167, lng: 73.985, locked: true },
    { name: "Bahawalnagar", lat: 29.9987, lng: 73.2536, locked: true },
  ],
  Sindh: [
    { name: "Sukkur", lat: 27.7052, lng: 68.8574, locked: true },
    { name: "Larkana", lat: 27.559, lng: 68.212, locked: true },
    { name: "Hyderabad", lat: 25.396, lng: 68.3578, locked: true },
    { name: "Nawabshah (Shaheed Benazirabad)", lat: 26.2483, lng: 68.4096, locked: true },
    { name: "Mirpurkhas", lat: 25.5276, lng: 69.0159, locked: true },
    { name: "Badin", lat: 24.656, lng: 68.837, locked: true },
    { name: "Thatta", lat: 24.7475, lng: 67.9235, locked: true },
    { name: "Jacobabad", lat: 28.2819, lng: 68.4376, locked: true },
    { name: "Khairpur", lat: 27.5295, lng: 68.7592, locked: true },
  ],
  "Khyber Pakhtunkhwa": [
    { name: "Dera Ismail Khan", lat: 31.8314, lng: 70.9019, locked: true },
    { name: "Peshawar", lat: 34.0151, lng: 71.5249, locked: true },
    { name: "Mardan", lat: 34.1986, lng: 72.0404, locked: true },
    { name: "Swabi", lat: 34.1202, lng: 72.4698, locked: true },
    { name: "Charsadda", lat: 34.1494, lng: 71.7428, locked: true },
    { name: "Swat", lat: 35.2227, lng: 72.4258, locked: true },
    { name: "Bannu", lat: 32.9889, lng: 70.6056, locked: true },
    { name: "Kohat", lat: 33.5869, lng: 71.4414, locked: true },
  ],
  Balochistan: [
    { name: "Nasirabad", lat: 28.3833, lng: 68.0, locked: true },
    { name: "Jafarabad", lat: 28.25, lng: 68.1667, locked: true },
    { name: "Sibi", lat: 29.543, lng: 67.8773, locked: true },
    { name: "Quetta", lat: 30.1798, lng: 66.975, locked: true },
    { name: "Lasbela", lat: 25.87, lng: 66.62, locked: true },
    { name: "Zhob", lat: 31.3417, lng: 69.4486, locked: true },
  ],
  "Islamabad Capital Territory": [
    { name: "Islamabad", lat: 33.6844, lng: 73.0479, locked: true },
  ],
  "Gilgit-Baltistan": [
    { name: "Gilgit", lat: 35.9208, lng: 74.3089, locked: true },
    { name: "Skardu", lat: 35.2971, lng: 75.6333, locked: true },
  ],
  "Azad Jammu & Kashmir": [
    { name: "Mirpur", lat: 33.1484, lng: 73.7518, locked: true },
    { name: "Muzaffarabad", lat: 34.37, lng: 73.4711, locked: true },
  ],
};

export const ALL_PAKISTAN_DISTRICTS = Object.entries(PAKISTAN_PROVINCES).flatMap(
  ([province, districts]) =>
    districts.map((d) => ({ ...d, province })),
);

export function getDistrictTehsils(districtName) {
  if (!districtName) return INITIAL_LAUNCH_AREA.tehsils;
  const normalized = districtName.trim().toLowerCase();
  const match = DG_KHAN_DIVISION_DISTRICTS.find(
    (d) => d.name.toLowerCase() === normalized,
  );
  return match?.tehsils || INITIAL_LAUNCH_AREA.tehsils;
}

export function isDistrictUnlocked(districtName) {
  if (!districtName) return false;
  const normalized = districtName.trim().toLowerCase();
  return DG_KHAN_DIVISION_DISTRICTS.some(
    (d) => d.name.toLowerCase() === normalized || normalized.includes(d.name.toLowerCase()),
  );
}

export function findDistrictCoords(districtName) {
  if (!districtName) return INITIAL_LAUNCH_AREA.coordinates;
  const normalized = districtName.trim().toLowerCase();
  const match = ALL_PAKISTAN_DISTRICTS.find(
    (d) =>
      d.name.toLowerCase() === normalized ||
      d.name.toLowerCase().includes(normalized),
  );
  return match
    ? { lat: match.lat, lng: match.lng }
    : INITIAL_LAUNCH_AREA.coordinates;
}
