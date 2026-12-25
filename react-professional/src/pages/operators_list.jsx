import { useNavigate } from "react-router";
import Navbar from "../components/Navbar.jsx";
import Footer from "../components/Footer.jsx";
import FarmerOperatorsPanel from "../components/dashboard/FarmerOperatorsPanel.jsx";
import { usePageSeo } from "../utils/useSeo.js";
import "../pages/dashboard.css";

export default function OperatorsList() {
  const navigate = useNavigate();

  usePageSeo({
    title: "Browse Verified Operators in Dera Ghazi Khan Division | Kissan Markaz",
    description:
      "Hire CNIC-verified tractor, harvester, sprayer, and seeder operators separately in Dera Ghazi Khan Division.",
    canonicalPath: "/operators",
  });

  return (
    <main className="db-page">
      <Navbar />
      <div className="db-container">
        <header className="db-header">
          <div>
            <p className="db-eyebrow">SKILLED OPERATORS DIRECTORY</p>
            <h1>Hire Verified Machinery Operators</h1>
            <p className="db-subtitle">
              Book an operator separately for your own machinery — or add one while booking equipment.
            </p>
          </div>
        </header>

        <FarmerOperatorsPanel
          onBookingCreated={(switchToBookings) => {
            if (switchToBookings) navigate("/dashboard");
          }}
        />
      </div>
      <Footer />
    </main>
  );
}
