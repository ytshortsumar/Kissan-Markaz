import { useState } from "react";
import { Link } from "react-router";
import { sendPasswordResetEmail } from "firebase/auth";
import {
  getFirebaseAuth,
  isFirebaseClientReady,
} from "../config/firebase.js";
import { usePageSeo } from "../utils/useSeo.js";
import "./login.css";

export default function ForgotPassword() {
  usePageSeo({
    title: "Reset Password | Kissan Markaz",
    description: "Reset your Kissan Markaz account password.",
    canonicalPath: "/forgot-password",
    noIndex: true,
  });

  const [email, setEmail] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");

    if (!isFirebaseClientReady()) {
      setErrorMessage(
        "Firebase Authentication is not configured yet. Add your Firebase keys in react-professional/.env to send real reset emails.",
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const auth = getFirebaseAuth();
      await sendPasswordResetEmail(auth, email.trim());
      setSuccessMessage(
        "Password reset link sent! Check your email inbox (and spam folder).",
      );
    } catch (error) {
      setErrorMessage(error.message || "Could not send password reset email.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="login-page">
      <section className="login-container">
        <Link className="login-wordmark" to="/">
          Kissan <span>Markaz</span>
        </Link>
        <header className="login-header">
          <h1>Reset Password</h1>
          <p>Enter your registered email to receive a password reset link.</p>
        </header>

        <form className="login-form" onSubmit={handleSubmit}>
          <div className="login-field">
            <label htmlFor="reset-email">Email Address</label>
            <input
              id="reset-email"
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          {errorMessage && (
            <p className="login-feedback login-feedback-error" role="alert">
              {errorMessage}
            </p>
          )}
          {successMessage && (
            <p className="login-feedback login-feedback-success" role="status">
              {successMessage}
            </p>
          )}

          <button className="login-button" type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Sending..." : "Send Reset Link"}
          </button>
        </form>

        <p className="login-signup-prompt">
          Remembered your password? <Link to="/login">Back to Log in</Link>
        </p>
      </section>
    </main>
  );
}
