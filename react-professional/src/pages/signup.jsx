import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  signOut,
  updateProfile,
} from "firebase/auth";
import LocationPicker from "../components/LocationPicker.jsx";
import { useAuth } from "../context/useAuth.js";
import {
  getFirebaseAuth,
  isFirebaseClientReady,
} from "../config/firebase.js";
import { INITIAL_LAUNCH_AREA } from "../data/pakistanLocations.js";
import { apiRequest } from "../utils/api.js";
import { usePageSeo } from "../utils/useSeo.js";
import "./signup.css";

function formatSignupError(error) {
  if (error?.code === "auth/email-already-in-use") {
    return "An account with this email already exists. Please log in instead.";
  }
  if (error?.code === "auth/weak-password") {
    return "Password must be at least 6 characters.";
  }
  if (error?.code === "auth/invalid-email") {
    return "Please enter a valid email address.";
  }
  if (error instanceof TypeError) {
    return "Could not connect to the server. Please try again.";
  }
  return error?.message || "Unable to create your account.";
}

export default function Signup() {
  usePageSeo({
    title: "Create Account | Kissan Markaz",
    description: "Register as a farmer, machinery owner, or skilled operator on Kissan Markaz.",
    canonicalPath: "/signup",
    noIndex: true,
  });

  const location = useLocation();
  const navigate = useNavigate();
  const { saveAuth, logout } = useAuth();
  const firebaseEnabled = isFirebaseClientReady();

  const requestedRole = new URLSearchParams(location.search).get("role");
  const initialRole = ["farmer", "owner", "operator"].includes(requestedRole)
    ? requestedRole
    : "farmer";

  const [roleState, setRoleState] = useState({
    search: location.search,
    value: initialRole,
  });
  const role = roleState.search === location.search ? roleState.value : initialRole;

  const [geoLocation, setGeoLocation] = useState({
    province: INITIAL_LAUNCH_AREA.province,
    district: INITIAL_LAUNCH_AREA.district,
    tehsil: "",
    lat: INITIAL_LAUNCH_AREA.coordinates.lat,
    lng: INITIAL_LAUNCH_AREA.coordinates.lng,
  });

  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");

    const form = event.currentTarget;
    const formData = new FormData(form);
    const name = String(formData.get("name") ?? "").trim();
    const email = String(formData.get("email") ?? "").trim().toLowerCase();
    const password = String(formData.get("password") ?? "");
    const phone = String(formData.get("phone") ?? "").trim();
    const address = String(formData.get("address") ?? "").trim();
    const chosenRole = String(formData.get("role") ?? role);

    const payload = {
      name,
      email,
      password,
      phone,
      role: chosenRole,
      mode: "signup",
      province: geoLocation.province,
      district: geoLocation.district,
      tehsil: geoLocation.tehsil,
      address:
        address ||
        [geoLocation.tehsil, geoLocation.district, geoLocation.province]
          .filter(Boolean)
          .join(", "),
      location: {
        type: "Point",
        coordinates: [Number(geoLocation.lng), Number(geoLocation.lat)],
      },
    };

    setIsSubmitting(true);
    try {
      await logout();

      if (firebaseEnabled) {
        const auth = getFirebaseAuth();
        const credential = await createUserWithEmailAndPassword(
          auth,
          email,
          password,
        );
        await updateProfile(credential.user, { displayName: name });
        await sendEmailVerification(credential.user).catch(() => {});
        const idToken = await credential.user.getIdToken();

        try {
          const syncRes = await apiRequest("/api/auth/firebase-sync", {
            method: "POST",
            token: idToken,
            body: payload,
          });
          saveAuth(syncRes.user, idToken, "firebase");
        } catch (syncError) {
          await credential.user.delete().catch(() => signOut(auth).catch(() => {}));
          throw syncError;
        }
      } else {
        const result = await apiRequest("/api/auth/signup", {
          method: "POST",
          body: payload,
        });
        if (result.token && result.user) {
          saveAuth(result.user, result.token, "local");
        }
      }

      setSuccessMessage("Account created successfully.");
      navigate("/dashboard");
    } catch (error) {
      setErrorMessage(formatSignupError(error));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="signup-page">
      <section className="signup-container">
        <Link className="signup-wordmark" to="/">
          Kissan <span>Markaz</span>
        </Link>
        <header className="signup-header">
          <h1>Create your account</h1>
          <p className="signup-subtitle">
            Live across Dera Ghazi Khan Division (other districts across Pakistan coming soon).
          </p>
        </header>

        <form className="signup-form" onSubmit={handleSubmit} aria-busy={isSubmitting}>
          <div className="signup-form-grid">
            <div className="signup-field">
              <label htmlFor="name">Full Name</label>
              <input
                id="name"
                type="text"
                name="name"
                placeholder="Enter your full name"
                autoComplete="name"
                required
              />
            </div>

            <div className="signup-field">
              <label htmlFor="email">Email Address</label>
              <input
                id="email"
                type="email"
                name="email"
                placeholder="you@example.com"
                autoComplete="email"
                required
              />
            </div>

            <div className="signup-field">
              <label htmlFor="password">Password</label>
              <input
                id="password"
                type="password"
                name="password"
                placeholder="Create a password (min 6 characters)"
                autoComplete="new-password"
                minLength={6}
                required
              />
            </div>

            <div className="signup-field">
              <label htmlFor="phone">Phone Number</label>
              <input
                id="phone"
                type="tel"
                name="phone"
                placeholder="03XX-XXXXXXX"
                autoComplete="tel"
              />
            </div>

            <div className="signup-field signup-field-full">
              <label htmlFor="role">Account Role</label>
              <select
                id="role"
                name="role"
                value={role}
                onChange={(e) =>
                  setRoleState({ search: location.search, value: e.target.value })
                }
                required
              >
                <option value="farmer">Farmer (Rent machinery for my farm)</option>
                <option value="owner">Equipment Owner (List &amp; rent out machinery)</option>
                <option value="operator">Skilled Operator (Offer driving &amp; field operation)</option>
              </select>
            </div>

            <div className="signup-field signup-field-full">
              <LocationPicker
                value={geoLocation}
                onChange={setGeoLocation}
                compact
                title="Your Farm / Hub Location (Live GPS)"
              />
            </div>

            <div className="signup-field signup-field-full">
              <label htmlFor="address">Detailed Address / Landmark (Optional)</label>
              <textarea
                id="address"
                name="address"
                placeholder="Chak, Mouza, or road near Dera Ghazi Khan..."
                rows="2"
              />
            </div>
          </div>

          {errorMessage && (
            <p className="signup-feedback signup-feedback-error" role="alert">
              {errorMessage}
            </p>
          )}
          {successMessage && (
            <p className="signup-feedback signup-feedback-success" role="status">
              {successMessage}
            </p>
          )}

          <button className="signup-button" type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Creating Account..." : "Create Account"}
          </button>
        </form>
        <p className="signup-login-prompt">
          Already have an account? <Link to="/login">Log in</Link>
        </p>
      </section>
    </main>
  );
}
