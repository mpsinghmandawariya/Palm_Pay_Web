import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronRight, Sparkles, Users, Store, Zap } from "lucide-react";

const SLIDES = [
  {
    badge: "Vibrant Cashback Cards",
    icon: <Sparkles size={11} />,
    title: "Scratch Cards & Instant Cashback",
    desc: "Reveal guaranteed wallet cashback & grow Smart Savings Pots.",
    path: "/savings-rewards",
    gradient: "linear-gradient(135deg, #FF4500 0%, #FB674F 55%, #E97451 100%)",
    textColor: "#FFFFFF",
    subColor: "#FFE5B4",
    badgeBg: "rgba(255, 255, 255, 0.2)",
    badgeColor: "#FFFFFF",
    badgeBorder: "1px solid rgba(255, 255, 255, 0.4)",
    arrowBg: "rgba(255, 255, 255, 0.2)",
  },
  {
    badge: "Golden Bill Splitter",
    icon: <Users size={11} />,
    title: "Split Dinner & Trip Bills Visually",
    desc: "Slide custom per-friend shares and settle instantly via Palm.",
    path: "/requests",
    gradient: "linear-gradient(135deg, #F6C453 0%, #FFBF00 60%, #FFE77A 100%)",
    textColor: "#183A1D",
    subColor: "rgba(24, 58, 29, 0.84)",
    badgeBg: "#183A1D",
    badgeColor: "#FFE77A",
    badgeBorder: "1px solid transparent",
    arrowBg: "rgba(24, 58, 29, 0.14)",
  },
  {
    badge: "Aqua Mint BBPS",
    icon: <Zap size={11} />,
    title: "Zero-Fee Bills & Prepaid Plans",
    desc: "Electricity, piped gas, broadband, DTH & instant FASTag top-up.",
    path: "/bills",
    gradient: "linear-gradient(135deg, #AED5D0 0%, #E1EEDD 100%)",
    textColor: "#1F4342",
    subColor: "#2C5F2D",
    badgeBg: "#FF4500",
    badgeColor: "#FFFFFF",
    badgeBorder: "1px solid transparent",
    arrowBg: "rgba(31, 67, 66, 0.14)",
  },
  {
    badge: "Rose Gold Merchant POS",
    icon: <Store size={11} />,
    title: "Launch Your Merchant POS Terminal",
    desc: "Identify registered customers by palm scan—no phone needed.",
    path: "/pos",
    gradient: "linear-gradient(135deg, #B76E79 0%, #CC5500 100%)",
    textColor: "#FFFFFF",
    subColor: "#FFDAB9",
    badgeBg: "#FFDAB9",
    badgeColor: "#183A1D",
    badgeBorder: "1px solid transparent",
    arrowBg: "rgba(255, 255, 255, 0.2)",
  },
];

export default function PromoCarousel() {
  const navigate = useNavigate();
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setIndex((i) => (i + 1) % SLIDES.length);
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  const current = SLIDES[index];

  return (
    <div
      className="promo-banner-card"
      style={{
        background: current.gradient,
        color: current.textColor,
        flexDirection: "column",
        alignItems: "stretch",
      }}
      onClick={() => navigate(current.path)}
      role="button"
      tabIndex={0}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px" }}>
        <div>
          <div
            className="promo-badge"
            style={{
              background: current.badgeBg,
              color: current.badgeColor,
              border: current.badgeBorder,
            }}
          >
            {current.icon} {current.badge}
          </div>
          <div className="promo-text">
            <h4 style={{ color: current.textColor }}>{current.title}</h4>
            <p style={{ color: current.subColor }}>{current.desc}</p>
          </div>
        </div>
        <div
          className="promo-cta-arrow"
          style={{ background: current.arrowBg, color: current.textColor }}
        >
          <ChevronRight size={17} strokeWidth={2.5} />
        </div>
      </div>

      <div className="promo-carousel-dots" onClick={(e) => e.stopPropagation()}>
        {SLIDES.map((s, i) => (
          <button
            key={s.title}
            type="button"
            className={`promo-dot ${i === index ? "active" : ""}`}
            style={{
              background:
                i === index
                  ? current.textColor === "#183A1D" || current.textColor === "#1F4342"
                    ? "#183A1D"
                    : "#FFE77A"
                  : current.textColor === "#183A1D" || current.textColor === "#1F4342"
                    ? "rgba(24, 58, 29, 0.25)"
                    : "rgba(255, 255, 255, 0.3)",
            }}
            onClick={() => setIndex(i)}
            aria-label={`Show promo ${i + 1}`}
          />
        ))}
      </div>
    </div>
  );
}
