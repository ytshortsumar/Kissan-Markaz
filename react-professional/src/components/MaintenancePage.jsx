import { Link } from "react-router";
import "./MaintenancePage.css";

export default function MaintenancePage({ config, onRefresh, checking }) {
  const title =
    config?.maintenanceTitle || "Kissan Markaz is Under Scheduled Maintenance";
  const message =
    config?.maintenanceMessage ||
    "We are upgrading our machinery and operator services for Dera Ghazi Khan Division. We will be back shortly — thank you for your patience.";
  const eta = config?.estimatedResumeAt || "";

  return (
    <main className="km-maint-page">
      <div className="km-maint-glow" aria-hidden="true" />

      <section className="km-maint-card" aria-labelledby="maint-heading">
        <div className="km-maint-hero">
          <div className="km-maint-brand-row">
            <div className="km-maint-emblem" aria-hidden="true">
              <svg width="28" height="28" viewBox="0 0 64 64" fill="none">
                <path
                  d="M32 13C24 18 20 26 20 35C20 42 25.5 48 32 50C38.5 48 44 42 44 35C44 26 40 18 32 13Z"
                  fill="#27834B"
                />
                <path
                  d="M32 18V48M32 27L25 22M32 34L24 29M32 27L39 22M32 34L40 29"
                  stroke="#F6C84C"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle cx="32" cy="14" r="3" fill="#F6C84C" />
              </svg>
            </div>
            <span className="km-maint-brand-name">
              Kissan <span>Markaz</span>
            </span>
          </div>

          <span className="km-maint-pill">
            <span className="km-maint-dot" />
            Scheduled Maintenance
          </span>

          <h1 id="maint-heading">{title}</h1>
        </div>

        <div className="km-maint-body">
          <p className="km-maint-message">{message}</p>

          {eta && (
            <div className="km-maint-eta">
              <span>Expected Back Online:</span>
              <strong>{eta}</strong>
            </div>
          )}

          <div className="km-maint-safety-note">
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              <polyline points="9 12 11 14 15 10" />
            </svg>
            <span>
              Your accounts, bookings, KYC documents, and payment records are completely safe.
            </span>
          </div>

          <div className="km-maint-support">
            <strong>Need Urgent Help with a Booking?</strong>
            <p>
              Our Dera Ghazi Khan support desk is still reachable during maintenance:
            </p>
            <div className="km-maint-support-links">
              <a href="tel:+923326497663" className="km-maint-link-btn">
                Call: 0332-6497663
              </a>
              <a
                href="https://wa.me/923326497663?text=Assalam-o-Alaikum%20Kissan%20Markaz%20Support"
                target="_blank"
                rel="noreferrer"
                className="km-maint-link-btn km-maint-wa-btn"
              >
                WhatsApp Support
              </a>
              <a href="mailto:onlinemanagerhi@gmail.com" className="km-maint-link-btn">
                onlinemanagerhi@gmail.com
              </a>
            </div>
          </div>

          <div className="km-maint-actions">
            <button
              type="button"
              className="km-maint-refresh-btn"
              onClick={onRefresh}
              disabled={checking}
            >
              {checking ? "Checking status..." : "Check Again"}
            </button>
            <Link to="/login" className="km-maint-admin-link">
              Admin Login &rarr;
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
