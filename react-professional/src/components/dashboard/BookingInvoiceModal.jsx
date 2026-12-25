import { CATEGORY_LABELS, formatDate, formatPKR } from "../../utils/api.js";

export default function BookingInvoiceModal({ booking, onClose }) {
  if (!booking) return null;

  const farmerArea = [
    booking.farmer?.address,
    booking.farmer?.tehsil,
    booking.farmer?.district,
    booking.farmer?.province,
  ]
    .filter(Boolean)
    .join(", ");

  const ownerArea = [
    booking.owner?.address,
    booking.owner?.tehsil,
    booking.owner?.district,
    booking.owner?.province,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <div className="km-invoice-backdrop" role="dialog" aria-modal="true" aria-label="Booking Slip and Invoice">
      <div className="km-invoice-sheet">
        <div className="km-invoice-actions no-print">
          <button
            type="button"
            className="db-btn db-btn-primary"
            onClick={() => window.print()}
          >
            Print / Save PDF
          </button>
          <button
            type="button"
            className="db-btn db-btn-secondary"
            onClick={onClose}
          >
            Close
          </button>
        </div>

        <header className="km-invoice-header">
          <div>
            <h2>Kissan Markaz — Official Booking Slip</h2>
            <p>Dera Ghazi Khan Agricultural Machinery Marketplace</p>
          </div>
          <div className="km-invoice-id">
            <strong>{booking.bookingNumber || booking._id.slice(-8)}</strong>
            <span>Issued: {formatDate(booking.createdAt || new Date())}</span>
            <span>Status: {String(booking.status || "").replace("_", " ").toUpperCase()}</span>
          </div>
        </header>

        <section className="km-invoice-grid">
          <div className="km-invoice-box">
            <h3>Customer / Farmer</h3>
            <p>
              <strong>{booking.farmer?.name || "—"}</strong>{" "}
              {booking.farmer?.userCode ? `(${booking.farmer.userCode})` : ""}
            </p>
            <p>Phone: {booking.farmer?.phone || "—"}</p>
            <p>Email: {booking.farmer?.email || "—"}</p>
            <p>Address: {farmerArea || "—"}</p>
          </div>

          {booking.bookingType === "operator" ? (
            <div className="km-invoice-box">
              <h3>Booked Skilled Operator</h3>
              <p>
                <strong>{booking.operator?.user?.name || "Operator"}</strong>{" "}
                {booking.operator?.operatorCode ? `(${booking.operator.operatorCode})` : ""}
              </p>
              <p>Phone: {booking.operator?.user?.phone || "—"}</p>
              <p>Service Area: {booking.operator?.serviceArea || "—"}</p>
              <p>
                Machinery:{" "}
                {CATEGORY_LABELS[booking.requestedMachineryType] ||
                  booking.requestedMachineryType ||
                  "Skilled Operation"}
              </p>
            </div>
          ) : (
            <div className="km-invoice-box">
              <h3>Equipment Owner / Hub</h3>
              <p>
                <strong>{booking.owner?.name || "—"}</strong>{" "}
                {booking.owner?.userCode ? `(${booking.owner.userCode})` : ""}
              </p>
              <p>Phone: {booking.owner?.phone || "—"}</p>
              <p>Address: {ownerArea || "—"}</p>
              {booking.operator && (
                <p>
                  Operator: {booking.operator.user?.name || "Assigned"}{" "}
                  {booking.operator.operatorCode ? `(${booking.operator.operatorCode})` : ""}
                </p>
              )}
            </div>
          )}
        </section>

        <section className="km-invoice-box" style={{ marginTop: "12px" }}>
          <h3>{booking.bookingType === "operator" ? "Operator Service & Schedule" : "Machinery & Schedule"}</h3>
          {booking.bookingType === "operator" ? (
            <p>
              <strong>Service:</strong>{" "}
              {CATEGORY_LABELS[booking.requestedMachineryType] ||
                booking.requestedMachineryType ||
                "Skilled"}{" "}
              Operator{" "}
              {booking.requestedServiceCode ? `(${booking.requestedServiceCode})` : ""}
            </p>
          ) : (
            <p>
              <strong>Machine:</strong> {booking.equipment?.name || "Equipment"}{" "}
              {booking.equipment?.equipmentCode ? `(${booking.equipment.equipmentCode})` : ""} ·{" "}
              {CATEGORY_LABELS[booking.equipment?.category] || booking.equipment?.category || ""}
            </p>
          )}
          <p>
            <strong>Rental Period:</strong> {formatDate(booking.startDate)} &rarr;{" "}
            {formatDate(booking.endDate)} ({booking.quantity} {booking.rentalUnit})
          </p>
          <p>
            <strong>Work Field Location:</strong> {booking.fieldLocation}
            {booking.acres ? ` (${booking.acres} acres)` : ""}
          </p>
        </section>

        <table className="km-invoice-table">
          <thead>
            <tr>
              <th>Charge Description</th>
              <th>Amount (PKR)</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>
                Machinery Rental ({booking.quantity} {booking.rentalUnit})
              </td>
              <td>{formatPKR(booking.priceBreakdown?.rental)}</td>
            </tr>
            {booking.priceBreakdown?.operator > 0 && (
              <tr>
                <td>Operator Service Fee</td>
                <td>{formatPKR(booking.priceBreakdown.operator)}</td>
              </tr>
            )}
            <tr>
              <td>Platform Fee (1%)</td>
              <td>{formatPKR(booking.priceBreakdown?.platformFee)}</td>
            </tr>
            {booking.priceBreakdown?.ownerPayable > 0 &&
              booking.priceBreakdown?.operatorPayable > 0 && (
                <>
                  <tr>
                    <td>Separate Split — Payable to Machine Owner</td>
                    <td>{formatPKR(booking.priceBreakdown.ownerPayable)}</td>
                  </tr>
                  <tr>
                    <td>Separate Split — Payable to Operator</td>
                    <td>{formatPKR(booking.priceBreakdown.operatorPayable)}</td>
                  </tr>
                </>
              )}
            <tr className="km-invoice-total-row">
              <td>
                <strong>Total Payable</strong>
              </td>
              <td>
                <strong>{formatPKR(booking.totalPrice)}</strong>
              </td>
            </tr>
          </tbody>
        </table>

        <section className="km-invoice-footer">
          <p>
            <strong>Payment Status:</strong>{" "}
            {String(booking.paymentStatus || "unpaid").toUpperCase()}
            {booking.latestPayment
              ? ` · Method: ${String(booking.latestPayment.method || "").toUpperCase()} · Ref: ${booking.latestPayment.transactionId || "—"}`
              : ""}
          </p>
          <p>
            This computer-generated slip records rental terms agreed on Kissan Markaz.
          </p>
        </section>
      </div>
    </div>
  );
}
