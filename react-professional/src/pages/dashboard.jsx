import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router";
import Navbar from "../components/Navbar.jsx";
import Footer from "../components/Footer.jsx";
import BookingsPanel from "../components/dashboard/BookingsPanel.jsx";
import OwnerEquipmentPanel from "../components/dashboard/OwnerEquipmentPanel.jsx";
import OperatorPanel from "../components/dashboard/OperatorPanel.jsx";
import AdminPanel from "../components/dashboard/AdminPanel.jsx";
import NotificationsPanel from "../components/dashboard/NotificationsPanel.jsx";
import KycProfilePanel from "../components/dashboard/KycProfilePanel.jsx";
import FarmerOperatorsPanel from "../components/dashboard/FarmerOperatorsPanel.jsx";
import { useAuth } from "../context/useAuth.js";
import { apiRequest, formatPKR } from "../utils/api.js";
import { usePageSeo } from "../utils/useSeo.js";
import "./dashboard.css";

export default function Dashboard() {
  usePageSeo({
    title: "Dashboard | Kissan Markaz",
    description: "Manage your bookings, equipment fleet, and verifications on Kissan Markaz.",
    canonicalPath: "/dashboard",
    noIndex: true,
  });

  const { user, isAuthenticated, updateStoredUser } = useAuth();
  const [activeTab, setActiveTab] = useState("bookings");
  const [bookings, setBookings] = useState([]);
  const [myEquipment, setMyEquipment] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  const isAdmin = user?.role === "admin";
  const isOwner = user?.role === "owner";
  const isOperator = user?.role === "operator";
  const isFarmer = user?.role === "farmer";

  async function loadDashboard() {
    if (!isAuthenticated || isAdmin) return;
    setLoading(true);
    setErrorMessage("");
    try {
      const requests = [
        apiRequest("/api/auth/me"),
        apiRequest("/api/booking/mine"),
        apiRequest("/api/notification/mine"),
        apiRequest("/api/payment/mine"),
      ];
      if (isOwner) {
        requests.push(apiRequest("/api/equipment/mine"));
      }

      const [meRes, bkRes, notifRes, payRes, eqRes] = await Promise.all(requests);
      if (meRes?.user) updateStoredUser(meRes.user);
      setBookings(bkRes.bookings || []);
      setNotifications(notifRes.notifications || []);
      setPayments(payRes.payments || []);
      if (eqRes) {
        setMyEquipment(eqRes.equipment || []);
      }
    } catch (err) {
      setErrorMessage(err.message || "Could not load dashboard data.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!isAuthenticated || isAdmin) return;
    let active = true;

    const requests = [
      apiRequest("/api/auth/me"),
      apiRequest("/api/booking/mine"),
      apiRequest("/api/notification/mine"),
      apiRequest("/api/payment/mine"),
    ];
    if (isOwner) {
      requests.push(apiRequest("/api/equipment/mine"));
    }

    Promise.all(requests)
      .then(([meRes, bkRes, notifRes, payRes, eqRes]) => {
        if (!active) return;
        setErrorMessage("");
        if (meRes?.user) updateStoredUser(meRes.user);
        setBookings(bkRes.bookings || []);
        setNotifications(notifRes.notifications || []);
        setPayments(payRes.payments || []);
        if (eqRes) {
          setMyEquipment(eqRes.equipment || []);
        }
      })
      .catch((err) => {
        if (!active) return;
        setErrorMessage(err.message || "Could not load dashboard data.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, isAdmin, isOwner, user?._id]);

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  // Dedicated clean Admin Control Center (no self-KYC, no farmer bookings/equipment tabs)
  if (isAdmin) {
    return (
      <main className="db-page">
        <Navbar />
        <div className="db-container">
          <header className="db-header">
            <div>
              <h1>Admin Control Center</h1>
              <p className="db-subtitle">
                Review and moderate Owners, Farmers, Operators, Equipment listings, Bookings, and Disputes.
              </p>
            </div>
            <Link to="/equipment" className="db-btn db-btn-primary db-find-btn">
              View Public Marketplace
            </Link>
          </header>
          <AdminPanel />
        </div>
        <Footer />
      </main>
    );
  }

  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const activeCount = bookings.filter((b) =>
    ["pending", "accepted", "in_progress"].includes(b.status),
  ).length;
  const completedCount = bookings.filter((b) => b.status === "completed").length;
  const totalPaymentVolume = payments
    .filter((p) => p.status === "completed")
    .reduce((sum, p) => sum + (p.amount || 0), 0);

  return (
    <main className="db-page">
      <Navbar />

      <div className="db-container">
        <header className="db-header">
          <div>
            <h1>{user.name}</h1>
            <p className="db-subtitle">
              {user.role.charAt(0).toUpperCase() + user.role.slice(1)} account ·{" "}
              <strong>{user.userCode || user._id?.slice(-6)}</strong> ·{" "}
              {user.district || "Dera Ghazi Khan"}
            </p>
          </div>
          <div className="db-badges">
            <span className={`db-status db-status-${user.kycStatus || "not_submitted"}`}>
              KYC: {(user.kycStatus || "not_submitted").replace("_", " ")}
            </span>
            <Link to="/equipment" className="db-btn db-btn-primary db-find-btn">
              Browse Machinery
            </Link>
            {isFarmer && (
              <Link to="/operators" className="db-btn db-btn-secondary db-find-btn">
                Browse Operators
              </Link>
            )}
          </div>
        </header>

        {!loading && (
          <div className="db-metrics-grid db-kpi-row">
            <div className="db-metric">
              <span>{isOwner ? "Booking Requests" : "Total Bookings"}</span>
              <strong>{bookings.length}</strong>
            </div>
            <div className="db-metric">
              <span>Active / Pending</span>
              <strong>{activeCount}</strong>
            </div>
            <div className="db-metric">
              <span>Completed Jobs</span>
              <strong>{completedCount}</strong>
            </div>
            <div className="db-metric">
              <span>{isOwner ? "Recorded Earnings" : "Total Paid"}</span>
              <strong>{formatPKR(totalPaymentVolume)}</strong>
            </div>
            {isOwner && (
              <div className="db-metric">
                <span>Listed Machines</span>
                <strong>{myEquipment.length}</strong>
              </div>
            )}
          </div>
        )}

        <nav className="db-tabs" aria-label="Dashboard sections">
          <button
            type="button"
            className={activeTab === "bookings" ? "is-active" : ""}
            onClick={() => setActiveTab("bookings")}
          >
            {isOwner ? "Booking Requests" : isOperator ? "Assigned Jobs" : "My Bookings"} (
            {bookings.length})
          </button>

          {isOwner && (
            <button
              type="button"
              className={activeTab === "equipment" ? "is-active" : ""}
              onClick={() => setActiveTab("equipment")}
            >
              My Equipment ({myEquipment.length})
            </button>
          )}

          {isFarmer && (
            <button
              type="button"
              className={activeTab === "operators" ? "is-active" : ""}
              onClick={() => setActiveTab("operators")}
            >
              Verified Operators
            </button>
          )}

          {isOperator ? (
            <button
              type="button"
              className={activeTab === "operator" ? "is-active" : ""}
              onClick={() => setActiveTab("operator")}
            >
              Machinery Services, License &amp; KYC
            </button>
          ) : (
            <button
              type="button"
              className={activeTab === "kyc" ? "is-active" : ""}
              onClick={() => setActiveTab("kyc")}
            >
              {isOwner ? "Owner KYC & Hub" : "Profile & Farm KYC"}
            </button>
          )}

          <button
            type="button"
            className={activeTab === "account" ? "is-active" : ""}
            onClick={() => setActiveTab("account")}
          >
            {isOwner ? "Alerts & Earnings" : "Alerts, Saved & Payments"}
            {unreadCount > 0 ? ` (${unreadCount})` : ""}
          </button>
        </nav>

        {errorMessage && (
          <p className="db-feedback db-feedback-error" role="alert">
            {errorMessage}
          </p>
        )}

        {loading ? (
          <div className="db-section">
            <p className="db-empty">Loading dashboard...</p>
          </div>
        ) : (
          <>
            {activeTab === "bookings" && (
              <BookingsPanel
                bookings={bookings}
                user={user}
                onRefresh={loadDashboard}
              />
            )}
            {activeTab === "equipment" && isOwner && (
              <OwnerEquipmentPanel
                equipment={myEquipment}
                onRefresh={loadDashboard}
              />
            )}
            {activeTab === "operators" && isFarmer && (
              <FarmerOperatorsPanel
                onBookingCreated={async (switchToBookings = false) => {
                  await loadDashboard();
                  if (switchToBookings) setActiveTab("bookings");
                }}
              />
            )}
            {activeTab === "operator" && isOperator && (
              <OperatorPanel user={user} onUserUpdate={updateStoredUser} />
            )}
            {activeTab === "kyc" && !isOperator && (
              <KycProfilePanel user={user} onUserUpdate={updateStoredUser} />
            )}
            {activeTab === "account" && (
              <NotificationsPanel
                notifications={notifications}
                payments={payments}
                user={user}
                onRefresh={loadDashboard}
              />
            )}
          </>
        )}
      </div>

      <Footer />
    </main>
  );
}
