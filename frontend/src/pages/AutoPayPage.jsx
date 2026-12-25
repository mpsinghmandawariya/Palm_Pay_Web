import { useEffect, useState } from "react";
import { Repeat, Plus, PauseCircle, PlayCircle, Trash2, Zap } from "lucide-react";
import MobileFrame from "../components/MobileFrame";
import Header from "../components/Header";
import FormErrorBanner from "../components/FormErrorBanner";
import FieldError from "../components/FieldError";
import { useToast } from "../context/ToastContext";
import { extractFormErrors } from "../utils/extractFormErrors";
import API from "../services/api";

export default function AutoPayPage() {
  const toast = useToast();

  const [mandates, setMandates] = useState([]);
  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [billerName, setBillerName] = useState("");
  const [frequency, setFrequency] = useState("MONTHLY");
  const [createError, setCreateError] = useState("");
  const [createFieldErrors, setCreateFieldErrors] = useState({});

  const loadMandates = async () => {
    try {
      const response = await API.get("/auto-pay");
      setMandates(response.data.mandates || []);
    } catch (err) {
      console.error(err);
      toast.error("Failed to load AutoPay mandates");
    }
  };

  useEffect(() => {
    loadMandates();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    setCreateError("");
    setCreateFieldErrors({});
    const localErrors = {};
    if (!title.trim() || title.trim().length < 2) {
      localErrors.title = "Mandate title is required (min 2 chars).";
    }
    if (!billerName.trim()) {
      localErrors.billerName = "Biller name is required.";
    }
    const numAmt = Number(amount);
    if (!numAmt || numAmt <= 0) {
      localErrors.amount = "Debit amount must be greater than ₹0.";
    }
    if (Object.keys(localErrors).length > 0) {
      const firstMsg = Object.values(localErrors)[0];
      setCreateFieldErrors(localErrors);
      setCreateError(firstMsg);
      toast.error(firstMsg);
      return;
    }

    try {
      await API.post("/auto-pay", {
        title: title.trim(),
        amount: numAmt,
        billerName: billerName.trim(),
        frequency,
      });
      toast.success("✓ AutoPay mandate created!");
      setShowCreate(false);
      setTitle("");
      setAmount("");
      setBillerName("");
      setCreateError("");
      setCreateFieldErrors({});
      loadMandates();
    } catch (err) {
      const parsed = extractFormErrors(err, "Failed to create mandate");
      setCreateError(parsed.message);
      setCreateFieldErrors(parsed.fieldErrors);
      toast.error(parsed.message);
    }
  };

  const toggleStatus = async (id, currentStatus) => {
    const nextStatus = currentStatus === "ACTIVE" ? "PAUSED" : "ACTIVE";
    try {
      await API.patch(`/auto-pay/${id}`, { status: nextStatus });
      toast.success(`Mandate ${nextStatus === "ACTIVE" ? "resumed" : "paused"}`);
      loadMandates();
    } catch {
      toast.error("Failed to update mandate status");
    }
  };

  const executeNow = async (mandate) => {
    try {
      await API.post(`/auto-pay/${mandate._id}/execute`);
      toast.success(`✓ Paid ₹${mandate.amount} for ${mandate.billerName}`);
      loadMandates();
    } catch (err) {
      toast.error(err.response?.data?.message || "Execution failed");
    }
  };

  const deleteMandate = async (id) => {
    try {
      await API.delete(`/auto-pay/${id}`);
      toast.info("AutoPay mandate cancelled");
      loadMandates();
    } catch {
      toast.error("Failed to delete mandate");
    }
  };

  return (
    <MobileFrame showBottomNav={true}>
      <Header
        title="AutoPay Mandates"
        subtitle="Recurring Automated Bill Settlements"
        showBack={true}
        backTo="/dashboard"
      />

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", margin: "4px 0 14px" }}>
        <div>
          <h3 style={{ fontSize: "15px", fontWeight: "800" }}>Scheduled Mandates</h3>
          <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>
            {mandates.filter((m) => m.status === "ACTIVE").length} active recurring mandate(s)
          </span>
        </div>

        <button
          className="btn-primary"
          style={{ width: "auto", padding: "8px 14px", fontSize: "12px" }}
          onClick={() => setShowCreate(true)}
        >
          <Plus size={14} /> New Mandate
        </button>
      </div>

      {showCreate && (
        <form onSubmit={handleCreate} noValidate className="enterprise-card-box" style={{ marginBottom: "14px", display: "flex", flexDirection: "column", gap: "10px" }}>
          <h3 style={{ fontSize: "15px", fontWeight: "800" }}>Create AutoPay Mandate</h3>
          <FormErrorBanner message={createError} fieldErrors={createFieldErrors} title="Mandate validation error" />
          <div>
            <label className="input-label">Mandate Title</label>
            <input
              type="text"
              placeholder="e.g. Monthly Fiber Broadband"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setCreateFieldErrors((prev) => ({ ...prev, title: "" }));
                if (createError) setCreateError("");
              }}
              className={`form-input ${createFieldErrors.title ? "has-error" : ""}`}
              aria-invalid={Boolean(createFieldErrors.title)}
              required
            />
            <FieldError message={createFieldErrors.title} />
          </div>

          <div>
            <label className="input-label">Biller Name</label>
            <input
              type="text"
              placeholder="e.g. ACT Fibernet"
              value={billerName}
              onChange={(e) => {
                setBillerName(e.target.value);
                setCreateFieldErrors((prev) => ({ ...prev, billerName: "" }));
                if (createError) setCreateError("");
              }}
              className={`form-input ${createFieldErrors.billerName ? "has-error" : ""}`}
              aria-invalid={Boolean(createFieldErrors.billerName)}
              required
            />
            <FieldError message={createFieldErrors.billerName} />
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
            <div>
              <label className="input-label">Debit Amount (₹)</label>
              <input
                type="number"
                min="1"
                placeholder="899"
                value={amount}
                onChange={(e) => {
                  setAmount(e.target.value);
                  setCreateFieldErrors((prev) => ({ ...prev, amount: "" }));
                  if (createError) setCreateError("");
                }}
                className={`form-input ${createFieldErrors.amount ? "has-error" : ""}`}
                aria-invalid={Boolean(createFieldErrors.amount)}
                required
              />
              <FieldError message={createFieldErrors.amount} />
            </div>
            <div>
              <label className="input-label">Frequency</label>
              <select
                value={frequency}
                onChange={(e) => setFrequency(e.target.value)}
                className="form-input"
              >
                <option value="WEEKLY">Weekly</option>
                <option value="MONTHLY">Monthly</option>
                <option value="QUARTERLY">Quarterly</option>
                <option value="DAILY">Daily</option>
              </select>
            </div>
          </div>

          <button className="btn-primary" type="submit">Authorize & Save Mandate</button>
          <button type="button" className="btn-outline" onClick={() => setShowCreate(false)}>Cancel</button>
        </form>
      )}

      {mandates.length === 0 ? (
        <div className="empty-state-box">
          <Repeat size={36} className="text-muted" />
          <h4>No AutoPay mandates scheduled</h4>
          <p style={{ marginBottom: "14px" }}>
            Automate recurring electricity, mobile, OTT, and broadband bills.
          </p>
          <button className="btn-primary" style={{ width: "auto" }} onClick={() => setShowCreate(true)}>
            Schedule First Mandate
          </button>
        </div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: "14px", paddingBottom: "16px" }}>
          {mandates.map((m) => (
            <div key={m._id} className="enterprise-card-box" style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <div className="icon-badge-round" style={{ background: "var(--accent-purple)", color: "var(--color-primary)" }}>
                    <Repeat size={16} />
                  </div>
                  <div>
                    <strong style={{ fontSize: "14px", display: "block" }}>{m.title}</strong>
                    <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>
                      {m.billerName} • Next: {new Date(m.nextPaymentDate).toLocaleDateString("en-IN")}
                    </span>
                  </div>
                </div>

                <span className={`badge-pill ${m.status === "ACTIVE" ? "badge-success" : "badge-neutral"}`}>
                  {m.status}
                </span>
              </div>

              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: "1px solid var(--border-light)", paddingTop: "10px", gap: "6px", flexWrap: "wrap" }}>
                <span style={{ fontSize: "14px", fontWeight: "800" }}>
                  ₹{Number(m.amount).toLocaleString("en-IN")} / {m.frequency?.toLowerCase() || "monthly"}
                </span>

                <div style={{ display: "flex", gap: "6px" }}>
                  {m.status === "ACTIVE" && (
                    <button
                      className="btn-primary"
                      style={{ width: "auto", padding: "6px 10px", fontSize: "11px" }}
                      onClick={() => executeNow(m)}
                    >
                      <Zap size={12} /> Pay Now
                    </button>
                  )}

                  <button
                    className="btn-outline"
                    style={{ width: "auto", padding: "6px 10px", fontSize: "11px" }}
                    onClick={() => toggleStatus(m._id, m.status)}
                  >
                    {m.status === "ACTIVE" ? <><PauseCircle size={12} /> Pause</> : <><PlayCircle size={12} /> Resume</>}
                  </button>

                  <button
                    className="btn-icon"
                    style={{ width: "30px", height: "30px", color: "var(--color-danger)" }}
                    onClick={() => deleteMandate(m._id)}
                    aria-label="Delete mandate"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </MobileFrame>
  );
}
