import { useEffect, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router";
import { useAuth } from "../context/useAuth.js";
import { apiRequest, formatDate } from "../utils/api.js";
import "./Navbar.css";

export default function Navbar() {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);
  const [bellOpen, setBellOpen] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) return;
    let active = true;

    const loadNotifications = () => {
      apiRequest("/api/notification/mine")
        .then((res) => {
          if (active) setNotifications(res.notifications || []);
        })
        .catch(() => {});
    };

    loadNotifications();
    const timer = setInterval(loadNotifications, 30000);
    window.addEventListener("km:notifications-updated", loadNotifications);

    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener("km:notifications-updated", loadNotifications);
    };
  }, [isAuthenticated, user?._id]);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  async function handleNotificationClick(item) {
    if (!item.isRead) {
      try {
        await apiRequest(`/api/notification/${item._id}/read`, {
          method: "PATCH",
        });
        setNotifications((prev) =>
          prev.map((n) => (n._id === item._id ? { ...n, isRead: true } : n)),
        );
        window.dispatchEvent(new Event("km:notifications-updated"));
      } catch {
        // ignore
      }
    }
    setBellOpen(false);
    navigate("/dashboard");
  }

  function handleLogout() {
    setBellOpen(false);
    logout();
    navigate("/");
  }

  return (
    <header className="km-navbar-wrap">
      <div className="km-navbar">
        <Link className="km-wordmark" to="/" aria-label="Kissan Markaz home">
          Kissan <span>Markaz</span>
        </Link>

        <nav className="km-nav-links" aria-label="Main navigation">
          <NavLink to="/equipment">Browse Machinery</NavLink>
          <NavLink to="/operators">Browse Operators</NavLink>
          <NavLink to="/how-it-works">How It Works</NavLink>
          <NavLink to="/about">About &amp; Support</NavLink>
          {isAuthenticated && <NavLink to="/dashboard">Dashboard</NavLink>}
        </nav>

        <div className="km-nav-actions">
          {isAuthenticated ? (
            <>
              <div className="km-bell-wrap">
                <button
                  type="button"
                  className="km-bell-btn"
                  aria-label={`Notifications (${unreadCount} unread)`}
                  onClick={() => setBellOpen((prev) => !prev)}
                >
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
                    <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                  </svg>
                  {unreadCount > 0 && (
                    <span className="km-bell-badge">
                      {unreadCount > 9 ? "9+" : unreadCount}
                    </span>
                  )}
                </button>

                {bellOpen && (
                  <div className="km-bell-dropdown" role="menu">
                    <div className="km-bell-head">
                      <strong>Notifications</strong>
                      <span>{unreadCount} unread</span>
                    </div>
                    {notifications.length === 0 ? (
                      <p className="km-bell-empty">No alerts yet.</p>
                    ) : (
                      <ul className="km-bell-list">
                        {notifications.slice(0, 6).map((item) => (
                          <li key={item._id}>
                            <button
                              type="button"
                              className={`km-bell-item ${item.isRead ? "" : "is-unread"}`}
                              onClick={() => handleNotificationClick(item)}
                            >
                              <strong>{item.title}</strong>
                              <span>{item.message}</span>
                              <small>{formatDate(item.createdAt)}</small>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                    <Link
                      to="/dashboard"
                      className="km-bell-footer"
                      onClick={() => setBellOpen(false)}
                    >
                      View all in Dashboard &rarr;
                    </Link>
                  </div>
                )}
              </div>

              <Link className="km-user-pill" to="/dashboard">
                <span className="km-user-avatar">
                  {user.name?.charAt(0)?.toUpperCase() || "U"}
                </span>
                <span>{user.name}</span>
              </Link>
              <button
                type="button"
                className="km-logout-btn"
                onClick={handleLogout}
              >
                Log out
              </button>
            </>
          ) : (
            <>
              <Link className="km-login-link" to="/login">
                Log in
              </Link>
              <Link className="km-signup-link" to="/signup">
                Sign up
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
