export const INITIAL_LAUNCH_AREA = {
  province: "Punjab",
  district: "Dera Ghazi Khan",
  tehsils: [
    "Dera Ghazi Khan City",
    "Kot Chutta",
    "Taunsa Sharif",
    "Koh-e-Suleman",
    "Sakhi Sarwar",
    "Choti Zareen",
  ],
  coordinates: { lat: 30.0489, lng: 70.6455 },
};

export const PAKISTAN_PROVINCES = {
  Punjab: [
    { name: "Dera Ghazi Khan", lat: 30.0489, lng: 70.6455, launchHub: true },
    { name: "Kot Chutta (DG Khan)", lat: 29.8889, lng: 70.6497, launchHub: true },
    { name: "Taunsa Sharif", lat: 30.7036, lng: 70.6508, launchHub: true },
    { name: "Rajanpur", lat: 29.1044, lng: 70.3301 },
    { name: "Jampur", lat: 29.6423, lng: 70.5949 },
    { name: "Muzaffargarh", lat: 30.0703, lng: 71.1933 },
    { name: "Layyah", lat: 30.9613, lng: 70.939 },
    { name: "Multan", lat: 30.1575, lng: 71.5249 },
    { name: "Bahawalpur", lat: 29.3956, lng: 71.6836 },
    { name: "Rahim Yar Khan", lat: 28.4212, lng: 70.2989 },
    { name: "Vehari", lat: 30.0442, lng: 72.3441 },
    { name: "Khanewal", lat: 30.3017, lng: 71.9321 },
    { name: "Faisalabad", lat: 31.4504, lng: 73.135 },
    { name: "Sargodha", lat: 32.074, lng: 72.6861 },
    { name: "Gujranwala", lat: 32.1877, lng: 74.1945 },
    { name: "Lahore", lat: 31.5204, lng: 74.3587 },
    { name: "Sheikhupura", lat: 31.7167, lng: 73.985 },
    { name: "Bahawalnagar", lat: 29.9987, lng: 73.2536 },
  ],
  Sindh: [
    { name: "Sukkur", lat: 27.7052, lng: 68.8574 },
    { name: "Larkana", lat: 27.559, lng: 68.212 },
    { name: "Hyderabad", lat: 25.396, lng: 68.3578 },
    { name: "Nawabshah (Shaheed Benazirabad)", lat: 26.2483, lng: 68.4096 },
    { name: "Mirpurkhas", lat: 25.5276, lng: 69.0159 },
    { name: "Badin", lat: 24.656, lng: 68.837 },
    { name: "Thatta", lat: 24.7475, lng: 67.9235 },
    { name: "Jacobabad", lat: 28.2819, lng: 68.4376 },
    { name: "Khairpur", lat: 27.5295, lng: 68.7592 },
  ],
  "Khyber Pakhtunkhwa": [
    { name: "Dera Ismail Khan", lat: 31.8314, lng: 70.9019 },
    { name: "Peshawar", lat: 34.0151, lng: 71.5249 },
    { name: "Mardan", lat: 34.1986, lng: 72.0404 },
    { name: "Swabi", lat: 34.1202, lng: 72.4698 },
    { name: "Charsadda", lat: 34.1494, lng: 71.7428 },
    { name: "Swat", lat: 35.2227, lng: 72.4258 },
    { name: "Bannu", lat: 32.9889, lng: 70.6056 },
    { name: "Kohat", lat: 33.5869, lng: 71.4414 },
  ],
  Balochistan: [
    { name: "Nasirabad", lat: 28.3833, lng: 68.0 },
    { name: "Jafarabad", lat: 28.25, lng: 68.1667 },
    { name: "Sibi", lat: 29.543, lng: 67.8773 },
    { name: "Quetta", lat: 30.1798, lng: 66.975 },
    { name: "Lasbela", lat: 25.87, lng: 66.62 },
    { name: "Zhob", lat: 31.3417, lng: 69.4486 },
  ],
  "Islamabad Capital Territory": [
    { name: "Islamabad", lat: 33.6844, lng: 73.0479 },
  ],
  "Gilgit-Baltistan": [
    { name: "Gilgit", lat: 35.9208, lng: 74.3089 },
    { name: "Skardu", lat: 35.2971, lng: 75.6333 },
  ],
  "Azad Jammu & Kashmir": [
    { name: "Mirpur", lat: 33.1484, lng: 73.7518 },
    { name: "Muzaffarabad", lat: 34.37, lng: 73.4711 },
  ],
};

export const ALL_PAKISTAN_DISTRICTS = Object.entries(PAKISTAN_PROVINCES).flatMap(
  ([province, districts]) =>
    districts.map((d) => ({ ...d, province })),
);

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
