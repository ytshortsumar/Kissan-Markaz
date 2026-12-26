export const CITY_PAGES = [
  {
    slug: "dera-ghazi-khan",
    district: "Dera Ghazi Khan",
    h1: "Tractor & Harvester Rent in Dera Ghazi Khan",
    title: "Tractor aur Harvester Kiraya par — Dera Ghazi Khan | Kissan Markaz",
    metaDescription:
      "Dera Ghazi Khan, Kot Chutta, Choti Zareen aur Sakhi Sarwar mein verified tractor kiraya, harvester rent aur operators book karein. Transparent rates & 1% fee.",
    intro:
      "Dera Ghazi Khan, Kot Chutta, Choti Zareen aur Sakhi Sarwar mein khet tayaari aur fasal kataai ke liye verified tractor kiraya aur combine harvester rent par book karein. Yahan owner aur operator ki tasdeeq shuda listings seedhay tehsil rates aur live GPS ke saath milti hain.",
    tehsils: [
      "Dera Ghazi Khan City",
      "Kot Chutta",
      "Sakhi Sarwar",
      "Choti Zareen",
      "Koh-e-Suleman",
    ],
  },
  {
    slug: "muzaffargarh",
    district: "Muzaffargarh",
    h1: "Tractor & Harvester Rent in Muzaffargarh",
    title: "Tractor aur Harvester Kiraya par — Muzaffargarh | Kissan Markaz",
    metaDescription:
      "Muzaffargarh, Alipur aur Jatoi mein verified tractor kiraya, harvester rent aur kheti baari machines book karein with clear daily, hourly, or per-acre rates.",
    intro:
      "Muzaffargarh, Alipur aur Jatoi ke kisan ab gandum, kapas aur gannay ki kheti ke liye verified tractor kiraya aur harvester rent seedha Kissan Markaz par book kar sakte hain. Har machine ke owner aur optional operator ki details aur exact rates booking se pehle nazar aati hain.",
    tehsils: ["Muzaffargarh", "Alipur", "Jatoi"],
  },
  {
    slug: "kot-addu",
    district: "Kot Addu",
    h1: "Tractor & Harvester Rent in Kot Addu",
    title: "Tractor aur Harvester Kiraya par — Kot Addu | Kissan Markaz",
    metaDescription:
      "Kot Addu aur Chowk Sarwar Shaheed mein verified tractor kiraya, seed drill, sprayer aur harvester rent par hasil karein Kissan Markaz par.",
    intro:
      "Kot Addu aur Chowk Sarwar Shaheed mein zameen tayaari, bijai aur spray ke liye verified tractor kiraya, harvester rent aur skilled operators ek hi jagah dastiyab hain. Seedha calendar availability check karein aur bina kisi hidden commission ke booking bhejein.",
    tehsils: ["Kot Addu", "Chowk Sarwar Shaheed"],
  },
  {
    slug: "layyah",
    district: "Layyah",
    h1: "Tractor & Harvester Rent in Layyah",
    title: "Tractor aur Harvester Kiraya par — Layyah | Kissan Markaz",
    metaDescription:
      "Layyah, Karor Lal Esan aur Choubara mein verified tractor kiraya, harvester rent, water pump aur operators book karein Kissan Markaz par.",
    intro:
      "Layyah, Karor Lal Esan aur Choubara ke kisanon ke liye verified tractor kiraya, combine harvester rent, aur irrigation pumps aasani se talash aur book karne ki sahulat. Apni tehsil ke mutabiq machine aur operator alag ya ek saath select karein.",
    tehsils: ["Layyah", "Karor Lal Esan", "Choubara"],
  },
];

export const CITY_PAGE_BY_SLUG = Object.fromEntries(
  CITY_PAGES.map((city) => [city.slug, city]),
);

export const CITY_SLUG_BY_DISTRICT = Object.fromEntries(
  CITY_PAGES.map((city) => [city.district, city.slug]),
);
