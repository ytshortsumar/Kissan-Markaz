import { createBrowserRouter, RouterProvider } from "react-router";
import AuthProvider from "./context/AuthContext.jsx";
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

const router = createBrowserRouter([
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
]);

export default function App() {
  return (
    <AuthProvider>
      <RouterProvider router={router} />
    </AuthProvider>
  );
}
