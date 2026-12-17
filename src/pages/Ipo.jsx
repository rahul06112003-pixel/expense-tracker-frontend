import { useEffect, useMemo, useState } from "react";
import { getIPOListings } from "../services/ipoService";
import InvestorProfilesManager from "../components/ipo/InvestorProfilesManager";
import IpoApplicationsManager from "../components/ipo/IpoApplicationsManager";
import "./IPO.css";
import { useNavigate } from "react-router-dom";

const categories = [
  { label: "Open", key: "open" },
  { label: "Upcoming", key: "upcoming" },
  { label: "Closed", key: "closed" },
  { label: "Listed", key: "listed" },
];

function Ipo() {
  const [activeSection, setActiveSection] = useState("market");

  const [ipoData, setIpoData] = useState({
    open: [],
    upcoming: [],
    closed: [],
    listed: [],
  });
  const [providerMeta, setProviderMeta] = useState({
    provider: "",
    fallback: false,
  });

  const [selectedCategory, setSelectedCategory] = useState("open");
  const [search, setSearch] = useState("");
  const [boardFilter, setBoardFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadIPOs() {
      try {
        const data = await getIPOListings();

        setIpoData({
          open: data.open || [],
          upcoming: data.upcoming || [],
          closed: data.closed || [],
          listed: data.listed || [],
        });
        setProviderMeta({
          provider: data.provider || "",
          fallback: Boolean(data.fallback),
        });
      } catch (err) {
        setError(err.message || "Failed to load IPOs");
      } finally {
        setLoading(false);
      }
    }

    loadIPOs();
  }, []);

  const filteredIPOs = useMemo(() => {
    return ipoData[selectedCategory].filter((ipo) => {
      const term = search.trim().toLowerCase();
      const matchesSearch =
        !term ||
        (ipo.name || "").toLowerCase().includes(term) ||
        (ipo.symbol || "").toLowerCase().includes(term);

      const isSME = ipo.board === "sme" || ipo.is_sme;
      const matchesBoard =
        boardFilter === "all" ||
        (boardFilter === "sme" && isSME) ||
        (boardFilter === "mainboard" && !isSME);

      return matchesSearch && matchesBoard;
    });
  }, [ipoData, selectedCategory, search, boardFilter]);

  return (
    <main className="ipo-page">
      <header className="ipo-header">
        <div>
          <span className="ipo-eyebrow">INDIAN PRIMARY MARKET</span>
          <h1>IPO Centre</h1>
          <p>
            Discover IPOs, track issue details, and manage consenting investor
            profiles.
          </p>
          {activeSection === "market" && providerMeta.provider && (
            <span className="ipo-provider-badge">
              Source:{" "}
              {providerMeta.provider === "upstox"
                ? "Upstox IPO API"
                : `${providerMeta.provider.toUpperCase()} (Fallback)`}
            </span>
          )}
        </div>
      </header>

      <nav className="ipo-subnav" aria-label="IPO Centre sections">
        <button
          type="button"
          className={`ipo-subnav-btn ${activeSection === "market" ? "active" : ""
            }`}
          onClick={() => setActiveSection("market")}
        >
          IPO Market
        </button>

        <button
          type="button"
          className={`ipo-subnav-btn ${activeSection === "profiles" ? "active" : ""
            }`}
          onClick={() => setActiveSection("profiles")}
        >
          Investor Profiles
        </button>

        <button
          type="button"
          className={`ipo-subnav-btn ${
            activeSection === "applications" ? "active" : ""
          }`}
          onClick={() => setActiveSection("applications")}
        >
          My Applications
        </button>
      </nav>

      {activeSection === "profiles" ? (
        <InvestorProfilesManager />
      ) : activeSection === "applications" ? (
        <IpoApplicationsManager />
      ) : loading ? (
        <div className="ipo-message">Loading IPOs...</div>
      ) : error ? (
        <div className="ipo-error">{error}</div>
      ) : (
        <>
          <section className="ipo-summary">
            <div className="ipo-summary-card">
              <span>Open IPOs</span>
              <strong>{ipoData.open.length}</strong>
              <small>Currently open</small>
            </div>

            <div className="ipo-summary-card">
              <span>Upcoming IPOs</span>
              <strong>{ipoData.upcoming.length}</strong>
              <small>Coming soon</small>
            </div>

            <div className="ipo-summary-card">
              <span>Closed IPOs</span>
              <strong>{ipoData.closed.length}</strong>
              <small>Bidding completed</small>
            </div>

            <div className="ipo-summary-card">
              <span>Listed IPOs</span>
              <strong>{ipoData.listed.length}</strong>
              <small>Listing information</small>
            </div>
          </section>

          <section className="ipo-market">
            <div className="ipo-market-heading">
              <div>
                <h2>Explore IPOs</h2>
                <p>Select a category to view its IPOs.</p>
              </div>
            </div>

            <div
              className="ipo-tabs"
              role="tablist"
              aria-label="IPO categories"
            >
              {categories.map((category) => (
                <button
                  key={category.key}
                  type="button"
                  role="tab"
                  aria-selected={selectedCategory === category.key}
                  className={`ipo-tab ${selectedCategory === category.key ? "active" : ""
                    }`}
                  onClick={() => {
                    setSelectedCategory(category.key);
                    setSearch("");
                    setBoardFilter("all");
                  }}
                >
                  {category.label}
                  <span>{ipoData[category.key].length}</span>
                </button>
              ))}
            </div>

            <div className="ipo-toolbar">
              <div className="ipo-search">
                <span aria-hidden="true">⌕</span>
                <input
                  type="search"
                  placeholder="Search IPO by company name or symbol..."
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  aria-label="Search IPO by company name or symbol"
                />
              </div>

              <select
                value={boardFilter}
                onChange={(event) => setBoardFilter(event.target.value)}
                aria-label="Filter by IPO board"
              >
                <option value="all">All boards</option>
                <option value="mainboard">Mainboard</option>
                <option value="sme">SME</option>
              </select>
            </div>

            <div className="ipo-results-heading">
              <h3>
                {categories.find((item) => item.key === selectedCategory)?.label}{" "}
                IPOs
              </h3>
              <span>{filteredIPOs.length} results</span>
            </div>

            {filteredIPOs.length === 0 ? (
              <div className="ipo-empty">
                <span className="ipo-empty-icon">⌕</span>
                <h3>No IPOs found</h3>
                <p>Try another search or change the selected filters.</p>
              </div>
            ) : (
              <div className="ipo-grid">
                {filteredIPOs.map((ipo, index) => (
                  <IPCard
                    key={`${ipo.id || ipo.symbol || ipo.slug || ipo.name}-${index}`}
                    ipo={ipo}
                    status={
                      categories.find((item) => item.key === selectedCategory)
                        ?.label
                    }
                  />
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </main>
  );
}

function formatDate(value) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
}

function formatRupees(value) {
  if (value == null || !Number.isFinite(Number(value))) return "—";

  return `₹${Number(value).toLocaleString("en-IN")}`;
}

function formatIssueSize(value) {
  if (value == null || !Number.isFinite(Number(value))) return "—";

  return `₹${Number(value).toLocaleString("en-IN")} Cr`;
}

function formatSubscription(value) {
  if (value == null || !Number.isFinite(Number(value))) return "—";

  return `${Number(value)}x`;
}

function IPCard({ ipo, status }) {
  const navigate = useNavigate();

  const isSME = ipo.board === "sme" || ipo.is_sme;

  const ipoIdentifier = ipo.id || ipo.slug || ipo.symbol || ipo.name;
  const handleCardClick = () => {
    navigate(`/ipo/${encodeURIComponent(ipoIdentifier)}`, {
      state: { ipo },
    });
  };

  return (
    <article
      className="ipo-card"
      onClick={handleCardClick}
      style={{ cursor: "pointer" }}
    >
      <div className="ipo-card-top">
        <span className="ipo-board">{isSME ? "SME" : "Mainboard"}</span>
        <span className={`ipo-status status-${status.toLowerCase()}`}>
          {status}
        </span>
      </div>

      <h3>{ipo.name || "Unnamed IPO"}</h3>

      {ipo.symbol && <p className="ipo-symbol">{ipo.symbol}</p>}

      <div className="ipo-price">
        <span>Price band</span>
        <strong>{ipo.band || "Not announced"}</strong>
      </div>

      <div className="ipo-details">
        <div>
          <span>Open date</span>
          <strong>{formatDate(ipo.open)}</strong>
        </div>

        <div>
          <span>Close date</span>
          <strong>{formatDate(ipo.close)}</strong>
        </div>

        <div>
          <span>Issue size</span>
          <strong>{formatIssueSize(ipo.issue_size)}</strong>
        </div>

        <div>
          <span>Subscription</span>
          <strong>{formatSubscription(ipo.total_subscription)}</strong>
        </div>

        <div>
          <span>Lot size</span>
          <strong>{ipo.lotSize != null ? `${ipo.lotSize} shares` : "—"}</strong>
        </div>

        <div>
          <span>Min. investment</span>
          <strong>{formatRupees(ipo.minInvestment)}</strong>
        </div>
      </div>

      {ipo.document_url && (
        <a
          className="ipo-document-link"
          href={ipo.document_url}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(event) => event.stopPropagation()}
        >
          View IPO document <span aria-hidden="true">↗</span>
        </a>
      )}
    </article>
  );
}

export default Ipo;
