import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import confetti from "canvas-confetti";
import {
  Zap,
  Smartphone,
  Droplets,
  Tv,
  Wifi,
  Car,
  Home,
  Search,
  Flame,
  CreditCard,
  CheckCircle2,
  FileSearch,
  Sparkles,
  Train,
  RotateCcw,
  Wallet,
  Receipt,
  ArrowLeft,
  X,
} from "lucide-react";
import MobileFrame from "../components/MobileFrame";
import Header from "../components/Header";
import PinDigitInput from "../components/PinDigitInput";
import { SkeletonCard } from "../components/SkeletonLoader";
import FormErrorBanner from "../components/FormErrorBanner";
import FieldError from "../components/FieldError";
import { useToast } from "../context/ToastContext";
import { extractFormErrors } from "../utils/extractFormErrors";
import API from "../services/api";

const RECHARGE_PLANS = [
  { price: "239", validity: "28 Days", data: "1.5 GB/Day", tag: "Popular" },
  { price: "299", validity: "28 Days", data: "2 GB/Day", tag: "5G Unlimited" },
  { price: "719", validity: "84 Days", data: "1.5 GB/Day", tag: "Best Value" },
  { price: "2999", validity: "365 Days", data: "2.5 GB/Day", tag: "Annual" },
];

const UTILITY_PRESETS = ["250", "500", "1000", "2500"];

