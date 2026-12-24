import { useEffect, useState } from "react";
import FileUploader from "../FileUploader.jsx";
import LocationPicker from "../LocationPicker.jsx";
import SubmittedBanner from "../SubmittedBanner.jsx";
import { INITIAL_LAUNCH_AREA } from "../../data/pakistanLocations.js";
import { apiRequest } from "../../utils/api.js";

export default function OperatorPanel({ user, onUserUpdate }) {
  const [name, setName] = useState(user?.name || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [whatsappNumber, setWhatsappNumber] = useState(user?.whatsappNumber || "");
  const [profilePhoto, setProfilePhoto] = useState(user?.profilePhoto || "");
  const [cnicNumber, setCnicNumber] = useState(user?.cnicNumber || "");
  const [cnicFrontImage, setCnicFrontImage] = useState(user?.cnicFrontImage || "");
  const [cnicBackImage, setCnicBackImage] = useState(user?.cnicBackImage || "");
  const [geoLocation, setGeoLocation] = useState({
    province: user?.province || INITIAL_LAUNCH_AREA.province,
    district: user?.district || INITIAL_LAUNCH_AREA.district,
    tehsil: user?.tehsil || "",
    lat: user?.location?.coordinates?.[1] ?? INITIAL_LAUNCH_AREA.coordinates.lat,
    lng: user?.location?.coordinates?.[0] ?? INITIAL_LAUNCH_AREA.coordinates.lng,
  });

  const [operatorCode, setOperatorCode] = useState("");
  const [skills, setSkills] = useState("");
  const [machineryTypes, setMachineryTypes] = useState("");
  const [languages, setLanguages] = useState("Urdu, Saraiki");
  const [bio, setBio] = useState("");
  const [experienceYears, setExperienceYears] = useState(0);
  const [licenseNumber, setLicenseNumber] = useState("");
  const [licenseImage, setLicenseImage] = useState("");
  const [experienceCertificateImage, setExperienceCertificateImage] = useState("");
  const [emergencyContact, setEmergencyContact] = useState("");
  const [serviceArea, setServiceArea] = useState("");
  const [pricePerDay, setPricePerDay] = useState("");
  const [pricePerHour, setPricePerHour] = useState("");
  const [isAvailable, setIsAvailable] = useState(true);
  const [verificationStatus, setVerificationStatus] = useState("not_submitted");
  const [verificationNote, setVerificationNote] = useState("");
  const [showForm, setShowForm] = useState(true);
  const [justSubmitted, setJustSubmitted] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", text: "" });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiRequest("/api/operator/me")
      .then((res) => {
        if (res.operator) {
          setOperatorCode(res.operator.operatorCode || "");
          setSkills((res.operator.skills || []).join(", "));
          setMachineryTypes((res.operator.machineryTypes || []).join(", "));
          setLanguages((res.operator.languages || []).join(", "));
          setBio(res.operator.bio || "");
          setExperienceYears(res.operator.experienceYears || 0);
          if (res.operator.cnicNumber) setCnicNumber(res.operator.cnicNumber);
          setLicenseNumber(res.operator.licenseNumber || "");
          setLicenseImage(res.operator.licenseImage || "");
          setExperienceCertificateImage(
            res.operator.experienceCertificateImage || "",
          );
          setEmergencyContact(res.operator.emergencyContact || "");
          setServiceArea(res.operator.serviceArea || "");
          setPricePerDay(res.operator.pricePerDay || "");
          setPricePerHour(res.operator.pricePerHour || "");
          setIsAvailable(Boolean(res.operator.isAvailable));
          const vStatus = res.operator.verificationStatus || "pending";
          setVerificationStatus(vStatus);
          setVerificationNote(res.operator.verificationNote || "");
          if (["pending", "approved"].includes(vStatus)) {
            setShowForm(false);
          }
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  async function handleSave(event) {
    event.preventDefault();
    setFeedback({ type: "", text: "" });
    setSaving(true);
    try {
      const userRes = await apiRequest("/api/auth/me", {
        method: "PATCH",
        body: {
          name,
          phone,
          whatsappNumber,
          profilePhoto,
          cnicNumber,
          cnicFrontImage,
          cnicBackImage,
          province: geoLocation.province,
          district: geoLocation.district,
          tehsil: geoLocation.tehsil,
          location: {
            type: "Point",
            coordinates: [Number(geoLocation.lng), Number(geoLocation.lat)],
          },
          submitKyc: Boolean(cnicNumber && cnicFrontImage && cnicBackImage),
        },
      });
      if (userRes.user && onUserUpdate) onUserUpdate(userRes.user);

      const res = await apiRequest("/api/operator/me", {
        method: "PATCH",
        body: {
          skills: skills
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
          machineryTypes: machineryTypes
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
          languages: languages
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
          bio,
          experienceYears: Number(experienceYears) || 0,
          cnicNumber,
          licenseNumber,
          licenseImage,
          experienceCertificateImage,
          emergencyContact,
          serviceArea,
          pricePerDay: pricePerDay ? Number(pricePerDay) : undefined,
          pricePerHour: pricePerHour ? Number(pricePerHour) : undefined,
          isAvailable,
          submitVerification: true,
        },
      });
      if (res.operator) {
        setOperatorCode(res.operator.operatorCode || "");
        setVerificationStatus(res.operator.verificationStatus);
        setVerificationNote(res.operator.verificationNote || "");
      }
      setJustSubmitted(true);
      setShowForm(false);
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <p className="db-empty">Loading operator profile...</p>;

  return (
    <section className="db-section">
      <div className="db-section-head">
        <div>
          <h2>Operator Profile, License &amp; KYC Verification</h2>
          <p className="db-meta">
            Operator ID:{" "}
            <strong>{operatorCode || user?.userCode || "Assigned on submit"}</strong>
          </p>
        </div>
        <span className={`db-status db-status-${verificationStatus}`}>
          {verificationStatus.replace("_", " ")}
        </span>
      </div>

      {verificationNote && (
        <p className="db-feedback db-feedback-error" style={{ marginTop: "12px" }}>
          <strong>Admin Feedback:</strong> {verificationNote}
        </p>
      )}

      {feedback.text && (
        <p
          className={`db-feedback ${
            feedback.type === "error"
              ? "db-feedback-error"
              : "db-feedback-success"
          }`}
        >
          {feedback.text}
        </p>
      )}

      {!showForm && (justSubmitted || ["pending", "approved"].includes(verificationStatus)) && (
        <div style={{ marginTop: "14px" }}>
          <SubmittedBanner
            title={
              verificationStatus === "approved"
                ? "Operator Profile & License Verified"
                : "Form Submitted Successfully"
            }
            subtitle={
              verificationStatus === "approved"
                ? `Your operator profile (${operatorCode || user?.userCode || ""}) is approved and visible for bookings.`
                : "Your CNIC, driving license, and operator profile are waiting for Admin review."
            }
            buttonLabel="Edit / Update Profile"
            onAction={() => {
              setJustSubmitted(false);
              setShowForm(true);
            }}
          />
        </div>
      )}

      {showForm && (
        <form className="db-form-grid" style={{ marginTop: "16px" }} onSubmit={handleSave}>
          <div className="db-field">
            <label>Full Name *</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <div className="db-field">
            <label>Phone Number *</label>
            <input
              type="tel"
              placeholder="03XX-XXXXXXX"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </div>

          <div className="db-field">
            <label>WhatsApp Number</label>
            <input
              type="tel"
              placeholder="03XX-XXXXXXX"
              value={whatsappNumber}
              onChange={(e) => setWhatsappNumber(e.target.value)}
            />
          </div>

          <div className="db-field">
            <label>CNIC Number *</label>
            <input
              type="text"
              placeholder="32102-1234567-1"
              value={cnicNumber}
              onChange={(e) => setCnicNumber(e.target.value)}
              required
            />
          </div>

          <div className="db-field">
            <label>Driving / Machinery License No. *</label>
            <input
              type="text"
              placeholder="e.g. DGK-LTV-99812"
              value={licenseNumber}
              onChange={(e) => setLicenseNumber(e.target.value)}
              required
            />
          </div>

          <div className="db-field">
            <label>Service Area (Districts / Tehsils) *</label>
            <input
              type="text"
              placeholder="e.g. Dera Ghazi Khan, Kot Chutta, Taunsa Sharif"
              value={serviceArea}
              onChange={(e) => setServiceArea(e.target.value)}
              required
            />
          </div>

          <div className="db-field">
            <label>Years of Experience</label>
            <input
              type="number"
              min="0"
              value={experienceYears}
              onChange={(e) => setExperienceYears(e.target.value)}
            />
          </div>

          <div className="db-field">
            <label>Skills (comma-separated)</label>
            <input
              type="text"
              placeholder="e.g. Tractor Driving, Harvesting, Laser Leveling"
              value={skills}
              onChange={(e) => setSkills(e.target.value)}
            />
          </div>

          <div className="db-field">
            <label>Machinery Types (comma-separated)</label>
            <input
              type="text"
              placeholder="e.g. tractor, harvester, seeder"
              value={machineryTypes}
              onChange={(e) => setMachineryTypes(e.target.value)}
            />
          </div>

          <div className="db-field">
            <label>Languages Spoken</label>
            <input
              type="text"
              placeholder="e.g. Urdu, Saraiki, Punjabi"
              value={languages}
              onChange={(e) => setLanguages(e.target.value)}
            />
          </div>

          <div className="db-field">
            <label>Daily Rate (PKR)</label>
            <input
              type="number"
              min="0"
              value={pricePerDay}
              onChange={(e) => setPricePerDay(e.target.value)}
            />
          </div>

          <div className="db-field">
            <label>Hourly Rate (PKR)</label>
            <input
              type="number"
              min="0"
              value={pricePerHour}
              onChange={(e) => setPricePerHour(e.target.value)}
            />
          </div>

          <div className="db-field">
            <label>Emergency Contact</label>
            <input
              type="tel"
              placeholder="03XX-XXXXXXX"
              value={emergencyContact}
              onChange={(e) => setEmergencyContact(e.target.value)}
            />
          </div>

          <div className="db-field db-field-full">
            <label>Experience Bio</label>
            <textarea
              rows="2"
              placeholder="Describe machines you have operated and your field experience..."
              value={bio}
              onChange={(e) => setBio(e.target.value)}
            />
          </div>

          <div className="db-field db-field-full">
            <FileUploader
              label="Profile Photo"
              helper="Clear photo of yourself"
              value={profilePhoto}
              onChange={setProfilePhoto}
            />
          </div>

          <div className="db-field db-field-full">
            <FileUploader
              label="CNIC Front Photo *"
              value={cnicFrontImage}
              onChange={setCnicFrontImage}
            />
          </div>

          <div className="db-field db-field-full">
            <FileUploader
              label="CNIC Back Photo *"
              value={cnicBackImage}
              onChange={setCnicBackImage}
            />
          </div>

          <div className="db-field db-field-full">
            <FileUploader
              label="Driving / Operator License Photo *"
              value={licenseImage}
              onChange={setLicenseImage}
            />
          </div>

          <div className="db-field db-field-full">
            <FileUploader
              label="Training / Experience Certificate (Optional)"
              value={experienceCertificateImage}
              onChange={setExperienceCertificateImage}
            />
          </div>

          <div className="db-field db-field-full">
            <LocationPicker
              value={geoLocation}
              onChange={setGeoLocation}
              compact
              title="Your Base Location (Live GPS)"
            />
          </div>

          <div className="db-checkboxes db-field-full">
            <label>
              <input
                type="checkbox"
                checked={isAvailable}
                onChange={(e) => setIsAvailable(e.target.checked)}
              />
              Available for new operator assignments
            </label>
          </div>

          <div className="db-field-full">
            <button type="submit" className="db-btn db-btn-primary" disabled={saving}>
              {saving ? "Submitting..." : "Save & Submit Profile, License & KYC"}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
