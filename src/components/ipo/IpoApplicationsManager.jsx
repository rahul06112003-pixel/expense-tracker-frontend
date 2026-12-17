import { useEffect, useMemo, useState } from "react";
import {
  createIpoApplication,
  deleteIpoApplication,
  getIpoApplications,
  updateIpoApplication,
} from "../../services/ipoApplicationService";
import { getInvestorProfiles } from "../../services/investorProfileService";
import { getIPOListings } from "../../services/ipoService";
import AllotmentChecker from "./AllotmentChecker";

const CATEGORY_OPTIONS = [
  { value: "retail", label: "Retail (RII)" },
  { value: "shni", label: "sHNI (₹2L – ₹10L)" },
  { value: "bhni", label: "bHNI (> ₹10L)" },
  { value: "employee", label: "Employee" },
  { value: "shareholder", label: "Shareholder" },
];

const STATUS_OPTIONS = [
  { value: "applied", label: "Applied" },
  { value: "pending", label: "Pending Allotment" },
  { value: "allotted", label: "Allotted" },
  { value: "partially_allotted", label: "Partially Allotted" },
  { value: "not_allotted", label: "Not Allotted" },
];

function formatCategory(value) {
  const match = CATEGORY_OPTIONS.find((opt) => opt.value === value);
  return match ? match.label : value || "—";
}

function formatStatus(value) {
  const match = STATUS_OPTIONS.find((opt) => opt.value === value);
  return match ? match.label : value || "Applied";
}

function formatStatusSource(source) {
  if (source === "official_api") return "Official NSE API";
  if (source === "assisted_portal") return "User-Confirmed Registrar Portal";
  return "Manually updated";
}

function formatRupees(value) {
  if (value == null || !Number.isFinite(Number(value))) return "—";
  return `₹${Number(value).toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  })}`;
}

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
}

function extractApiError(err, fallback) {
  if (err?.status === 401) {
    return "Authentication required. Please log in again to manage IPO applications.";
  }
  if (err?.status === 409) {
    return (
      err?.message ||
      "An application for this IPO already exists for this investor profile."
    );
  }
  if (Array.isArray(err?.errors) && err.errors.length > 0) {
    const messages = err.errors
      .map((item) => item?.message || item?.msg)
      .filter(Boolean);
    if (messages.length > 0) {
      return messages.join(" ");
    }
  }
  return err?.message || fallback;
}

