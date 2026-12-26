import { Link } from "react-router";
import "./Footer.css";

export default function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="km-footer-wrap">
      <div className="km-footer-inner">
        <div className="km-footer-grid">
          <div className="km-footer-brand">
            <Link className="km-wordmark" to="/">
              Kissan <span>Markaz</span>
              <sup className="km-tm">™</sup>
            </Link>
            <p className="km-footer-desc">
              Verified agricultural machinery and skilled operators across Dera Ghazi Khan
              Division, Punjab, Pakistan.
            </p>
            <span className="km-footer-region">DG Khan Division · Active</span>
          </div>

          <div className="km-footer-col">
            <h4>Marketplace &amp; Cities</h4>
            <nav aria-label="Marketplace and city links">
              <Link to="/equipment">Browse Machinery</Link>
              <Link to="/operators">Browse Operators</Link>
              <Link to="/city/dera-ghazi-khan">Dera Ghazi Khan</Link>
              <Link to="/city/muzaffargarh">Muzaffargarh</Link>
              <Link to="/city/kot-addu">Kot Addu</Link>
              <Link to="/city/layyah">Layyah</Link>
            </nav>
          </div>

          <div className="km-footer-col">
            <h4>Platform</h4>
            <nav aria-label="Platform links">
              <Link to="/how-it-works">How It Works</Link>
              <Link to="/about">About &amp; Support</Link>
              <Link to="/login">Log in</Link>
              <Link to="/signup">Create Account</Link>
            </nav>
          </div>

          <div className="km-footer-col">
            <h4>Customer Support</h4>
            <div className="km-footer-contact">
              <a href="mailto:onlinemanagerhi@gmail.com">onlinemanagerhi@gmail.com</a>
              <a href="tel:+923326497663">0332-6497663 (Call / WhatsApp)</a>
              <span>COMSATS University Islamabad, Sahiwal Campus</span>
            </div>
          </div>
        </div>

        <div className="km-footer-bottom">
          <p>
            &copy; {currentYear} <strong>Kissan Markaz&trade;</strong>. All Rights Reserved.
          </p>
          <p className="km-footer-credit">
            Designed &amp; developed by Umar Farooq Bhatti &amp; Soban Rasheed · Dera Ghazi Khan
          </p>
        </div>
      </div>
    </footer>
  );
}
