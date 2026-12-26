import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import SubmittedBanner from "../SubmittedBanner.jsx";
import { useAuth } from "../../context/useAuth.js";
import { optimizeImageUrl } from "../../utils/useSeo.js";
import {
  apiRequest,
  CATEGORY_LABELS,
  formatPKR,
} from "../../utils/api.js";

export default function FarmerOperatorsPanel({ onBookingCreated }) {
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const [operators, setOperators] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");

  // Active booking form state
  const [bookingTarget, setBookingTarget] = useState(null); // { operator, serviceId, machineryType }
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [rentalUnit, setRentalUnit] = useState("day");
  const [quantity, setQuantity] = useState("");
  const [acres, setAcres] = useState("");
  const [fieldLocation, setFieldLocation] = useState("");
  const [detectingGps, setDetectingGps] = useState(false);

  const [quote, setQuote] = useState(null);
  const [quoteError, setQuoteError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [submittedBooking, setSubmittedBooking] = useState(null);

  useEffect(() => {
    let active = true;
    apiRequest("/api/operator")
      .then((res) => {
        if (active) {
          setOperators(res.operators || []);
          setError("");
        }
      })
      .catch((err) => {
        if (active) setError(err.message || "Could not load verified operators.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  function openBookingForm(op, srv = null) {
    if (!isAuthenticated) {
      navigate("/login");
      return;
    }
    if (user?.role !== "farmer") {
      setError("Only Farmer accounts can submit operator booking requests.");
      return;
    }
    const defaultService =
      srv ||
      (op.machineryServices && op.machineryServices[0]) ||
      null;
    const defaultType =
      defaultService?.machineryType ||
      op.machineryTypes?.[0] ||
      "tractor";

    setBookingTarget({
      operator: op,
      serviceId: defaultService?._id || "",
      machineryType: defaultType,
    });
    setQuote(null);
    setQuoteError("");
    setSubmitError("");
    setSubmittedBooking(null);
    setRentalUnit(
      defaultService?.pricePerDay || op.pricePerDay
        ? "day"
        : defaultService?.pricePerHour || op.pricePerHour
          ? "hour"
          : "acre",
    );
  }

  function handleDetectGps() {
    if (!navigator.geolocation) {
      setSubmitError("Geolocation is not supported by your browser.");
      return;
    }
    setDetectingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(5));
        const lng = Number(pos.coords.longitude.toFixed(5));
        setFieldLocation(`DG Khan Field GPS: ${lat}, ${lng}`);
        setDetectingGps(false);
      },
      () => {
        setSubmitError("Could not read GPS. Please enter your Mouza/Tehsil manually.");
        setDetectingGps(false);
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  async function handleCheckQuote() {
    if (!bookingTarget?.operator || !startDate || !endDate) {
      setQuoteError("Please choose start date and end date first.");
      return;
    }
    setQuoteError("");
    setQuote(null);
    try {
      const res = await apiRequest("/api/booking/quote", {
        method: "POST",
        body: {
          operator: bookingTarget.operator._id,
          machineryType: bookingTarget.machineryType,
          startDate,
          endDate,
          rentalUnit,
          quantity: quantity ? Number(quantity) : undefined,
          acres: acres ? Number(acres) : undefined,
        },
      });
      setQuote(res);
    } catch (err) {
      setQuoteError(err.message);
    }
  }

  async function handleSubmitBooking(event) {
    event.preventDefault();
    if (!bookingTarget?.operator) return;
    setSubmitError("");
    setSubmitting(true);
    try {
      const res = await apiRequest("/api/booking/add_booking", {
        method: "POST",
        body: {
          bookingType: "operator",
          operator: bookingTarget.operator._id,
          operatorServiceId: bookingTarget.serviceId || undefined,
          machineryType: bookingTarget.machineryType,
          startDate,
          endDate,
          rentalUnit,
          quantity: quantity ? Number(quantity) : undefined,
          acres: acres ? Number(acres) : undefined,
          fieldLocation,
        },
      });
      setSubmittedBooking(res.booking);
      setQuote(null);
      window.dispatchEvent(new Event("km:notifications-updated"));
      if (onBookingCreated) {
        await onBookingCreated(false);
      }
    } catch (err) {
      setSubmitError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  const filteredOperators = operators.filter((op) => {
    const services = op.machineryServices || [];
    const fallbackTypes = op.machineryTypes || [];
    const matchesType =
      typeFilter === "all" ||
      services.some((s) => s.machineryType === typeFilter) ||
      fallbackTypes.includes(typeFilter);

    if (!matchesType) return false;

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const hay = [
        op.operatorCode,
        op.user?.name,
        op.serviceArea,
        op.bio,
        ...fallbackTypes,
        ...services.map((s) => `${s.machineryType} ${s.machineTitle} ${s.serviceCode}`),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    }
    return true;
  });

  if (loading) {
    return (
      <section className="db-section">
        <p className="db-empty">Loading verified operators...</p>
      </section>
    );
  }

  return (
    <section className="db-section">
      <div className="db-section-head">
        <div>
          <h2>Verified Skilled Operators ({filteredOperators.length})</h2>
          <p className="db-meta">
            Book Admin-approved machinery operators directly for your own tractors, harvesters, or sprayers.
          </p>
        </div>
        <div className="adm-filters">
          <input
            type="text"
            className="db-select"
            placeholder="Search operator, ID, tehsil, machine..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            className="db-select"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
          >
            <option value="all">All Machinery Types</option>
            {Object.entries(CATEGORY_LABELS).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <p className="db-feedback db-feedback-error" role="alert">
          {error}
        </p>
      )}

      {filteredOperators.length === 0 ? (
        <p className="db-empty">
          No approved verified operators match your filter right now.
        </p>
      ) : (
        <div className="db-cards-list">
          {filteredOperators.map((op) => {
            const services = op.machineryServices || [];
            const isFormOpenHere = bookingTarget?.operator?._id === op._id;

            return (
              <article key={op._id} className="db-card">
                <div className="db-card-top">
                  <div className="db-fleet-title">
                    {op.user?.profilePhoto && (
                      <img
                        src={optimizeImageUrl(op.user.profilePhoto, 200)}
                        alt={`${op.user?.name || "Operator"} in ${op.serviceArea || "Dera Ghazi Khan"}`}
                        className="eq-fleet-thumb"
                        loading="lazy"
                        decoding="async"
                      />
                    )}
                    <div>
                      <span className="db-mono">
                        {op.operatorCode || "OPR"} · Verified Operator
                      </span>
                      <h3>{op.user?.name || "Skilled Operator"}</h3>
                      <p className="db-meta">
                        Area: <strong>{op.serviceArea}</strong> · Experience:{" "}
                        <strong>{op.experienceYears || 0} yr(s)</strong>
                        {op.languages?.length
                          ? ` · Languages: ${op.languages.join(", ")}`
                          : ""}
                      </p>
                    </div>
                  </div>
                  <div className="db-badges">
                    <span className="db-status db-status-approved">
                      Admin Verified
                    </span>
                    <span className="db-status db-status-active">
                      Available
                    </span>
                  </div>
                </div>

                {op.bio && (
                  <p className="db-meta" style={{ marginTop: "8px" }}>
                    {op.bio}
                  </p>
                )}

                {services.length > 0 ? (
                  <div className="op-farmer-services-grid">
                    {services.map((srv) => {
                      const srvLabel =
                        CATEGORY_LABELS[srv.machineryType] || srv.machineryType;
                      return (
                        <div
                          key={srv._id || srv.serviceCode}
                          className="op-farmer-service-card"
                        >
                          <div className="op-farmer-service-head">
                            <div>
                              <span className="db-mono">
                                {srv.serviceCode || "SRV"} · {srvLabel}
                              </span>
                              <h4>
                                {srvLabel}
                                {srv.machineTitle ? ` — ${srv.machineTitle}` : ""}
                              </h4>
                              <p className="db-meta">
                                Experience: {srv.experienceYears || 0} yr(s) · Day:{" "}
                                <strong>{formatPKR(srv.pricePerDay)}</strong> · Hour:{" "}
                                <strong>{formatPKR(srv.pricePerHour)}</strong> · Acre:{" "}
                                <strong>{formatPKR(srv.pricePerAcre)}</strong>
                              </p>
                            </div>
                            <button
                              type="button"
                              className="db-btn db-btn-primary"
                              onClick={() => openBookingForm(op, srv)}
                            >
                              Book {srvLabel} Operator
                            </button>
                          </div>

                          {srv.description && (
                            <p className="db-meta" style={{ marginTop: "6px" }}>
                              {srv.description}
                            </p>
                          )}

                          {Array.isArray(srv.images) && srv.images.length > 0 && (
                            <div className="db-photo-strip" style={{ marginTop: "8px" }}>
                              {srv.images.map((imgUrl, idx) => (
                                <a
                                  key={`${imgUrl}-${idx}`}
                                  href={imgUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                >
                                  <img
                                    src={optimizeImageUrl(imgUrl, 400)}
                                    alt={`${srvLabel} machine service photo ${idx + 1} in ${op.serviceArea || "DG Khan Division"}`}
                                    loading="lazy"
                                    decoding="async"
                                  />
                                </a>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="db-card-actions" style={{ marginTop: "12px" }}>
                    <span className="db-meta">
                      Machinery:{" "}
                      {(op.machineryTypes || [])
                        .map((t) => CATEGORY_LABELS[t] || t)
                        .join(", ") || "General Farm Machinery"}{" "}
                      · Day: {formatPKR(op.pricePerDay)} · Hour:{" "}
                      {formatPKR(op.pricePerHour)}
                    </span>
                    <button
                      type="button"
                      className="db-btn db-btn-primary"
                      onClick={() => openBookingForm(op, null)}
                    >
                      Book This Operator
                    </button>
                  </div>
                )}

                {isFormOpenHere && (
                  <div className="op-book-drawer">
                    {submittedBooking ? (
                      <SubmittedBanner
                        title="Form Submitted Successfully"
                        subtitle={`Operator booking ${submittedBooking.bookingNumber || ""} sent to ${op.user?.name || "Operator"}. Contact details unlock inside My Bookings.`}
                        buttonLabel="View My Bookings"
                        onAction={() => {
                          setBookingTarget(null);
                          setSubmittedBooking(null);
                          if (onBookingCreated) onBookingCreated(true);
                        }}
                      />
                    ) : (
                      <form onSubmit={handleSubmitBooking} className="db-form-grid">
                        <div className="db-field db-field-full">
                          <div className="op-service-form-head" style={{ marginBottom: "6px" }}>
                            <h4>
                              Request Operator: {op.user?.name} ({op.operatorCode})
                            </h4>
                            <button
                              type="button"
                              className="db-btn db-btn-secondary"
                              onClick={() => setBookingTarget(null)}
                            >
                              Close
                            </button>
                          </div>
                        </div>

                        {services.length > 0 && (
                          <div className="db-field db-field-full">
                            <label>Which Machinery Will Operator Run? *</label>
                            <select
                              value={bookingTarget.serviceId || bookingTarget.machineryType}
                              onChange={(e) => {
                                const picked = services.find(
                                  (s) =>
                                    s._id === e.target.value ||
                                    s.machineryType === e.target.value,
                                );
                                setBookingTarget((prev) => ({
                                  ...prev,
                                  serviceId: picked?._id || "",
                                  machineryType:
                                    picked?.machineryType || e.target.value,
                                }));
                                setQuote(null);
                              }}
                            >
                              {services.map((s) => (
                                <option key={s._id || s.machineryType} value={s._id || s.machineryType}>
                                  {CATEGORY_LABELS[s.machineryType] || s.machineryType}
                                  {s.machineTitle ? ` — ${s.machineTitle}` : ""} (Day:{" "}
                                  {formatPKR(s.pricePerDay)} · Hr:{" "}
                                  {formatPKR(s.pricePerHour)} · Acre:{" "}
                                  {formatPKR(s.pricePerAcre)})
                                </option>
                              ))}
                            </select>
                          </div>
                        )}

                        <div className="db-field">
                          <label>Start Date *</label>
                          <input
                            type="date"
                            min={new Date().toISOString().split("T")[0]}
                            value={startDate}
                            onChange={(e) => setStartDate(e.target.value)}
                            required
                          />
                        </div>

                        <div className="db-field">
                          <label>End Date *</label>
                          <input
                            type="date"
                            min={startDate || new Date().toISOString().split("T")[0]}
                            value={endDate}
                            onChange={(e) => setEndDate(e.target.value)}
                            required
                          />
                        </div>

                        <div className="db-field">
                          <label>Billing Unit</label>
                          <select
                            value={rentalUnit}
                            onChange={(e) => {
                              setRentalUnit(e.target.value);
                              setQuote(null);
                            }}
                          >
                            <option value="day">Per Day</option>
                            <option value="hour">Per Hour</option>
                            <option value="acre">Per Acre</option>
                          </select>
                        </div>

                        {rentalUnit === "hour" && (
                          <div className="db-field">
                            <label>Estimated Hours</label>
                            <input
                              type="number"
                              min="1"
                              placeholder="e.g. 6"
                              value={quantity}
                              onChange={(e) => setQuantity(e.target.value)}
                            />
                          </div>
                        )}

                        {rentalUnit === "acre" && (
                          <div className="db-field">
                            <label>Farm Acres</label>
                            <input
                              type="number"
                              min="1"
                              placeholder="e.g. 10"
                              value={acres}
                              onChange={(e) => setAcres(e.target.value)}
                              required
                            />
                          </div>
                        )}

                        <div className="db-field db-field-full">
                          <div className="pd-label-row">
                            <label>Farm / Field Location (Dera Ghazi Khan Division) *</label>
                            <button
                              type="button"
                              className="db-btn db-btn-secondary"
                              style={{ minHeight: "30px", padding: "4px 10px", fontSize: "12px" }}
                              onClick={handleDetectGps}
                              disabled={detectingGps}
                            >
                              {detectingGps ? "Detecting GPS..." : "Use Live GPS"}
                            </button>
                          </div>
                          <input
                            type="text"
                            placeholder="e.g. Mouza Kot Chutta, Tehsil Dera Ghazi Khan"
                            value={fieldLocation}
                            onChange={(e) => setFieldLocation(e.target.value)}
                            required
                          />
                        </div>

                        <div className="db-field-full db-card-actions" style={{ marginTop: 0 }}>
                          <button
                            type="button"
                            className="db-btn db-btn-secondary"
                            onClick={handleCheckQuote}
                          >
                            Check Availability &amp; Price Quote
                          </button>
                          <button
                            type="submit"
                            className="db-btn db-btn-primary"
                            disabled={submitting}
                          >
                            {submitting
                              ? "Submitting..."
                              : "Submit Operator Booking Request"}
                          </button>
                        </div>

                        {quoteError && (
                          <p className="db-feedback db-feedback-error db-field-full">
                            {quoteError}
                          </p>
                        )}

                        {quote && (
                          <div className="db-breakdown db-field-full" style={{ padding: "12px", background: "#f2faf4", borderRadius: "8px", border: "1px solid #c9decb" }}>
                            <strong>
                              {quote.available
                                ? "Operator Available for Selected Dates"
                                : "Date Conflict — Operator Already Booked"}
                            </strong>
                            <span>
                              Operator Fee ({quote.unitCount} {quote.rentalUnit}):{" "}
                              {formatPKR(quote.priceBreakdown?.operator)}
                            </span>
                            <span>
                              Platform Fee (1%):{" "}
                              {formatPKR(quote.priceBreakdown?.platformFee)}
                            </span>
                            <span>
                              <strong>
                                Total Estimate: {formatPKR(quote.priceBreakdown?.total)}
                              </strong>
                            </span>
                          </div>
                        )}

                        {submitError && (
                          <p className="db-feedback db-feedback-error db-field-full" role="alert">
                            {submitError}
                          </p>
                        )}
                      </form>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
