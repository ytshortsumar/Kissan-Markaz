import { useEffect, useState } from "react";
import FileUploader from "../FileUploader.jsx";
import LocationPicker from "../LocationPicker.jsx";
import SubmittedBanner from "../SubmittedBanner.jsx";
import { INITIAL_LAUNCH_AREA } from "../../data/pakistanLocations.js";
import { apiRequest, CATEGORY_LABELS, formatPKR } from "../../utils/api.js";

function createEmptyService(defaultArea = "") {
  return {
    localKey: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    machineryType: "tractor",
    machineTitle: "",
    experienceYears: "",
    pricePerDay: "",
    pricePerHour: "",
    pricePerAcre: "",
    serviceArea: defaultArea,
    certificateNumber: "",
    description: "",
    images: [],
    isActive: true,
  };
}

function mapServerServiceToForm(srv) {
  return {
    _id: srv._id,
    serviceCode: srv.serviceCode,
    localKey: srv._id || srv.serviceCode || String(Math.random()),
    machineryType: srv.machineryType || "tractor",
    machineTitle: srv.machineTitle || "",
    experienceYears: srv.experienceYears ?? "",
    pricePerDay: srv.pricePerDay ?? "",
    pricePerHour: srv.pricePerHour ?? "",
    pricePerAcre: srv.pricePerAcre ?? "",
    serviceArea: srv.serviceArea || "",
    certificateNumber: srv.certificateNumber || "",
    description: srv.description || "",
    images: Array.isArray(srv.images) ? srv.images : [],
    isActive: srv.isActive !== undefined ? Boolean(srv.isActive) : true,
    verificationStatus: srv.verificationStatus || "pending",
    verificationNote: srv.verificationNote || "",
  };
}

