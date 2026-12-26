import { useNavigate } from "react-router";
import Navbar from "../components/Navbar.jsx";
import Footer from "../components/Footer.jsx";
import FarmerOperatorsPanel from "../components/dashboard/FarmerOperatorsPanel.jsx";
import { usePageSeo } from "../utils/useSeo.js";
import "../pages/dashboard.css";

export default function OperatorsList() {
  const navigate = useNavigate();

  usePageSeo({
    title: "Tractor aur Harvester Operators Kiraya par — DG Khan Division | Kissan Markaz",
    description:
      "Dera Ghazi Khan, Muzaffargarh, Kot Addu aur Layyah mein CNIC-verified skilled tractor aur harvester operators alag se ya machine ke saath book karein.",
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
