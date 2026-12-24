import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { PiggyBank, Sparkles, ArrowRight } from "lucide-react";
import { useToast } from "../context/ToastContext";
import API from "../services/api";

export default function SmartWealthPlanner({ onGoalCreated }) {
  const navigate = useNavigate();
  const toast = useToast();

  const [monthlySave, setMonthlySave] = useState(2500);
  const [months, setMonths] = useState(12);
  const [saving, setSaving] = useState(false);

  // Projected smart savings with 7.5% p.a. illustrative yield (Navi-style estimator)
  const monthlyRate = 0.075 / 12;
  const projected = Math.round(
    monthlySave * ((Math.pow(1 + monthlyRate, months) - 1) / monthlyRate) * (1 + monthlyRate)
  );
  const principal = monthlySave * months;
  const gain = Math.max(0, projected - principal);

  const handleQuickCreateGoal = async () => {
    setSaving(true);
    try {
      await API.post("/savings-rewards/savings", {
        title: `${months}-Month Smart Wealth Pot`,
        targetAmount: projected,
        category: "Wealth",
      });
      toast.success(`🎯 Created ₹${projected.toLocaleString("en-IN")} Savings Pot!`);
      if (onGoalCreated) onGoalCreated();
      navigate("/savings-rewards?tab=SAVINGS");
    } catch {
      toast.error("Could not create goal pot right now");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="navi-planner-card">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "9px" }}>
          <div className="icon-badge-round" style={{ background: "var(--accent-green)", color: "var(--color-success)" }}>
            <PiggyBank size={18} />
          </div>
          <div>
            <h4 style={{ fontSize: "14px", fontWeight: "800" }}>Smart Goal & Wealth Planner</h4>
            <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>Interactive Navi-style corpus estimator</span>
          </div>
        </div>
        <span className="badge-pill badge-success" style={{ fontSize: "10px" }}>
          <Sparkles size={10} style={{ marginRight: "3px" }} /> 7.5% Est.
        </span>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "12px", marginBottom: "14px" }}>
        <div>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", marginBottom: "4px" }}>
            <span className="text-muted">Monthly Contribution</span>
            <strong>₹{monthlySave.toLocaleString("en-IN")}/mo</strong>
          </div>
          <input
            type="range"
            min="500"
            max="25000"
            step="500"
            value={monthlySave}
            onChange={(e) => setMonthlySave(Number(e.target.value))}
            className="range-slider"
            aria-label="Monthly contribution amount"
          />
        </div>

        <div>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", marginBottom: "4px" }}>
            <span className="text-muted">Target Duration</span>
            <strong>{months} Months</strong>
          </div>
          <input
            type="range"
            min="3"
            max="36"
            step="1"
            value={months}
            onChange={(e) => setMonths(Number(e.target.value))}
            className="range-slider"
            aria-label="Target duration in months"
          />
        </div>
      </div>

      <div
        className="enterprise-card-box"
        style={{
          background: "var(--bg-subtle)",
          padding: "12px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "12px",
        }}
      >
        <div>
          <span style={{ fontSize: "10.5px", color: "var(--text-muted)", textTransform: "uppercase", fontWeight: "700" }}>
            Projected Goal
          </span>
          <strong style={{ fontSize: "19px", display: "block", color: "var(--color-primary)" }}>
            ₹{projected.toLocaleString("en-IN")}
          </strong>
        </div>
        <div style={{ textAlign: "right" }}>
          <span style={{ fontSize: "11px", color: "var(--text-muted)", display: "block" }}>
            Saved: ₹{principal.toLocaleString("en-IN")}
          </span>
          <span style={{ fontSize: "11px", color: "var(--color-success)", fontWeight: "700" }}>
            +₹{gain.toLocaleString("en-IN")} est. yield
          </span>
        </div>
      </div>

      <button
        type="button"
        className="btn-outline"
        style={{ fontSize: "12.5px", padding: "9px 14px" }}
        disabled={saving}
        onClick={handleQuickCreateGoal}
      >
        {saving ? "Creating Pot..." : "Start This Savings Pot"} <ArrowRight size={14} />
      </button>
    </div>
  );
}
