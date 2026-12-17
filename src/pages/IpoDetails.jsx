import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { getIPODetails } from "../services/ipoService";
import "./IPO.css";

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

function IpoDetails() {
  const { state } = useLocation();
  const { symbol } = useParams();

  const [ipo, setIpo] = useState(state?.ipo || null);
  const [providerMeta, setProviderMeta] = useState({
    provider: state?.ipo?.provider || "",
    fallback: false,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadDetails() {
      if (!symbol) {
        setLoading(false);
        return;
      }

      setLoading(true);
      setError("");

      try {
        const data = await getIPODetails(symbol);
        if (!cancelled && data?.ipo) {
          setIpo(data.ipo);
          setProviderMeta({
            provider: data.provider || data.ipo.provider || "",
            fallback: Boolean(data.fallback),
          });
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Failed to load IPO details");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadDetails();

    return () => {
      cancelled = true;
    };
  }, [symbol]);

  if (loading && !ipo) {
    return <div className="ipo-page ipo-message">Loading IPO details...</div>;
  }

  if (error && !ipo) {
    return (
      <main className="ipo-page">
        <Link to="/ipo" className="ipo-back-link">
          ← Back to IPO Tracker
        </Link>
        <div className="ipo-error">{error}</div>
      </main>
    );
  }

  if (!ipo) {
    return (
      <main className="ipo-page">
        <Link to="/ipo" className="ipo-back-link">
          ← Back to IPO Tracker
        </Link>
        <h1>{symbol}</h1>
        <p className="ipo-empty">
          IPO data is not available. Please return to the IPO listings and open
          this IPO again.
        </p>
      </main>
    );
  }

  const registrar = ipo.registrar_info;
  const rhpUrl = ipo.prospectus?.rhp_url || null;
  const drhpUrl = ipo.prospectus?.drhp_url || null;
  const subscriptionTotal =
    ipo.subscription?.total ?? ipo.total_subscription ?? null;
  const investorCategories = Array.isArray(ipo.subscription?.investors)
    ? ipo.subscription.investors
    : [];

  return (
    <main className="ipo-page">
      <Link to="/ipo" className="ipo-back-link">
        ← Back to IPO Tracker
      </Link>

      <header className="ipo-header">
        <span className="ipo-eyebrow">IPO DETAILS</span>
        <h1>{ipo.name || symbol}</h1>
        <p>
          {ipo.is_sme ? "SME IPO" : "Mainboard IPO"} ·{" "}
          {ipo.status ? ipo.status.toUpperCase() : "Status unavailable"}
          {ipo.industry ? ` · ${ipo.industry}` : ""}
        </p>
        {providerMeta.provider && (
          <span className="ipo-provider-badge">
            Source:{" "}
            {providerMeta.provider === "upstox"
              ? "Upstox IPO API"
              : `${providerMeta.provider.toUpperCase()} (Fallback)`}
          </span>
        )}
      </header>

      {error && (
        <div className="ipo-error" style={{ marginBottom: "20px" }}>
          Could not refresh full details: {error}
        </div>
      )}

      <div className="ipo-details-stack">
        <article className="ipo-card">
          <h2>Issue Information</h2>

          <div className="ipo-details">
            <div>
              <span>Symbol</span>
              <strong>{ipo.symbol || symbol}</strong>
            </div>

            <div>
              <span>ISIN</span>
              <strong>{ipo.isin || "—"}</strong>
            </div>

            <div>
              <span>Issue Type</span>
              <strong>{ipo.is_sme ? "SME" : "Regular (Mainboard)"}</strong>
            </div>

            <div>
              <span>Exchange</span>
              <strong>{ipo.listing_exchange || "—"}</strong>
            </div>

            <div>
              <span>Price Band</span>
              <strong>{ipo.band || "Not announced"}</strong>
            </div>

            <div>
              <span>Cut-off Price</span>
              <strong>{formatRupees(ipo.cut_off_price)}</strong>
            </div>

            <div>
              <span>Lot Size</span>
              <strong>
                {ipo.lotSize != null ? `${ipo.lotSize} shares` : "—"}
              </strong>
            </div>

            <div>
              <span>Minimum Quantity</span>
              <strong>
                {ipo.minimum_quantity != null
                  ? `${ipo.minimum_quantity} shares`
                  : "—"}
              </strong>
            </div>

            <div>
              <span>Minimum Investment</span>
              <strong>{formatRupees(ipo.minInvestment)}</strong>
            </div>

            <div>
              <span>Issue Size</span>
              <strong>{formatIssueSize(ipo.issue_size)}</strong>
            </div>

            <div>
              <span>Face Value</span>
              <strong>{formatRupees(ipo.face_value)}</strong>
            </div>

            <div>
              <span>Listing Price</span>
              <strong>{formatRupees(ipo.listing_price)}</strong>
            </div>
          </div>

          {(rhpUrl || drhpUrl || ipo.document_url) && (
            <div className="ipo-links-row">
              {rhpUrl && (
                <a
                  className="ipo-document-link"
                  href={rhpUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  View RHP Prospectus ↗
                </a>
              )}
              {drhpUrl && (
                <a
                  className="ipo-document-link"
                  href={drhpUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  View DRHP Prospectus ↗
                </a>
              )}
              {!rhpUrl && !drhpUrl && ipo.document_url && (
                <a
                  className="ipo-document-link"
                  href={ipo.document_url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  View IPO document ↗
                </a>
              )}
            </div>
          )}
        </article>

        <article className="ipo-card">
          <h2>Schedule & Timeline</h2>

          <div className="ipo-details">
            <div>
              <span>Bidding Open</span>
              <strong>{formatDate(ipo.open)}</strong>
            </div>

            <div>
              <span>Bidding Close</span>
              <strong>{formatDate(ipo.close)}</strong>
            </div>

            <div>
              <span>Daily Bidding Hours</span>
              <strong>
                {ipo.daily_start_time && ipo.daily_end_time
                  ? `${ipo.daily_start_time} - ${ipo.daily_end_time}`
                  : "—"}
              </strong>
            </div>

            <div>
              <span>Allotment Date</span>
              <strong>{formatDate(ipo.allotment_date)}</strong>
            </div>

            <div>
              <span>Refund Initiation</span>
              <strong>{formatDate(ipo.refund_date)}</strong>
            </div>

            <div>
              <span>Listing Date</span>
              <strong>{formatDate(ipo.listing)}</strong>
            </div>
          </div>
        </article>

        <article className="ipo-card">
          <h2>Subscription & Registrar</h2>

          <div className="ipo-details">
            <div>
              <span>Total Subscription</span>
              <strong>
                {subscriptionTotal != null ? `${subscriptionTotal}x` : "—"}
              </strong>
            </div>

            <div>
              <span>Eligible Categories</span>
              <strong>
                {investorCategories.length > 0
                  ? investorCategories.map((item) => item.category).join(", ")
                  : "—"}
              </strong>
            </div>

            <div>
              <span>Registrar Name</span>
              <strong>{registrar?.name || "—"}</strong>
            </div>

            <div>
              <span>Registrar Email</span>
              <strong>{registrar?.email || "—"}</strong>
            </div>

            <div>
              <span>Registrar Contact</span>
              <strong>
                {registrar?.contact_number || registrar?.contact_name || "—"}
              </strong>
            </div>

            <div>
              <span>Registrar Website</span>
              {registrar?.website ? (
                <a
                  className="ipo-inline-link"
                  href={registrar.website}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {registrar.website} ↗
                </a>
              ) : (
                <strong>—</strong>
              )}
            </div>
          </div>
        </article>
      </div>
    </main>
  );
}

export default IpoDetails;
