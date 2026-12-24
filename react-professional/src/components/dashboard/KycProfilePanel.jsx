import { useState } from "react";
import LocationPicker from "../LocationPicker.jsx";
import FileUploader from "../FileUploader.jsx";
import SubmittedBanner from "../SubmittedBanner.jsx";
import { INITIAL_LAUNCH_AREA } from "../../data/pakistanLocations.js";
import { apiRequest } from "../../utils/api.js";

export default function KycProfilePanel({ user, onUserUpdate }) {
  const kycStatus = user?.kycStatus || "not_submitted";
  const [showForm, setShowForm] = useState(
    !["pending", "approved"].includes(kycStatus),
  );
  const [justSubmitted, setJustSubmitted] = useState(false);

  const [name, setName] = useState(user?.name || "");
  const [fatherOrBusinessName, setFatherOrBusinessName] = useState(
    user?.fatherOrBusinessName || "",
  );
  const [phone, setPhone] = useState(user?.phone || "");
  const [whatsappNumber, setWhatsappNumber] = useState(
    user?.whatsappNumber || "",
  );
  const [address, setAddress] = useState(user?.address || "");
  const [profilePhoto, setProfilePhoto] = useState(user?.profilePhoto || "");
  const [cnicNumber, setCnicNumber] = useState(user?.cnicNumber || "");
  const [cnicFrontImage, setCnicFrontImage] = useState(
    user?.cnicFrontImage || "",
  );
  const [cnicBackImage, setCnicBackImage] = useState(
    user?.cnicBackImage || "",
  );

  // Farmer fields
  const [farmName, setFarmName] = useState(user?.farmDetails?.farmName || "");
  const [totalAcres, setTotalAcres] = useState(
    user?.farmDetails?.totalAcres ?? "",
  );
  const [primaryCrops, setPrimaryCrops] = useState(
    user?.farmDetails?.primaryCrops || "",
  );
  const [irrigationType, setIrrigationType] = useState(
    user?.farmDetails?.irrigationType || "",
  );
  const [farmDocumentImage, setFarmDocumentImage] = useState(
    user?.farmDetails?.farmDocumentImage || "",
  );

  // Owner business fields
  const [businessName, setBusinessName] = useState(
    user?.ownerBusinessDetails?.businessName || "",
  );
  const [yearsInBusiness, setYearsInBusiness] = useState(
    user?.ownerBusinessDetails?.yearsInBusiness ?? "",
  );
  const [deliveryAvailable, setDeliveryAvailable] = useState(
    Boolean(user?.ownerBusinessDetails?.deliveryAvailable),
  );
  const [deliveryRatePerKm, setDeliveryRatePerKm] = useState(
    user?.ownerBusinessDetails?.deliveryRatePerKm ?? "",
  );
  const [ownershipProofDocs, setOwnershipProofDocs] = useState(
    user?.ownerBusinessDetails?.ownershipProofDocs || [],
  );

  const [geoLocation, setGeoLocation] = useState({
    province: user?.province || INITIAL_LAUNCH_AREA.province,
    district: user?.district || INITIAL_LAUNCH_AREA.district,
    tehsil: user?.tehsil || "",
    lat: user?.location?.coordinates?.[1] ?? INITIAL_LAUNCH_AREA.coordinates.lat,
    lng: user?.location?.coordinates?.[0] ?? INITIAL_LAUNCH_AREA.coordinates.lng,
  });

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", text: "" });

  async function saveProfile(submitKyc) {
    setFeedback({ type: "", text: "" });
    setSaving(true);

    try {
      const res = await apiRequest("/api/auth/me", {
        method: "PATCH",
        body: {
          name,
          fatherOrBusinessName,
          phone,
          whatsappNumber,
          address,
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
          ...(user.role === "farmer"
            ? {
                farmDetails: {
                  farmName,
                  totalAcres: totalAcres ? Number(totalAcres) : undefined,
                  primaryCrops,
                  irrigationType,
                  farmDocumentImage,
                },
              }
            : {}),
          ...(user.role === "owner"
            ? {
                ownerBusinessDetails: {
                  businessName,
                  yearsInBusiness: yearsInBusiness
                    ? Number(yearsInBusiness)
                    : undefined,
                  deliveryAvailable,
                  deliveryRatePerKm: deliveryRatePerKm
                    ? Number(deliveryRatePerKm)
                    : undefined,
                  ownershipProofDocs,
                },
              }
            : {}),
          submitKyc,
        },
      });

      if (res.user) onUserUpdate(res.user);
      setJustSubmitted(true);
      setShowForm(false);
      setFeedback({ type: "success", text: res.message });
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="db-stack">
      <section className="db-section">
        <div className="db-section-head">
          <div>
            <h2>One-Time Account Verification (KYC)</h2>
            <p className="db-meta">
              Account ID: <strong>{user?.userCode || user?._id?.slice(-6)}</strong>
              {user.role === "owner"
                ? " · Verified once per owner; each new machine goes through separate review."
                : ""}
            </p>
          </div>
          <span className={`db-status db-status-${kycStatus}`}>
            {kycStatus.replace("_", " ")}
          </span>
        </div>

        {(kycStatus === "rejected" || kycStatus === "changes_requested") && (
          <p className="db-feedback db-feedback-error" style={{ marginTop: "12px" }}>
            <strong>Admin Feedback:</strong>{" "}
            {user.kycReviewNote || "Please update your documents and resubmit."}
          </p>
        )}

        {!showForm && (justSubmitted || kycStatus === "pending" || kycStatus === "approved") && (
          <div style={{ marginTop: "14px" }}>
            <SubmittedBanner
              title={
                kycStatus === "approved"
                  ? "Account Verified (KYC Approved)"
                  : "Form Submitted Successfully"
              }
              subtitle={
                kycStatus === "approved"
                  ? `Your identity (${user?.userCode || ""}) is verified. ${
                      user.kycReviewNote ? `Note: ${user.kycReviewNote}` : ""
                    }`
                  : "Your CNIC and verification documents are pending Admin review."
              }
              buttonLabel="Edit / Update Details"
              onAction={() => {
                setJustSubmitted(false);
                setShowForm(true);
              }}
            />
          </div>
        )}
      </section>

      {showForm && (
        <section className="db-section">
          <h2>Personal &amp; Identity Documentation</h2>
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

          <form
            className="db-form-grid"
            onSubmit={(e) => {
              e.preventDefault();
              saveProfile(true);
            }}
          >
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
              <label>Father&apos;s Name / Business Title</label>
              <input
                type="text"
                placeholder="e.g. S/O Muhammad Ramzan"
                value={fatherOrBusinessName}
                onChange={(e) => setFatherOrBusinessName(e.target.value)}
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
              <label>Detailed Address / Mouza</label>
              <input
                type="text"
                placeholder="Mouza / Chak / Street"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
              />
            </div>

            <div className="db-field db-field-full">
              <FileUploader
                label="Profile Photo"
                helper="Clear headshot (JPG/PNG)"
                value={profilePhoto}
                onChange={setProfilePhoto}
              />
            </div>

            <div className="db-field db-field-full">
              <FileUploader
                label="CNIC Front Photo *"
                helper="Clear photo of front side of your CNIC (JPG/PNG/PDF)"
                value={cnicFrontImage}
                onChange={setCnicFrontImage}
              />
            </div>

            <div className="db-field db-field-full">
              <FileUploader
                label="CNIC Back Photo *"
                helper="Clear photo of back side of your CNIC (JPG/PNG/PDF)"
                value={cnicBackImage}
                onChange={setCnicBackImage}
              />
            </div>

            {user.role === "farmer" && (
              <>
                <div className="db-field">
                  <label>Farm Name</label>
                  <input
                    type="text"
                    placeholder="e.g. Leghari Agriculture Farm"
                    value={farmName}
                    onChange={(e) => setFarmName(e.target.value)}
                  />
                </div>

                <div className="db-field">
                  <label>Total Farm Area (Acres)</label>
                  <input
                    type="number"
                    min="0"
                    placeholder="e.g. 25"
                    value={totalAcres}
                    onChange={(e) => setTotalAcres(e.target.value)}
                  />
                </div>

                <div className="db-field">
                  <label>Primary Crops</label>
                  <input
                    type="text"
                    placeholder="e.g. Wheat, Cotton, Sugarcane"
                    value={primaryCrops}
                    onChange={(e) => setPrimaryCrops(e.target.value)}
                  />
                </div>

                <div className="db-field">
                  <label>Irrigation Source</label>
                  <input
                    type="text"
                    placeholder="e.g. Canal + Tubewell"
                    value={irrigationType}
                    onChange={(e) => setIrrigationType(e.target.value)}
                  />
                </div>

                <div className="db-field db-field-full">
                  <FileUploader
                    label="Farm Proof / Fard / Lease Document (Optional)"
                    helper="Upload Fard or lease paper for faster verification"
                    value={farmDocumentImage}
                    onChange={setFarmDocumentImage}
                  />
                </div>
              </>
            )}

            {user.role === "owner" && (
              <>
                <div className="db-field">
                  <label>Machinery Business / Hub Name</label>
                  <input
                    type="text"
                    placeholder="e.g. Ghazi Agro Machinery Hub"
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                  />
                </div>

                <div className="db-field">
                  <label>Years in Business</label>
                  <input
                    type="number"
                    min="0"
                    value={yearsInBusiness}
                    onChange={(e) => setYearsInBusiness(e.target.value)}
                  />
                </div>

                <div className="db-field">
                  <label>Delivery Rate per KM (PKR)</label>
                  <input
                    type="number"
                    min="0"
                    placeholder="e.g. 150"
                    value={deliveryRatePerKm}
                    onChange={(e) => setDeliveryRatePerKm(e.target.value)}
                  />
                </div>

                <div className="db-checkboxes db-field-full">
                  <label>
                    <input
                      type="checkbox"
                      checked={deliveryAvailable}
                      onChange={(e) => setDeliveryAvailable(e.target.checked)}
                    />
                    We deliver machinery directly to farmer fields
                  </label>
                </div>

                <div className="db-field db-field-full">
                  <FileUploader
                    label="Showroom / Business Registration Proof (Optional)"
                    helper="Upload shop/hub registration (machine-specific papers go in My Equipment)"
                    multiple
                    value={ownershipProofDocs}
                    onChange={setOwnershipProofDocs}
                  />
                </div>
              </>
            )}

            <div className="db-field db-field-full">
              <LocationPicker
                value={geoLocation}
                onChange={setGeoLocation}
                compact
                title="Verified Real-Time GPS Location"
              />
            </div>

            <div className="db-card-actions db-field-full">
              <button
                type="button"
                className="db-btn db-btn-secondary"
                disabled={saving}
                onClick={() => saveProfile(false)}
              >
                {saving ? "Saving..." : "Save Profile Draft"}
              </button>
              <button
                type="submit"
                className="db-btn db-btn-primary"
                disabled={saving}
              >
                {saving ? "Submitting..." : "Submit Verification Documents for Admin Review"}
              </button>
            </div>
          </form>
        </section>
      )}
    </div>
  );
}