function ServiceSectionFields({
  section,
  index,
  onChange,
  onRemove,
  canRemove,
  titlePrefix = "Machinery Service Section",
}) {
  const typeLabel = CATEGORY_LABELS[section.machineryType] || "Machinery";

  return (
    <div className="op-service-form-card">
      <div className="op-service-form-head">
        <div>
          <span className="db-mono">
            {section.serviceCode ? section.serviceCode : `${titlePrefix} #${index + 1}`}
          </span>
          <h4>
            {titlePrefix} #{index + 1}: {typeLabel}
            {section.machineTitle ? ` — ${section.machineTitle}` : ""}
          </h4>
        </div>
        {canRemove && (
          <button
            type="button"
            className="db-btn db-btn-danger"
            onClick={onRemove}
          >
            Remove Section
          </button>
        )}
      </div>

      <div className="db-form-grid">
        <div className="db-field">
          <label>Machinery Category *</label>
          <select
            value={section.machineryType}
            onChange={(e) => onChange("machineryType", e.target.value)}
            required
          >
            {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <div className="db-field">
          <label>Specific Machines / Models</label>
          <input
            type="text"
            placeholder="e.g. Massey Ferguson 385, Fiat 640, Laser Leveler"
            value={section.machineTitle}
            onChange={(e) => onChange("machineTitle", e.target.value)}
          />
        </div>

        <div className="db-field">
          <label>Experience on This Machine (Years)</label>
          <input
            type="number"
            min="0"
            placeholder="e.g. 5"
            value={section.experienceYears}
            onChange={(e) => onChange("experienceYears", e.target.value)}
          />
        </div>

        <div className="db-field">
          <label>Operator Daily Rate (PKR)</label>
          <input
            type="number"
            min="0"
            placeholder="e.g. 2000"
            value={section.pricePerDay}
            onChange={(e) => onChange("pricePerDay", e.target.value)}
          />
        </div>

        <div className="db-field">
          <label>Operator Hourly Rate (PKR)</label>
          <input
            type="number"
            min="0"
            placeholder="e.g. 400"
            value={section.pricePerHour}
            onChange={(e) => onChange("pricePerHour", e.target.value)}
          />
        </div>

        <div className="db-field">
          <label>Per Acre Rate (PKR)</label>
          <input
            type="number"
            min="0"
            placeholder="e.g. 350"
            value={section.pricePerAcre}
            onChange={(e) => onChange("pricePerAcre", e.target.value)}
          />
        </div>

        <div className="db-field">
          <label>Machine Permit / Training Cert No.</label>
          <input
            type="text"
            placeholder="Optional certificate ID for this machine"
            value={section.certificateNumber}
            onChange={(e) => onChange("certificateNumber", e.target.value)}
          />
        </div>

        <div className="db-field">
          <label>Tehsils / Service Area (Optional)</label>
          <input
            type="text"
            placeholder="Defaults to your main service area"
            value={section.serviceArea}
            onChange={(e) => onChange("serviceArea", e.target.value)}
          />
        </div>

        <div className="db-field db-field-full">
          <label>Work Details &amp; Skills for {typeLabel}</label>
          <textarea
            rows="2"
            placeholder={`Describe your experience operating ${typeLabel.toLowerCase()}, attachments handled, soil/crop work...`}
            value={section.description}
            onChange={(e) => onChange("description", e.target.value)}
          />
        </div>

        <div className="db-field db-field-full">
          <FileUploader
            label={`Photos for ${typeLabel} Service (Up to 6 images)`}
            helper={`Upload separate photos showing you operating ${typeLabel.toLowerCase()}, attachments, or machine-specific training certificate`}
            multiple
            value={section.images}
            onChange={(urls) => onChange("images", urls)}
            accept="image/jpeg,image/png,image/webp"
          />
        </div>
      </div>
    </div>
  );
}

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
  const [languages, setLanguages] = useState("Urdu, Saraiki");
  const [bio, setBio] = useState("");
  const [licenseNumber, setLicenseNumber] = useState("");
  const [licenseImage, setLicenseImage] = useState("");
  const [experienceCertificateImage, setExperienceCertificateImage] = useState("");
  const [emergencyContact, setEmergencyContact] = useState("");
  const [serviceArea, setServiceArea] = useState("");
  const [isAvailable, setIsAvailable] = useState(true);
  const [verificationStatus, setVerificationStatus] = useState("not_submitted");
  const [verificationNote, setVerificationNote] = useState("");

  const [machineryServices, setMachineryServices] = useState([]);
  const [draftServices, setDraftServices] = useState([createEmptyService("")]);

  // Separate single-service add/edit state
  const [showServiceForm, setShowServiceForm] = useState(false);
  const [editingServiceId, setEditingServiceId] = useState("");
  const [serviceForm, setServiceForm] = useState(createEmptyService(""));
  const [submittedService, setSubmittedService] = useState(null);
  const [savingService, setSavingService] = useState(false);

  const [showForm, setShowForm] = useState(true);
  const [justSubmitted, setJustSubmitted] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", text: "" });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  function syncOperatorState(op) {
    if (!op) return;
    setOperatorCode(op.operatorCode || "");
    setSkills((op.skills || []).join(", "));
    setLanguages((op.languages || []).join(", "));
    setBio(op.bio || "");
    if (op.cnicNumber) setCnicNumber(op.cnicNumber);
    setLicenseNumber(op.licenseNumber || "");
    setLicenseImage(op.licenseImage || "");
    setExperienceCertificateImage(op.experienceCertificateImage || "");
    setEmergencyContact(op.emergencyContact || "");
    setServiceArea(op.serviceArea || "");
    setIsAvailable(Boolean(op.isAvailable));
    const vStatus = op.verificationStatus || "pending";
    setVerificationStatus(vStatus);
    setVerificationNote(op.verificationNote || "");

    const serverServices = Array.isArray(op.machineryServices)
      ? op.machineryServices
      : [];
    setMachineryServices(serverServices);
    if (serverServices.length > 0) {
      setDraftServices(serverServices.map(mapServerServiceToForm));
    } else if (op.machineryTypes?.length) {
      setDraftServices(
        op.machineryTypes.map((mType) => ({
          ...createEmptyService(op.serviceArea || ""),
          machineryType: mType.toLowerCase(),
          experienceYears: op.experienceYears ?? "",
          pricePerDay: op.pricePerDay ?? "",
          pricePerHour: op.pricePerHour ?? "",
          pricePerAcre: op.pricePerAcre ?? "",
        })),
      );
    }

    if (["pending", "approved"].includes(vStatus)) {
      setShowForm(false);
    }
  }

  useEffect(() => {
    apiRequest("/api/operator/me")
      .then((res) => {
        if (res.operator) syncOperatorState(res.operator);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  function handleDraftChange(idx, field, value) {
    setDraftServices((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, [field]: value } : item)),
    );
  }

  function handleAddDraftSection() {
    setDraftServices((prev) => [...prev, createEmptyService(serviceArea)]);
  }

  function handleRemoveDraftSection(idx) {
    setDraftServices((prev) => prev.filter((_, i) => i !== idx));
  }

  function handleOpenNewServiceForm() {
    setFeedback({ type: "", text: "" });
    setSubmittedService(null);
    setEditingServiceId("");
    setServiceForm(createEmptyService(serviceArea));
    setShowServiceForm(true);
  }

  function handleOpenEditService(srv) {
    setFeedback({ type: "", text: "" });
    setSubmittedService(null);
    setEditingServiceId(srv._id);
    setServiceForm(mapServerServiceToForm(srv));
    setShowServiceForm(true);
  }

  async function handleSaveSingleService(event) {
    event.preventDefault();
    setFeedback({ type: "", text: "" });
    setSavingService(true);
    try {
      const payload = {
        machineryType: serviceForm.machineryType,
        machineTitle: serviceForm.machineTitle,
        experienceYears: Number(serviceForm.experienceYears) || 0,
        pricePerDay:
          serviceForm.pricePerDay !== "" ? Number(serviceForm.pricePerDay) : undefined,
        pricePerHour:
          serviceForm.pricePerHour !== "" ? Number(serviceForm.pricePerHour) : undefined,
        pricePerAcre:
          serviceForm.pricePerAcre !== "" ? Number(serviceForm.pricePerAcre) : undefined,
        serviceArea: serviceForm.serviceArea,
        certificateNumber: serviceForm.certificateNumber,
        description: serviceForm.description,
        images: serviceForm.images,
        isActive: serviceForm.isActive,
      };

      const res = editingServiceId
        ? await apiRequest(`/api/operator/services/${editingServiceId}`, {
            method: "PATCH",
            body: payload,
          })
        : await apiRequest("/api/operator/services", {
            method: "POST",
            body: payload,
          });

      if (res.operator) syncOperatorState(res.operator);
      setSubmittedService(res.service || payload);
      setShowServiceForm(false);
      setEditingServiceId("");
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    } finally {
      setSavingService(false);
    }
  }

  async function handleToggleServiceActive(srv) {
    setFeedback({ type: "", text: "" });
    try {
      const res = await apiRequest(`/api/operator/services/${srv._id}`, {
        method: "PATCH",
        body: { isActive: !srv.isActive },
      });
      if (res.operator) syncOperatorState(res.operator);
      setFeedback({ type: "success", text: res.message });
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    }
  }

  async function handleDeleteService(srv) {
    if (!window.confirm(`Remove ${CATEGORY_LABELS[srv.machineryType] || srv.machineryType} service?`)) {
      return;
    }
    setFeedback({ type: "", text: "" });
    try {
      const res = await apiRequest(`/api/operator/services/${srv._id}`, {
        method: "DELETE",
      });
      if (res.operator) syncOperatorState(res.operator);
      setFeedback({ type: "success", text: res.message });
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    }
  }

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

      const cleanedServices = draftServices.map((s) => ({
        ...(s._id ? { _id: s._id } : {}),
        ...(s.serviceCode ? { serviceCode: s.serviceCode } : {}),
        machineryType: s.machineryType,
        machineTitle: s.machineTitle,
        experienceYears: Number(s.experienceYears) || 0,
        pricePerDay: s.pricePerDay !== "" ? Number(s.pricePerDay) : undefined,
        pricePerHour: s.pricePerHour !== "" ? Number(s.pricePerHour) : undefined,
        pricePerAcre: s.pricePerAcre !== "" ? Number(s.pricePerAcre) : undefined,
        serviceArea: s.serviceArea,
        certificateNumber: s.certificateNumber,
        description: s.description,
        images: Array.isArray(s.images) ? s.images : [],
        isActive: s.isActive !== undefined ? Boolean(s.isActive) : true,
      }));

      const res = await apiRequest("/api/operator/me", {
        method: "PATCH",
        body: {
          skills: skills
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
          machineryServices: cleanedServices,
          languages: languages
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
          bio,
          cnicNumber,
          licenseNumber,
          licenseImage,
          experienceCertificateImage,
          emergencyContact,
          serviceArea,
          isAvailable,
          submitVerification: true,
        },
      });
      if (res.operator) syncOperatorState(res.operator);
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
    <div className="db-stack">
      {feedback.text && (
        <p
          className={`db-feedback ${
            feedback.type === "error"
              ? "db-feedback-error"
              : "db-feedback-success"
          }`}
          role="status"
        >
          {feedback.text}
        </p>
      )}

      {/* Section 1: Dedicated Multi-Machinery Services Manager */}
      <section className="db-section">
        <div className="db-section-head">
          <div>
            <h2>My Machinery Operation Services ({machineryServices.length})</h2>
            <p className="db-meta">
              Add a separate section and separate photos for every type of machinery you can operate.
            </p>
          </div>
          {!showServiceForm && (
            <button
              type="button"
              className="db-btn db-btn-primary"
              onClick={handleOpenNewServiceForm}
            >
              + Add Machinery Service
            </button>
          )}
        </div>

        {submittedService && !showServiceForm && (
          <div style={{ marginBottom: "18px" }}>
            <SubmittedBanner
              title="Form Submitted Successfully"
              subtitle={`Your ${CATEGORY_LABELS[submittedService.machineryType] || submittedService.machineryType} service (${submittedService.serviceCode || ""}) with ${submittedService.images?.length || 0} photo(s) has been sent for Admin review.`}
              buttonLabel="+ Add Another Machinery Service"
              onAction={handleOpenNewServiceForm}
            />
          </div>
        )}

        {showServiceForm && (
          <form className="db-add-eq-form" onSubmit={handleSaveSingleService}>
            <ServiceSectionFields
              section={serviceForm}
              index={editingServiceId ? 0 : machineryServices.length}
              titlePrefix={editingServiceId ? "Edit Service" : "New Machinery Service"}
              canRemove={false}
              onChange={(field, val) =>
                setServiceForm((prev) => ({ ...prev, [field]: val }))
              }
            />
            <div className="db-card-actions" style={{ marginTop: "14px" }}>
              <button
                type="submit"
                className="db-btn db-btn-primary"
                disabled={savingService}
              >
                {savingService
                  ? "Saving Service..."
                  : editingServiceId
                    ? "Save & Resubmit Service"
                    : "Submit Machinery Service"}
              </button>
              <button
                type="button"
                className="db-btn db-btn-secondary"
                onClick={() => {
                  setShowServiceForm(false);
                  setEditingServiceId("");
                }}
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {machineryServices.length === 0 ? (
          <p className="db-empty">
            No separate machinery services added yet. Click &ldquo;+ Add Machinery Service&rdquo; or add sections in your KYC form below.
          </p>
        ) : (
          <div className="db-cards-list">
            {machineryServices.map((srv) => (
              <article key={srv._id || srv.serviceCode} className="db-card">
                <div className="db-card-top">
                  <div>
                    <span className="db-mono">
                      {srv.serviceCode || "SRV"} · {CATEGORY_LABELS[srv.machineryType] || srv.machineryType}
                    </span>
                    <h3>
                      {CATEGORY_LABELS[srv.machineryType] || srv.machineryType} Operator
                      {srv.machineTitle ? ` — ${srv.machineTitle}` : ""}
                    </h3>
                    <p className="db-meta">
                      Experience: {srv.experienceYears || 0} yr(s) · Day:{" "}
                      {formatPKR(srv.pricePerDay)} · Hour:{" "}
                      {formatPKR(srv.pricePerHour)} · Acre:{" "}
                      {formatPKR(srv.pricePerAcre)}
                      {srv.certificateNumber ? ` · Cert: ${srv.certificateNumber}` : ""}
                    </p>
                  </div>
                  <div className="db-badges">
                    <span
                      className={`db-status db-status-${srv.verificationStatus || "pending"}`}
                    >
                      {(srv.verificationStatus || "pending").replace("_", " ")}
                    </span>
                    <span
                      className={`db-status ${
                        srv.isActive !== false ? "db-status-active" : "db-status-suspended"
                      }`}
                    >
                      {srv.isActive !== false ? "Active" : "Paused"}
                    </span>
                  </div>
                </div>

                {srv.description && (
                  <p className="db-meta" style={{ marginTop: "8px" }}>
                    {srv.description}
                  </p>
                )}

                {srv.verificationNote && (
                  <p className="db-feedback db-feedback-error" style={{ marginTop: "10px" }}>
                    <strong>Admin Note:</strong> {srv.verificationNote}
                  </p>
                )}

                {Array.isArray(srv.images) && srv.images.length > 0 && (
                  <div className="db-photo-strip" style={{ marginTop: "10px" }}>
                    {srv.images.map((imgUrl, idx) => (
                      <a
                        key={`${imgUrl}-${idx}`}
                        href={imgUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <img
                          src={imgUrl}
                          alt={`${srv.machineryType} service ${idx + 1}`}
                        />
                      </a>
                    ))}
                  </div>
                )}

                <div className="db-card-actions">
                  <button
                    type="button"
                    className="db-btn db-btn-secondary"
                    onClick={() => handleOpenEditService(srv)}
                  >
                    Edit Service &amp; Photos
                  </button>
                  <button
                    type="button"
                    className="db-btn db-btn-secondary"
                    onClick={() => handleToggleServiceActive(srv)}
                  >
                    {srv.isActive !== false ? "Pause Service" : "Activate Service"}
                  </button>
                  <button
                    type="button"
                    className="db-btn db-btn-danger"
                    onClick={() => handleDeleteService(srv)}
                  >
                    Remove
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Section 2: Core Operator Profile, License & KYC */}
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

        {!showForm &&
          (justSubmitted || ["pending", "approved"].includes(verificationStatus)) && (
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
                    : "Your CNIC, driving license, machinery service sections, and photos are waiting for Admin review."
                }
                buttonLabel="Edit / Update Profile & KYC"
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
                required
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
              <label>Base Service Area (Districts / Tehsils) *</label>
              <input
                type="text"
                placeholder="e.g. Dera Ghazi Khan, Kot Chutta, Taunsa Sharif"
                value={serviceArea}
                onChange={(e) => setServiceArea(e.target.value)}
                required
              />
            </div>

            <div className="db-field">
              <label>General Skills (comma-separated)</label>
              <input
                type="text"
                placeholder="e.g. Laser Leveling, Deep Plowing, Night Shift"
                value={skills}
                onChange={(e) => setSkills(e.target.value)}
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
              <label>Emergency Contact</label>
              <input
                type="tel"
                placeholder="03XX-XXXXXXX"
                value={emergencyContact}
                onChange={(e) => setEmergencyContact(e.target.value)}
              />
            </div>

            <div className="db-field db-field-full">
              <label>Overall Experience Bio</label>
              <textarea
                rows="2"
                placeholder="Describe your overall field operator background..."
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
                label="General Training / Experience Certificate (Optional)"
                value={experienceCertificateImage}
                onChange={setExperienceCertificateImage}
              />
            </div>

            <div className="db-field db-field-full">
              <div className="op-sections-header">
                <div>
                  <h3>Machinery Services &amp; Separate Images ({draftServices.length})</h3>
                  <p className="db-meta">
                    Fill a separate section and upload separate photos for each machine type you operate.
                  </p>
                </div>
                <button
                  type="button"
                  className="db-btn db-btn-secondary"
                  onClick={handleAddDraftSection}
                >
                  + Add Another Machinery Section
                </button>
              </div>

              <div className="op-services-stack">
                {draftServices.map((section, idx) => (
                  <ServiceSectionFields
                    key={section.localKey}
                    section={section}
                    index={idx}
                    canRemove={draftServices.length > 1}
                    onRemove={() => handleRemoveDraftSection(idx)}
                    onChange={(field, val) => handleDraftChange(idx, field, val)}
                  />
                ))}
              </div>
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
                {saving
                  ? "Submitting..."
                  : "Save & Submit Profile, Services & KYC"}
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
