import { useEffect, useState } from "react";
import {
  checkIpoAllotment,
  confirmAssistedAllotment,
} from "../../services/ipoAllotmentService";
import { getInvestorProfiles } from "../../services/investorProfileService";
import { getIPOListings } from "../../services/ipoService";

const ASSISTED_STATUS_OPTIONS = [
  { value: "allotted", label: "Allotted" },
  { value: "not_allotted", label: "Not Allotted" },
  { value: "pending", label: "Pending" },
  { value: "no_record_found", label: "No Record Found" },
];

function formatSourceLabel(source) {
  if (source === "official_api") return "Official NSE API";
  if (source === "assisted_portal") return "User-Confirmed Registrar Portal";
  return "Manually updated";
}

function formatTimestamp(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  });
}

function AllotmentChecker({ onApplicationUpdated }) {
  const [ipos, setIpos] = useState([]);
  const [profiles, setProfiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [selectedIpoId, setSelectedIpoId] = useState("");
  const [selectedProfileIds, setSelectedProfileIds] = useState([]);
  const [consentToDisclosePan, setConsentToDisclosePan] = useState(false);

  const [checking, setChecking] = useState(false);
  const [checkError, setCheckError] = useState("");
  const [checkResponse, setCheckResponse] = useState(null);

  // Assisted registrar confirmation state
  const [confirmingProfile, setConfirmingProfile] = useState(null);
  const [assistedStatus, setAssistedStatus] = useState("allotted");
  const [assistedShares, setAssistedShares] = useState("");
  const [savingAssisted, setSavingAssisted] = useState(false);
  const [assistedMessage, setAssistedMessage] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadData() {
      try {
        const [ipoData, profileData] = await Promise.all([
          getIPOListings(),
          getInvestorProfiles(),
        ]);

        if (!cancelled) {
          const combined = [
            ...(Array.isArray(ipoData.closed) ? ipoData.closed : []),
            ...(Array.isArray(ipoData.listed) ? ipoData.listed : []),
            ...(Array.isArray(ipoData.open) ? ipoData.open : []),
          ];
          const seen = new Set();
          const unique = [];
          for (const item of combined) {
            if (item?.id && !seen.has(item.id)) {
              seen.add(item.id);
              unique.push(item);
            }
          }
          setIpos(unique);
          const loadedProfiles = Array.isArray(profileData.profiles)
            ? profileData.profiles
            : [];
          setProfiles(loadedProfiles);
          setSelectedProfileIds(loadedProfiles.map((p) => p._id));
          setLoadError("");
        }
      } catch (err) {
        if (!cancelled) {
          setLoadError(err?.message || "Failed to load IPOs or profiles.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadData();
    return () => {
      cancelled = true;
    };
  }, []);

  function toggleProfile(id) {
    setSelectedProfileIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  async function handleCheckAllotment(event) {
    event.preventDefault();
    if (checking) return;

    setCheckError("");
    setAssistedMessage("");

    if (!selectedIpoId) {
      setCheckError("Please select an IPO to check.");
      return;
    }
    if (selectedProfileIds.length === 0) {
      setCheckError("Please select at least one investor profile.");
      return;
    }
    if (!consentToDisclosePan) {
      setCheckError(
        "Please confirm consent before submitting saved PANs for allotment verification."
      );
      return;
    }

    setChecking(true);
    try {
      const data = await checkIpoAllotment({
        ipoId: selectedIpoId,
        investorProfileIds: selectedProfileIds,
        consentToDisclosePan: true,
      });
      setCheckResponse(data);
      if (data.providerConfigured && onApplicationUpdated) {
        onApplicationUpdated();
      }
    } catch (err) {
      setCheckError(err?.message || "Failed to check allotment status.");
    } finally {
      setChecking(false);
    }
  }

  async function handleConfirmAssisted(event) {
    event.preventDefault();
    if (!confirmingProfile || savingAssisted) return;

    setSavingAssisted(true);
    setCheckError("");
    setAssistedMessage("");

    try {
      const payload = {
        ipoId: checkResponse?.ipo?.id || selectedIpoId,
        investorProfileId: confirmingProfile.investorProfileId,
        status: assistedStatus,
      };
      if (assistedShares.trim() !== "") {
        payload.allottedShares = Number(assistedShares);
      }

      const data = await confirmAssistedAllotment(payload);
      setCheckResponse((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          results: prev.results.map((r) =>
            r.investorProfileId === confirmingProfile.investorProfileId
              ? { ...r, ...data.result }
              : r
          ),
        };
      });
      setAssistedMessage(
        `Saved user-confirmed registrar result for ${confirmingProfile.displayName}.`
      );
      setConfirmingProfile(null);
      setAssistedShares("");
      if (onApplicationUpdated) {
        onApplicationUpdated();
      }
    } catch (err) {
      setCheckError(err?.message || "Failed to save assisted confirmation.");
    } finally {
      setSavingAssisted(false);
    }
  }

  if (loading) {
    return <div className="ipo-message">Loading allotment checker...</div>;
  }

  if (loadError) {
    return <div className="ip-alert ip-alert-error">{loadError}</div>;
  }

  return (
    <div className="ip-allot-box">
      <div className="ip-allot-header">
        <div>
          <h3>Check IPO Allotment by Saved PAN</h3>
          <p>
            Select an IPO and one or more saved investor profiles. PANs are
            never exposed to your browser and are decrypted only inside the
            backend when an authorized NSE API is configured.
          </p>
        </div>
      </div>

      {profiles.length === 0 ? (
        <div className="ip-notice">
          Add an investor profile in the Investor Profiles tab to check
          allotment.
        </div>
      ) : (
        <form className="ip-allot-form" onSubmit={handleCheckAllotment}>
          <div className="ip-field">
            <label htmlFor="ip-allot-ipo">Select IPO</label>
            <select
              id="ip-allot-ipo"
              value={selectedIpoId}
              onChange={(event) => {
                setSelectedIpoId(event.target.value);
                setCheckResponse(null);
              }}
              disabled={checking}
            >
              <option value="">Choose an IPO...</option>
              {ipos.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                  {item.symbol ? ` (${item.symbol})` : ""}
                </option>
              ))}
            </select>
          </div>

          <div className="ip-field">
            <label>Select Investor Profiles</label>
            <div className="ip-allot-profiles">
              {profiles.map((profile) => {
                const checked = selectedProfileIds.includes(profile._id);
                return (
                  <label
                    key={profile._id}
                    className={`ip-allot-chip ${checked ? "selected" : ""}`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleProfile(profile._id)}
                      disabled={checking}
                    />
                    <span>
                      <strong>{profile.displayName}</strong>{" "}
                      <code>{profile.maskedPan}</code>
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          <label className="ip-consent-box">
            <input
              type="checkbox"
              checked={consentToDisclosePan}
              onChange={(event) =>
                setConsentToDisclosePan(event.target.checked)
              }
              disabled={checking}
            />
            <span>
              I confirm that I authorize FinWise AI to use the selected saved
              PAN profiles on the backend for allotment verification.
            </span>
          </label>

          {checkError && (
            <div className="ip-alert ip-alert-error" role="alert">
              {checkError}
            </div>
          )}

          {assistedMessage && (
            <div className="ip-alert ip-alert-success" role="status">
              {assistedMessage}
            </div>
          )}

          <div className="ip-allot-actions">
            <button
              type="submit"
              className="ip-primary-btn"
              disabled={checking}
            >
              {checking ? "Checking Allotment..." : "Check Allotment"}
            </button>
          </div>
        </form>
      )}

      {checkResponse && (
        <div className="ip-allot-results">
          <div className="ip-allot-results-head">
            <div>
              <strong>{checkResponse.ipo?.name}</strong>
              {checkResponse.ipo?.symbol && (
                <span className="ip-rel-badge">
                  {checkResponse.ipo.symbol}
                </span>
              )}
            </div>
            <span className="ip-field-hint">
              Last checked: {formatTimestamp(checkResponse.checkedAt)}
            </span>
          </div>

          {!checkResponse.providerConfigured && (
            <div className="ip-notice" role="note">
              <strong>Official NSE API Unavailable:</strong> Authorized NSE EIPO
              Member/Bank credentials are not configured on this server. Open
              the official registrar portal below to verify with your PAN &amp;
              CAPTCHA, then record your confirmed result.
            </div>
          )}

          {checkResponse.officialRegistrar?.portalUrl ? (
            <div className="ip-registrar-bar">
              <span>
                Official Registrar:{" "}
                <strong>{checkResponse.officialRegistrar.name}</strong>
              </span>
              <a
                className="ip-secondary-btn ip-registrar-link"
                href={checkResponse.officialRegistrar.portalUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                Open Official Registrar ↗
              </a>
            </div>
          ) : (
            checkResponse.officialRegistrar?.fallbackPortals?.length > 0 && (
              <div className="ip-registrar-bar">
                <span>Verified Registrar Portals:</span>
                <div className="ip-registrar-links">
                  {checkResponse.officialRegistrar.fallbackPortals.map(
                    (portal) => (
                      <a
                        key={portal.id}
                        className="ip-secondary-btn ip-registrar-link"
                        href={portal.portalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {portal.name} ↗
                      </a>
                    )
                  )}
                </div>
              </div>
            )
          )}

          <div className="ip-allot-grid">
            {checkResponse.results.map((item) => (
              <div key={item.investorProfileId} className="ip-allot-result-card">
                <div className="ip-card-top">
                  <div>
                    <strong>{item.displayName}</strong>{" "}
                    <code>{item.maskedPan}</code>
                  </div>
                  <span
                    className={`ip-app-status ip-app-status-${item.status}`}
                  >
                    {item.statusLabel}
                  </span>
                </div>

                <p className="ip-field-hint">{item.message}</p>

                <div className="ip-meta-row">
                  <span>Source: {formatSourceLabel(item.statusSource)}</span>
                  <span>Checked: {formatTimestamp(item.checkedAt)}</span>
                </div>

                <button
                  type="button"
                  className="ip-secondary-btn"
                  onClick={() => {
                    setConfirmingProfile(item);
                    setAssistedStatus("allotted");
                    setAssistedShares("");
                  }}
                >
                  Record Registrar Result
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {confirmingProfile && (
        <div
          className="ip-modal-backdrop"
          role="presentation"
          onClick={() => !savingAssisted && setConfirmingProfile(null)}
        >
          <div
            className="ip-modal ip-modal-sm"
            role="dialog"
            aria-modal="true"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="ip-modal-header">
              <div>
                <h2>Record Registrar Result</h2>
                <p>
                  {confirmingProfile.displayName} ({confirmingProfile.maskedPan})
                </p>
              </div>
              <button
                type="button"
                className="ip-close-btn"
                onClick={() => !savingAssisted && setConfirmingProfile(null)}
                aria-label="Close modal"
              >
                ×
              </button>
            </div>

            <form className="ip-form" onSubmit={handleConfirmAssisted}>
              <div className="ip-field">
                <label htmlFor="ip-assisted-status">
                  Confirmed Registrar Result
                </label>
                <select
                  id="ip-assisted-status"
                  value={assistedStatus}
                  onChange={(event) => setAssistedStatus(event.target.value)}
                  disabled={savingAssisted}
                >
                  {ASSISTED_STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="ip-field">
                <label htmlFor="ip-assisted-shares">
                  Allotted Shares (optional)
                </label>
                <input
                  id="ip-assisted-shares"
                  type="number"
                  min={0}
                  step={1}
                  value={assistedShares}
                  onChange={(event) => setAssistedShares(event.target.value)}
                  disabled={savingAssisted}
                />
              </div>

              <small className="ip-field-hint">
                Saved as{" "}
                <strong>User-Confirmed Registrar Portal</strong> (not official
                API verified).
              </small>

              <div className="ip-modal-actions">
                <button
                  type="button"
                  className="ip-secondary-btn"
                  onClick={() => setConfirmingProfile(null)}
                  disabled={savingAssisted}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="ip-primary-btn"
                  disabled={savingAssisted}
                >
                  {savingAssisted ? "Saving..." : "Save Confirmed Result"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default AllotmentChecker;
