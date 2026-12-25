import { useCallback, useEffect, useState } from "react";
import { createBrowserRouter, Link, Outlet, RouterProvider, useLocation } from "react-router";
import AuthProvider from "./context/AuthContext.jsx";
import { useAuth } from "./context/useAuth.js";
import MaintenancePage from "./components/MaintenancePage.jsx";
import { apiRequest } from "./utils/api.js";
import Home from "./pages/home.jsx";
import Login from "./pages/login.jsx";
import Signup from "./pages/signup.jsx";
import ForgotPassword from "./pages/forgot_password.jsx";
import EquipmentList from "./pages/equipment_list.jsx";
import OperatorsList from "./pages/operators_list.jsx";
import ProductDetails from "./pages/product_detail.jsx";
import HowItWorks from "./pages/how_it_works.jsx";
import AboutSupport from "./pages/about_support.jsx";
import Dashboard from "./pages/dashboard.jsx";

function MaintenanceLayout() {
  const { user } = useAuth();
  const location = useLocation();
  const envMaintenance = import.meta.env.VITE_MAINTENANCE_MODE === "true";

  const [maintState, setMaintState] = useState({
    maintenanceMode: envMaintenance,
    maintenanceTitle: "Kissan Markaz is Under Scheduled Maintenance",
    maintenanceMessage:
      "We are upgrading our machinery and operator services for Dera Ghazi Khan Division. We will be back shortly — thank you for your patience.",
    estimatedResumeAt: "",
  });
  const [checking, setChecking] = useState(false);

  const applyHealthResponse = useCallback(
    (health) => {
      setMaintState({
        maintenanceMode: envMaintenance || Boolean(health.maintenanceMode),
        maintenanceTitle:
          health.maintenanceTitle ||
          "Kissan Markaz is Under Scheduled Maintenance",
        maintenanceMessage:
          health.maintenanceMessage ||
          "We are upgrading our machinery and operator services for Dera Ghazi Khan Division. We will be back shortly — thank you for your patience.",
        estimatedResumeAt: health.estimatedResumeAt || "",
      });
    },
    [envMaintenance],
  );

  const handleManualRefresh = useCallback(async () => {
    setChecking(true);
    try {
      const health = await apiRequest("/api/health");
      applyHealthResponse(health);
    } catch {
      // Keep previous state if network check blips
    } finally {
      setChecking(false);
    }
  }, [applyHealthResponse]);

  useEffect(() => {
    let active = true;
    const poll = () => {
      apiRequest("/api/health")
        .then((health) => {
          if (active) applyHealthResponse(health);
        })
        .catch(() => {});
    };

    poll();
    const timer = setInterval(poll, 30000);
    window.addEventListener("km:maintenance-updated", poll);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener("km:maintenance-updated", poll);
    };
  }, [applyHealthResponse]);

  const isAdmin = user?.role === "admin";
  const isAuthScreen = ["/login", "/forgot-password"].includes(location.pathname);

  if (maintState.maintenanceMode) {
    if (isAdmin) {
      return (
        <>
          <div className="km-admin-maint-banner" role="status">
            <span>
              Maintenance Mode is ACTIVE — Public visitors see the maintenance screen. You are browsing as Admin.
            </span>
            <Link to="/dashboard">Manage in Admin Panel</Link>
          </div>
          <Outlet />
        </>
      );
    }

    if (isAuthScreen) {
      return (
        <>
          <div className="km-admin-maint-banner" role="status">
            <span>
              Scheduled Maintenance Active — Admin Login Access Only
            </span>
          </div>
          <Outlet />
        </>
      );
    }

    return (
      <MaintenancePage
        config={maintState}
        onRefresh={handleManualRefresh}
        checking={checking}
      />
    );
  }

  return <Outlet />;
}

const router = createBrowserRouter([
  {
    element: <MaintenanceLayout />,
    children: [
      { path: "/", element: <Home /> },
      { path: "/login", element: <Login /> },
      { path: "/signup", element: <Signup /> },
      { path: "/forgot-password", element: <ForgotPassword /> },
      { path: "/equipment", element: <EquipmentList /> },
      { path: "/operators", element: <OperatorsList /> },
      { path: "/equipment/:id", element: <ProductDetails /> },
      { path: "/product/:id", element: <ProductDetails /> },
      { path: "/how-it-works", element: <HowItWorks /> },
      { path: "/about", element: <AboutSupport /> },
      { path: "/support", element: <AboutSupport /> },
      { path: "/dashboard", element: <Dashboard /> },
    ],
  },
]);

export default function App() {
  return (
    <AuthProvider>
      <RouterProvider router={router} />
    </AuthProvider>
  );
}
