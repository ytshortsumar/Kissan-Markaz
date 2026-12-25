import { Link } from "react-router";
import "./Footer.css";

export default function Footer() {
  return (
    <footer className="km-footer-wrap">
      <div className="km-footer">
        <div>
          <Link className="km-wordmark" to="/">
            Kissan <span>Markaz</span>
          </Link>
          <p>
            Verified agricultural machinery and skilled operators across Dera Ghazi Khan Division (more districts coming soon).
          </p>
        </div>
        <div className="km-footer-links">
          <Link to="/equipment">Browse machinery</Link>
          <Link to="/operators">Browse operators</Link>
          <Link to="/how-it-works">How it works</Link>
          <Link to="/about">About &amp; support</Link>
          <Link to="/login">Log in</Link>
          <Link to="/signup">Sign up</Link>
        </div>
      </div>
    </footer>
  );
}
