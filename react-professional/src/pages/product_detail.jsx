import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import Navbar from "../components/Navbar.jsx";
import Footer from "../components/Footer.jsx";
import EquipmentMap from "../components/EquipmentMap.jsx";
import SubmittedBanner from "../components/SubmittedBanner.jsx";
import { useAuth } from "../context/useAuth.js";
import {
  apiRequest,
  CATEGORY_LABELS,
  formatDate,
  formatPKR,
} from "../utils/api.js";
import { optimizeImageUrl, usePageSeo } from "../utils/useSeo.js";
import "./product_detail.css";

export default function ProductDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isAuthenticated, updateStoredUser } = useAuth();

  const [equipment, setEquipment] = useState(null);
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const [reviews, setReviews] = useState([]);
  const [ratingAverage, setRatingAverage] = useState(0);
  const [availability, setAvailability] = useState({ blocks: [], bookedRanges: [] });
  const [maintenance, setMaintenance] = useState([]);
  const [operators, setOperators] = useState([]);

  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [rentalUnit, setRentalUnit] = useState("day");
  const [quantity, setQuantity] = useState("");
  const [acres, setAcres] = useState("");
  const [fieldLocation, setFieldLocation] = useState("");
  const [needOperator, setNeedOperator] = useState(false);
  const [selectedOperator, setSelectedOperator] = useState("");
  const [detectingField, setDetectingField] = useState(false);

  const [quote, setQuote] = useState(null);
  const [quoteError, setQuoteError] = useState("");
  const [bookingFeedback, setBookingFeedback] = useState({ type: "", text: "" });
  const [submittedBooking, setSubmittedBooking] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [cooldownSec, setCooldownSec] = useState(0);

  const primaryRate =
    equipment?.pricePerDay || equipment?.pricePerHour || equipment?.pricePerAcre;

  usePageSeo({
    title: equipment
      ? `${equipment.name} — Rent in ${equipment.district || equipment.location} | Kissan Markaz`
      : "Equipment Details | Kissan Markaz",
    description: equipment
      ? `Book ${equipment.name} (${equipment.equipmentCode || ""}) in ${equipment.location}. ${primaryRate ? `Starting from PKR ${primaryRate}.` : ""} Verified owner on Kissan Markaz.`
      : "View agricultural machinery specifications, rates, availability, and farmer reviews on Kissan Markaz.",
    canonicalPath: `/equipment/${id}`,
    image: equipment?.images?.[0] ? optimizeImageUrl(equipment.images[0], 1000) : "",
    structuredData: equipment
      ? {
          "@context": "https://schema.org",
          "@type": "Product",
          name: equipment.name,
          description:
            equipment.description ||
            `${CATEGORY_LABELS[equipment.category] || "Agricultural equipment"} available for rent in ${equipment.location}`,
          sku: equipment.equipmentCode || equipment._id,
          ...(equipment.images?.length ? { image: equipment.images } : {}),
          offers: {
            "@type": "Offer",
            priceCurrency: "PKR",
            price: primaryRate || 0,
            availability:
              equipment.status === "available"
                ? "https://schema.org/InStock"
                : "https://schema.org/OutOfStock",
          },
          ...(reviews.length > 0
            ? {
                aggregateRating: {
                  "@type": "AggregateRating",
                  ratingValue: ratingAverage,
                  reviewCount: reviews.length,
                },
              }
            : {}),
        }
      : null,
  });

  useEffect(() => {
    if (cooldownSec <= 0) return;
    const timer = setInterval(() => {
      setCooldownSec((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldownSec]);

  useEffect(() => {
    let active = true;

    Promise.all([
      apiRequest(`/api/equipment/${id}`),
      apiRequest(`/api/availability/${id}`),
      apiRequest(`/api/maintenance-record/equipment/${id}`),
      apiRequest("/api/operator"),
    ])
      .then(([eqRes, availRes, maintRes, opRes]) => {
        if (!active) return;
        setErrorMessage("");
        const eq = eqRes.equipment;
        setEquipment(eq);
        if (eq) {
          setRentalUnit(
            eq.pricePerDay ? "day" : eq.pricePerHour ? "hour" : "acre",
          );
        }
        setReviews(eqRes.reviews || []);
        setRatingAverage(eqRes.ratingAverage || 0);
        setAvailability({
          blocks: availRes.blocks || [],
          bookedRanges: availRes.bookedRanges || [],
        });
        setMaintenance(maintRes.records || []);
        setOperators(opRes.operators || []);
      })
      .catch((err) => {
        if (!active) return;
        setErrorMessage(err.message || "Could not load equipment details.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  function handleDetectFieldGPS() {
    if (!navigator.geolocation) return;
    setDetectingField(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude.toFixed(5);
        const lng = pos.coords.longitude.toFixed(5);
        let label = `GPS (${lat}, ${lng})`;
        try {
          const resp = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`,
          );
          if (resp.ok) {
            const data = await resp.json();
            if (data.display_name) {
              label = `${data.display_name.split(",").slice(0, 3).join(",")} (${lat}, ${lng})`;
            }
          }
        } catch {
          // ignore reverse geocode failure
        }
        setFieldLocation(label);
        setDetectingField(false);
      },
      () => setDetectingField(false),
      { enableHighAccuracy: true, timeout: 9000 },
    );
  }

  async function handleToggleFavorite() {
    if (!isAuthenticated) {
      navigate("/login");
      return;
    }
    try {
      const res = await apiRequest(`/api/auth/favorites/${id}`, {
        method: "PATCH",
      });
      if (res.user) updateStoredUser(res.user);
    } catch {
      // ignore
    }
  }

  async function handleCheckQuote() {
    setQuoteError("");
    setQuote(null);

    if (!startDate || !endDate) {
      setQuoteError("Please choose both start and end dates.");
      return;
    }

    try {
      const res = await apiRequest("/api/booking/quote", {
        method: "POST",
        body: {
          equipment: id,
          operator: selectedOperator || undefined,
          startDate,
          endDate,
          rentalUnit,
          quantity: quantity ? Number(quantity) : undefined,
          acres: acres ? Number(acres) : undefined,
        },
      });
      setQuote(res);
    } catch (err) {
      setQuoteError(err.message || "Unable to calculate quote.");
    }
  }

  async function handleBookingSubmit(event) {
    event.preventDefault();
    if (submitting || cooldownSec > 0) return;
    setBookingFeedback({ type: "", text: "" });

    if (!isAuthenticated) {
      navigate("/login");
      return;
    }

    if (!startDate || !endDate || new Date(endDate) <= new Date(startDate)) {
      setBookingFeedback({
        type: "error",
        text: "End date must be after start date.",
      });
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiRequest("/api/booking/add_booking", {
        method: "POST",
        body: {
          equipment: id,
          operator: selectedOperator || undefined,
          startDate,
          endDate,
          rentalUnit,
          quantity: quantity ? Number(quantity) : undefined,
          acres: acres ? Number(acres) : undefined,
          fieldLocation,
        },
      });

      setSubmittedBooking(res.booking || { bookingNumber: "Submitted" });
      setBookingFeedback({
        type: "success",
        text: `Booking ${res.booking?.bookingNumber || ""} submitted! Track it in your Dashboard.`,
      });
      setQuote(null);
      setCooldownSec(60);
    } catch (err) {
      setBookingFeedback({
        type: "error",
        text: err.message || "Could not submit booking request.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  const isOwnEquipment =
    user && equipment?.owner?._id && String(user._id) === String(equipment.owner._id);

  const isSaved = (user?.favorites || []).some(
    (fav) => String(typeof fav === "string" ? fav : fav._id) === String(id),
  );

  return (
    <main className="pd-page">
      <Navbar />

      <div className="pd-container">
        <Link className="pd-back-link" to="/equipment">
          &larr; Back to all equipment
        </Link>

        {loading ? (
          <div className="pd-state">Loading equipment details...</div>
        ) : errorMessage ? (
          <div className="pd-state pd-error" role="alert">
            {errorMessage}
          </div>
        ) : !equipment ? (
          <div className="pd-state">Equipment not found.</div>
        ) : (
          <div className="pd-layout">
            <div className="pd-main">
              <div className="pd-hero-card">
                <div className="pd-image-box">
                  {equipment.images?.[activePhotoIndex] || equipment.images?.[0] ? (
                    <img
                      src={optimizeImageUrl(
                        equipment.images[activePhotoIndex] || equipment.images[0],
                        960,
                      )}
                      alt={`${CATEGORY_LABELS[equipment.category] || "Farm machinery"} — ${equipment.name} in ${equipment.district || equipment.location}`}
                      decoding="async"
                    />
                  ) : (
                    <div className="pd-image-placeholder">
                      {CATEGORY_LABELS[equipment.category] || "Machinery"}
                    </div>
                  )}
                </div>

                {equipment.images?.length > 1 && (
                  <div className="pd-thumbs">
                    {equipment.images.map((imgUrl, idx) => (
                      <button
                        key={idx}
                        type="button"
                        className={activePhotoIndex === idx ? "is-active" : ""}
                        onClick={() => setActivePhotoIndex(idx)}
                      >
                        <img
                          src={optimizeImageUrl(imgUrl, 240)}
                          alt={`${CATEGORY_LABELS[equipment.category] || "Machinery"} ${equipment.name} photo ${idx + 1} in ${equipment.district || equipment.location}`}
                          loading="lazy"
                          decoding="async"
                        />
                      </button>
                    ))}
                  </div>
                )}

                <div className="pd-info">
                  <div className="pd-tags-row">
                    <div className="pd-tags">
                      <span className="pd-badge">
                        {CATEGORY_LABELS[equipment.category] || equipment.category}
                      </span>
                      {equipment.equipmentCode && (
                        <span className="pd-badge pd-badge-soft">
                          ID: {equipment.equipmentCode}
                        </span>
                      )}
                      <span className="pd-badge pd-badge-soft">
                        {equipment.operatorIncluded
                          ? "Operator included"
                          : "Operator optional"}
                      </span>
                      <span className="pd-badge pd-badge-soft">
                        {equipment.fuelIncluded ? "Fuel included" : "Fuel separate"}
                      </span>
                    </div>
                    {(!isAuthenticated || user?.role === "farmer") && (
                      <button
                        type="button"
                        className="pd-save-btn"
                        onClick={handleToggleFavorite}
                      >
                        {isSaved ? "Saved in Favorites" : "Save Machine"}
                      </button>
                    )}
                  </div>

                  <h1>{equipment.name}</h1>
                  <p className="pd-location">
                    Location:{" "}
                    <strong>
                      {[equipment.tehsil, equipment.district, equipment.province]
                        .filter(Boolean)
                        .join(", ") || equipment.location}
                    </strong>{" "}
                    • Owner:{" "}
                    <strong>{equipment.owner?.name || "Verified Provider"}</strong>
                    {equipment.owner?.isVerified ? " (Verified)" : ""}
                  </p>

                  {ratingAverage > 0 && (
                    <p className="pd-rating">
                      Rating: <strong>★ {ratingAverage} / 5</strong> ({reviews.length}{" "}
                      {reviews.length === 1 ? "review" : "reviews"})
                    </p>
                  )}

                  <p className="pd-muted" style={{ fontSize: "0.86rem", margin: "6px 0 12px" }}>
                    Owner phone, WhatsApp &amp; hub pickup address unlock in your Dashboard immediately after sending a booking request.
                  </p>

                  {equipment.operatorIncluded && (
                    <div className="pd-offer-banner">
                      <strong>Included Offer: Operator Included in Price</strong>
                      <span>
                        This machine is provided with the owner&apos;s operator only and cannot be rented without an operator.
                      </span>
                    </div>
                  )}

                  {equipment.description && (
                    <p className="pd-description">{equipment.description}</p>
                  )}

                  <div className="pd-rates-grid">
                    {equipment.pricePerDay && (
                      <div className="pd-rate-box">
                        <span>Per Day</span>
                        <strong>{formatPKR(equipment.pricePerDay)}</strong>
                      </div>
                    )}
                    {equipment.pricePerHour && (
                      <div className="pd-rate-box">
                        <span>Per Hour</span>
                        <strong>{formatPKR(equipment.pricePerHour)}</strong>
                      </div>
                    )}
                    {equipment.pricePerAcre && (
                      <div className="pd-rate-box">
                        <span>Per Acre</span>
                        <strong>{formatPKR(equipment.pricePerAcre)}</strong>
                      </div>
                    )}
                  </div>

                  <dl className="pd-specs">
                    {equipment.brand && (
                      <div>
                        <dt>Brand</dt>
                        <dd>{equipment.brand}</dd>
                      </div>
                    )}
                    {equipment.model && (
                      <div>
                        <dt>Model</dt>
                        <dd>{equipment.model}</dd>
                      </div>
                    )}
                    {equipment.manufacturingYear && (
                      <div>
                        <dt>Year</dt>
                        <dd>{equipment.manufacturingYear}</dd>
                      </div>
                    )}
                    {equipment.horsepower && (
                      <div>
                        <dt>Power</dt>
                        <dd>{equipment.horsepower}</dd>
                      </div>
                    )}
                    {equipment.capacity && (
                      <div>
                        <dt>Capacity</dt>
                        <dd>{equipment.capacity}</dd>
                      </div>
                    )}
                    {equipment.registrationOrSerialNumber && (
                      <div>
                        <dt>Reg / Serial No.</dt>
                        <dd>{equipment.registrationOrSerialNumber}</dd>
                      </div>
                    )}
                    {equipment.compatibleCrops?.length > 0 && (
                      <div>
                        <dt>Compatible Crops</dt>
                        <dd>{equipment.compatibleCrops.join(", ")}</dd>
                      </div>
                    )}
                    <div>
                      <dt>Delivery</dt>
                      <dd>
                        {equipment.deliveryAvailable
                          ? equipment.deliveryFee
                            ? formatPKR(equipment.deliveryFee)
                            : "Available"
                          : "Self-pickup / At Hub"}
                      </dd>
                    </div>
                  </dl>

                  {equipment.conditionNotes && (
                    <p className="pd-muted" style={{ marginTop: "12px" }}>
                      <strong>Condition Notes:</strong> {equipment.conditionNotes}
                    </p>
                  )}
                </div>
              </div>

              {equipment.locationGeo?.coordinates?.length === 2 && (
                <section className="pd-section">
                  <h2>Machine Hub Location Map</h2>
                  <EquipmentMap
                    items={[equipment]}
                    center={{
                      lat: equipment.locationGeo.coordinates[1],
                      lng: equipment.locationGeo.coordinates[0],
                    }}
                  />
                </section>
              )}

              <section className="pd-section">
                <h2>Availability &amp; Reserved Dates</h2>
                {availability.blocks.length === 0 &&
                availability.bookedRanges.length === 0 ? (
                  <p className="pd-muted">
                    No blocked or confirmed dates right now. Select your dates to confirm.
                  </p>
                ) : (
                  <ul className="pd-dates-list">
                    {availability.bookedRanges.map((b) => (
                      <li key={b._id}>
                        <strong>Booked:</strong> {formatDate(b.startDate)} to{" "}
                        {formatDate(b.endDate)}
                      </li>
                    ))}
                    {availability.blocks.map((block) => (
                      <li key={block._id}>
                        <strong>Unavailable:</strong> {formatDate(block.startDate)} to{" "}
                        {formatDate(block.endDate)}
                        {block.reason ? ` (${block.reason})` : ""}
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="pd-section">
                <h2>Maintenance History</h2>
                {maintenance.length === 0 ? (
                  <p className="pd-muted">No maintenance records published yet.</p>
                ) : (
                  <ul className="pd-list">
                    {maintenance.map((rec) => (
                      <li key={rec._id}>
                        <strong>{formatDate(rec.maintenanceDate)}:</strong>{" "}
                        {rec.description}
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="pd-section">
                <h2>Farmer Reviews ({reviews.length})</h2>
                {reviews.length === 0 ? (
                  <p className="pd-muted">No reviews yet for this machine.</p>
                ) : (
                  <ul className="pd-reviews">
                    {reviews.map((rev) => (
                      <li key={rev._id}>
                        <div className="pd-review-head">
                          <strong>{rev.reviewer?.name || "Farmer"}</strong>
                          <span>
                            ★ {rev.rating} / 5 · {formatDate(rev.createdAt)}
                          </span>
                        </div>
                        {rev.comment && <p>{rev.comment}</p>}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>

            <aside className="pd-booking-card">
              <h2>Request Booking</h2>
              <p className="pd-booking-sub">
                Get an instant price estimate before sending your request to the owner.
              </p>

              {equipment.status !== "available" ||
              equipment.verificationStatus !== "approved" ? (
                <div className="pd-feedback pd-feedback-error">
                  This machine is currently{" "}
                  {equipment.status === "maintenance"
                    ? "under maintenance / faulty"
                    : "unavailable"}{" "}
                  and cannot accept new bookings.
                </div>
              ) : isOwnEquipment ? (
                <div className="pd-feedback pd-feedback-info">
                  This is your own listing. Manage incoming requests in your{" "}
                  <Link to="/dashboard">Dashboard</Link>.
                </div>
              ) : isAuthenticated && user?.role !== "farmer" ? (
                <div className="pd-feedback pd-feedback-info">
                  Only <strong>Farmer</strong> accounts can book machinery. Your{" "}
                  <strong>{user?.role}</strong> account is restricted to{" "}
                  {user?.role === "owner"
                    ? "managing your equipment fleet and incoming booking requests"
                    : user?.role === "operator"
                      ? "managing your operator profile and assigned jobs"
                      : "platform moderation"}
                  . Open your <Link to="/dashboard">Dashboard</Link>.
                </div>
              ) : submittedBooking ? (
                <SubmittedBanner
                  title="Form Submitted Successfully"
                  subtitle={`Booking ${submittedBooking.bookingNumber || ""} has been sent to the equipment owner.`}
                  buttonLabel={
                    cooldownSec > 0
                      ? `Wait ${cooldownSec}s for next booking`
                      : "Book Another Date"
                  }
                  onAction={() => {
                    if (cooldownSec === 0) {
                      setSubmittedBooking(null);
                      setBookingFeedback({ type: "", text: "" });
                    }
                  }}
                  extraLink={
                    <Link
                      to="/dashboard"
                      className="pd-submit-btn"
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        padding: "0 14px",
                        minHeight: "36px",
                        fontSize: "13px",
                        textDecoration: "none",
                      }}
                    >
                      View in Dashboard
                    </Link>
                  }
                />
              ) : (
                <form className="pd-form" onSubmit={handleBookingSubmit}>
                  <div className="pd-field">
                    <label htmlFor="bk-start">Start Date</label>
                    <input
                      id="bk-start"
                      type="date"
                      min={new Date().toISOString().split("T")[0]}
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      required
                    />
                  </div>

                  <div className="pd-field">
                    <label htmlFor="bk-end">End Date</label>
                    <input
                      id="bk-end"
                      type="date"
                      min={startDate || new Date().toISOString().split("T")[0]}
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      required
                    />
                  </div>

                  <div className="pd-field">
                    <label htmlFor="bk-unit">Billing Unit</label>
                    <select
                      id="bk-unit"
                      value={rentalUnit}
                      onChange={(e) => setRentalUnit(e.target.value)}
                    >
                      <option value="day">Per Day</option>
                      <option value="hour">Per Hour</option>
                      <option value="acre">Per Acre</option>
                    </select>
                  </div>

                  {rentalUnit === "hour" && (
                    <div className="pd-field">
                      <label htmlFor="bk-qty">Estimated Hours</label>
                      <input
                        id="bk-qty"
                        type="number"
                        min="1"
                        placeholder="e.g. 6"
                        value={quantity}
                        onChange={(e) => setQuantity(e.target.value)}
                      />
                    </div>
                  )}

                  {rentalUnit === "acre" && (
                    <div className="pd-field">
                      <label htmlFor="bk-acres">Farm Acres</label>
                      <input
                        id="bk-acres"
                        type="number"
                        min="1"
                        placeholder="e.g. 10"
                        value={acres}
                        onChange={(e) => setAcres(e.target.value)}
                        required
                      />
                    </div>
                  )}

                  <div className="pd-field">
                    <div className="pd-label-row">
                      <label htmlFor="bk-location">Farm / Field Location</label>
                      <button
                        type="button"
                        className="pd-gps-inline"
                        onClick={handleDetectFieldGPS}
                        disabled={detectingField}
                      >
                        {detectingField ? "Detecting..." : "Use Live GPS"}
                      </button>
                    </div>
                    <input
                      id="bk-location"
                      type="text"
                      placeholder="Mouza, Tehsil, or GPS coordinates"
                      value={fieldLocation}
                      onChange={(e) => setFieldLocation(e.target.value)}
                      required
                    />
                  </div>

                  {equipment.operatorIncluded ? (
                    <div className="pd-offer-banner" style={{ marginBottom: "4px" }}>
                      <strong>Operator Included (Required)</strong>
                      <span>
                        Provided with operator in the rental rate — cannot be booked without operator.
                      </span>
                    </div>
                  ) : (
                    <div className="pd-field">
                      <label>Operator Choice</label>
                      <div className="pd-op-toggle" role="group" aria-label="Operator option">
                        <button
                          type="button"
                          className={!needOperator ? "is-active" : ""}
                          onClick={() => {
                            setNeedOperator(false);
                            setSelectedOperator("");
                            setQuote(null);
                          }}
                        >
                          I don&apos;t need an operator
                        </button>
                        <button
                          type="button"
                          className={needOperator ? "is-active" : ""}
                          disabled={operators.length === 0}
                          onClick={() => {
                            setNeedOperator(true);
                            setQuote(null);
                          }}
                        >
                          Add verified operator ({operators.length})
                        </button>
                      </div>
                      {operators.length === 0 && (
                        <p className="pd-muted" style={{ fontSize: "12px", marginTop: "4px" }}>
                          No separate operators available right now — booking will be machinery only.
                        </p>
                      )}

                      {needOperator && operators.length > 0 && (
                        <>
                          <select
                            id="bk-operator"
                            style={{ marginTop: "8px" }}
                            value={selectedOperator}
                            onChange={(e) => {
                              setSelectedOperator(e.target.value);
                              setQuote(null);
                            }}
                            required={needOperator}
                          >
                            <option value="">Choose a verified operator...</option>
                            {operators.map((op) => {
                              const matchedSrv = (op.machineryServices || []).find(
                                (s) =>
                                  s.machineryType === equipment.category &&
                                  s.isActive !== false &&
                                  s.verificationStatus === "approved",
                              );
                              const displayRate =
                                matchedSrv?.pricePerDay ||
                                matchedSrv?.pricePerHour ||
                                matchedSrv?.pricePerAcre ||
                                op.pricePerDay ||
                                op.pricePerHour ||
                                0;
                              return (
                                <option key={op._id} value={op._id}>
                                  {op.user?.name || "Operator"} — {op.serviceArea} (
                                  {matchedSrv
                                    ? `${CATEGORY_LABELS[equipment.category] || equipment.category} · `
                                    : ""}
                                  {formatPKR(displayRate)})
                                </option>
                              );
                            })}
                          </select>

                          {(() => {
                            const pickedOp = operators.find(
                              (o) => o._id === selectedOperator,
                            );
                            if (!pickedOp) return null;
                            const matchedSrv = (pickedOp.machineryServices || []).find(
                              (s) =>
                                s.machineryType === equipment.category &&
                                s.isActive !== false,
                            );
                            if (!matchedSrv) return null;
                            return (
                              <div className="pd-op-preview">
                                <strong>
                                  {matchedSrv.machineTitle ||
                                    CATEGORY_LABELS[matchedSrv.machineryType] ||
                                    "Operator Service"}
                                </strong>{" "}
                                · {matchedSrv.experienceYears || 0} yr(s) experience
                                {Array.isArray(matchedSrv.images) &&
                                  matchedSrv.images.length > 0 && (
                                    <div className="pd-op-preview-imgs">
                                      {matchedSrv.images.slice(0, 4).map((url, idx) => (
                                        <a
                                          key={idx}
                                          href={url}
                                          target="_blank"
                                          rel="noreferrer"
                                        >
                                          <img
                                            src={optimizeImageUrl(url, 240)}
                                            alt={`Operator ${matchedSrv.machineryType || "machinery"} work ${idx + 1}`}
                                            loading="lazy"
                                            decoding="async"
                                          />
                                        </a>
                                      ))}
                                    </div>
                                  )}
                              </div>
                            );
                          })()}
                        </>
                      )}
                    </div>
                  )}

                  <button
                    type="button"
                    className="pd-quote-btn"
                    onClick={handleCheckQuote}
                  >
                    Check Availability &amp; Price Quote
                  </button>

                  {quoteError && (
                    <p className="pd-feedback pd-feedback-error" role="alert">
                      {quoteError}
                    </p>
                  )}

                  {quote && (
                    <div className="pd-quote-box">
                      <p className="pd-quote-status">
                        {quote.available
                          ? "Available for selected dates"
                          : "Conflict detected for these dates"}
                      </p>
                      <div className="pd-quote-row">
                        <span>
                          Machine rental ({quote.unitCount} {quote.rentalUnit})
                        </span>
                        <span>{formatPKR(quote.priceBreakdown.rental)}</span>
                      </div>
                      {quote.priceBreakdown.operator > 0 && (
                        <div className="pd-quote-row">
                          <span>Operator fee</span>
                          <span>{formatPKR(quote.priceBreakdown.operator)}</span>
                        </div>
                      )}
                      <div className="pd-quote-row">
                        <span>Platform fee (1%)</span>
                        <span>{formatPKR(quote.priceBreakdown.platformFee)}</span>
                      </div>
                      {quote.priceBreakdown.operatorPayable > 0 && (
                        <>
                          <div className="pd-quote-row pd-quote-split">
                            <span>Payable to Machine Owner</span>
                            <strong>{formatPKR(quote.priceBreakdown.ownerPayable)}</strong>
                          </div>
                          <div className="pd-quote-row pd-quote-split">
                            <span>Payable to Operator</span>
                            <strong>{formatPKR(quote.priceBreakdown.operatorPayable)}</strong>
                          </div>
                        </>
                      )}
                      <div className="pd-quote-total">
                        <span>Estimated Total</span>
                        <strong>{formatPKR(quote.priceBreakdown.total)}</strong>
                      </div>
                    </div>
                  )}

                  {bookingFeedback.text && (
                    <p
                      className={`pd-feedback ${
                        bookingFeedback.type === "error"
                          ? "pd-feedback-error"
                          : "pd-feedback-success"
                      }`}
                      role="status"
                    >
                      {bookingFeedback.text}
                    </p>
                  )}

                  <button
                    type="submit"
                    className="pd-submit-btn"
                    disabled={submitting || cooldownSec > 0}
                  >
                    {isAuthenticated
                      ? submitting
                        ? "Submitting..."
                        : cooldownSec > 0
                          ? `Wait ${cooldownSec}s before next booking`
                          : "Submit Booking Request"
                      : "Log in to Book"}
                  </button>
                </form>
              )}
            </aside>
          </div>
        )}
      </div>

      <Footer />
    </main>
  );
}
