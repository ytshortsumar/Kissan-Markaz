import { Link } from "react-router";
import { apiRequest, CATEGORY_LABELS, formatDate, formatPKR } from "../../utils/api.js";

export default function NotificationsPanel({
  notifications,
  payments,
  user,
  onRefresh,
}) {
  async function handleMarkRead(id) {
    try {
      await apiRequest(`/api/notification/${id}/read`, { method: "PATCH" });
      window.dispatchEvent(new Event("km:notifications-updated"));
      await onRefresh();
    } catch {
      // ignore
    }
  }

  const favorites = (user?.favorites || []).filter(
    (item) => item && typeof item === "object" && item.name,
  );

  return (
    <div className="db-stack">
      {user?.role === "farmer" && (
        <section className="db-section">
          <h2>Saved Machines ({favorites.length})</h2>
          {favorites.length === 0 ? (
            <p className="db-empty">
              No saved machinery yet. Click &ldquo;Save&rdquo; on any machine in{" "}
              <Link to="/equipment">Find Equipment</Link>.
            </p>
          ) : (
            <div className="db-cards-list">
              {favorites.map((item) => (
                <article key={item._id} className="db-card">
                  <div className="db-card-top">
                    <div>
                      <h3>{item.name}</h3>
                      <p className="db-meta">
                        {CATEGORY_LABELS[item.category] || item.category} ·{" "}
                        {item.location} ·{" "}
                        {formatPKR(item.pricePerDay || item.pricePerHour)}
                      </p>
                    </div>
                    <Link
                      to={`/equipment/${item._id}`}
                      className="db-btn db-btn-primary"
                      style={{ textDecoration: "none" }}
                    >
                      View &amp; Book
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      <section className="db-section">
        <h2>Notifications</h2>
        {notifications.length === 0 ? (
          <p className="db-empty">You have no notifications yet.</p>
        ) : (
          <div className="db-cards-list">
            {notifications.map((n) => (
              <article
                key={n._id}
                className={`db-card ${n.isRead ? "" : "db-unread"}`}
              >
                <div className="db-card-top">
                  <div>
                    <h3>{n.title}</h3>
                    <p className="db-meta">
                      {n.message} • {formatDate(n.createdAt)}
                    </p>
                  </div>
                  {!n.isRead && (
                    <button
                      type="button"
                      className="db-btn db-btn-secondary"
                      onClick={() => handleMarkRead(n._id)}
                    >
                      Mark read
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="db-section">
        <h2>Payment History</h2>
        {payments.length === 0 ? (
          <p className="db-empty">No payment records yet.</p>
        ) : (
          <div className="db-cards-list">
            {payments.map((p) => (
              <article key={p._id} className="db-card">
                <div className="db-card-top">
                  <div>
                    <h3>
                      {formatPKR(p.amount)} ({p.method})
                    </h3>
                    <p className="db-meta">
                      Booking {p.booking?.bookingNumber} • Ref: {p.transactionId} •{" "}
                      {formatDate(p.paidAt || p.createdAt)}
                    </p>
                  </div>
                  <span className="db-pay-badge">{p.status}</span>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
