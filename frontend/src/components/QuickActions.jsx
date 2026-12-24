import { useNavigate } from "react-router-dom";
import {
  Zap,
  Repeat,
  Gift,
  ShieldCheck,
  Smartphone,
  Store,
  Car,
  Tv,
  PiggyBank,
  Wifi,
  Flame,
  CreditCard,
} from "lucide-react";

export default function QuickActions({ role = "user" }) {
  const navigate = useNavigate();

  const services = [
    { label: "Mobile Recharge", icon: <Smartphone size={20} color="#1F4342" />, path: "/bills?category=Mobile", bg: "#AED5D0" },
    { label: "Electricity", icon: <Zap size={20} color="#183A1D" />, path: "/bills?category=Electricity", bg: "#FFE77A" },
    { label: "DTH & Cable", icon: <Tv size={20} color="#FFFFFF" />, path: "/bills?category=DTH", bg: "#B76E79" },
    { label: "Broadband", icon: <Wifi size={20} color="#2C5F2D" />, path: "/bills?category=Broadband", bg: "#E1EEDD" },
    { label: "FASTag", icon: <Car size={20} color="#FFFFFF" />, path: "/bills?category=FASTag", bg: "#FF4500" },
    { label: "Piped Gas", icon: <Flame size={20} color="#183A1D" />, path: "/bills?category=Gas", bg: "#F6C453" },
    { label: "Credit Card", icon: <CreditCard size={20} color="#CC5500" />, path: "/bills?category=CreditCard", bg: "#FFDAB9" },
    { label: "AutoPay", icon: <Repeat size={20} color="#FFFFFF" />, path: "/autopay", bg: "#1F4342" },
    { label: "Rewards", icon: <Gift size={20} color="#FFFFFF" />, path: "/savings-rewards", bg: "#E97451" },
    { label: "Savings Pots", icon: <PiggyBank size={20} color="#183A1D" />, path: "/savings-rewards?tab=SAVINGS", bg: "#FFE5B4" },
    { label: "Merchant Hub", icon: <Store size={20} color="#FFFFFF" />, path: "/merchant", bg: "#2C5F2D" },
    { label: "Security", icon: <ShieldCheck size={20} color="#FFFFFF" />, path: "/security", bg: "#CC5500" },
  ];

  return (
    <div className="superapp-section-card">
      <div className="superapp-section-title">
        <span>Recharge, Bills & Wealth</span>
        <button className="btn-link" style={{ fontSize: "12px" }} onClick={() => navigate("/bills")}>
          View All Billers →
        </button>
      </div>
      <div className="service-icon-grid" role="region" aria-label="Recharge and Bill Services">
        {services.map((s) => (
          <button
            key={s.label}
            className="service-grid-item"
            onClick={() => navigate(s.path)}
            aria-label={`Open ${s.label}`}
          >
            <div className="service-circle-icon" style={{ background: s.bg }}>
              {s.icon}
            </div>
            <span className="service-grid-label">{s.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
