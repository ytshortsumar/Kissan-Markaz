import { Link } from "react-router";
import Navbar from "../components/Navbar.jsx";
import Footer from "../components/Footer.jsx";
import { usePageSeo } from "../utils/useSeo.js";
import umarPhoto from "../assets/team/umar-bhatti.jpg";
import sobanPhoto from "../assets/team/soban-rasheed.jpg";
import "./info_pages.css";

export default function AboutSupport() {
  usePageSeo({
    title: "About Kissan Markaz & Customer Support — Dera Ghazi Khan",
    description:
      "Kissan Markaz ke creators Umar Farooq Bhatti aur Soban Rasheed (COMSATS Sahiwal) ke baare mein jaanein. Support helpline: onlinemanagerhi@gmail.com ya 0332-6497663.",
    canonicalPath: "/about",
  });

  return (
    <main className="info-page">
      <Navbar />

      <section className="info-container">
        <header className="info-hero">
          <p className="info-eyebrow">ABOUT KISSAN MARKAZ &amp; CUSTOMER SUPPORT</p>
          <h1>Built in Dera Ghazi Khan to solve real agricultural machinery problems.</h1>
          <p>
            Connecting verified farmers, machinery owners, and skilled operators with transparent
            pricing, real-time availability, and reliable support.
          </p>
        </header>

        {/* Customer Care & Support */}
        <section className="about-support-box" id="support" aria-labelledby="support-heading">
          <div className="about-support-head">
            <div>
              <p className="info-eyebrow" style={{ color: "#27834b", marginBottom: "6px" }}>
                24/7 CUSTOMER CARE
              </p>
              <h2 id="support-heading">Need Help? Contact Kissan Markaz Support</h2>
              <p>
                For booking assistance, KYC verification queries, payment disputes, or technical support,
                reach out directly via email, call, or WhatsApp.
              </p>
            </div>
          </div>

          <div className="about-support-grid">
            <div className="about-contact-card">
              <span className="about-contact-label">Email Support</span>
              <a href="mailto:onlinemanagerhi@gmail.com" className="about-contact-value">
                onlinemanagerhi@gmail.com
              </a>
              <p>Send screenshots, booking IDs (KM-...), or verification inquiries.</p>
              <a href="mailto:onlinemanagerhi@gmail.com" className="info-btn-primary about-inline-btn">
                Send Email
              </a>
            </div>

            <div className="about-contact-card">
              <span className="about-contact-label">Phone &amp; WhatsApp Helpline</span>
              <a href="tel:+923326497663" className="about-contact-value">
                0332-6497663
              </a>
              <p>Direct farmer, owner &amp; operator assistance for Dera Ghazi Khan Division.</p>
              <div className="about-btn-row">
                <a href="tel:+923326497663" className="info-btn-secondary about-inline-btn">
                  Call Now
                </a>
                <a
                  href="https://wa.me/923326497663?text=Assalam-o-Alaikum%20Kissan%20Markaz%20Support%2C%20I%20need%20help%20with%20..."
                  target="_blank"
                  rel="noreferrer"
                  className="info-btn-primary about-inline-btn"
                >
                  WhatsApp Support
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* Founding Story & Team */}
        <section className="about-team-section" aria-labelledby="team-heading">
          <div className="about-team-intro">
            <p className="info-eyebrow" style={{ color: "#27834b", marginBottom: "6px" }}>
              THE PEOPLE BEHIND THE PLATFORM
            </p>
            <h2 id="team-heading">From a Local Field Problem to a Full-Stack Solution</h2>
            <p>
              Students from <strong>COMSATS University Islamabad, Sahiwal Campus</strong> engineering a
              practical, secure digital marketplace for Pakistan&apos;s farming communities.
            </p>
          </div>

          <div className="about-team-grid">
            <article className="about-member-card">
              <div className="about-member-photo">
                <img
                  src={umarPhoto}
                  alt="Umar Farooq Bhatti — Founder of Kissan Markaz"
                  loading="lazy"
                  decoding="async"
                />
              </div>
              <div className="about-member-body">
                <span className="about-role-badge">Founder &amp; Lead Full-Stack Developer</span>
                <h3>Umar Farooq Bhatti</h3>
                <p className="about-member-meta">
                  7th Semester BS Computer Science · COMSATS University Islamabad, Sahiwal Campus
                  <br />
                  From: Dera Ghazi Khan, Punjab
                </p>
                <div className="about-skill-tags">
                  <span>Full Stack Development</span>
                  <span>Cyber Security</span>
                  <span>System Architecture</span>
                </div>
                <p className="about-member-bio">
                  Umar Farooq Bhatti is a 7th-semester BS Computer Science student from Dera Ghazi
                  Khan with deep interest in Full Stack Development and Cyber Security. Observing how
                  farmers across Dera Ghazi Khan Division struggled to locate trusted tractors,
                  harvesters, and skilled operators during peak harvest windows — often losing time
                  and money to unverified middlemen — he identified the problem and built Kissan
                  Markaz from the ground up with verified KYC, server-verified split pricing,
                  anti-double-booking locks, and end-to-end digital tracking.
                </p>
              </div>
            </article>

            <article className="about-member-card">
              <div className="about-member-photo">
                <img
                  src={sobanPhoto}
                  alt="Soban Rasheed — Project Collaborator at COMSATS Sahiwal"
                  loading="lazy"
                  decoding="async"
                />
              </div>
              <div className="about-member-body">
                <span className="about-role-badge about-role-secondary">
                  Project Teammate &amp; Collaborator
                </span>
                <h3>Soban Rasheed</h3>
                <p className="about-member-meta">
                  BS Computer Science · COMSATS University Islamabad, Sahiwal Campus
                </p>
                <div className="about-skill-tags">
                  <span>Collaboration</span>
                  <span>Product Testing</span>
                  <span>Computer Science</span>
                </div>
                <p className="about-member-bio">
                  Soban Rasheed is a BS Computer Science student at COMSATS University Islamabad,
                  Sahiwal Campus who teamed up with Umar to help shape, review, and refine Kissan
                  Markaz. His support and collaboration across planning, workflow testing, and
                  real-world usability helped turn a complex agricultural rental challenge into a
                  clean, practical web platform.
                </p>
              </div>
            </article>
          </div>
        </section>

        <div className="info-cta">
          <Link to="/equipment" className="info-btn-primary">
            Browse Machinery
          </Link>
          <Link to="/operators" className="info-btn-secondary">
            Browse Operators
          </Link>
          <Link to="/how-it-works" className="info-btn-secondary">
            How It Works
          </Link>
        </div>
      </section>

      <Footer />
    </main>
  );
}
