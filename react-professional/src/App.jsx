import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { createBrowserRouter, Link, Outlet, RouterProvider, useLocation } from "react-router";
import AuthProvider from "./context/AuthContext.jsx";
import { useAuth } from "./context/useAuth.js";
import MaintenancePage from "./components/MaintenancePage.jsx";
import { apiRequest } from "./utils/api.js";
import Home from "./pages/home.jsx";

const Login = lazy(() => import("./pages/login.jsx"));
const Signup = lazy(() => import("./pages/signup.jsx"));
const ForgotPassword = lazy(() => import("./pages/forgot_password.jsx"));
const EquipmentList = lazy(() => import("./pages/equipment_list.jsx"));
const OperatorsList = lazy(() => import("./pages/operators_list.jsx"));
const CityPage = lazy(() => import("./pages/city_page.jsx"));
const ProductDetails = lazy(() => import("./pages/product_detail.jsx"));
const HowItWorks = lazy(() => import("./pages/how_it_works.jsx"));
const AboutSupport = lazy(() => import("./pages/about_support.jsx"));
const Dashboard = lazy(() => import("./pages/dashboard.jsx"));

const DEFAULT_MAINT_TITLE = "Kissan Markaz is Under Scheduled Maintenance";
const DEFAULT_MAINT_MESSAGE =
  "We are upgrading our machinery and operator services for Dera Ghazi Khan Division. We will be back shortly — thank you for your patience.";
const MAINT_CACHE_KEY = "km_maint_cache";

function readCachedMaint(envMaintenance) {
  try {
    const raw = sessionStorage.getItem(MAINT_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        maintenanceMode: envMaintenance || Boolean(parsed.maintenanceMode),
        maintenanceTitle: parsed.maintenanceTitle || DEFAULT_MAINT_TITLE,
        maintenanceMessage: parsed.maintenanceMessage || DEFAULT_MAINT_MESSAGE,
        estimatedResumeAt: parsed.estimatedResumeAt || "",
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    maintenanceMode: envMaintenance,
    maintenanceTitle: DEFAULT_MAINT_TITLE,
    maintenanceMessage: DEFAULT_MAINT_MESSAGE,
    estimatedResumeAt: "",
  };
}

function MaintenanceLayout() {
  const { user } = useAuth();
  const location = useLocation();
  const envMaintenance = import.meta.env.VITE_MAINTENANCE_MODE === "true";

  const [maintState, setMaintState] = useState(() =>
    readCachedMaint(envMaintenance),
  );
  const [initialChecked, setInitialChecked] = useState(envMaintenance);
  const [checking, setChecking] = useState(false);

  const applyHealthResponse = useCallback(
    (health) => {
      const next = {
        maintenanceMode: envMaintenance || Boolean(health.maintenanceMode),
        maintenanceTitle: health.maintenanceTitle || DEFAULT_MAINT_TITLE,
        maintenanceMessage: health.maintenanceMessage || DEFAULT_MAINT_MESSAGE,
        estimatedResumeAt: health.estimatedResumeAt || "",
      };
      setMaintState(next);
      try {
        sessionStorage.setItem(MAINT_CACHE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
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
        .catch(() => {})
        .finally(() => {
          if (active) setInitialChecked(true);
        });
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

  if (!isAdmin && !isAuthScreen && !initialChecked && !maintState.maintenanceMode) {
    return (
      <main className="km-maint-boot" aria-busy="true">
        <div className="km-maint-boot-inner">
          <span className="km-maint-boot-dot" />
          <span>Loading Kissan Markaz...</span>
        </div>
      </main>
    );
  }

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

  return (
    <Suspense
      fallback={
        <main className="km-maint-boot" aria-busy="true">
          <div className="km-maint-boot-inner">
            <span className="km-maint-boot-dot" />
            <span>Loading page...</span>
          </div>
        </main>
      }
    >
      <Outlet />
    </Suspense>
  );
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
      { path: "/city/:slug", element: <CityPage /> },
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