function IpoApplicationsManager() {
  const [applications, setApplications] = useState([]);
  const [profiles, setProfiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  // Lazy-loaded IPO options for the Add modal
  const [ipoOptions, setIpoOptions] = useState([]);
  const [ipoOptionsLoading, setIpoOptionsLoading] = useState(false);
  const [ipoOptionsLoaded, setIpoOptionsLoaded] = useState(false);

  // Add / Edit modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingApp, setEditingApp] = useState(null);
  const [ipoId, setIpoId] = useState("");
  const [investorProfileId, setInvestorProfileId] = useState("");
  const [category, setCategory] = useState("retail");
  const [lotsApplied, setLotsApplied] = useState("1");
  const [bidPrice, setBidPrice] = useState("");
  const [applicationNumber, setApplicationNumber] = useState("");
  const [applicationStatus, setApplicationStatus] = useState("applied");
  const [allottedShares, setAllottedShares] = useState("");
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Delete confirmation modal state
  const [appToDelete, setAppToDelete] = useState(null);
  const [deleteError, setDeleteError] = useState("");
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function loadInitialData() {
      try {
        const [appsData, profilesData] = await Promise.all([
          getIpoApplications(),
          getInvestorProfiles(),
        ]);

        if (!cancelled) {
          setApplications(
            Array.isArray(appsData.applications) ? appsData.applications : []
          );
          setProfiles(
            Array.isArray(profilesData.profiles) ? profilesData.profiles : []
          );
          setPageError("");
        }
      } catch (err) {
        if (!cancelled) {
          setPageError(
            extractApiError(err, "Failed to load IPO applications.")
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadInitialData();
    return () => {
      cancelled = true;
    };
  }, []);

  async function ensureIpoOptionsLoaded() {
    if (ipoOptionsLoaded || ipoOptionsLoading) return;
    setIpoOptionsLoading(true);
    try {
      const data = await getIPOListings();
      const combined = [
        ...(Array.isArray(data.open) ? data.open : []),
        ...(Array.isArray(data.upcoming) ? data.upcoming : []),
        ...(Array.isArray(data.closed) ? data.closed : []),
      ];
      const seen = new Set();
      const unique = [];
      for (const item of combined) {
        if (item?.id && !seen.has(item.id)) {
          seen.add(item.id);
          unique.push(item);
        }
      }
      setIpoOptions(unique);
      setIpoOptionsLoaded(true);
    } catch {
      // Keep empty list; form will show guidance if unavailable
    } finally {
      setIpoOptionsLoading(false);
    }
  }

  const selectedIpoOption = useMemo(
    () => ipoOptions.find((item) => item.id === ipoId) || null,
    [ipoOptions, ipoId]
  );

  const previewMetrics = useMemo(() => {
    const lots = Number(lotsApplied);
    const price = Number(bidPrice);
    const lotSize = editingApp
      ? editingApp.officialLotSize
      : selectedIpoOption?.lotSize;

    if (
      !Number.isInteger(lots) ||
      lots < 1 ||
      !Number.isFinite(price) ||
      price <= 0 ||
      !Number.isFinite(lotSize) ||
      lotSize < 1
    ) {
      return null;
    }

    const shares = lots * lotSize;
    const estimatedAmount = parseFloat((shares * price).toFixed(2));
    return { lotSize, shares, estimatedAmount };
  }, [lotsApplied, bidPrice, editingApp, selectedIpoOption]);

  function resetModalState() {
    setModalOpen(false);
    setEditingApp(null);
    setIpoId("");
    setInvestorProfileId("");
    setCategory("retail");
    setLotsApplied("1");
    setBidPrice("");
    setApplicationNumber("");
    setApplicationStatus("applied");
    setAllottedShares("");
    setFormError("");
  }

  function openAddModal() {
    setSuccessMessage("");
    setEditingApp(null);
    setIpoId("");
    setInvestorProfileId(profiles[0]?._id || "");
    setCategory("retail");
    setLotsApplied("1");
    setBidPrice("");
    setApplicationNumber("");
    setApplicationStatus("applied");
    setAllottedShares("");
    setFormError("");
    setModalOpen(true);
    ensureIpoOptionsLoaded();
  }

  function openEditModal(app) {
    setSuccessMessage("");
    setEditingApp(app);
    setIpoId(app.ipoId || "");
    setInvestorProfileId(app.investorProfile?._id || "");
    setCategory(app.category || "retail");
    setLotsApplied(String(app.lotsApplied ?? 1));
    setBidPrice(String(app.bidPrice ?? ""));
    setApplicationNumber(app.applicationNumber || "");
    setApplicationStatus(app.applicationStatus || "applied");
    setAllottedShares(
      app.allottedShares != null ? String(app.allottedShares) : ""
    );
    setFormError("");
    setModalOpen(true);
  }

  function handleSelectIpoChange(nextIpoId) {
    setIpoId(nextIpoId);
    const match = ipoOptions.find((item) => item.id === nextIpoId);
    if (match) {
      const defaultPrice = match.maximum_price ?? match.minimum_price ?? "";
      setBidPrice(defaultPrice !== "" ? String(defaultPrice) : "");
    }
  }

  async function refreshApplications() {
    const data = await getIpoApplications();
    setApplications(Array.isArray(data.applications) ? data.applications : []);
  }

  async function handleFormSubmit(event) {
    event.preventDefault();
    if (submitting) return;

    setFormError("");
    const parsedLots = Number(lotsApplied);
    const parsedBid = Number(bidPrice);

    if (!Number.isInteger(parsedLots) || parsedLots < 1) {
      setFormError("Lots applied must be a positive whole number.");
      return;
    }

    if (!Number.isFinite(parsedBid) || parsedBid <= 0) {
      setFormError("Bid price must be a positive number.");
      return;
    }

    if (editingApp) {
      let parsedAllotted = null;
      if (allottedShares.trim() !== "") {
        parsedAllotted = Number(allottedShares);
        if (!Number.isInteger(parsedAllotted) || parsedAllotted < 0) {
          setFormError("Allotted shares must be a non-negative whole number.");
          return;
        }
        const maxShares =
          parsedLots * (editingApp.officialLotSize || 1);
        if (parsedAllotted > maxShares) {
          setFormError(
            `Allotted shares (${parsedAllotted}) cannot exceed shares applied (${maxShares}).`
          );
          return;
        }
      }

      const payload = {
        category,
        lotsApplied: parsedLots,
        bidPrice: parsedBid,
        applicationNumber: applicationNumber.trim() || null,
        applicationStatus,
        allottedShares: parsedAllotted,
      };

      setSubmitting(true);
      try {
        const data = await updateIpoApplication(editingApp._id, payload);
        await refreshApplications();
        setSuccessMessage(
          data.message || "IPO application updated successfully."
        );
        resetModalState();
      } catch (err) {
        setFormError(extractApiError(err, "Failed to update IPO application."));
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!ipoId) {
      setFormError("Please select an IPO.");
      return;
    }

    if (!investorProfileId) {
      setFormError("Please select an investor profile.");
      return;
    }

    const payload = {
      ipoId,
      investorProfileId,
      category,
      lotsApplied: parsedLots,
      bidPrice: parsedBid,
    };

    if (applicationNumber.trim()) {
      payload.applicationNumber = applicationNumber.trim();
    }

    setSubmitting(true);
    try {
      const data = await createIpoApplication(payload);
      await refreshApplications();
      setSuccessMessage(
        data.message || "IPO application recorded successfully."
      );
      resetModalState();
    } catch (err) {
      setFormError(extractApiError(err, "Failed to record IPO application."));
    } finally {
      setSubmitting(false);
    }
  }

  function openDeleteConfirm(app) {
    setSuccessMessage("");
    setDeleteError("");
    setAppToDelete(app);
  }

  function closeDeleteConfirm() {
    if (deleting) return;
    setAppToDelete(null);
    setDeleteError("");
  }

  async function handleConfirmDelete() {
    if (!appToDelete || deleting) return;

    setDeleting(true);
    setDeleteError("");
    try {
      const data = await deleteIpoApplication(appToDelete._id);
      await refreshApplications();
      setAppToDelete(null);
      setSuccessMessage(data.message || "IPO application record deleted.");
    } catch (err) {
      setDeleteError(extractApiError(err, "Failed to delete IPO application."));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <section className="ip-section" aria-label="IPO Applications Manager">
      <div className="ip-header">
        <div>
          <h2>My IPO Applications</h2>
          <p>
            Record and track your IPO applications across investor profiles.
            Amounts shown are estimates for tracking only — FinWise AI does not
            submit IPO orders or block bank funds.
          </p>
        </div>
        <button
          type="button"
          className="ip-primary-btn"
          onClick={openAddModal}
          disabled={profiles.length === 0}
          title={
            profiles.length === 0
              ? "Add an investor profile first"
              : "Record a new IPO application"
          }
        >
          + Record Application
        </button>
      </div>

      <div className="ip-notice" role="note">
        <strong>Tracking Only:</strong> Application statuses are{" "}
        <strong>manually updated</strong> unless verified via an authorized
        official API or confirmed from the official registrar portal.
      </div>

      <AllotmentChecker onApplicationUpdated={refreshApplications} />

      {successMessage && (
        <div className="ip-alert ip-alert-success" role="status">
          {successMessage}
        </div>
      )}

      {pageError && (
        <div className="ip-alert ip-alert-error" role="alert">
          {pageError}
        </div>
      )}

      {loading ? (
        <div className="ipo-message">Loading IPO applications...</div>
      ) : profiles.length === 0 && applications.length === 0 ? (
        <div className="ipo-empty">
          <span className="ipo-empty-icon" aria-hidden="true">
            📋
          </span>
          <h3>No investor profiles available</h3>
          <p>
            Create an investor profile in the Investor Profiles tab before
            recording an IPO application.
          </p>
        </div>
      ) : applications.length === 0 ? (
        <div className="ipo-empty">
          <span className="ipo-empty-icon" aria-hidden="true">
            📋
          </span>
          <h3>No IPO applications recorded yet</h3>
          <p>
            Click &ldquo;Record Application&rdquo; to track an IPO bid for one
            of your saved investor profiles.
          </p>
        </div>
      ) : (
        <div className="ip-grid">
          {applications.map((app) => (
            <article key={app._id} className="ip-card ip-app-card">
              <div className="ip-card-top">
                <div className="ip-card-title-group">
                  <h3>{app.ipoName || app.ipoId}</h3>
                  {app.ipoSymbol && (
                    <span className="ip-rel-badge">{app.ipoSymbol}</span>
                  )}
                  <span className="ip-rel-badge">
                    {app.issueType === "sme" ? "SME" : "Mainboard"}
                  </span>
                </div>
                <span
                  className={`ip-app-status ip-app-status-${app.applicationStatus || "applied"}`}
                >
                  {formatStatus(app.applicationStatus)}
                </span>
              </div>

              <div className="ip-pan-row">
                <span className="ip-pan-label">Investor</span>
                <span className="ip-app-investor">
                  {app.investorProfile ? (
                    <>
                      <strong>{app.investorProfile.displayName}</strong>{" "}
                      <code>{app.investorProfile.maskedPan}</code>
                    </>
                  ) : (
                    <span className="ip-muted">Deleted Profile</span>
                  )}
                </span>
              </div>

              <div className="ip-app-metrics">
                <div>
                  <span>Category</span>
                  <strong>{formatCategory(app.category)}</strong>
                </div>
                <div>
                  <span>Lots / Shares</span>
                  <strong>
                    {app.lotsApplied} lot{app.lotsApplied === 1 ? "" : "s"} (
                    {app.sharesApplied} shares)
                  </strong>
                </div>
                <div>
                  <span>Bid Price</span>
                  <strong>{formatRupees(app.bidPrice)}</strong>
                </div>
                <div>
                  <span>Est. Application Amount</span>
                  <strong>{formatRupees(app.amountBlocked)}</strong>
                </div>
                {app.applicationNumber && (
                  <div>
                    <span>Application No.</span>
                    <strong>{app.applicationNumber}</strong>
                  </div>
                )}
                {app.allottedShares != null && (
                  <div>
                    <span>Allotted Shares</span>
                    <strong>{app.allottedShares}</strong>
                  </div>
                )}
              </div>

              <div className="ip-meta-row">
                <span>Source: {formatStatusSource(app.statusSource)}</span>
                <span>Updated {formatDate(app.lastUpdatedAt)}</span>
              </div>

              <div className="ip-card-actions">
                <button
                  type="button"
                  className="ip-secondary-btn"
                  onClick={() => openEditModal(app)}
                >
                  Edit / Update Status
                </button>
                <button
                  type="button"
                  className="ip-danger-btn"
                  onClick={() => openDeleteConfirm(app)}
                >
                  Delete
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {modalOpen && (
        <div
          className="ip-modal-backdrop"
          role="presentation"
          onClick={resetModalState}
        >
          <div
            className="ip-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ip-app-modal-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="ip-modal-header">
              <div>
                <h2 id="ip-app-modal-title">
                  {editingApp
                    ? "Edit IPO Application"
                    : "Record IPO Application"}
                </h2>
                <p>
                  {editingApp
                    ? `${editingApp.ipoName}${editingApp.investorProfile ? ` • ${editingApp.investorProfile.displayName} (${editingApp.investorProfile.maskedPan})` : ""}`
                    : "Final shares and estimated amount are verified on the server using official IPO metadata."}
                </p>
              </div>
              <button
                type="button"
                className="ip-close-btn"
                onClick={resetModalState}
                aria-label="Close modal"
              >
                ×
              </button>
            </div>

            <form className="ip-form" onSubmit={handleFormSubmit} noValidate>
              {!editingApp && (
                <>
                  <div className="ip-field">
                    <label htmlFor="ip-app-ipo">IPO</label>
                    <select
                      id="ip-app-ipo"
                      value={ipoId}
                      onChange={(event) =>
                        handleSelectIpoChange(event.target.value)
                      }
                      disabled={submitting || ipoOptionsLoading}
                      required
                    >
                      <option value="">
                        {ipoOptionsLoading
                          ? "Loading IPO listings..."
                          : "Select an IPO"}
                      </option>
                      {ipoOptions.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                          {item.symbol ? ` (${item.symbol})` : ""} —{" "}
                          {item.band || "Price TBA"}
                        </option>
                      ))}
                    </select>
                    {selectedIpoOption && (
                      <small className="ip-field-hint">
                        Official lot size:{" "}
                        {selectedIpoOption.lotSize != null
                          ? `${selectedIpoOption.lotSize} shares`
                          : "Not published"}{" "}
                        • Price band: {selectedIpoOption.band || "Not announced"}
                      </small>
                    )}
                  </div>

                  <div className="ip-field">
                    <label htmlFor="ip-app-profile">Investor Profile</label>
                    <select
                      id="ip-app-profile"
                      value={investorProfileId}
                      onChange={(event) =>
                        setInvestorProfileId(event.target.value)
                      }
                      disabled={submitting}
                      required
                    >
                      <option value="">Select an investor profile</option>
                      {profiles.map((profile) => (
                        <option key={profile._id} value={profile._id}>
                          {profile.displayName} ({profile.maskedPan})
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              )}

              <div className="ip-field">
                <label htmlFor="ip-app-category">Application Category</label>
                <select
                  id="ip-app-category"
                  value={category}
                  onChange={(event) => setCategory(event.target.value)}
                  disabled={submitting}
                >
                  {CATEGORY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="ip-form-row">
                <div className="ip-field">
                  <label htmlFor="ip-app-lots">Lots Applied</label>
                  <input
                    id="ip-app-lots"
                    type="number"
                    min={1}
                    max={10000}
                    step={1}
                    value={lotsApplied}
                    onChange={(event) => setLotsApplied(event.target.value)}
                    disabled={submitting}
                    required
                  />
                </div>

                <div className="ip-field">
                  <label htmlFor="ip-app-bid">Bid Price (₹)</label>
                  <input
                    id="ip-app-bid"
                    type="number"
                    min={0.01}
                    max={100000}
                    step="0.05"
                    value={bidPrice}
                    onChange={(event) => setBidPrice(event.target.value)}
                    placeholder="e.g. 120"
                    disabled={submitting}
                    required
                  />
                </div>
              </div>

              {previewMetrics && (
                <div className="ip-app-preview">
                  <span>
                    Estimated preview ({previewMetrics.lotSize} shares/lot):{" "}
                    <strong>{previewMetrics.shares} shares</strong> •{" "}
                    <strong>
                      {formatRupees(previewMetrics.estimatedAmount)}
                    </strong>
                  </span>
                  <small>
                    Estimate only — final values are calculated by the server
                    and do not represent confirmed bank-blocked funds.
                  </small>
                </div>
              )}

              <div className="ip-field">
                <label htmlFor="ip-app-number">
                  Application Number (optional)
                </label>
                <input
                  id="ip-app-number"
                  type="text"
                  value={applicationNumber}
                  onChange={(event) => setApplicationNumber(event.target.value)}
                  placeholder="e.g. ASBA / UPI reference number"
                  maxLength={100}
                  disabled={submitting}
                />
              </div>

              {editingApp && (
                <>
                  <div className="ip-form-row">
                    <div className="ip-field">
                      <label htmlFor="ip-app-status">
                        Application Status (Manually Updated)
                      </label>
                      <select
                        id="ip-app-status"
                        value={applicationStatus}
                        onChange={(event) =>
                          setApplicationStatus(event.target.value)
                        }
                        disabled={submitting}
                      >
                        {STATUS_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="ip-field">
                      <label htmlFor="ip-app-allotted">
                        Allotted Shares (optional)
                      </label>
                      <input
                        id="ip-app-allotted"
                        type="number"
                        min={0}
                        max={
                          Number(lotsApplied) *
                          (editingApp.officialLotSize || 1) || undefined
                        }
                        step={1}
                        value={allottedShares}
                        onChange={(event) =>
                          setAllottedShares(event.target.value)
                        }
                        placeholder="0"
                        disabled={submitting}
                      />
                    </div>
                  </div>

                  <small className="ip-field-hint">
                    Status changes are saved as <strong>Manually updated</strong>{" "}
                    and are not officially verified by a registrar.
                  </small>
                </>
              )}

              {formError && (
                <div className="ip-alert ip-alert-error" role="alert">
                  {formError}
                </div>
              )}

              <div className="ip-modal-actions">
                <button
                  type="button"
                  className="ip-secondary-btn"
                  onClick={resetModalState}
                  disabled={submitting}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="ip-primary-btn"
                  disabled={submitting}
                >
                  {submitting
                    ? "Saving..."
                    : editingApp
                      ? "Save Changes"
                      : "Record Application"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {appToDelete && (
        <div
          className="ip-modal-backdrop"
          role="presentation"
          onClick={closeDeleteConfirm}
        >
          <div
            className="ip-modal ip-modal-sm"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="ip-app-delete-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="ip-modal-header">
              <div>
                <h2 id="ip-app-delete-title">Delete IPO Application?</h2>
              </div>
              <button
                type="button"
                className="ip-close-btn"
                onClick={closeDeleteConfirm}
                aria-label="Close confirmation"
              >
                ×
              </button>
            </div>

            <p className="ip-delete-copy">
              You are about to remove the tracked application for{" "}
              <strong>{appToDelete.ipoName || appToDelete.ipoId}</strong>
              {appToDelete.investorProfile ? (
                <>
                  {" "}
                  under{" "}
                  <strong>{appToDelete.investorProfile.displayName}</strong> (
                  <code>{appToDelete.investorProfile.maskedPan}</code>)
                </>
              ) : null}
              . This only deletes your tracking record in FinWise AI.
            </p>

            {deleteError && (
              <div className="ip-alert ip-alert-error" role="alert">
                {deleteError}
              </div>
            )}

            <div className="ip-modal-actions">
              <button
                type="button"
                className="ip-secondary-btn"
                onClick={closeDeleteConfirm}
                disabled={deleting}
              >
                Cancel
              </button>
              <button
                type="button"
                className="ip-danger-solid-btn"
                onClick={handleConfirmDelete}
                disabled={deleting}
              >
                {deleting ? "Deleting..." : "Delete Record"}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

export default IpoApplicationsManager;

