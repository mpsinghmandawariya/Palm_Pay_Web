import { useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import confetti from "canvas-confetti";
import {
  Users,
  Send,
  CheckCircle2,
  XCircle,
  Clock,
  KeyRound,
  Plus,
  Split,
  ArrowDownLeft,
  SlidersHorizontal,
  Receipt,
  RotateCcw,
} from "lucide-react";
import MobileFrame from "../components/MobileFrame";
import Header from "../components/Header";
import PinDigitInput from "../components/PinDigitInput";
import FormErrorBanner from "../components/FormErrorBanner";
import FieldError from "../components/FieldError";
import { useToast } from "../context/ToastContext";
import { extractFormErrors } from "../utils/extractFormErrors";
import API from "../services/api";

const SLIDER_COLORS = ["#E97451", "#F6C453", "#B76E79", "#AED5D0"];
const AVATAR_RINGS = ["#AED5D0", "#FFE77A", "#FFDAB9", "#E1EEDD"];

export default function RequestsPage() {
  const toast = useToast();
  const location = useLocation();

  const currentUser = (() => {
    try {
      return JSON.parse(localStorage.getItem("palmPayUser") || "{}");
    } catch {
      return {};
    }
  })();

  const [incoming, setIncoming] = useState([]);
  const [outgoing, setOutgoing] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [loading, setLoading] = useState(true);

  const [mode, setMode] = useState("SPLIT"); // 'SPLIT' | 'SINGLE'
  const [amount, setAmount] = useState("750");
  const [phoneInput, setPhoneInput] = useState("");
  const [userSearchResults, setUserSearchResults] = useState([]);
  const [selectedPhones, setSelectedPhones] = useState([]);
  const [customMode, setCustomMode] = useState(true);
  const [friendShares, setFriendShares] = useState({});
  const [note, setNote] = useState("Team Dinner");
  const [submitting, setSubmitting] = useState(false);

  const [payTarget, setPayTarget] = useState(null);
  const [pin, setPin] = useState("");
  const [paying, setPaying] = useState(false);
  const [createError, setCreateError] = useState("");
  const [createFieldErrors, setCreateFieldErrors] = useState({});
  const [payError, setPayError] = useState("");
  const [payFieldErrors, setPayFieldErrors] = useState({});

  const loadData = async () => {
    try {
      setLoading(true);
      const [reqRes, cRes] = await Promise.all([
        API.get("/requests"),
        API.get("/payment/recent-contacts").catch(() => ({ data: { contacts: [] } })),
      ]);
      setIncoming(reqRes.data?.incoming || []);
      setOutgoing(reqRes.data?.outgoing || []);
      setContacts(cRes.data?.contacts || []);
    } catch {
      toast.error("Unable to load payment requests");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    if (location.state?.requestPhone) {
      setMode("SINGLE");
      setPhoneInput(location.state.requestPhone);
      setNote("");
    }
  }, [location.state]);

  useEffect(() => {
    const token = phoneInput.split(",").pop().trim();
    if (token.length < 2 || /^\d{10}$/.test(token)) {
      setUserSearchResults([]);
      return;
    }
    const timer = setTimeout(() => {
      API.get(`/payment/search-users?q=${encodeURIComponent(token)}`)
        .then((res) => setUserSearchResults(res.data?.users || []))
        .catch(() => setUserSearchResults([]));
    }, 200);
    return () => clearTimeout(timer);
  }, [phoneInput]);

  const parsedManualPhones = useMemo(
    () =>
      phoneInput
        .split(/[\s,]+/)
        .map((s) => s.trim())
        .map((s) => (s.includes("@") ? s.split("@")[0] : s).replace(/\D/g, ""))
        .map((d) => (d.length >= 10 ? d.slice(-10) : d))
        .filter((d) => d.length === 10),
    [phoneInput]
  );

  const activeSplitPhones = useMemo(() => {
    if (mode === "SINGLE") {
      return parsedManualPhones.length > 0 ? [parsedManualPhones[0]] : [];
    }
    return [...new Set([...selectedPhones, ...parsedManualPhones])];
  }, [mode, selectedPhones, parsedManualPhones]);

  const totalBillNum = Math.max(0, Number(amount || 0));

  // Keep equal shares initialized whenever participants or total bill changes cleanly in equal mode
  useEffect(() => {
    if (activeSplitPhones.length === 0) {
      setFriendShares({});
      return;
    }
    const equalEach = Math.round((totalBillNum / (activeSplitPhones.length + 1)) * 100) / 100;
    setFriendShares((prev) => {
      const next = {};
      for (const p of activeSplitPhones) {
        next[p] = customMode && prev[p] !== undefined ? prev[p] : equalEach;
      }
      return next;
    });
  }, [activeSplitPhones.join(","), totalBillNum, customMode]);

  const toggleContactPhone = (phone) => {
    if (mode === "SINGLE") {
      setPhoneInput(phone);
      return;
    }
    setSelectedPhones((prev) =>
      prev.includes(phone) ? prev.filter((p) => p !== phone) : [...prev, phone]
    );
  };

  const handleSliderChange = (phone, newVal) => {
    const cleanVal = Math.max(1, Math.round(Number(newVal)));
    setFriendShares((prev) => ({
      ...prev,
      [phone]: cleanVal,
    }));
  };

  const friendsSum = activeSplitPhones.reduce((sum, p) => sum + Number(friendShares[p] || 0), 0);
  const myShare = Math.round((totalBillNum - friendsSum) * 100) / 100;
  const isOverallocated = mode === "SPLIT" && customMode && activeSplitPhones.length > 0 && myShare < 0;

  const participantMeta = (phone) => {
    const c = contacts.find((x) => x.phone === phone);
    return {
      name: c ? c.name.split(" ")[0] : `••${phone.slice(-4)}`,
      fullName: c ? c.name : `+91 ${phone}`,
      initial: c ? c.name.charAt(0).toUpperCase() : phone.slice(-2),
    };
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setCreateError("");
    setCreateFieldErrors({});

    const localErrors = {};
    if (!totalBillNum || totalBillNum <= 0) {
      localErrors.amount = "Enter a valid total bill amount greater than ₹0.";
    }
    if (activeSplitPhones.length === 0) {
      localErrors.phones =
        mode === "SPLIT"
          ? "Select at least one friend or enter a valid 10-digit mobile number."
          : "Enter or select a valid 10-digit payer mobile number.";
    }
    if (isOverallocated) {
      localErrors.amount = "Friend shares exceed Total Bill amount. Lower one slider slightly.";
    }

    if (Object.keys(localErrors).length > 0) {
      const firstMsg = Object.values(localErrors)[0];
      setCreateFieldErrors(localErrors);
      setCreateError(firstMsg);
      toast.error(firstMsg);
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        amount: totalBillNum,
        phones: activeSplitPhones,
        splitEqual: mode === "SPLIT" ? !customMode : false,
        note: note.trim(),
      };
      if (mode === "SPLIT" && customMode) {
        payload.customShares = activeSplitPhones.map((phone) => ({
          phone,
          amount: Math.max(1, Number(friendShares[phone] || 1)),
        }));
      }

      const res = await API.post("/requests", payload);
      if (res.data?.success) {
        toast.success(`✓ Sent ${res.data.requests.length} split request(s)!`);
        setPhoneInput("");
        setSelectedPhones([]);
        setNote("");
        setCreateError("");
        setCreateFieldErrors({});
        loadData();
      }
    } catch (err) {
      const parsed = extractFormErrors(err, "Failed to send request");
      setCreateError(parsed.message);
      setCreateFieldErrors(parsed.fieldErrors);
      toast.error(parsed.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handlePayRequest = async (e) => {
    e.preventDefault();
    if (!payTarget) return;
    setPayError("");
    setPayFieldErrors({});
    if (!/^\d{4}$/.test(pin)) {
      const msg = "Enter your 4-digit numeric security PIN.";
      setPayFieldErrors({ pin: msg });
      setPayError(msg);
      toast.error(msg);
      return;
    }

    setPaying(true);
    try {
      const res = await API.post(`/requests/${payTarget._id}/pay`, { pin });
      if (res.data?.success) {
        try {
          confetti({ particleCount: 65, spread: 55, origin: { y: 0.6 } });
        } catch {}
        toast.success(`✓ Paid ₹${payTarget.amount} to ${payTarget.requesterName}!`);
        setPayTarget(null);
        setPin("");
        setPayError("");
        setPayFieldErrors({});
        loadData();
      }
    } catch (err) {
      const parsed = extractFormErrors(err, "Failed to pay request");
      setPayError(parsed.message);
      setPayFieldErrors(parsed.fieldErrors);
      toast.error(parsed.message);
    } finally {
      setPaying(false);
    }
  };

  const handleDecline = async (id) => {
    try {
      await API.post(`/requests/${id}/decline`);
      toast.info("Request declined");
      loadData();
    } catch {
      toast.error("Unable to decline request");
    }
  };

  return (
    <MobileFrame showBottomNav={true}>
      <Header
        title="Split Bills & Request Money"
        subtitle="Orix-style visual bill splitter & instant group requests"
        showBack={true}
        backTo="/dashboard"
      />

      <div className="web-two-col">
        {/* LEFT COLUMN: ORIX PERFORATED TICKET RECEIPT + SPLIT SLIDERS */}
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          {/* LIVE HONEY-PEACH TICKET CARD */}
          <div className="orix-ticket-card">
            <div style={{ textAlign: "center", marginBottom: "6px" }}>
              <span className="orix-ticket-badge">
                <Receipt size={13} /> Receipt Preview
              </span>
            </div>

            <div className="orix-ticket-divider" />

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: "12px" }}>
              <div>
                <span style={{ fontSize: "11px", fontWeight: "700", opacity: 0.72, display: "block" }}>
                  Title
                </span>
                <strong style={{ fontSize: "20px", fontWeight: "800" }}>
                  {note.trim() || (mode === "SPLIT" ? "Team Dinner" : "Payment Request")}
                </strong>
              </div>
              <div style={{ textAlign: "right" }}>
                <span style={{ fontSize: "11px", fontWeight: "700", opacity: 0.72, display: "block" }}>
                  Total Bill
                </span>
                <strong style={{ fontSize: "22px", fontWeight: "800", fontFamily: "'JetBrains Mono', monospace" }}>
                  ₹{totalBillNum.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                </strong>
              </div>
            </div>

            <div className="orix-ticket-inner-plum">
              <div className="orix-avatar-stack" style={{ marginBottom: "8px" }}>
                <span
                  className="orix-avatar-stack-item"
                  style={{ background: "#AED5D0" }}
                  title="You"
                >
                  {(currentUser?.name || "M").charAt(0).toUpperCase()}
                </span>
                {activeSplitPhones.slice(0, 5).map((phone, i) => (
                  <span
                    key={phone}
                    className="orix-avatar-stack-item"
                    style={{ background: AVATAR_RINGS[(i + 1) % AVATAR_RINGS.length] }}
                    title={participantMeta(phone).fullName}
                  >
                    {participantMeta(phone).initial}
                  </span>
                ))}
              </div>
              <p style={{ textAlign: "center", fontSize: "12px", fontWeight: "700", color: "#FEFBE9" }}>
                {activeSplitPhones.length > 0
                  ? `${mode === "SPLIT" ? "Splitting With" : "Requesting From"} ${activeSplitPhones.length} Friend${activeSplitPhones.length > 1 ? "s" : ""}`
                  : "Pick friends below to build this split"}
              </p>
            </div>
          </div>

          {/* FORM & INTERACTIVE SPLIT SLIDERS */}
          <form onSubmit={handleCreate} noValidate className="enterprise-card-box" style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
            <FormErrorBanner message={createError} fieldErrors={createFieldErrors} title="Split request error" />
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
              <button
                type="button"
                className={`pill-tab ${mode === "SPLIT" ? "active" : ""}`}
                style={{ justifyContent: "center", padding: "10px" }}
                onClick={() => {
                  setMode("SPLIT");
                  setCreateError("");
                  setCreateFieldErrors({});
                }}
              >
                <Split size={15} /> Split a Bill
              </button>
              <button
                type="button"
                className={`pill-tab ${mode === "SINGLE" ? "active" : ""}`}
                style={{ justifyContent: "center", padding: "10px" }}
                onClick={() => {
                  setMode("SINGLE");
                  setCreateError("");
                  setCreateFieldErrors({});
                }}
              >
                <ArrowDownLeft size={15} /> Direct Request
              </button>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
              <div>
                <label className="input-label">Total Bill (₹)</label>
                <input
                  type="number"
                  min="1"
                  value={amount}
                  onChange={(e) => {
                    setAmount(e.target.value);
                    setCreateFieldErrors((prev) => ({ ...prev, amount: "" }));
                    if (createError) setCreateError("");
                  }}
                  className={`form-input ${createFieldErrors.amount ? "has-error" : ""}`}
                  aria-invalid={Boolean(createFieldErrors.amount)}
                  style={{ fontSize: "19px", fontWeight: "800" }}
                  required
                />
                <FieldError message={createFieldErrors.amount} />
              </div>
              <div>
                <label className="input-label">Split Title / Note</label>
                <input
                  type="text"
                  maxLength="60"
                  placeholder="Team Dinner, Cab..."
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="form-input"
                />
              </div>
            </div>

            {contacts.length > 0 && (
              <div>
                <span className="input-label">
                  {mode === "SPLIT" ? "Tap Friends to Split With" : "Select Payer"}
                </span>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                  {contacts.map((c) => {
                    const active =
                      mode === "SPLIT" ? selectedPhones.includes(c.phone) : phoneInput === c.phone;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        className={`pill-tab ${active ? "active" : ""}`}
                        onClick={() => toggleContactPhone(c.phone)}
                      >
                        <Plus size={12} /> {c.name.split(" ")[0]} ({c.phone.slice(-4)})
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div>
              <label className="input-label">
                {mode === "SPLIT" ? "Search Name or Enter Numbers / VPAs" : "Search User Name, Mobile Number or VPA"}
              </label>
              <input
                type="text"
                placeholder={mode === "SPLIT" ? "Type friend name or 9876543210..." : "Type user name or 9876543210"}
                value={phoneInput}
                onChange={(e) => {
                  setPhoneInput(e.target.value);
                  setCreateFieldErrors((prev) => ({ ...prev, phones: "" }));
                  if (createError) setCreateError("");
                }}
                className={`form-input ${createFieldErrors.phones ? "has-error" : ""}`}
                aria-invalid={Boolean(createFieldErrors.phones)}
                required={selectedPhones.length === 0}
              />
              <FieldError message={createFieldErrors.phones} />
              {userSearchResults.length > 0 && (
                <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", marginTop: "8px" }}>
                  {userSearchResults.map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      className="pill-tab"
                      onClick={() => {
                        if (mode === "SINGLE") {
                          setPhoneInput(u.phone);
                        } else {
                          setSelectedPhones((prev) => (prev.includes(u.phone) ? prev : [...prev, u.phone]));
                          setPhoneInput("");
                        }
                        setUserSearchResults([]);
                      }}
                    >
                      <Plus size={12} /> {u.name} ({u.phone})
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* ORIX CUSTOM DOT SLIDERS PER PERSON */}
            {mode === "SPLIT" && activeSplitPhones.length > 0 && (
              <div style={{ display: "flex", flexDirection: "column", gap: "10px", marginTop: "4px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontSize: "12px", fontWeight: "800", display: "inline-flex", alignItems: "center", gap: "6px" }}>
                    <SlidersHorizontal size={14} style={{ color: "var(--color-primary)" }} /> Adjust Split Shares
                  </span>
                  <button
                    type="button"
                    className="btn-text-sm"
                    onClick={() => {
                      setCustomMode((m) => !m);
                      const eq = Math.round((totalBillNum / (activeSplitPhones.length + 1)) * 100) / 100;
                      const reset = {};
                      activeSplitPhones.forEach((p) => { reset[p] = eq; });
                      setFriendShares(reset);
                    }}
                  >
                    <RotateCcw size={12} /> {customMode ? "Reset to Equal Split" : "Enable Custom Sliders"}
                  </button>
                </div>

                {/* MY SHARE (REMAINDER DISPLAY) */}
                {(() => {
                  const pct = totalBillNum > 0 ? Math.min(100, Math.max(0, (Math.max(0, myShare) / totalBillNum) * 100)) : 0;
                  return (
                    <div className="orix-slider-row">
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px", fontSize: "13px" }}>
                        <span style={{ display: "flex", alignItems: "center", gap: "8px", fontWeight: "700" }}>
                          <span className="orix-capsule-avatar" style={{ width: "26px", height: "26px", fontSize: "11px", background: "#AED5D0" }}>
                            {(currentUser?.name || "M").charAt(0).toUpperCase()}
                          </span>
                          Me (Your Share)
                        </span>
                        <strong style={{ fontFamily: "'JetBrains Mono', monospace", color: isOverallocated ? "var(--color-danger)" : "var(--text-primary)" }}>
                          ₹{myShare.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                        </strong>
                      </div>
                      <div className="orix-slider-track-shell">
                        <div className="orix-slider-fill" style={{ width: `${pct}%`, background: "#AED5D0" }} />
                        <div className="orix-slider-dots">
                          {[...Array(7)].map((_, idx) => <span key={idx} />)}
                        </div>
                        <div className="orix-slider-thumb" style={{ left: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })()}

                {/* EACH FRIEND INTERACTIVE SLIDER */}
                {activeSplitPhones.map((phone, i) => {
                  const meta = participantMeta(phone);
                  const val = Number(friendShares[phone] || 0);
                  const pct = totalBillNum > 0 ? Math.min(100, Math.max(0, (val / totalBillNum) * 100)) : 0;
                  const trackColor = SLIDER_COLORS[i % SLIDER_COLORS.length];

                  return (
                    <div key={phone} className="orix-slider-row">
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px", fontSize: "13px" }}>
                        <span style={{ display: "flex", alignItems: "center", gap: "8px", fontWeight: "700" }}>
                          <span className="orix-capsule-avatar" style={{ width: "26px", height: "26px", fontSize: "11px", background: trackColor }}>
                            {meta.initial}
                          </span>
                          {meta.name}
                        </span>
                        <strong style={{ fontFamily: "'JetBrains Mono', monospace" }}>
                          ₹{val.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                        </strong>
                      </div>

                      <div className="orix-slider-track-shell">
                        <div className="orix-slider-fill" style={{ width: `${pct}%`, background: trackColor }} />
                        <div className="orix-slider-dots">
                          {[...Array(7)].map((_, idx) => <span key={idx} />)}
                        </div>
                        <div className="orix-slider-thumb" style={{ left: `${pct}%` }} />
                        <input
                          type="range"
                          min="1"
                          max={Math.max(10, Math.floor(totalBillNum))}
                          step="1"
                          value={val}
                          onChange={(e) => {
                            setCustomMode(true);
                            handleSliderChange(phone, e.target.value);
                          }}
                          className="orix-range-overlay"
                          aria-label={`Adjust split amount for ${meta.name}`}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="orix-bottom-dock">
              <button className="btn-primary" type="submit" disabled={submitting || isOverallocated} style={{ flex: 1 }}>
                <Send size={15} />
                {submitting ? "Sending..." : mode === "SPLIT" ? "Confirm Split" : "Send Request"}
              </button>
              <button
                type="button"
                className="btn-outline"
                style={{ width: "auto", padding: "12px 18px" }}
                onClick={() => {
                  setPhoneInput("");
                  setSelectedPhones([]);
                  setNote("");
                }}
              >
                Cancel
              </button>
            </div>
          </form>
        </div>

        {/* RIGHT COLUMN: INCOMING & SENT REQUESTS */}
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <div className="enterprise-card-box">
            <h3 style={{ fontSize: "15px", fontWeight: "800", marginBottom: "12px" }}>
              Incoming Requests ({incoming.length})
            </h3>

            {loading ? (
              <p style={{ fontSize: "13px", color: "var(--text-muted)" }}>Loading requests...</p>
            ) : incoming.length === 0 ? (
              <div className="empty-state-box" style={{ padding: "20px 10px" }}>
                <Users size={30} className="text-muted" />
                <h4>No incoming requests</h4>
                <p>Requests sent to your number will appear here.</p>
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                {incoming.map((req) => (
                  <div key={req._id} className="tx-compact-item" style={{ cursor: "default", flexDirection: "column", alignItems: "stretch", gap: "10px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <div>
                        <strong style={{ fontSize: "14px", display: "block" }}>{req.requesterName}</strong>
                        <span style={{ fontSize: "11.5px", color: "var(--text-muted)" }}>
                          +91 {req.requesterPhone} {req.note ? `• ${req.note}` : ""}
                        </span>
                      </div>
                      <div style={{ textAlign: "right" }}>
                        <strong style={{ fontSize: "16px", fontFamily: "'JetBrains Mono', monospace" }}>
                          ₹{Number(req.amount).toLocaleString("en-IN")}
                        </strong>
                        <div>
                          <span
                            className={`badge-pill ${
                              req.status === "PAID"
                                ? "badge-success"
                                : req.status === "DECLINED"
                                ? "badge-danger"
                                : "badge-warning"
                            }`}
                          >
                            {req.status}
                          </span>
                        </div>
                      </div>
                    </div>

                    {req.status === "PENDING" && (
                      <div style={{ display: "flex", gap: "8px", borderTop: "1px solid var(--border-light)", paddingTop: "8px" }}>
                        <button
                          className="btn-primary"
                          style={{ padding: "8px 12px", fontSize: "12px", flex: 1 }}
                          onClick={() => {
                            setPayTarget(req);
                            setPin("");
                          }}
                        >
                          <CheckCircle2 size={14} /> Pay Now
                        </button>
                        <button
                          className="btn-outline"
                          style={{ padding: "8px 12px", fontSize: "12px", width: "auto" }}
                          onClick={() => handleDecline(req._id)}
                        >
                          <XCircle size={14} /> Decline
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="enterprise-card-box">
            <h3 style={{ fontSize: "15px", fontWeight: "800", marginBottom: "12px" }}>
              Requests You Sent ({outgoing.length})
            </h3>
            {outgoing.length === 0 ? (
              <p style={{ fontSize: "12.5px", color: "var(--text-muted)" }}>You haven't requested money yet.</p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                {outgoing.map((req) => (
                  <div key={req._id} className="session-item-row">
                    <div>
                      <strong style={{ fontSize: "13px", display: "block" }}>{req.payerName}</strong>
                      <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>
                        +91 {req.payerPhone} {req.note ? `• ${req.note}` : ""}
                      </span>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <strong style={{ fontSize: "13.5px", display: "block", fontFamily: "'JetBrains Mono', monospace" }}>
                        ₹{req.amount}
                      </strong>
                      <span
                        className={`badge-pill ${
                          req.status === "PAID"
                            ? "badge-success"
                            : req.status === "DECLINED"
                            ? "badge-danger"
                            : "badge-neutral"
                        }`}
                        style={{ fontSize: "10px" }}
                      >
                        {req.status === "PENDING" && <Clock size={10} style={{ marginRight: "3px" }} />}
                        {req.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* PAY REQUEST PIN MODAL */}
      {payTarget && (
        <div className="modal-backdrop" onClick={() => setPayTarget(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <div className="modal-icon-bubble" style={{ background: "var(--accent-teal)", color: "var(--color-primary)" }}>
              <KeyRound size={24} />
            </div>
            <h3 style={{ fontSize: "18px", fontWeight: "800", marginBottom: "4px" }}>
              Pay ₹{payTarget.amount} to {payTarget.requesterName}
            </h3>
            <p style={{ fontSize: "12.5px", color: "var(--text-muted)", marginBottom: "14px" }}>
              {payTarget.note || "Enter your 4-digit PIN to settle request"}
            </p>
            <form onSubmit={handlePayRequest} noValidate>
              <FormErrorBanner message={payError} fieldErrors={payFieldErrors} title="Payment error" />
              <PinDigitInput
                value={pin}
                onChange={(val) => {
                  setPin(val);
                  setPayFieldErrors((prev) => ({ ...prev, pin: "" }));
                  if (payError) setPayError("");
                }}
                autoFocus={true}
              />
              {payFieldErrors.pin && <div style={{ marginBottom: "8px" }}><FieldError message={payFieldErrors.pin} /></div>}
              <button className="btn-primary" type="submit" disabled={pin.length !== 4 || paying} style={{ marginBottom: "8px" }}>
                {paying ? "Settling..." : `Confirm & Pay ₹${payTarget.amount}`}
              </button>
              <button
                type="button"
                className="btn-outline"
                onClick={() => {
                  setPayTarget(null);
                  setPayError("");
                  setPayFieldErrors({});
                }}
              >
                Cancel
              </button>
            </form>
          </div>
        </div>
      )}
    </MobileFrame>
  );
}
