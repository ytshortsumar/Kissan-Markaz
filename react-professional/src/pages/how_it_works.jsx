import { Link } from "react-router";
import Navbar from "../components/Navbar.jsx";
import Footer from "../components/Footer.jsx";
import { usePageSeo } from "../utils/useSeo.js";
import "./info_pages.css";

const steps = [
  {
    step: "1. Search & Check Availability",
    text: "Filter tractors, harvesters, seeders, sprayers, or water pumps by location, dates, and budget. Only genuinely available machines are shown.",
  },
  {
    step: "2. Get a Transparent Quote",
    text: "Select your dates, billing unit (per hour, day, or acre), and optional skilled operator to view the exact price breakdown before requesting.",
  },
  {
    step: "3. Owner Confirmation",
    text: "The machinery owner reviews and accepts or rejects your request. The system automatically prevents double bookings on overlapping dates.",
  },
  {
    step: "4. Complete Work & Review",
    text: "Track your booking from pending to completion, record cash or digital settlement, and leave an honest review based on real service.",
  },
];

const faqs = [
  {
    q: "How are prices calculated?",
    a: "All rental estimates and booking totals are calculated directly on the server using the equipment's published hourly, daily, or per-acre rate plus a 1% platform fee.",
  },
  {
    q: "Can one machine be double-booked?",
    a: "No. Both booking creation and owner acceptance check for overlapping confirmed bookings and blocked maintenance dates on the server.",
  },
  {
    q: "How do equipment listings appear on the marketplace?",
    a: "Owners add equipment from their Dashboard, and administrators review and approve listings before they appear in public search results.",
  },
];

export default function HowItWorks() {
  usePageSeo({
    title: "How Kissan Markaz Works — Tractor Kiraya & 1% Fee Guide",
    description:
      "Seekhein ke Kissan Markaz par verified tractor kiraya, harvester rent aur operators 1% transparent fee aur double-booking protection ke saath kaise book hote hain.",
    canonicalPath: "/how-it-works",
    structuredData: {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: faqs.map((f) => ({
        "@type": "Question",
        name: f.q,
        acceptedAnswer: { "@type": "Answer", text: f.a },
      })),
    },
  });

  return (
    <main className="info-page">
      <Navbar />

      <section className="info-container">
        <header className="info-hero">
          <p className="info-eyebrow">HOW KISSAN MARKAZ WORKS</p>
          <h1>Reliable agricultural machinery rental from search to completion.</h1>
          <p>
            Built for farmers, machinery owners, and skilled operators across local agricultural hubs.
          </p>
        </header>

        <div className="info-steps-grid">
          {steps.map((item) => (
            <article key={item.step} className="info-card">
              <h2>{item.step}</h2>
              <p>{item.text}</p>
            </article>
          ))}
        </div>

        <section className="info-faq-section">
          <h2>Frequently Asked Questions</h2>
          <div className="info-faq-list">
            {faqs.map((faq) => (
              <article key={faq.q} className="info-faq-item">
                <h3>{faq.q}</h3>
                <p>{faq.a}</p>
              </article>
            ))}
          </div>
        </section>

        <div className="info-cta">
          <Link to="/equipment" className="info-btn-primary">
            Explore Machinery
          </Link>
          <Link to="/signup" className="info-btn-secondary">
            Create an Account
          </Link>
        </div>
      </section>

      <Footer />
    </main>
  );
}
