import { useEffect, useState } from "react";
import FileUploader from "../FileUploader.jsx";
import BookingInvoiceModal from "./BookingInvoiceModal.jsx";
import {
  apiRequest,
  CATEGORY_LABELS,
  formatDate,
  formatPKR,
  formatTelUrl,
  formatWhatsAppUrl,
} from "../../utils/api.js";

function ContactActions({ phone, whatsappNumber, labelName, bookingRef }) {
  const callHref = formatTelUrl(phone || whatsappNumber);
  const waHref = formatWhatsAppUrl(
    whatsappNumber || phone,
    `Assalam-o-Alaikum ${labelName || ""}, regarding Kissan Markaz booking ${bookingRef || ""}.`,
  );
  if (!callHref && !waHref) return null;
  return (
    <div className="db-contact-links">
      {callHref && (
        <a href={callHref} className="db-btn-contact db-btn-call">
          Call
        </a>
      )}
      {waHref && (
        <a
          href={waHref}
          target="_blank"
          rel="noreferrer"
          className="db-btn-contact db-btn-wa"
        >
          WhatsApp
        </a>
      )}
    </div>
  );
}

export default function BookingsPanel({ bookings, user, onRefresh }) {
  const [statusFilter, setStatusFilter] = useState("all");
  const [feedback, setFeedback] = useState({ type: "", text: "" });
  const [busyId, setBusyId] = useState("");
  const [expandedId, setExpandedId] = useState("");
  const [invoiceBooking, setInvoiceBooking] = useState(null);
  const [verifiedOperators, setVerifiedOperators] = useState([]);
  const [operatorSelection, setOperatorSelection] = useState({});

  const [reviewBookingId, setReviewBookingId] = useState("");
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");

  const [disputeBookingId, setDisputeBookingId] = useState("");
  const [disputeReason, setDisputeReason] = useState("");
  const [disputeDesc, setDisputeDesc] = useState("");
  const [disputeEvidence, setDisputeEvidence] = useState([]);

  const [paymentBookingId, setPaymentBookingId] = useState("");
  const [paymentRecipientRole, setPaymentRecipientRole] = useState("owner");
  const [paymentBookingAmount, setPaymentBookingAmount] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState("jazzcash");
  const [paymentTid, setPaymentTid] = useState("");
  const [paymentSenderName, setPaymentSenderName] = useState("");
  const [paymentSenderPhone, setPaymentSenderPhone] = useState("");
  const [paymentProofImage, setPaymentProofImage] = useState("");
  const [verifyNotes, setVerifyNotes] = useState({});

  const [evidenceBookingId, setEvidenceBookingId] = useState("");
  const [evidenceStage, setEvidenceStage] = useState("before");
  const [evidencePhotos, setEvidencePhotos] = useState([]);

  useEffect(() => {
    if (user?.role !== "owner") return;
    let active = true;
    apiRequest("/api/operator")
      .then((res) => {
        if (active) setVerifiedOperators(res.operators || []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user?.role]);

  const filtered =
    statusFilter === "all"
      ? bookings
      : bookings.filter((b) => b.status === statusFilter);

  async function handleStatusChange(bookingId, status, reason = "") {
    setFeedback({ type: "", text: "" });
    setBusyId(bookingId);
    try {
      const res = await apiRequest(`/api/booking/${bookingId}/status`, {
        method: "PATCH",
        body: { status, reason },
      });
      setFeedback({ type: "success", text: res.message || "Booking updated." });
      window.dispatchEvent(new Event("km:notifications-updated"));
      await onRefresh();
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    } finally {
      setBusyId("");
    }
  }

  async function handleAssignOperator(booking) {
    const selectedOpId =
      operatorSelection[booking._id] !== undefined
        ? operatorSelection[booking._id]
        : booking.operator?._id || "";
    setFeedback({ type: "", text: "" });
    setBusyId(booking._id);
    try {
      const res = await apiRequest(`/api/booking/${booking._id}/operator`, {
        method: "PATCH",
        body: { operatorId: selectedOpId || null },
      });
      setFeedback({ type: "success", text: res.message });
      window.dispatchEvent(new Event("km:notifications-updated"));
      await onRefresh();
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    } finally {
      setBusyId("");
    }
  }

  async function handlePaymentSubmit(event) {
    event.preventDefault();
    setFeedback({ type: "", text: "" });
    setBusyId(paymentBookingId);
    try {
      const res = await apiRequest("/api/payment/add_payment", {
        method: "POST",
        body: {
          booking: paymentBookingId,
          recipientRole: paymentRecipientRole,
          method: paymentMethod,
          transactionId: paymentTid,
          senderAccountTitle: paymentSenderName,
          senderPhoneOrAccount: paymentSenderPhone,
          proofImage: paymentProofImage,
        },
      });
      setFeedback({ type: "success", text: res.message });
      setPaymentBookingId("");
      setPaymentRecipientRole("owner");
      setPaymentBookingAmount(0);
      setPaymentTid("");
      setPaymentSenderName("");
      setPaymentSenderPhone("");
      setPaymentProofImage("");
      window.dispatchEvent(new Event("km:notifications-updated"));
      await onRefresh();
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    } finally {
      setBusyId("");
    }
  }

  async function handleVerifyPayment(paymentId, decision) {
    const note = verifyNotes[paymentId] || "";
    setFeedback({ type: "", text: "" });
    setBusyId(paymentId);
    try {
      const res = await apiRequest(`/api/payment/${paymentId}/verify`, {
        method: "PATCH",
        body: { decision, note },
      });
      setFeedback({ type: "success", text: res.message });
      window.dispatchEvent(new Event("km:notifications-updated"));
      await onRefresh();
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    } finally {
      setBusyId("");
    }
  }

  async function handleReviewSubmit(event) {
    event.preventDefault();
    setFeedback({ type: "", text: "" });
    setBusyId(reviewBookingId);
    try {
      const res = await apiRequest("/api/review/add_review", {
        method: "POST",
        body: {
          booking: reviewBookingId,
          rating: Number(reviewRating),
          comment: reviewComment,
        },
      });
      setFeedback({ type: "success", text: res.message });
      setReviewBookingId("");
      setReviewComment("");
      await onRefresh();
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    } finally {
      setBusyId("");
    }
  }

  async function handleDisputeSubmit(event) {
    event.preventDefault();
    setFeedback({ type: "", text: "" });
    setBusyId(disputeBookingId);
    try {
      const res = await apiRequest("/api/dispute/add_dispute", {
        method: "POST",
        body: {
          booking: disputeBookingId,
          reason: disputeReason,
          description: disputeDesc,
          evidenceImages: disputeEvidence,
        },
      });
      setFeedback({ type: "success", text: res.message });
      setDisputeBookingId("");
      setDisputeReason("");
      setDisputeDesc("");
      setDisputeEvidence([]);
      await onRefresh();
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    } finally {
      setBusyId("");
    }
  }

  async function handleEvidenceSubmit(event) {
    event.preventDefault();
    setFeedback({ type: "", text: "" });
    setBusyId(evidenceBookingId);
    try {
      const res = await apiRequest(`/api/booking/${evidenceBookingId}/evidence`, {
        method: "PATCH",
        body: { stage: evidenceStage, photos: evidencePhotos },
      });
      setFeedback({ type: "success", text: res.message });
      setEvidenceBookingId("");
      setEvidencePhotos([]);
      await onRefresh();
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    } finally {
      setBusyId("");
    }
  }

  return (
    <section className="db-section">
      <div className="db-section-head">
        <h2>Bookings</h2>
        <select
          className="db-select"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="all">All statuses</option>
          <option value="pending">Pending</option>
          <option value="accepted">Accepted</option>
          <option value="in_progress">In Progress</option>
          <option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option>
          <option value="rejected">Rejected</option>
          <option value="expired">Expired</option>
          <option value="disputed">Disputed</option>
        </select>
      </div>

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

      {filtered.length === 0 ? (
        <p className="db-empty">No bookings found for this filter.</p>
      ) : (
        <div className="db-cards-list">
          {filtered.map((booking) => {
            const isOwner = Boolean(booking.owner?._id) && String(booking.owner._id) === String(user._id);
            const isBookedOperator =
              Boolean(booking.operator?.user?._id) &&
              String(booking.operator.user._id) === String(user._id);
            const isOperatorOnly = booking.bookingType === "operator";
            const isProvider = isOwner || (isOperatorOnly && isBookedOperator);
            const isFarmer = String(booking.farmer?._id) === String(user._id);
            const isExpanded = expandedId === booking._id;
            const isClosed = ["rejected", "cancelled", "expired"].includes(booking.status);

            const bookingTitle =
              booking.equipment?.name ||
              `${CATEGORY_LABELS[booking.requestedMachineryType] || booking.requestedMachineryType || "Skilled"} Operator Service`;

            const ownerShare =
              booking.priceBreakdown?.ownerPayable ??
              (isOperatorOnly ? 0 : booking.totalPrice);
            const operatorShare =
              booking.priceBreakdown?.operatorPayable ??
              (isOperatorOnly ? booking.totalPrice : 0);

            const ownerPayStatus =
              booking.ownerPaymentStatus && booking.ownerPaymentStatus !== "not_applicable"
                ? booking.ownerPaymentStatus
                : isOperatorOnly
                  ? "not_applicable"
                  : booking.paymentStatus;

            const operatorPayStatus =
              booking.operatorPaymentStatus &&
              booking.operatorPaymentStatus !== "not_applicable"
                ? booking.operatorPaymentStatus
                : isOperatorOnly
                  ? booking.paymentStatus
                  : operatorShare > 0
                    ? "unpaid"
                    : "not_applicable";

            const ownerPayRecord =
              booking.ownerPayment ||
              (!isOperatorOnly && booking.latestPayment?.recipientRole !== "operator"
                ? booking.latestPayment
                : null);

            const operatorPayRecord =
              booking.operatorPayment ||
              (isOperatorOnly || booking.latestPayment?.recipientRole === "operator"
                ? booking.latestPayment
                : null);

            const visibleReceipts = [
              ownerPayRecord && (isFarmer || isOwner)
                ? { role: "owner", label: "Machine Owner Share", record: ownerPayRecord, canVerify: isOwner }
                : null,
              operatorPayRecord && (isFarmer || isBookedOperator)
                ? { role: "operator", label: "Operator Share", record: operatorPayRecord, canVerify: isBookedOperator }
                : null,
            ].filter(Boolean);

            return (
              <article key={booking._id} className="db-card">
                <div className="db-card-top">
                  <div>
                    <span className="db-mono">
                      {booking.bookingNumber || booking._id.slice(-6)}
                      {booking.equipment?.equipmentCode
                        ? ` · ${booking.equipment.equipmentCode}`
                        : booking.requestedServiceCode
                          ? ` · ${booking.requestedServiceCode}`
                          : ""}
                    </span>
                    <h3>{bookingTitle}</h3>
                    <p className="db-meta">
                      {formatDate(booking.startDate)} &rarr; {formatDate(booking.endDate)} ·{" "}
                      {booking.fieldLocation} ·{" "}
                      <strong>{formatPKR(booking.totalPrice)}</strong>
                    </p>
                  </div>
                  <div className="db-badges">
                    <span className={`db-status db-status-${booking.status}`}>
                      {booking.status.replace("_", " ")}
                    </span>
                    {ownerShare > 0 && operatorShare > 0 ? (
                      <>
                        <span className="db-pay-badge">
                          Owner: {ownerPayStatus}
                        </span>
                        <span className="db-pay-badge">
                          Operator: {operatorPayStatus}
                        </span>
                      </>
                    ) : (
                      <span className="db-pay-badge">
                        Payment: {booking.paymentStatus}
                      </span>
                    )}
                  </div>
                </div>

                {/* Clean compact counterparty & split summary */}
                <div className="db-party-grid">
                  {!isFarmer && (
                    <div className="db-party-box">
                      <div className="db-party-title">
                        <strong>Customer / Farmer</strong>
                        {booking.farmer?.userCode && (
                          <span className="db-mono">{booking.farmer.userCode}</span>
                        )}
                      </div>
                      <p>
                        <strong>{booking.farmer?.name || "—"}</strong> ·{" "}
                        {booking.farmer?.phone || "No phone"}
                      </p>
                      <ContactActions
                        phone={booking.farmer?.phone}
                        whatsappNumber={booking.farmer?.whatsappNumber}
                        labelName={booking.farmer?.name}
                        bookingRef={booking.bookingNumber}
                      />
                    </div>
                  )}

                  {!isOwner && ownerShare > 0 && booking.owner && (
                    <div className="db-party-box">
                      <div className="db-party-title">
                        <strong>Machine Owner</strong>
                        <span className="db-mono">{formatPKR(ownerShare)}</span>
                      </div>
                      <p>
                        <strong>{booking.owner?.name || "—"}</strong> ·{" "}
                        {booking.owner?.phone || "No phone"}
                      </p>
                      <ContactActions
                        phone={booking.owner?.phone}
                        whatsappNumber={booking.owner?.whatsappNumber}
                        labelName={booking.owner?.name}
                        bookingRef={booking.bookingNumber}
                      />
                    </div>
                  )}

                  {!isBookedOperator && booking.operator && (
                    <div className="db-party-box">
                      <div className="db-party-title">
                        <strong>
                          {isOperatorOnly ? "Booked Operator" : "Assigned Operator"}
                        </strong>
                        {operatorShare > 0 && (
                          <span className="db-mono">{formatPKR(operatorShare)}</span>
                        )}
                      </div>
                      <p>
                        <strong>{booking.operator.user?.name || "Operator"}</strong> ·{" "}
                        {booking.operator.user?.phone || "No phone"}
                      </p>
                      <ContactActions
                        phone={booking.operator.user?.phone}
                        whatsappNumber={booking.operator.user?.whatsappNumber}
                        labelName={booking.operator.user?.name}
                        bookingRef={booking.bookingNumber}
                      />
                    </div>
                  )}

                  {isOwner && ownerShare > 0 && (
                    <div className="db-party-box">
                      <div className="db-party-title">
                        <strong>Your Machine Payout</strong>
                        <span className="db-mono">{formatPKR(ownerShare)}</span>
                      </div>
                      <p>Status: <strong>{ownerPayStatus}</strong></p>
                    </div>
                  )}

                  {isBookedOperator && operatorShare > 0 && (
                    <div className="db-party-box">
                      <div className="db-party-title">
                        <strong>Your Operator Payout</strong>
                        <span className="db-mono">{formatPKR(operatorShare)}</span>
                      </div>
                      <p>Status: <strong>{operatorPayStatus}</strong></p>
                    </div>
                  )}
                </div>

                {visibleReceipts.map(({ role, label, record, canVerify }) => (
                  <div key={`${booking._id}-${role}`} className="db-payment-proof-box">
                    <div className="db-payment-proof-info">
                      <div>
                        <strong>
                          {label} — {formatPKR(record.amount)} (
                          {String(record.method || "").toUpperCase()})
                        </strong>{" "}
                        <span className={`db-status db-status-${record.status}`}>
                          {record.status}
                        </span>
                        <p className="db-meta" style={{ marginTop: "4px" }}>
                          Ref: <strong>{record.transactionId || "—"}</strong>
                          {record.senderAccountTitle
                            ? ` · Sender: ${record.senderAccountTitle}`
                            : ""}
                        </p>
                        {record.verificationNote && (
                          <p className="db-meta">
                            <strong>Note:</strong> {record.verificationNote}
                          </p>
                        )}
                      </div>
                      {record.proofImage && (
                        <a
                          href={record.proofImage}
                          target="_blank"
                          rel="noreferrer"
                          className="db-proof-link"
                        >
                          <img
                            src={record.proofImage}
                            alt="Payment receipt"
                            className="db-proof-thumb"
                          />
                        </a>
                      )}
                    </div>

                    {canVerify && record.status === "pending" && (
                      <div className="db-inline-form" style={{ marginTop: "10px" }}>
                        <input
                          type="text"
                          placeholder="Verification note or rejection reason..."
                          value={verifyNotes[record._id] || ""}
                          onChange={(e) =>
                            setVerifyNotes((prev) => ({
                              ...prev,
                              [record._id]: e.target.value,
                            }))
                          }
                        />
                        <button
                          type="button"
                          className="db-btn db-btn-primary"
                          disabled={busyId === record._id}
                          onClick={() => handleVerifyPayment(record._id, "completed")}
                        >
                          Confirm Payment Received
                        </button>
                        <button
                          type="button"
                          className="db-btn db-btn-danger"
                          disabled={busyId === record._id}
                          onClick={() => handleVerifyPayment(record._id, "failed")}
                        >
                          Reject Proof
                        </button>
                      </div>
                    )}
                  </div>
                ))}

                {isOwner &&
                  ["pending", "accepted"].includes(booking.status) &&
                  verifiedOperators.length > 0 && (
                    <div className="db-operator-assign-bar">
                      <label htmlFor={`op-assign-${booking._id}`}>
                        <strong>Assign Verified Operator:</strong>
                      </label>
                      <select
                        id={`op-assign-${booking._id}`}
                        className="db-select"
                        value={
                          operatorSelection[booking._id] !== undefined
                            ? operatorSelection[booking._id]
                            : booking.operator?._id || ""
                        }
                        onChange={(e) =>
                          setOperatorSelection((prev) => ({
                            ...prev,
                            [booking._id]: e.target.value,
                          }))
                        }
                      >
                        <option value="">No operator assigned</option>
                        {verifiedOperators.map((op) => {
                          const cat = booking.equipment?.category;
                          const matchedSrv = (op.machineryServices || []).find(
                            (s) =>
                              s.machineryType === cat &&
                              s.isActive !== false &&
                              s.verificationStatus === "approved",
                          );
                          const typesSummary = (op.machineryTypes || [])
                            .map((t) => CATEGORY_LABELS[t] || t)
                            .join(", ");
                          const rateVal =
                            matchedSrv?.pricePerDay ||
                            matchedSrv?.pricePerHour ||
                            op.pricePerDay ||
                            op.pricePerHour;
                          return (
                            <option key={op._id} value={op._id}>
                              {op.user?.name || "Operator"} ({op.operatorCode || "OPR"})
                              {matchedSrv
                                ? ` · Verified ${CATEGORY_LABELS[cat] || cat} (${matchedSrv.experienceYears || 0}y, ${formatPKR(rateVal)})`
                                : typesSummary
                                  ? ` · [${typesSummary}]`
                                  : ""}{" "}
                              — {op.serviceArea}
                            </option>
                          );
                        })}
                      </select>
                      <button
                        type="button"
                        className="db-btn db-btn-secondary"
                        disabled={busyId === booking._id}
                        onClick={() => handleAssignOperator(booking)}
                      >
                        Save Operator
                      </button>
                    </div>
                  )}

                <div className="db-card-actions">
                  <button
                    type="button"
                    className="db-btn db-btn-secondary"
                    onClick={() =>
                      setExpandedId(isExpanded ? "" : booking._id)
                    }
                  >
                    {isExpanded ? "Hide Details" : "Timeline, Breakdown & Photos"}
                  </button>
                  <button
                    type="button"
                    className="db-btn db-btn-secondary"
                    onClick={() => setInvoiceBooking(booking)}
                  >
                    Booking Slip / Invoice
                  </button>

                  {isProvider && booking.status === "pending" && (
                    <>
                      <button
                        type="button"
                        className="db-btn db-btn-primary"
                        disabled={busyId === booking._id}
                        onClick={() => handleStatusChange(booking._id, "accepted")}
                      >
                        Accept
                      </button>
                      <button
                        type="button"
                        className="db-btn db-btn-danger"
                        disabled={busyId === booking._id}
                        onClick={() => handleStatusChange(booking._id, "rejected")}
                      >
                        Reject
                      </button>
                    </>
                  )}

                  {isProvider && booking.status === "accepted" && (
                    <button
                      type="button"
                      className="db-btn db-btn-primary"
                      disabled={busyId === booking._id}
                      onClick={() => handleStatusChange(booking._id, "in_progress")}
                    >
                      {isOperatorOnly ? "Start Job" : "Start Rental"}
                    </button>
                  )}

                  {(isProvider || isFarmer) && booking.status === "in_progress" && (
                    <button
                      type="button"
                      className="db-btn db-btn-primary"
                      disabled={busyId === booking._id}
                      onClick={() => handleStatusChange(booking._id, "completed")}
                    >
                      Mark Completed
                    </button>
                  )}

                  {(isProvider || isFarmer) &&
                    ["accepted", "in_progress", "completed"].includes(
                      booking.status,
                    ) && (
                      <button
                        type="button"
                        className="db-btn db-btn-secondary"
                        onClick={() => setEvidenceBookingId(booking._id)}
                      >
                        Upload Condition Photos
                      </button>
                    )}

                  {(isFarmer || isProvider) &&
                    ["pending", "accepted"].includes(booking.status) && (
                      <button
                        type="button"
                        className="db-btn db-btn-secondary"
                        disabled={busyId === booking._id}
                        onClick={() =>
                          handleStatusChange(booking._id, "cancelled", "Cancelled by user")
                        }
                      >
                        Cancel
                      </button>
                    )}

                  {isFarmer &&
                    !isClosed &&
                    ownerShare > 0 &&
                    ownerPayStatus !== "paid" &&
                    ownerPayRecord?.status !== "pending" && (
                      <button
                        type="button"
                        className="db-btn db-btn-primary"
                        onClick={() => {
                          setPaymentBookingId(booking._id);
                          setPaymentRecipientRole("owner");
                          setPaymentBookingAmount(ownerShare);
                        }}
                      >
                        {ownerPayRecord?.status === "failed"
                          ? `Re-pay Owner (${formatPKR(ownerShare)})`
                          : operatorShare > 0
                            ? `Pay Machine Owner (${formatPKR(ownerShare)})`
                            : `Submit Payment (${formatPKR(ownerShare)})`}
                      </button>
                    )}

                  {isFarmer &&
                    !isClosed &&
                    operatorShare > 0 &&
                    operatorPayStatus !== "paid" &&
                    operatorPayRecord?.status !== "pending" && (
                      <button
                        type="button"
                        className="db-btn db-btn-secondary"
                        onClick={() => {
                          setPaymentBookingId(booking._id);
                          setPaymentRecipientRole("operator");
                          setPaymentBookingAmount(operatorShare);
                        }}
                      >
                        {operatorPayRecord?.status === "failed"
                          ? `Re-pay Operator (${formatPKR(operatorShare)})`
                          : `Pay Operator (${formatPKR(operatorShare)})`}
                      </button>
                    )}

                  {isFarmer && booking.status === "completed" && !booking.myReview && (
                    <button
                      type="button"
                      className="db-btn db-btn-secondary"
                      onClick={() => setReviewBookingId(booking._id)}
                    >
                      Leave Review
                    </button>
                  )}

                  {booking.myReview && (
                    <span className="db-status db-status-approved">
                      Reviewed: ★ {booking.myReview.rating}/5
                    </span>
                  )}

                  {(isFarmer || isProvider) &&
                    ["accepted", "in_progress", "completed"].includes(
                      booking.status,
                    ) && (
                      <button
                        type="button"
                        className="db-btn db-btn-secondary"
                        onClick={() => setDisputeBookingId(booking._id)}
                      >
                        Report Dispute
                      </button>
                    )}
                </div>

                {isExpanded && (
                  <div className="db-expanded-box">
                    <div className="db-breakdown">
                      <strong>Price Breakdown</strong>
                      <span>
                        Rental ({booking.quantity} {booking.rentalUnit}):{" "}
                        {formatPKR(booking.priceBreakdown?.rental)}
                      </span>
                      {booking.priceBreakdown?.operator > 0 && (
                        <span>
                          Operator Fee: {formatPKR(booking.priceBreakdown.operator)}
                        </span>
                      )}
                      <span>
                        Platform Fee (1%):{" "}
                        {formatPKR(booking.priceBreakdown?.platformFee)}
                      </span>
                      {ownerShare > 0 && operatorShare > 0 && (
                        <>
                          <span>
                            Owner Share ({ownerPayStatus}): {formatPKR(ownerShare)}
                          </span>
                          <span>
                            Operator Share ({operatorPayStatus}): {formatPKR(operatorShare)}
                          </span>
                        </>
                      )}
                      <span>
                        <strong>
                          Total: {formatPKR(booking.totalPrice)}
                        </strong>
                      </span>
                    </div>
                    <div className="db-timeline">
                      <strong>Status Timeline</strong>
                      <ul>
                        {(booking.statusHistory || []).map((entry, idx) => (
                          <li key={idx}>
                            <span>{entry.status.replace("_", " ")}</span> —{" "}
                            {entry.reason || "Updated"} (
                            {formatDate(entry.changedAt)})
                          </li>
                        ))}
                      </ul>
                    </div>

                    {((booking.beforePhotos?.length > 0) ||
                      (booking.afterPhotos?.length > 0)) && (
                      <div className="db-field-full">
                        <strong>Condition Photos</strong>
                        <div className="db-photo-strip">
                          {(booking.beforePhotos || []).map((url, idx) => (
                            <a key={`b-${idx}`} href={url} target="_blank" rel="noreferrer">
                              <img src={url} alt="Before work" />
                            </a>
                          ))}
                          {(booking.afterPhotos || []).map((url, idx) => (
                            <a key={`a-${idx}`} href={url} target="_blank" rel="noreferrer">
                              <img src={url} alt="After work" />
                            </a>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {evidenceBookingId === booking._id && (
                  <form className="db-inline-stack" onSubmit={handleEvidenceSubmit}>
                    <div className="db-inline-row">
                      <label>
                        Stage:
                        <select
                          value={evidenceStage}
                          onChange={(e) => setEvidenceStage(e.target.value)}
                        >
                          <option value="before">Before Work Condition</option>
                          <option value="after">After Work Condition</option>
                        </select>
                      </label>
                    </div>
                    <FileUploader
                      label="Upload Machine Condition Photos"
                      multiple
                      value={evidencePhotos}
                      onChange={setEvidencePhotos}
                      accept="image/jpeg,image/png,image/webp"
                    />
                    <div className="db-card-actions">
                      <button type="submit" className="db-btn db-btn-primary">
                        Save Condition Photos
                      </button>
                      <button
                        type="button"
                        className="db-btn db-btn-secondary"
                        onClick={() => setEvidenceBookingId("")}
                      >
                        Close
                      </button>
                    </div>
                  </form>
                )}

                {paymentBookingId === booking._id && (
                  <form className="db-inline-stack" onSubmit={handlePaymentSubmit}>
                    <div className="db-meta" style={{ fontWeight: 700, color: "#163624" }}>
                      Paying{" "}
                      {paymentRecipientRole === "operator"
                        ? "Operator Share"
                        : "Machine Owner Share"}
                      : {formatPKR(paymentBookingAmount || booking.totalPrice)}
                    </div>
                    <div className="db-inline-form" style={{ marginTop: 0, border: 0, padding: 0 }}>
                      <label>
                        Method:
                        <select
                          value={paymentMethod}
                          onChange={(e) => setPaymentMethod(e.target.value)}
                        >
                          <option value="jazzcash">JazzCash</option>
                          <option value="easypaisa">EasyPaisa</option>
                          <option value="bank_transfer">Bank Transfer (IBFT)</option>
                          <option value="cash">Cash on Delivery / Field</option>
                        </select>
                      </label>
                      <input
                        type="text"
                        placeholder={
                          paymentMethod === "cash"
                            ? "Cash receipt note (optional)"
                            : "Transaction ID / TID (required)"
                        }
                        value={paymentTid}
                        onChange={(e) => setPaymentTid(e.target.value)}
                        required={paymentMethod !== "cash"}
                      />
                      <input
                        type="text"
                        placeholder="Sender account title"
                        value={paymentSenderName}
                        onChange={(e) => setPaymentSenderName(e.target.value)}
                      />
                      <input
                        type="text"
                        placeholder="Sender mobile / IBAN"
                        value={paymentSenderPhone}
                        onChange={(e) => setPaymentSenderPhone(e.target.value)}
                      />
                    </div>
                    {paymentMethod !== "cash" && (
                      <FileUploader
                        label="Upload Payment Receipt Screenshot (Required)"
                        value={paymentProofImage}
                        onChange={setPaymentProofImage}
                        accept="image/jpeg,image/png,image/webp,application/pdf"
                      />
                    )}
                    <div className="db-card-actions">
                      <button
                        type="submit"
                        className="db-btn db-btn-primary"
                        disabled={busyId === booking._id}
                      >
                        Submit {paymentRecipientRole === "operator" ? "Operator" : "Owner"} Payment (
                        {formatPKR(paymentBookingAmount || booking.totalPrice)})
                      </button>
                      <button
                        type="button"
                        className="db-btn db-btn-secondary"
                        onClick={() => setPaymentBookingId("")}
                      >
                        Close
                      </button>
                    </div>
                  </form>
                )}

                {reviewBookingId === booking._id && (
                  <form className="db-inline-form" onSubmit={handleReviewSubmit}>
                    <label>
                      Rating (1-5):
                      <select
                        value={reviewRating}
                        onChange={(e) => setReviewRating(e.target.value)}
                      >
                        <option value="5">5 - Excellent</option>
                        <option value="4">4 - Good</option>
                        <option value="3">3 - Average</option>
                        <option value="2">2 - Poor</option>
                        <option value="1">1 - Very Bad</option>
                      </select>
                    </label>
                    <input
                      type="text"
                      placeholder="Write your review comment..."
                      value={reviewComment}
                      onChange={(e) => setReviewComment(e.target.value)}
                      required
                    />
                    <button type="submit" className="db-btn db-btn-primary">
                      Submit Review
                    </button>
                    <button
                      type="button"
                      className="db-btn db-btn-secondary"
                      onClick={() => setReviewBookingId("")}
                    >
                      Close
                    </button>
                  </form>
                )}

                {disputeBookingId === booking._id && (
                  <form className="db-inline-stack" onSubmit={handleDisputeSubmit}>
                    <div className="db-inline-form" style={{ marginTop: 0, border: 0, padding: 0 }}>
                      <input
                        type="text"
                        placeholder="Reason (e.g. Late arrival, Machine fault)"
                        value={disputeReason}
                        onChange={(e) => setDisputeReason(e.target.value)}
                        required
                      />
                      <input
                        type="text"
                        placeholder="Describe the issue..."
                        value={disputeDesc}
                        onChange={(e) => setDisputeDesc(e.target.value)}
                        required
                      />
                    </div>
                    <FileUploader
                      label="Evidence Photos / Docs (Optional)"
                      multiple
                      value={disputeEvidence}
                      onChange={setDisputeEvidence}
                    />
                    <div className="db-card-actions">
                      <button type="submit" className="db-btn db-btn-danger">
                        Submit Dispute
                      </button>
                      <button
                        type="button"
                        className="db-btn db-btn-secondary"
                        onClick={() => setDisputeBookingId("")}
                      >
                        Close
                      </button>
                    </div>
                  </form>
                )}
              </article>
            );
          })}
        </div>
      )}
      {invoiceBooking && (
        <BookingInvoiceModal
          booking={invoiceBooking}
          onClose={() => setInvoiceBooking(null)}
        />
      )}
    </section>
  );
}
