import { useState } from "react";
import LocationPicker from "../LocationPicker.jsx";
import FileUploader from "../FileUploader.jsx";
import SubmittedBanner from "../SubmittedBanner.jsx";
import { INITIAL_LAUNCH_AREA } from "../../data/pakistanLocations.js";
import { apiRequest, CATEGORY_LABELS, formatPKR } from "../../utils/api.js";

export default function OwnerEquipmentPanel({ equipment, onRefresh }) {
  const [showAddForm, setShowAddForm] = useState(equipment.length === 0);
  const [submittedEq, setSubmittedEq] = useState(null);
  const [feedback, setFeedback] = useState({ type: "", text: "" });
  const [submitting, setSubmitting] = useState(false);

  const [name, setName] = useState("");
  const [category, setCategory] = useState("tractor");
  const [brand, setBrand] = useState("");
  const [model, setModel] = useState("");
  const [manufacturingYear, setManufacturingYear] = useState("");
  const [horsepower, setHorsepower] = useState("");
  const [capacity, setCapacity] = useState("");
  const [registrationOrSerialNumber, setRegistrationOrSerialNumber] = useState("");
  const [conditionNotes, setConditionNotes] = useState("");
  const [compatibleCrops, setCompatibleCrops] = useState("Wheat, Cotton, Sugarcane");
  const [pricePerDay, setPricePerDay] = useState("");
  const [pricePerHour, setPricePerHour] = useState("");
  const [pricePerAcre, setPricePerAcre] = useState("");
  const [images, setImages] = useState([]);
  const [ownershipDocument, setOwnershipDocument] = useState("");
  const [description, setDescription] = useState("");
  const [operatorIncluded, setOperatorIncluded] = useState(false);
  const [fuelIncluded, setFuelIncluded] = useState(false);
  const [deliveryAvailable, setDeliveryAvailable] = useState(false);
  const [deliveryFee, setDeliveryFee] = useState("");
  const [geoLocation, setGeoLocation] = useState({
    province: INITIAL_LAUNCH_AREA.province,
    district: INITIAL_LAUNCH_AREA.district,
    tehsil: "",
    lat: INITIAL_LAUNCH_AREA.coordinates.lat,
    lng: INITIAL_LAUNCH_AREA.coordinates.lng,
  });

  const [blockEqId, setBlockEqId] = useState("");
  const [blockStart, setBlockStart] = useState("");
  const [blockEnd, setBlockEnd] = useState("");
  const [blockReason, setBlockReason] = useState("");

  const [maintEqId, setMaintEqId] = useState("");
  const [maintDesc, setMaintDesc] = useState("");
  const [maintDate, setMaintDate] = useState("");
  const [maintCost, setMaintCost] = useState("");

  async function handleAddEquipment(event) {
    event.preventDefault();
    setFeedback({ type: "", text: "" });
    setSubmitting(true);

    try {
      const locationLabel =
        [geoLocation.tehsil, geoLocation.district].filter(Boolean).join(", ") ||
        geoLocation.district;

      const res = await apiRequest("/api/equipment/add_equipment", {
        method: "POST",
        body: {
          name,
          category,
          brand,
          model,
          manufacturingYear: manufacturingYear ? Number(manufacturingYear) : undefined,
          horsepower,
          capacity,
          registrationOrSerialNumber,
          ownershipDocument,
          conditionNotes,
          compatibleCrops: compatibleCrops
            .split(",")
            .map((c) => c.trim())
            .filter(Boolean),
          province: geoLocation.province,
          district: geoLocation.district,
          tehsil: geoLocation.tehsil,
          location: locationLabel,
          locationGeo: {
            type: "Point",
            coordinates: [Number(geoLocation.lng), Number(geoLocation.lat)],
          },
          pricePerDay: pricePerDay ? Number(pricePerDay) : undefined,
          pricePerHour: pricePerHour ? Number(pricePerHour) : undefined,
          pricePerAcre: pricePerAcre ? Number(pricePerAcre) : undefined,
          images,
          description,
          operatorIncluded,
          fuelIncluded,
          deliveryAvailable,
          deliveryFee: deliveryFee ? Number(deliveryFee) : 0,
        },
      });

      setSubmittedEq(res.equipment);
      setShowAddForm(false);
      setName("");
      setBrand("");
      setModel("");
      setManufacturingYear("");
      setHorsepower("");
      setCapacity("");
      setRegistrationOrSerialNumber("");
      setConditionNotes("");
      setPricePerDay("");
      setPricePerHour("");
      setPricePerAcre("");
      setImages([]);
      setOwnershipDocument("");
      setDescription("");
      await onRefresh();
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleStatusToggle(item, nextStatus) {
    setFeedback({ type: "", text: "" });
    try {
      await apiRequest(`/api/equipment/${item._id}`, {
        method: "PATCH",
        body: { status: nextStatus },
      });
      setFeedback({ type: "success", text: `Updated ${item.name} to ${nextStatus}.` });
      await onRefresh();
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    }
  }

  async function handleResubmit(item) {
    setFeedback({ type: "", text: "" });
    try {
      await apiRequest(`/api/equipment/${item._id}`, {
        method: "PATCH",
        body: { resubmit: true },
      });
      setFeedback({
        type: "success",
        text: `${item.name} resubmitted for Admin review.`,
      });
      await onRefresh();
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    }
  }

  async function handleDelete(item) {
    setFeedback({ type: "", text: "" });
    try {
      const res = await apiRequest(`/api/equipment/${item._id}`, {
        method: "DELETE",
      });
      setFeedback({ type: "success", text: res.message });
      await onRefresh();
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    }
  }

  async function handleBlockSubmit(event) {
    event.preventDefault();
    setFeedback({ type: "", text: "" });
    try {
      const res = await apiRequest("/api/availability/add_availability", {
        method: "POST",
        body: {
          equipment: blockEqId,
          startDate: blockStart,
          endDate: blockEnd,
          isAvailable: false,
          reason: blockReason,
        },
      });
      setFeedback({ type: "success", text: res.message });
      setBlockEqId("");
      setBlockStart("");
      setBlockEnd("");
      setBlockReason("");
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    }
  }

  async function handleMaintSubmit(event) {
    event.preventDefault();
    setFeedback({ type: "", text: "" });
    try {
      const res = await apiRequest("/api/maintenance-record/add_maintenance_record", {
        method: "POST",
        body: {
          equipment: maintEqId,
          description: maintDesc,
          maintenanceDate: maintDate,
          cost: maintCost ? Number(maintCost) : 0,
        },
      });
      setFeedback({ type: "success", text: res.message });
      setMaintEqId("");
      setMaintDesc("");
      setMaintDate("");
      setMaintCost("");
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    }
  }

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

      <section className="db-section">
        <div className="db-section-head">
          <h2>My Equipment Fleet ({equipment.length})</h2>
          {!showAddForm && (
            <button
              type="button"
              className="db-btn db-btn-primary"
              onClick={() => {
                setSubmittedEq(null);
                setShowAddForm(true);
              }}
            >
              + Add New Equipment
            </button>
          )}
        </div>

        {submittedEq && !showAddForm && (
          <div style={{ marginBottom: "20px" }}>
            <SubmittedBanner
              title="Form Submitted Successfully"
              subtitle={`Machine "${submittedEq.name}" (${submittedEq.equipmentCode || submittedEq._id}) has been sent to Admin for verification and approval.`}
              buttonLabel="+ Add Another Machine"
              onAction={() => {
                setSubmittedEq(null);
                setShowAddForm(true);
              }}
            />
          </div>
        )}

        {showAddForm && (
          <form className="db-form-grid db-add-eq-form" onSubmit={handleAddEquipment}>
            <div className="db-field">
              <label>Machine Name *</label>
              <input
                type="text"
                placeholder="e.g. Massey Ferguson 385"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="db-field">
              <label>Category *</label>
              <select value={category} onChange={(e) => setCategory(e.target.value)}>
                {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div className="db-field">
              <label>Brand</label>
              <input
                type="text"
                placeholder="e.g. Massey Ferguson"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
              />
            </div>

            <div className="db-field">
              <label>Model</label>
              <input
                type="text"
                placeholder="e.g. MF 385"
                value={model}
                onChange={(e) => setModel(e.target.value)}
              />
            </div>

            <div className="db-field">
              <label>Manufacturing Year</label>
              <input
                type="number"
                min="1980"
                max="2030"
                placeholder="e.g. 2023"
                value={manufacturingYear}
                onChange={(e) => setManufacturingYear(e.target.value)}
              />
            </div>

            <div className="db-field">
              <label>Horsepower</label>
              <input
                type="text"
                placeholder="e.g. 85 HP"
                value={horsepower}
                onChange={(e) => setHorsepower(e.target.value)}
              />
            </div>

            <div className="db-field">
              <label>Work Capacity</label>
              <input
                type="text"
                placeholder="e.g. 12 acres/day or 600L"
                value={capacity}
                onChange={(e) => setCapacity(e.target.value)}
              />
            </div>

            <div className="db-field">
              <label>Registration / Chassis / Serial No.</label>
              <input
                type="text"
                placeholder="e.g. DGK-2023-8841"
                value={registrationOrSerialNumber}
                onChange={(e) => setRegistrationOrSerialNumber(e.target.value)}
              />
            </div>

            <div className="db-field">
              <label>Compatible Crops (comma-separated)</label>
              <input
                type="text"
                placeholder="Wheat, Cotton, Sugarcane"
                value={compatibleCrops}
                onChange={(e) => setCompatibleCrops(e.target.value)}
              />
            </div>

            <div className="db-field">
              <label>Price Per Day (PKR)</label>
              <input
                type="number"
                min="0"
                placeholder="e.g. 9500"
                value={pricePerDay}
                onChange={(e) => setPricePerDay(e.target.value)}
              />
            </div>

            <div className="db-field">
              <label>Price Per Hour (PKR)</label>
              <input
                type="number"
                min="0"
                placeholder="e.g. 1800"
                value={pricePerHour}
                onChange={(e) => setPricePerHour(e.target.value)}
              />
            </div>

            <div className="db-field">
              <label>Price Per Acre (PKR)</label>
              <input
                type="number"
                min="0"
                placeholder="e.g. 2200"
                value={pricePerAcre}
                onChange={(e) => setPricePerAcre(e.target.value)}
              />
            </div>

            <div className="db-field db-field-full">
              <FileUploader
                label="Equipment Photos (Up to 6 real photos)"
                helper="Upload clear photos of front, side, engine, and attachments"
                multiple
                value={images}
                onChange={setImages}
                accept="image/jpeg,image/png,image/webp"
              />
            </div>

            <div className="db-field db-field-full">
              <FileUploader
                label="Machine Registration Book / Invoice"
                helper="Ownership document for this specific machine (JPG/PNG/PDF)"
                value={ownershipDocument}
                onChange={setOwnershipDocument}
              />
            </div>

            <div className="db-field db-field-full">
              <LocationPicker
                value={geoLocation}
                onChange={setGeoLocation}
                compact
                title="Machine Hub Location & Live GPS Pin"
              />
            </div>

            <div className="db-field db-field-full">
              <label>Condition &amp; Service Notes</label>
              <input
                type="text"
                placeholder="e.g. New rear tires, 1200 engine hours, recently serviced"
                value={conditionNotes}
                onChange={(e) => setConditionNotes(e.target.value)}
              />
            </div>

            <div className="db-field db-field-full">
              <label>Description</label>
              <textarea
                rows="2"
                placeholder="Describe attachments, ideal soil/crop work, and nearby tehsils served..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            <div className="db-checkboxes db-field-full">
              <label>
                <input
                  type="checkbox"
                  checked={operatorIncluded}
                  onChange={(e) => setOperatorIncluded(e.target.checked)}
                />
                Operator included in price
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={fuelIncluded}
                  onChange={(e) => setFuelIncluded(e.target.checked)}
                />
                Fuel included in price
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={deliveryAvailable}
                  onChange={(e) => setDeliveryAvailable(e.target.checked)}
                />
                Delivery to farm available
              </label>
              {deliveryAvailable && (
                <input
                  type="number"
                  min="0"
                  placeholder="Delivery fee (PKR)"
                  value={deliveryFee}
                  onChange={(e) => setDeliveryFee(e.target.value)}
                  style={{
                    padding: "6px 10px",
                    border: "1px solid #d5e1d8",
                    borderRadius: "6px",
                  }}
                />
              )}
            </div>

            <div className="db-card-actions db-field-full">
              <button type="submit" className="db-btn db-btn-primary" disabled={submitting}>
                {submitting ? "Submitting..." : "Submit Equipment for Admin Approval"}
              </button>
              {equipment.length > 0 && (
                <button
                  type="button"
                  className="db-btn db-btn-secondary"
                  onClick={() => setShowAddForm(false)}
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        )}

        {equipment.length === 0 ? (
          <p className="db-empty">You have not added any equipment yet.</p>
        ) : (
          <div className="db-cards-list">
            {equipment.map((item) => (
              <article key={item._id} className="db-card">
                <div className="db-card-top">
                  <div className="db-fleet-title">
                    {item.images?.[0] && (
                      <img
                        src={item.images[0]}
                        alt={item.name}
                        className="eq-fleet-thumb"
                      />
                    )}
                    <div>
                      <span className="db-mono">
                        {item.equipmentCode || item._id.slice(-6)}
                      </span>
                      <h3>{item.name}</h3>
                      <p className="db-meta">
                        {CATEGORY_LABELS[item.category]} · {item.location} ·{" "}
                        {formatPKR(
                          item.pricePerDay || item.pricePerHour || item.pricePerAcre,
                        )}
                        {item.registrationOrSerialNumber
                          ? ` · Reg: ${item.registrationOrSerialNumber}`
                          : ""}
                      </p>
                    </div>
                  </div>
                  <div className="db-badges">
                    <span className={`db-status db-status-${item.verificationStatus}`}>
                      {item.verificationStatus.replace("_", " ")}
                    </span>
                    <span className={`db-status db-status-${item.status}`}>
                      {item.status}
                    </span>
                  </div>
                </div>

                {item.moderationReason && (
                  <p className="db-feedback db-feedback-error" style={{ marginTop: "10px" }}>
                    <strong>Admin Note:</strong> {item.moderationReason}
                  </p>
                )}

                <div className="db-card-actions">
                  {["rejected", "changes_requested"].includes(
                    item.verificationStatus,
                  ) && (
                    <button
                      type="button"
                      className="db-btn db-btn-primary"
                      onClick={() => handleResubmit(item)}
                    >
                      Resubmit for Review
                    </button>
                  )}
                  {item.status !== "available" && (
                    <button
                      type="button"
                      className="db-btn db-btn-primary"
                      onClick={() => handleStatusToggle(item, "available")}
                    >
                      Set Available
                    </button>
                  )}
                  {item.status !== "maintenance" && (
                    <button
                      type="button"
                      className="db-btn db-btn-secondary"
                      onClick={() => handleStatusToggle(item, "maintenance")}
                    >
                      Set Maintenance
                    </button>
                  )}
                  <button
                    type="button"
                    className="db-btn db-btn-secondary"
                    onClick={() => setBlockEqId(item._id)}
                  >
                    Block Dates
                  </button>
                  <button
                    type="button"
                    className="db-btn db-btn-secondary"
                    onClick={() => setMaintEqId(item._id)}
                  >
                    Add Service Record
                  </button>
                  <button
                    type="button"
                    className="db-btn db-btn-danger"
                    onClick={() => handleDelete(item)}
                  >
                    Remove
                  </button>
                </div>

                {blockEqId === item._id && (
                  <form className="db-inline-form" onSubmit={handleBlockSubmit}>
                    <input
                      type="date"
                      value={blockStart}
                      onChange={(e) => setBlockStart(e.target.value)}
                      required
                    />
                    <input
                      type="date"
                      value={blockEnd}
                      onChange={(e) => setBlockEnd(e.target.value)}
                      required
                    />
                    <input
                      type="text"
                      placeholder="Reason (e.g. Owner farm work)"
                      value={blockReason}
                      onChange={(e) => setBlockReason(e.target.value)}
                    />
                    <button type="submit" className="db-btn db-btn-primary">
                      Save Block
                    </button>
                    <button
                      type="button"
                      className="db-btn db-btn-secondary"
                      onClick={() => setBlockEqId("")}
                    >
                      Close
                    </button>
                  </form>
                )}

                {maintEqId === item._id && (
                  <form className="db-inline-form" onSubmit={handleMaintSubmit}>
                    <input
                      type="date"
                      value={maintDate}
                      onChange={(e) => setMaintDate(e.target.value)}
                      required
                    />
                    <input
                      type="text"
                      placeholder="Service description (e.g. Engine oil & filter)"
                      value={maintDesc}
                      onChange={(e) => setMaintDesc(e.target.value)}
                      required
                    />
                    <input
                      type="number"
                      min="0"
                      placeholder="Cost (PKR)"
                      value={maintCost}
                      onChange={(e) => setMaintCost(e.target.value)}
                    />
                    <button type="submit" className="db-btn db-btn-primary">
                      Save Record
                    </button>
                    <button
                      type="button"
                      className="db-btn db-btn-secondary"
                      onClick={() => setMaintEqId("")}
                    >
                      Close
                    </button>
                  </form>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
