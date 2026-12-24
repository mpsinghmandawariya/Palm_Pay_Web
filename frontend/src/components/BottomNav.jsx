import { useNavigate, useLocation } from "react-router-dom";
import { Home, ArrowLeftRight, Fingerprint, Users, User } from "lucide-react";

export default function BottomNav() {
  const navigate = useNavigate();
  const location = useLocation();
  const currentPath = location.pathname;

  return (
    <nav className="bottom-nav-dock" aria-label="Mobile Navigation">
      <button
        className={`nav-dock-btn ${currentPath === "/dashboard" ? "active" : ""}`}
        onClick={() => navigate("/dashboard")}
      >
        <Home size={20} />
        <span>Home</span>
      </button>

      <button
        className={`nav-dock-btn ${currentPath === "/transactions" ? "active" : ""}`}
        onClick={() => navigate("/transactions")}
      >
        <ArrowLeftRight size={20} />
        <span>Passbook</span>
      </button>

      <button
        className="nav-center-scan-btn"
        onClick={() => navigate("/pay")}
        title="Pay with Palm"
        aria-label="Pay with Palm"
      >
        <Fingerprint size={23} strokeWidth={2.2} />
      </button>

      <button
        className={`nav-dock-btn ${currentPath === "/requests" ? "active" : ""}`}
        onClick={() => navigate("/requests")}
      >
        <Users size={20} />
        <span>Split</span>
      </button>

      <button
        className={`nav-dock-btn ${currentPath === "/profile" ? "active" : ""}`}
        onClick={() => navigate("/profile")}
      >
        <User size={20} />
        <span>Profile</span>
      </button>
    </nav>
  );
}
