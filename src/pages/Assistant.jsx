import { useEffect, useRef, useState } from "react";
import { askAssistant } from "../services/aiService";

const STARTER_QUESTIONS = [
  "Analyze my spending for the selected period.",
  "Which category has the highest expenses?",
  "Compare my income and expenses.",
  "Give me suggestions to reduce my spending.",
];

const TIMEFRAME_LABELS = {
  all: "All Time",
  thisMonth: "This Month",
  lastMonth: "Last Month",
};

let messageCounter = 0;
function createMessageId(prefix) {
  messageCounter += 1;
  return `${prefix}-${messageCounter}`;
}

function formatLocalDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getDateParams(filter) {
  if (filter === "all") {
    return {};
  }

  const now = new Date();
  let start;
  let end;

  if (filter === "thisMonth") {
    start = new Date(now.getFullYear(), now.getMonth(), 1);
    end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  } else if (filter === "lastMonth") {
    start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    end = new Date(now.getFullYear(), now.getMonth(), 0);
  } else {
    return {};
  }

  return {
    startDate: formatLocalDate(start),
    endDate: formatLocalDate(end),
  };
}

function formatINR(value) {
  return `₹${Number(value || 0).toLocaleString("en-IN")}`;
}

function Assistant() {
  const [dateFilter, setDateFilter] = useState("thisMonth");
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [latestSummary, setLatestSummary] = useState(null);

  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  function handleTimeframeChange(event) {
    if (loading) return;
    setDateFilter(event.target.value);
    setMessages([]);
    setLatestSummary(null);
    setError("");
  }

  function handleClearChat() {
    if (loading) return;
    setMessages([]);
    setLatestSummary(null);
    setError("");
  }

  async function sendQuestion(rawText) {
    if (loading) return;

    const trimmedPrompt = rawText.trim();
    if (!trimmedPrompt) {
      setError("Please enter a question before sending.");
      return;
    }

    if (trimmedPrompt.length > 1000) {
      setError("Question must be 1000 characters or fewer.");
      return;
    }

    const history = messages
      .filter(
        (msg) =>
          !msg.isError && (msg.role === "user" || msg.role === "model")
      )
      .slice(-6)
      .map(({ role, text }) => ({ role, text }));

    const userMessage = {
      id: createMessageId("user"),
      role: "user",
      text: trimmedPrompt,
    };

    const { startDate, endDate } = getDateParams(dateFilter);

    setError("");
    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setLoading(true);

    try {
      const data = await askAssistant({
        prompt: trimmedPrompt,
        startDate,
        endDate,
        history,
      });

      const aiMessage = {
        id: createMessageId("model"),
        role: "model",
        text: data.reply,
        summary: data.summary || null,
      };

      setMessages((prev) => [...prev, aiMessage]);
      if (data.summary) {
        setLatestSummary(data.summary);
      }
    } catch (err) {
      const friendlyMessage =
        err.status === 401
          ? "Your session has expired. Please log in again."
          : err.status === 429
            ? "Too many AI requests. Please wait a moment and try again."
            : err.message || "Unable to reach the AI assistant right now.";

      setError(friendlyMessage);
      setMessages((prev) => prev.filter((msg) => msg.id !== userMessage.id));
      setInput(trimmedPrompt);
    } finally {
      setLoading(false);
    }
  }

  function handleFormSubmit(event) {
    event.preventDefault();
    sendQuestion(input);
  }

  return (
    <div className="assistant-page">
      <div className="assistant-header">
        <div>
          <h1 className="assistant-title">AI Finance Assistant</h1>
          <p className="assistant-subtitle">
            Ask questions about your recorded income, expenses, category
            trends, and get practical budgeting suggestions powered by Gemini.
          </p>
        </div>

        <div className="assistant-controls">
          <label htmlFor="assistant-timeframe" className="sr-only">
            Timeframe
          </label>
          <select
            id="assistant-timeframe"
            value={dateFilter}
            onChange={handleTimeframeChange}
            disabled={loading}
            className="date-filter"
          >
            <option value="thisMonth">This Month</option>
            <option value="lastMonth">Last Month</option>
            <option value="all">All Time</option>
          </select>

          {messages.length > 0 && (
            <button
              type="button"
              onClick={handleClearChat}
              disabled={loading}
              className="assistant-clear-btn"
            >
              Clear Chat
            </button>
          )}
        </div>
      </div>

      {latestSummary && (
        <section
          className="assistant-summary-grid"
          aria-label="Financial summary for selected period"
        >
          <div className="assistant-summary-card">
            <span className="assistant-summary-label">
              Income ({TIMEFRAME_LABELS[dateFilter]})
            </span>
            <strong className="assistant-summary-value income-text">
              {formatINR(latestSummary.totalIncome)}
            </strong>
          </div>

          <div className="assistant-summary-card">
            <span className="assistant-summary-label">
              Expenses ({TIMEFRAME_LABELS[dateFilter]})
            </span>
            <strong className="assistant-summary-value expense-text">
              {formatINR(latestSummary.totalExpense)}
            </strong>
          </div>

          <div className="assistant-summary-card">
            <span className="assistant-summary-label">Net Balance</span>
            <strong className="assistant-summary-value">
              {formatINR(latestSummary.netBalance)}
            </strong>
          </div>

          <div className="assistant-summary-card">
            <span className="assistant-summary-label">Transactions</span>
            <strong className="assistant-summary-value">
              {latestSummary.transactionCount}
            </strong>
          </div>
        </section>
      )}

      <section className="assistant-chat-card">
        <div className="assistant-messages" aria-live="polite">
          {messages.length === 0 ? (
            <div className="assistant-empty">
              <h2>Ask anything about your finances</h2>
              <p>
                Currently analyzing <strong>{TIMEFRAME_LABELS[dateFilter]}</strong>.
                Pick a starter question below or type your own.
              </p>

              <div className="assistant-starter-grid">
                {STARTER_QUESTIONS.map((question) => (
                  <button
                    key={question}
                    type="button"
                    className="assistant-starter-btn"
                    onClick={() => sendQuestion(question)}
                    disabled={loading}
                  >
                    {question}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`assistant-message-row ${
                  msg.role === "user"
                    ? "assistant-message-user"
                    : "assistant-message-model"
                }`}
              >
                <div
                  className={`assistant-bubble ${
                    msg.role === "user"
                      ? "assistant-bubble-user"
                      : "assistant-bubble-model"
                  }`}
                >
                  <span className="assistant-bubble-role">
                    {msg.role === "user" ? "You" : "AI Assistant"}
                  </span>
                  <div className="assistant-bubble-text">{msg.text}</div>
                </div>
              </div>
            ))
          )}

          {loading && (
            <div className="assistant-message-row assistant-message-model">
              <div className="assistant-bubble assistant-bubble-model assistant-loading-bubble">
                <span className="assistant-bubble-role">AI Assistant</span>
                <div className="assistant-typing">
                  <span className="assistant-dot" />
                  <span className="assistant-dot" />
                  <span className="assistant-dot" />
                  <span className="assistant-loading-label">
                    Analyzing your financial data...
                  </span>
                </div>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {error && (
          <div className="assistant-error" role="alert">
            {error}
          </div>
        )}

        <form className="assistant-input-bar" onSubmit={handleFormSubmit}>
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about your spending, savings, or budget..."
            maxLength={1000}
            disabled={loading}
            aria-label="Message AI Finance Assistant"
            className="assistant-input"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="assistant-send-btn"
          >
            {loading ? "Sending..." : "Send"}
          </button>
        </form>
      </section>
    </div>
  );
}

export default Assistant;