export default function BillsPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const toast = useToast();

  const initialCategory = searchParams.get("category") || "ALL";
  const [billers, setBillers] = useState([]);
  const [fetchingBillers, setFetchingBillers] = useState(true);
  const [selectedBiller, setSelectedBiller] = useState(null);
  const [consumerNo, setConsumerNo] = useState("");
  const [amount, setAmount] = useState("");
  const [pin, setPin] = useState("");
  const [fetchedBill, setFetchedBill] = useState(null);
  const [billLookupLoading, setBillLookupLoading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [categoryFilter, setCategoryFilter] = useState(initialCategory);
  const [recentBills, setRecentBills] = useState([]);
  const [walletBalance, setWalletBalance] = useState(null);
  const [paidReceipt, setPaidReceipt] = useState(null);
  const [formError, setFormError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});

  useEffect(() => {
    setFormError("");
    setFieldErrors({});
  }, [selectedBiller]);

  useEffect(() => {
    const cat = searchParams.get("category");
    if (cat) setCategoryFilter(cat);
  }, [searchParams]);

  const getBillerIcon = (category) => {
    switch (category) {
      case "Mobile": return <Smartphone size={22} color="var(--color-info)" />;
      case "Electricity": return <Zap size={22} color="var(--color-warning)" />;
      case "Water": return <Droplets size={22} color="var(--color-info)" />;
      case "DTH": return <Tv size={22} color="var(--color-primary)" />;
      case "Broadband": return <Wifi size={22} color="var(--color-success)" />;
      case "FASTag": return <Car size={22} color="var(--color-danger)" />;
      case "Gas": return <Flame size={22} color="var(--color-warning)" />;
      case "CreditCard": return <CreditCard size={22} color="var(--color-primary)" />;
      case "Metro": return <Train size={22} color="var(--color-info)" />;
      default: return <Home size={22} color="var(--text-secondary)" />;
    }
  };

  const loadInitialData = () => {
    setFetchingBillers(true);
    API.get("/bills")
      .then((res) => setBillers(res.data.billers || []))
      .catch(() => toast.error("Failed to load billers"))
      .finally(() => setFetchingBillers(false));

    API.get("/transactions?type=BILL_PAYMENT&limit=4")
      .then((res) => setRecentBills(res.data.transactions || []))
      .catch(() => {});

    API.get("/wallet")
      .then((res) => setWalletBalance(res.data?.balance ?? null))
      .catch(() => {});
  };

  useEffect(() => {
    loadInitialData();
  }, []);

  const selectBillerForCheckout = (biller, overrideConsumer = null, overrideAmount = null) => {
    setPaidReceipt(null);
    setSelectedBiller(biller);
    setConsumerNo(overrideConsumer || biller.sampleConsumerNumber || "1009283741");
    setAmount(overrideAmount || (biller.category === "Mobile" ? "299" : "450"));
    setFetchedBill(null);
    setPin("");
  };

  const handleRepeatRecentBill = (tx) => {
    const recipient = (tx.recipientName || "").toLowerCase();
    const matched = billers.find(
      (b) =>
        recipient.includes(b.name.toLowerCase()) ||
        recipient.includes((b.billerId || "").toLowerCase()) ||
        (tx.category && b.category.toLowerCase() === tx.category.toLowerCase())
    );
    if (!matched) {
      toast.info("Select your biller below to pay again");
      return;
    }
    const consumerFromNote = (tx.note || "").replace(/^Consumer:\s*/i, "").trim();
    const consumer = tx.recipientPhone || consumerFromNote || matched.sampleConsumerNumber || "1009283741";
    selectBillerForCheckout(matched, consumer, String(tx.amount || 299));
    toast.success(`Loaded repeat bill for ${matched.name}`);
  };

  const handleFetchBill = async () => {
    setFormError("");
    setFieldErrors({});
    if (!selectedBiller || !consumerNo.trim()) {
      const msg = "Enter a consumer or account number before fetching your bill.";
      setFieldErrors({ consumerNumber: msg });
      setFormError(msg);
      return;
    }
    setBillLookupLoading(true);
    try {
      const res = await API.get(
        `/bills/fetch/${encodeURIComponent(selectedBiller.billerId)}/${encodeURIComponent(consumerNo.trim())}`
      );
      if (res.data?.success) {
        setFetchedBill(res.data.bill);
        setAmount(String(res.data.bill.dueAmount));
        toast.success(`Fetched bill #${res.data.bill.billNumber}`);
      }
    } catch (err) {
      const parsed = extractFormErrors(err, "Could not fetch bill details");
      setFormError(parsed.message);
      setFieldErrors(parsed.fieldErrors);
      toast.error(parsed.message);
    } finally {
      setBillLookupLoading(false);
    }
  };

  const handlePayBill = async (e) => {
    e.preventDefault();
    setFormError("");
    setFieldErrors({});
    const numAmount = Number(amount);
    const localErrors = {};

    if (!consumerNo.trim()) {
      localErrors.consumerNumber = "Enter a valid consumer / mobile number.";
    }
    if (!numAmount || numAmount <= 0) {
      localErrors.amount = "Enter a valid payment amount greater than ₹0.";
    } else if (walletBalance !== null && numAmount > walletBalance) {
      localErrors.amount = `Insufficient wallet balance (Available: ₹${walletBalance.toLocaleString("en-IN")}).`;
    }
    if (pin.length > 0 && pin.length !== 4) {
      localErrors.pin = "Enter all 4 PIN digits or leave PIN blank.";
    }

    if (Object.keys(localErrors).length > 0) {
      const firstMsg = Object.values(localErrors)[0];
      setFieldErrors(localErrors);
      setFormError(firstMsg);
      toast.error(firstMsg);
      return;
    }

    setLoading(true);
    try {
      const payload = {
        billerId: selectedBiller.billerId || selectedBiller.name,
        consumerNumber: consumerNo.trim(),
        amount: numAmount,
        category: selectedBiller.category,
      };
      if (pin.length === 4) {
        payload.pin = pin;
      }
      const response = await API.post("/bills/pay", payload);

      if (response.data?.success) {
        setWalletBalance(response.data.walletBalance ?? walletBalance);
        setPaidReceipt({
          billerName: selectedBiller.name,
          category: selectedBiller.category,
          consumerNumber: consumerNo.trim(),
          amount: numAmount,
          walletBalance: response.data.walletBalance,
          transactionId:
            response.data.transaction?.transactionId ||
            response.data.transaction?._id ||
            `BBPS-${Date.now().toString().slice(-6)}`,
          billNumber: fetchedBill?.billNumber || null,
        });
        try {
          confetti({ particleCount: 60, spread: 55, origin: { y: 0.65 } });
        } catch {}
        toast.success(`✓ Paid ₹${numAmount.toLocaleString("en-IN")} to ${selectedBiller.name}!`);
        loadInitialData();
      }
    } catch (err) {
      const parsed = extractFormErrors(err, "Bill payment failed.");
      setFormError(parsed.message);
      setFieldErrors(parsed.fieldErrors);
      toast.error(parsed.message);
    } finally {
      setLoading(false);
    }
  };

  const categories = ["ALL", "Mobile", "Electricity", "Broadband", "DTH", "Water", "FASTag", "Gas", "CreditCard", "Metro", "Rent"];

  const filteredBillers = billers.filter((b) => {
    const matchesCat = categoryFilter === "ALL" || b.category === categoryFilter;
    const matchesText =
      b.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      b.category.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesCat && matchesText;
  });

  const numAmount = Number(amount || 0);
  const isInsufficient = walletBalance !== null && numAmount > walletBalance;

  return (
    <MobileFrame showBottomNav={true}>
      <Header
        title="Bills, Recharges & Utilities"
        subtitle="Instant BBPS bill fetch, prepaid mobile plans & zero-fee utility pay"
        showBack={true}
        backTo="/dashboard"
      />

      {paidReceipt ? (
        <div style={{ maxWidth: "560px", margin: "0 auto" }}>
          <div className="orix-ticket-card">
            <div style={{ textAlign: "center", marginBottom: "6px" }}>
              <span className="orix-ticket-badge">
                <Receipt size={13} /> BBPS Payment Receipt
              </span>
            </div>

            <div className="orix-ticket-divider" />

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: "12px", flexWrap: "wrap" }}>
              <div>
                <span style={{ fontSize: "11px", fontWeight: "700", opacity: 0.75, display: "block" }}>
                  Biller Paid
                </span>
                <strong style={{ fontSize: "19px", fontWeight: "800" }}>{paidReceipt.billerName}</strong>
              </div>
              <div style={{ textAlign: "right" }}>
                <span style={{ fontSize: "11px", fontWeight: "700", opacity: 0.75, display: "block" }}>
                  Amount Paid
                </span>
                <strong style={{ fontSize: "24px", fontWeight: "800", fontFamily: "'JetBrains Mono', monospace" }}>
                  ₹{paidReceipt.amount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                </strong>
              </div>
            </div>

            <div className="orix-ticket-inner-plum" style={{ display: "flex", flexDirection: "column", gap: "10px", textAlign: "left" }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12.5px" }}>
                <span style={{ color: "#AED5D0" }}>Status</span>
                <span className="badge-pill badge-success" style={{ fontSize: "11px" }}>
                  <CheckCircle2 size={12} style={{ marginRight: "4px" }} /> Paid via Wallet
                </span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12.5px" }}>
                <span style={{ color: "#AED5D0" }}>Consumer / Number</span>
                <strong style={{ fontFamily: "'JetBrains Mono', monospace" }}>{paidReceipt.consumerNumber}</strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12.5px" }}>
                <span style={{ color: "#AED5D0" }}>Transaction ID</span>
                <span style={{ fontFamily: "'JetBrains Mono', monospace", fontWeight: "700" }}>{paidReceipt.transactionId}</span>
              </div>
              {paidReceipt.walletBalance != null && (
                <div style={{ display: "flex", justifyContent: "space-between", borderTop: "1px solid rgba(255,255,255,0.12)", paddingTop: "10px", fontSize: "13.5px" }}>
                  <span style={{ color: "#AED5D0" }}>Updated Balance</span>
                  <strong style={{ fontFamily: "'JetBrains Mono', monospace" }}>
                    ₹{Number(paidReceipt.walletBalance).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                  </strong>
                </div>
              )}
            </div>
          </div>

          <div style={{ display: "flex", gap: "10px", marginTop: "16px", flexWrap: "wrap" }}>
            <button
              type="button"
              className="btn-primary"
              style={{ flex: 1 }}
              onClick={() => {
                setPaidReceipt(null);
                setSelectedBiller(null);
              }}
            >
              Pay Another Bill
            </button>
            <button
              type="button"
              className="btn-outline"
              style={{ width: "auto", padding: "12px 18px" }}
              onClick={() => navigate("/dashboard")}
            >
              Go to Dashboard
            </button>
          </div>
        </div>
      ) : !selectedBiller ? (
        <div>
          <div style={{ display: "flex", gap: "12px", flexWrap: "wrap", alignItems: "center", marginBottom: "14px" }}>
            <div className="search-input-wrapper" style={{ flex: "1 1 280px" }}>
              <Search size={16} className="search-icon" />
              <input
                type="text"
                placeholder="Search Airtel, BESCOM, FASTag, Metro, HDFC..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="form-input"
                style={{ paddingLeft: "38px", paddingRight: "36px" }}
                aria-label="Search billers"
              />
              {searchTerm && (
                <button
                  type="button"
                  className="search-clear-btn"
                  aria-label="Clear biller search"
                  onClick={() => setSearchTerm("")}
                >
                  <X size={13} />
                </button>
              )}
            </div>

            {walletBalance !== null && (
              <div className="enterprise-card-box" style={{ padding: "8px 14px", display: "inline-flex", alignItems: "center", gap: "8px" }}>
                <Wallet size={15} color="var(--color-primary)" />
                <span style={{ fontSize: "12.5px", fontWeight: "700" }}>
                  Wallet: ₹{Number(walletBalance).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                </span>
              </div>
            )}
          </div>

          <div className="bills-category-bar">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                className={`pill-tab ${categoryFilter === cat ? "active" : ""}`}
                onClick={() => setCategoryFilter(cat)}
              >
                {cat === "ALL" ? `All (${billers.length})` : cat}
              </button>
            ))}
          </div>

          {!fetchingBillers && recentBills.length > 0 && (
            <div className="enterprise-card-box" style={{ marginBottom: "16px", padding: "14px 16px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
                <span style={{ fontSize: "12px", fontWeight: "800", textTransform: "uppercase", letterSpacing: "0.04em", color: "var(--text-muted)" }}>
                  Recent Paid Bills • 1-Click Repeat
                </span>
                <span style={{ fontSize: "11px", color: "var(--color-primary)", fontWeight: "700" }}>
                  Instant BBPS
                </span>
              </div>
              <div className="bills-repeat-grid">
                {recentBills.map((tx) => (
                  <button
                    key={tx._id || tx.transactionRef}
                    type="button"
                    onClick={() => handleRepeatRecentBill(tx)}
                    className="tx-compact-item"
                    style={{ textAlign: "left" }}
                  >
                    <div className="tx-compact-left">
                      <div className="icon-badge-round" style={{ width: "34px", height: "34px", background: "var(--accent-teal)", color: "var(--color-primary)" }}>
                        <RotateCcw size={14} />
                      </div>
                      <div className="tx-compact-info">
                        <h5 style={{ fontSize: "12.5px" }}>{tx.recipientName}</h5>
                        <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>
                          ₹{Number(tx.amount || 0).toLocaleString("en-IN")} • {tx.category || "Utility"}
                        </span>
                      </div>
                    </div>
                    <span className="badge-pill badge-primary" style={{ fontSize: "10px", flexShrink: 0 }}>
                      Repeat
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {fetchingBillers ? (
            <div className="bills-catalog-grid">
              <SkeletonCard height="120px" />
              <SkeletonCard height="120px" />
              <SkeletonCard height="120px" />
              <SkeletonCard height="120px" />
            </div>
          ) : filteredBillers.length === 0 ? (
            <div className="enterprise-card-box empty-state-box">
              <Search size={28} color="var(--text-muted)" />
              <h4>No billers match "{searchTerm || categoryFilter}"</h4>
              <p style={{ marginBottom: "12px" }}>Try clearing filters or pay any custom utility account directly.</p>
              <button
                type="button"
                className="btn-outline"
                style={{ width: "auto" }}
                onClick={() => {
                  setSearchTerm("");
                  setCategoryFilter("ALL");
                }}
              >
                Show All Billers
              </button>
            </div>
          ) : (
            <div className="bills-catalog-grid">
              {filteredBillers.map((b) => (
                <button
                  key={b.billerId || b.name}
                  type="button"
                  onClick={() => selectBillerForCheckout(b)}
                  className="biller-card-btn"
                >
                  <div className="biller-icon-box">{getBillerIcon(b.category)}</div>
                  <div style={{ minWidth: 0, width: "100%" }}>
                    <strong style={{ fontSize: "13px", display: "block", color: "var(--text-primary)" }}>{b.name}</strong>
                    <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>{b.category}</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="web-two-col">
          <div className="enterprise-card-box">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", marginBottom: "18px", flexWrap: "wrap" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                <div className="biller-icon-box">{getBillerIcon(selectedBiller.category)}</div>
                <div>
                  <h3 style={{ fontSize: "16px", fontWeight: "800" }}>{selectedBiller.name}</h3>
                  <span style={{ fontSize: "12px", color: "var(--text-muted)" }}>{selectedBiller.category} • Instant BBPS Settlement</span>
                </div>
              </div>
              <button
                type="button"
                className="btn-text-sm"
                onClick={() => setSelectedBiller(null)}
              >
                <ArrowLeft size={13} /> Change Biller
              </button>
            </div>

            <form onSubmit={handlePayBill} noValidate style={{ display: "flex", flexDirection: "column", gap: "15px" }}>
              <FormErrorBanner message={formError} fieldErrors={fieldErrors} title="Bill checkout error" />
              <div>
                <label className="input-label">
                  {selectedBiller.category === "Mobile" ? "Mobile Number" : "Consumer / Account Number"}
                </label>
                <div className="bills-fetch-row">
                  <input
                    type="text"
                    value={consumerNo}
                    onChange={(e) => {
                      setConsumerNo(e.target.value);
                      setFetchedBill(null);
                      setFieldErrors((prev) => ({ ...prev, consumerNumber: "" }));
                      if (formError) setFormError("");
                    }}
                    className={`form-input ${fieldErrors.consumerNumber ? "has-error" : ""}`}
                    aria-invalid={Boolean(fieldErrors.consumerNumber)}
                    required
                  />
                  {selectedBiller.category !== "Mobile" && (
                    <button
                      type="button"
                      className="btn-outline"
                      style={{ width: "auto", whiteSpace: "nowrap", padding: "10px 14px" }}
                      onClick={handleFetchBill}
                      disabled={billLookupLoading}
                    >
                      <FileSearch size={14} /> {billLookupLoading ? "Fetching..." : "Fetch Bill"}
                    </button>
                  )}
                </div>
                <FieldError message={fieldErrors.consumerNumber} />
              </div>

              {fetchedBill && (
                <div className="enterprise-card-box" style={{ background: "var(--color-success-bg)", borderColor: "rgba(5, 150, 105, 0.3)", padding: "12px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12.5px", flexWrap: "wrap", gap: "6px" }}>
                    <span style={{ color: "var(--color-success)", fontWeight: "700" }}>
                      <CheckCircle2 size={14} style={{ marginRight: "4px", verticalAlign: "-2px" }} />
                      {fetchedBill.customerName}
                    </span>
                    <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>Due {fetchedBill.dueDate}</span>
                  </div>
                  <span style={{ fontSize: "11.5px", color: "var(--text-muted)" }}>Bill #{fetchedBill.billNumber}</span>
                </div>
              )}

              <div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "4px" }}>
                  <label className="input-label" style={{ marginBottom: 0 }}>Amount (₹)</label>
                  {walletBalance !== null && (
                    <span style={{ fontSize: "11.5px", fontWeight: "700", color: isInsufficient ? "var(--color-danger)" : "var(--text-muted)" }}>
                      Wallet: ₹{Number(walletBalance).toLocaleString("en-IN")}
                    </span>
                  )}
                </div>
                <input
                  type="number"
                  min="1"
                  step="any"
                  value={amount}
                  onChange={(e) => {
                    setAmount(e.target.value);
                    setFieldErrors((prev) => ({ ...prev, amount: "" }));
                    if (formError) setFormError("");
                  }}
                  className={`form-input ${fieldErrors.amount || isInsufficient ? "has-error" : ""}`}
                  aria-invalid={Boolean(fieldErrors.amount || isInsufficient)}
                  style={{ fontSize: "22px", fontWeight: "800" }}
                  required
                />
                <FieldError message={fieldErrors.amount || (isInsufficient ? "Amount exceeds your available wallet balance." : "")} />
              </div>

              <div style={{ background: "var(--bg-subtle)", padding: "14px", borderRadius: "var(--border-radius-md)", border: `1px solid ${fieldErrors.pin ? "var(--color-danger)" : "var(--border-light)"}` }}>
                <label className="input-label" style={{ textAlign: "center", marginBottom: "10px" }}>
                  4-Digit Security PIN (Optional)
                </label>
                <PinDigitInput
                  value={pin}
                  onChange={(val) => {
                    setPin(val);
                    setFieldErrors((prev) => ({ ...prev, pin: "" }));
                    if (formError) setFormError("");
                  }}
                />
                {fieldErrors.pin && <div style={{ textAlign: "center", marginTop: "6px" }}><FieldError message={fieldErrors.pin} /></div>}
              </div>

              <button className="btn-primary" type="submit" disabled={loading || isInsufficient}>
                {loading ? "Processing Payment..." : `Pay ₹${numAmount.toLocaleString("en-IN")}`}
              </button>

              <button type="button" className="btn-outline" onClick={() => setSelectedBiller(null)}>
                Choose Another Biller
              </button>
            </form>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            <div className="enterprise-card-box">
              {selectedBiller.category === "Mobile" ? (
                <>
                  <h3 style={{ fontSize: "15px", fontWeight: "800", marginBottom: "12px" }}>Browse Prepaid Plans</h3>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: "10px" }}>
                    {RECHARGE_PLANS.map((plan) => (
                      <button
                        key={plan.price}
                        type="button"
                        onClick={() => setAmount(plan.price)}
                        className={`bills-plan-card ${amount === plan.price ? "active" : ""}`}
                      >
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "6px" }}>
                          <strong style={{ fontSize: "16px" }}>₹{plan.price}</strong>
                          <span className="badge-pill badge-primary" style={{ fontSize: "9.5px", padding: "2px 6px" }}>
                            <Sparkles size={9} style={{ marginRight: "2px" }} /> {plan.tag}
                          </span>
                        </div>
                        <span style={{ fontSize: "11.5px", color: "var(--text-muted)", display: "block", marginTop: "6px" }}>
                          {plan.data} • {plan.validity}
                        </span>
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <>
                  <h3 style={{ fontSize: "15px", fontWeight: "800", marginBottom: "8px" }}>Quick Amount Presets</h3>
                  <p style={{ fontSize: "12.5px", color: "var(--text-muted)", lineHeight: "1.5", marginBottom: "12px" }}>
                    Use <strong>Fetch Bill</strong> for exact BBPS due lookup or tap a preset amount below.
                  </p>
                  <div className="quick-amount-selector" style={{ margin: "0 0 14px", justifyContent: "flex-start" }}>
                    {UTILITY_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        className={`amount-pill-btn ${amount === preset ? "active" : ""}`}
                        onClick={() => setAmount(preset)}
                      >
                        ₹{preset}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    className="btn-outline"
                    onClick={() => navigate("/autopay")}
                  >
                    Schedule Recurring AutoPay for {selectedBiller.category} →
                  </button>
                </>
              )}
            </div>

            <div className="enterprise-card-box" style={{ background: "var(--bg-subtle)" }}>
              <h4 style={{ fontSize: "13px", fontWeight: "800", marginBottom: "10px" }}>BBPS Bill Summary</h4>
              <div style={{ display: "flex", flexDirection: "column", gap: "8px", fontSize: "12.5px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: "8px" }}>
                  <span className="text-muted">Biller</span>
                  <strong>{selectedBiller.name}</strong>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", gap: "8px" }}>
                  <span className="text-muted">Consumer / ID</span>
                  <strong style={{ fontFamily: "'JetBrains Mono', monospace" }}>{consumerNo || "—"}</strong>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", gap: "8px" }}>
                  <span className="text-muted">Platform Fee</span>
                  <span style={{ color: "var(--color-success)", fontWeight: "700" }}>₹0.00 (Free)</span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", borderTop: "1px solid var(--border-light)", paddingTop: "8px", fontSize: "14px" }}>
                  <span className="text-muted">Total Payable</span>
                  <strong style={{ fontFamily: "'JetBrains Mono', monospace" }}>
                    ₹{numAmount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                  </strong>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </MobileFrame>
  );
}
