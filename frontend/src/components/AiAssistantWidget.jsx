import { useState, useRef, useEffect } from "react";
import { Bot, Send, X, Sparkles, RotateCcw } from "lucide-react";
import API from "../services/api";

const INITIAL_MSG = {
  sender: "ai",
  text: "👋 Hi! I'm your Palm Pay AI Financial Intelligence Assistant. Tap any quick question below or ask me about your balance, spending breakdown, savings goals, or AutoPay bills.",
};

export default function AiAssistantWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [messages, setMessages] = useState([INITIAL_MSG]);
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isOpen]);

  const sendQuery = async (text) => {
    const userMsg = text.trim();
    if (!userMsg || loading) return;

    setMessages((prev) => [...prev, { sender: "user", text: userMsg }]);
    setQuery("");
    setLoading(true);

    try {
      const response = await API.post("/ai/assistant/query", { query: userMsg });
      setMessages((prev) => [
        ...prev,
        { sender: "ai", text: response.data?.answer || "I checked your ledger." },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { sender: "ai", text: "Unable to query financial records right now. Please try again." },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleSend = (e) => {
    e.preventDefault();
    sendQuery(query);
  };

  const quickPrompts = [
    "What is my wallet balance?",
    "What did I spend this month?",
    "Show my largest expense",
    "Any AutoPay bills scheduled?",
    "How are my savings & cashback?",
  ];

  return (
    <>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="ai-floating-trigger"
        title="AI Financial Assistant"
        aria-label="Open AI Financial Assistant"
      >
        {isOpen ? <X size={22} /> : <Bot size={24} />}
      </button>

      {isOpen && (
        <div className="ai-chat-drawer" role="dialog" aria-modal="true" aria-label="AI Financial Assistant Chat">
          <div className="ai-chat-header">
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <div className="ai-header-badge">
                <Bot size={18} />
              </div>
              <div>
                <strong style={{ fontSize: "14px", display: "block" }}>Palm Pay AI Insights</strong>
                <span style={{ fontSize: "11px", opacity: 0.85, display: "flex", alignItems: "center", gap: "4px" }}>
                  <Sparkles size={11} /> Live Ledger Intelligence
                </span>
              </div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
              <button
                className="btn-icon"
                onClick={() => setMessages([INITIAL_MSG])}
                aria-label="Reset conversation"
                title="Clear chat"
                style={{ width: "30px", height: "30px", background: "rgba(255,255,255,0.14)", color: "#fff", border: "none" }}
              >
                <RotateCcw size={14} />
              </button>
              <button
                className="btn-icon"
                onClick={() => setIsOpen(false)}
                aria-label="Close chat"
                style={{ width: "30px", height: "30px", background: "rgba(255,255,255,0.14)", color: "#fff", border: "none" }}
              >
                <X size={16} />
              </button>
            </div>
          </div>

          <div className="ai-quick-prompts-bar">
            {quickPrompts.map((p) => (
              <button
                key={p}
                type="button"
                className="ai-chip-btn"
                onClick={() => sendQuery(p)}
                disabled={loading}
              >
                {p}
              </button>
            ))}
          </div>

          <div className="ai-messages-container">
            {messages.map((m, idx) => (
              <div key={idx} className={`ai-message-bubble ${m.sender === "user" ? "user" : "assistant"}`}>
                {m.text}
              </div>
            ))}
            {loading && (
              <div className="ai-typing-indicator">
                <div className="ai-dot" />
                <div className="ai-dot" />
                <div className="ai-dot" />
                <span>Analyzing live transactions...</span>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          <form onSubmit={handleSend} className="ai-input-form">
            <input
              type="text"
              placeholder="Ask about spending, savings, or bills..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="ai-text-input"
            />
            <button type="submit" className="ai-send-btn" disabled={!query.trim() || loading} aria-label="Send message">
              <Send size={15} />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
