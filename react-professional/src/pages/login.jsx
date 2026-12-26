import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { signInWithEmailAndPassword, signOut } from "firebase/auth";
import { useAuth } from "../context/useAuth.js";
import {
  getFirebaseAuth,
  isFirebaseClientReady,
} from "../config/firebase.js";
import { apiRequest } from "../utils/api.js";
import { usePageSeo } from "../utils/useSeo.js";
import "./login.css";

function formatLoginError(error) {
  if (
    error?.code === "auth/invalid-credential" ||
    error?.code === "auth/user-not-found" ||
    error?.code === "auth/wrong-password"
  ) {
    return "Invalid email or password.";
  }
  if (error?.code === "auth/too-many-requests") {
    return "Too many login attempts. Please wait a few minutes and try again.";
  }
  if (error instanceof TypeError) {
    return "Could not connect to the server. Please try again.";
  }
  return error?.message || "Unable to log in. Please try again.";
}

export default function Login() {
  usePageSeo({
    title: "Log In | Kissan Markaz",
    description: "Log in to your Kissan Markaz farmer, owner, operator, or admin dashboard.",
    canonicalPath: "/login",
    noIndex: true,
  });

  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { saveAuth, logout } = useAuth();
  const navigate = useNavigate();
  const firebaseEnabled = isFirebaseClientReady();

  async function handleSubmit(event) {
    event.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");

    const form = event.currentTarget;
    const formData = new FormData(form);
    const email = String(formData.get("email") ?? "").trim().toLowerCase();
    const password = String(formData.get("password") ?? "");

    setIsSubmitting(true);
    try {
      await logout();

      if (firebaseEnabled) {
        const auth = getFirebaseAuth();
        try {
          const credential = await signInWithEmailAndPassword(auth, email, password);
          const idToken = await credential.user.getIdToken();
          const syncRes = await apiRequest("/api/auth/firebase-sync", {
            method: "POST",
            token: idToken,
            body: { mode: "login" },
          });
          saveAuth(syncRes.user, idToken, "firebase");
        } catch (fbError) {
          if (
            fbError.code === "auth/invalid-credential" ||
            fbError.code === "auth/user-not-found" ||
            fbError.code === "auth/wrong-password"
          ) {
            await signOut(auth).catch(() => {});
            const result = await apiRequest("/api/auth/login", {
              method: "POST",
              body: { email, password },
            });
            if (result.token && result.user) {
              saveAuth(result.user, result.token, "local");
            }
          } else {
            await apiRequest("/api/auth/login-failure-report", {
              method: "POST",
              body: { email, code: fbError.code || "firebase_error" },
            }).catch(() => {});
            throw fbError;
          }
        }
      } else {
        const result = await apiRequest("/api/auth/login", {
          method: "POST",
          body: { email, password },
        });
        if (result.token && result.user) {
          saveAuth(result.user, result.token, "local");
        }
      }

      setSuccessMessage("You are logged in successfully.");
      navigate("/dashboard");
    } catch (error) {
      setErrorMessage(formatLoginError(error));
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
          <h1>Welcome back</h1>
          <p>Log in to continue to Kissan Markaz.</p>
        </header>

        <form className="login-form" onSubmit={handleSubmit} aria-busy={isSubmitting}>
          <div className="login-field">
            <label htmlFor="login-email">Email Address</label>
            <input
              id="login-email"
              type="email"
              name="email"
              placeholder="you@example.com"
              autoComplete="email"
              required
            />
          </div>
          <div className="login-field">
            <div className="login-label-row">
              <label htmlFor="login-password">Password</label>
              <Link className="login-forgot-link" to="/forgot-password">
                Forgot password?
              </Link>
            </div>
            <input
              id="login-password"
              type="password"
              name="password"
              placeholder="Enter your password"
              autoComplete="current-password"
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
            {isSubmitting ? "Logging in..." : "Log in"}
          </button>
        </form>

        <p className="login-signup-prompt">
          New to Kissan Markaz? <Link to="/signup">Create an account</Link>
        </p>
      </section>
    </main>
  );
}
