import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import confetti from "canvas-confetti";
import { Gift, Target, Plus, Trophy, Sparkles, Trash2 } from "lucide-react";
import MobileFrame from "../components/MobileFrame";
import Header from "../components/Header";
import { useToast } from "../context/ToastContext";
import API from "../services/api";

export default function SavingsRewardsPage() {
  const toast = useToast();
  const [searchParams] = useSearchParams();

  const [savings, setSavings] = useState([]);
  const [rewards, setRewards] = useState([]);
  const [activeTab, setActiveTab] = useState(
    searchParams.get("tab") === "SAVINGS" ? "SAVINGS" : "REWARDS"
  );
  const [rewardFilter, setRewardFilter] = useState("ALL"); // ALL | UNSCRATCHED | CLAIMED
  const [showGoalModal, setShowGoalModal] = useState(false);
  const [goalTitle, setGoalTitle] = useState("");
  const [goalAmount, setGoalAmount] = useState("");

  const [contributeGoal, setContributeGoal] = useState(null);
  const [contributeAmount, setContributeAmount] = useState("500");

  const fetchData = async () => {
    try {
      const [sRes, rRes] = await Promise.all([
        API.get("/savings-rewards/savings"),
        API.get("/savings-rewards/rewards"),
      ]);
      setSavings(sRes.data.goals || []);
      setRewards(rRes.data.rewards || []);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleReveal = async (reward) => {
    if (!reward._id || reward.isRevealed) return;
    try {
      const res = await API.post(`/savings-rewards/rewards/${reward._id}/reveal`);
      if (res.data?.reward) {
        setRewards((prev) => prev.map((r) => (r._id === reward._id ? res.data.reward : r)));
        if (!res.data.alreadyRevealed) {
          try {
            confetti({ particleCount: 65, spread: 55, origin: { y: 0.6 } });
          } catch {}
          toast.success(`🎉 ₹${res.data.reward.value} cashback credited to your wallet!`);
        }
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Unable to reveal scratch card");
    }
  };

  const handleCreateGoal = async (e) => {
    e.preventDefault();
    try {
      await API.post("/savings-rewards/savings", {
        title: goalTitle,
        targetAmount: Number(goalAmount),
      });
      toast.success("🎯 Savings pot created!");
      setShowGoalModal(false);
      setGoalTitle("");
      setGoalAmount("");
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to create savings goal");
    }
  };

  const handleContribute = async (e) => {
    e.preventDefault();
    if (!contributeGoal) return;
    try {
      const res = await API.post(`/savings-rewards/savings/${contributeGoal._id}/contribute`, {
        amount: Number(contributeAmount),
      });
      if (res.data?.success) {
        toast.success(`✓ Added ₹${Number(contributeAmount).toLocaleString("en-IN")} to ${contributeGoal.title}`);
        setContributeGoal(null);
        fetchData();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to contribute to goal");
    }
  };

  const handleDeleteGoal = async (goal) => {
    try {
      const res = await API.delete(`/savings-rewards/savings/${goal._id}`);
      if (res.data?.refunded > 0) {
        toast.success(`Goal closed & ₹${res.data.refunded.toLocaleString("en-IN")} refunded to wallet`);
      } else {
        toast.info("Savings goal removed");
      }
      fetchData();
    } catch {
      toast.error("Unable to delete savings goal");
    }
  };

  const totalCashbackEarned = rewards
    .filter((r) => r.isRevealed)
    .reduce((sum, r) => sum + Number(r.value || 0), 0);

  return (
    <MobileFrame showBottomNav={true}>
      <Header
        title="Rewards & Savings"
        subtitle="Scratch Cards & Smart Pots"
        showBack={true}
        backTo="/dashboard"
      />

      <div className="drawer-filter-bar" style={{ margin: "4px 0 14px", padding: "0 0 8px", borderBottom: "none" }}>
        <button
          className={`pill-tab ${activeTab === "REWARDS" ? "active" : ""}`}
          style={{ flex: 1, justifyContent: "center" }}
          onClick={() => setActiveTab("REWARDS")}
        >
          <Gift size={14} /> Scratch Cards
        </button>
        <button
          className={`pill-tab ${activeTab === "SAVINGS" ? "active" : ""}`}
          style={{ flex: 1, justifyContent: "center" }}
          onClick={() => setActiveTab("SAVINGS")}
        >
          <Target size={14} /> Savings Pots
        </button>
      </div>

      {activeTab === "REWARDS" ? (
        <div style={{ paddingBottom: "16px" }}>
          <div className="enterprise-card-box" style={{ marginBottom: "14px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div>
              <span style={{ fontSize: "11px", color: "var(--text-muted)", textTransform: "uppercase", fontWeight: "700" }}>
                Total Cashback Won
              </span>
              <h3 style={{ fontSize: "24px", fontWeight: "800", color: "var(--color-success)" }}>
                ₹{totalCashbackEarned.toLocaleString("en-IN")}
              </h3>
            </div>
            <div className="icon-badge-round" style={{ background: "var(--accent-amber)", color: "var(--color-warning)" }}>
              <Trophy size={20} />
            </div>
          </div>

          <div style={{ display: "flex", gap: "8px", marginBottom: "12px", flexWrap: "wrap" }}>
            {[
              { key: "ALL", label: `All (${rewards.length})` },
              { key: "UNSCRATCHED", label: `Unscratched (${rewards.filter((r) => !r.isRevealed).length})` },
              { key: "CLAIMED", label: `Claimed (${rewards.filter((r) => r.isRevealed).length})` },
            ].map((f) => (
              <button
                key={f.key}
                type="button"
                className={`pill-tab ${rewardFilter === f.key ? "active" : ""}`}
                onClick={() => setRewardFilter(f.key)}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(210px, 1fr))", gap: "14px" }}>
            {rewards
              .filter((r) =>
                rewardFilter === "UNSCRATCHED"
                  ? !r.isRevealed
                  : rewardFilter === "CLAIMED"
                  ? r.isRevealed
                  : true
              )
              .map((r) => (
              <div
                key={r._id}
                onClick={() => handleReveal(r)}
                className={`reward-scratch-card ${r.isRevealed ? "revealed" : "hidden"}`}
                role="button"
                tabIndex={0}
              >
                <div className="reward-icon-circle">
                  {r.isRevealed ? <Trophy size={24} /> : <Sparkles size={24} />}
                </div>
                <strong style={{ fontSize: "13px" }}>{r.title}</strong>
                <span className="reward-value-tag">
                  {r.isRevealed ? `Won ₹${r.value}` : "Tap to Scratch"}
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div style={{ paddingBottom: "16px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
            <h3 style={{ fontSize: "14px", fontWeight: "800" }}>Your Savings Pots</h3>
            <button
              className="btn-primary"
              style={{ width: "auto", padding: "7px 14px", fontSize: "12px" }}
              onClick={() => setShowGoalModal(true)}
            >
              <Plus size={14} /> New Goal
            </button>
          </div>

          {savings.length === 0 ? (
            <div className="empty-state-box">
              <Target size={36} className="text-muted" />
              <h4>No savings pots yet</h4>
              <p style={{ marginBottom: "14px" }}>
                Create a goal pot for travel, gadgets, or emergency savings.
              </p>
              <button className="btn-primary" style={{ width: "auto" }} onClick={() => setShowGoalModal(true)}>
                Create Goal
              </button>
            </div>
          ) : (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: "12px" }}>
              {savings.map((g) => {
                const current = Number(g.currentAmount || 0);
                const target = Math.max(1, Number(g.targetAmount || 1));
                const pct = Math.min(100, Math.round((current / target) * 100));
                return (
                  <div key={g._id} className="enterprise-card-box" style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <div>
                        <strong style={{ fontSize: "14px", display: "block" }}>{g.title}</strong>
                        <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>
                          ₹{current.toLocaleString("en-IN")} saved of ₹{target.toLocaleString("en-IN")} ({pct}%)
                        </span>
                      </div>
                      <button
                        className="btn-icon"
                        style={{ width: "30px", height: "30px", color: "var(--color-danger)" }}
                        onClick={() => handleDeleteGoal(g)}
                        title="Delete & Refund Goal"
                        aria-label="Delete savings goal"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>

                    <div className="multi-progress-bar" style={{ height: "7px", margin: 0 }}>
                      <div
                        className="progress-segment"
                        style={{ width: `${Math.max(4, pct)}%`, background: "var(--color-primary-gradient)" }}
                      />
                    </div>

                    <button
                      className="btn-outline"
                      style={{ padding: "8px 12px", fontSize: "12px" }}
                      onClick={() => {
                        setContributeGoal(g);
                        setContributeAmount("500");
                      }}
                    >
                      <Plus size={13} /> Add Money from Wallet
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {showGoalModal && (
        <div className="modal-backdrop" onClick={() => setShowGoalModal(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" style={{ textAlign: "left" }}>
            <h3 style={{ fontSize: "17px", fontWeight: "800", marginBottom: "12px" }}>Create Savings Pot</h3>
            <form onSubmit={handleCreateGoal} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              <div>
                <label className="input-label">Goal Title</label>
                <input
                  type="text"
                  placeholder="e.g. Goa Trip or MacBook Fund"
                  value={goalTitle}
                  onChange={(e) => setGoalTitle(e.target.value)}
                  className="form-input"
                  required
                />
              </div>

              <div>
                <label className="input-label">Target Amount (₹)</label>
                <input
                  type="number"
                  min="100"
                  placeholder="50000"
                  value={goalAmount}
                  onChange={(e) => setGoalAmount(e.target.value)}
                  className="form-input"
                  required
                />
              </div>

              <button className="btn-primary" type="submit">Save Goal</button>
              <button type="button" className="btn-outline" onClick={() => setShowGoalModal(false)}>Cancel</button>
            </form>
          </div>
        </div>
      )}

      {contributeGoal && (
        <div className="modal-backdrop" onClick={() => setContributeGoal(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" style={{ textAlign: "left" }}>
            <h3 style={{ fontSize: "17px", fontWeight: "800", marginBottom: "4px" }}>Add Money to {contributeGoal.title}</h3>
            <p style={{ fontSize: "12px", color: "var(--text-muted)", marginBottom: "12px" }}>
              Transferred atomically from your Palm Pay wallet
            </p>
            <form onSubmit={handleContribute} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              <div className="quick-amount-selector" style={{ marginBottom: 0 }}>
                {["500", "1000", "2500", "5000"].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    className={`amount-pill-btn ${contributeAmount === amt ? "active" : ""}`}
                    onClick={() => setContributeAmount(amt)}
                  >
                    +₹{amt}
                  </button>
                ))}
              </div>
              <div>
                <label className="input-label">Contribution Amount (₹)</label>
                <input
                  type="number"
                  min="1"
                  value={contributeAmount}
                  onChange={(e) => setContributeAmount(e.target.value)}
                  className="form-input"
                  style={{ fontSize: "18px", fontWeight: "800" }}
                  required
                />
              </div>
              <button className="btn-primary" type="submit">
                Transfer ₹{Number(contributeAmount || 0).toLocaleString("en-IN")}
              </button>
              <button type="button" className="btn-outline" onClick={() => setContributeGoal(null)}>Cancel</button>
            </form>
          </div>
        </div>
      )}
    </MobileFrame>
  );
}
