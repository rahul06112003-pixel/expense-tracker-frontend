import { useEffect, useState } from "react";
import {
  createInvestorProfile,
  deleteInvestorProfile,
  getInvestorProfiles,
  updateInvestorProfile,
} from "../../services/investorProfileService";

const RELATIONSHIP_OPTIONS = [
  { value: "self", label: "Self" },
  { value: "spouse", label: "Spouse" },
  { value: "parent", label: "Parent" },
  { value: "child", label: "Child" },
  { value: "sibling", label: "Sibling" },
  { value: "friend", label: "Friend" },
  { value: "other", label: "Other" },
];

const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
const CONSENT_VERSION = "1.0";
const CONSENT_TEXT =
  "I confirm that I have obtained the PAN holder's permission to store and use this information for IPO allotment tracking.";

function formatRelationship(value) {
  const match = RELATIONSHIP_OPTIONS.find((opt) => opt.value === value);
  return match ? match.label : value || "Other";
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
    return "Authentication required. Please log in again to manage investor profiles.";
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

function InvestorProfilesManager() {
  const [profiles, setProfiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  // Add / Edit modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProfile, setEditingProfile] = useState(null);
  const [displayName, setDisplayName] = useState("");
  const [relationship, setRelationship] = useState("self");
  const [replacePan, setReplacePan] = useState(false);
  const [panInput, setPanInput] = useState("");
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Delete confirmation modal state
  const [profileToDelete, setProfileToDelete] = useState(null);
  const [deleteError, setDeleteError] = useState("");
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function loadProfiles() {
      try {
        const data = await getInvestorProfiles();
        if (!cancelled) {
          setProfiles(Array.isArray(data.profiles) ? data.profiles : []);
          setPageError("");
        }
      } catch (err) {
        if (!cancelled) {
          setPageError(extractApiError(err, "Failed to load investor profiles."));
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadProfiles();
    return () => {
      cancelled = true;
    };
  }, []);

  function resetModalState() {
    setModalOpen(false);
    setEditingProfile(null);
    setDisplayName("");
    setRelationship("self");
    setReplacePan(false);
    setPanInput("");
    setConsentAccepted(false);
    setFormError("");
  }

  function openAddModal() {
    setSuccessMessage("");
    setEditingProfile(null);
    setDisplayName("");
    setRelationship("self");
    setReplacePan(true);
    setPanInput("");
    setConsentAccepted(false);
    setFormError("");
    setModalOpen(true);
  }

  function openEditModal(profile) {
    setSuccessMessage("");
    setEditingProfile(profile);
    setDisplayName(profile.displayName || "");
    setRelationship(profile.relationship || "self");
    // Never prefill PAN; require explicit opt-in & fresh consent if replacing PAN
    setReplacePan(false);
    setPanInput("");
    setConsentAccepted(false);
    setFormError("");
    setModalOpen(true);
  }

  async function handleFormSubmit(event) {
    event.preventDefault();
    if (submitting) return;

    setFormError("");
    const trimmedName = displayName.trim();

    if (trimmedName.length < 2 || trimmedName.length > 50) {
      setFormError("Display name must be between 2 and 50 characters.");
      return;
    }

    const isCreate = !editingProfile;
    const isUpdatingPan = isCreate || replacePan;
    const normalizedPan = panInput.trim().toUpperCase();

    if (isUpdatingPan) {
      if (!PAN_REGEX.test(normalizedPan)) {
        setFormError(
          "Enter a valid 10-character PAN (5 uppercase letters, 4 digits, 1 uppercase letter)."
        );
        return;
      }

      if (!consentAccepted) {
        setFormError(
          "Please confirm PAN-holder permission before saving this PAN."
        );
        return;
      }
    }

    setSubmitting(true);

    try {
      if (isCreate) {
        const payload = {
          displayName: trimmedName,
          relationship,
          pan: normalizedPan,
          consentAccepted: true,
          consentHolderConfirmed: true,
          consentVersion: CONSENT_VERSION,
        };
        const data = await createInvestorProfile(payload);
        if (data?.profile) {
          setProfiles((prev) => [data.profile, ...prev]);
        }
        setSuccessMessage("Investor profile added with encrypted PAN storage.");
      } else {
        const payload = {
          displayName: trimmedName,
          relationship,
        };

        if (isUpdatingPan) {
          payload.pan = normalizedPan;
          payload.consentAccepted = true;
          payload.consentHolderConfirmed = true;
          payload.consentVersion = CONSENT_VERSION;
        }

        const data = await updateInvestorProfile(editingProfile._id, payload);
        if (data?.profile) {
          setProfiles((prev) =>
            prev.map((item) =>
              item._id === data.profile._id ? data.profile : item
            )
          );
        }
        setSuccessMessage(
          isUpdatingPan
            ? "Investor profile and encrypted PAN updated."
            : "Investor profile details updated."
        );
      }

      resetModalState();
    } catch (err) {
      setFormError(
        extractApiError(
          err,
          isCreate
            ? "Unable to create investor profile."
            : "Unable to update investor profile."
        )
      );
    } finally {
      setSubmitting(false);
    }
  }

  function openDeleteConfirm(profile) {
    setSuccessMessage("");
    setDeleteError("");
    setProfileToDelete(profile);
  }

  function closeDeleteConfirm() {
    if (deleting) return;
    setProfileToDelete(null);
    setDeleteError("");
  }

  async function handleConfirmDelete() {
    if (!profileToDelete || deleting) return;

    setDeleting(true);
    setDeleteError("");

    try {
      await deleteInvestorProfile(profileToDelete._id);
      setProfiles((prev) =>
        prev.filter((item) => item._id !== profileToDelete._id)
      );
      setProfileToDelete(null);
      setSuccessMessage(
        "Investor profile and its stored encrypted PAN were permanently deleted."
      );
    } catch (err) {
      setDeleteError(
        extractApiError(err, "Failed to delete investor profile.")
      );
    } finally {
      setDeleting(false);
    }
  }

  if (loading) {
    return (
      <div className="ipo-message">Loading saved investor profiles...</div>
    );
  }

  return (
    <section className="ip-section" aria-label="Investor PAN profiles">
      <div className="ip-header">
        <div>
          <h2>Investor Profiles</h2>
          <p>
            Manage family or personal investor profiles for IPO tracking. PANs
            are encrypted at rest and only masked values are shown.
          </p>
        </div>

        <button
          type="button"
          className="ip-primary-btn"
          onClick={openAddModal}
        >
          + Add Investor Profile
        </button>
      </div>

      <div className="ip-security-banner" role="note">
        <strong>Privacy & Consent Notice:</strong> PAN numbers are encrypted on
        the server using AES-256-GCM and never displayed in full after saving.
        Adding a profile records your confirmation of PAN-holder permission;
        FinWise AI does not independently verify PAN-holder identity.
      </div>

      {successMessage && (
        <div className="ip-alert ip-alert-success" role="status">
          <span>{successMessage}</span>
          <button
            type="button"
            className="ip-alert-dismiss"
            onClick={() => setSuccessMessage("")}
            aria-label="Dismiss notification"
          >
            ×
          </button>
        </div>
      )}

      {pageError && (
        <div className="ip-alert ip-alert-error" role="alert">
          {pageError}
        </div>
      )}

      {!pageError && profiles.length === 0 ? (
        <div className="ipo-empty">
          <span className="ipo-empty-icon" aria-hidden="true">
            ◎
          </span>
          <h3>No investor profiles yet</h3>
          <p>
            Add your own or a consenting family member&apos;s investor profile to
            prepare for IPO tracking.
          </p>
          <button
            type="button"
            className="ip-primary-btn"
            style={{ marginTop: "16px" }}
            onClick={openAddModal}
          >
            Add First Profile
          </button>
        </div>
      ) : (
        <div className="ip-grid">
          {profiles.map((profile) => (
            <article className="ip-card" key={profile._id}>
              <div className="ip-card-top">
                <span className="ipo-board">
                  {formatRelationship(profile.relationship)}
                </span>
                <span className="ip-consent-badge">Consent recorded</span>
              </div>

              <h3>{profile.displayName}</h3>

              <div className="ip-pan-box">
                <span>Masked PAN</span>
                <strong>{profile.maskedPan || "XXXXXXXXXX"}</strong>
              </div>

              <div className="ip-meta-row">
                <span>Added {formatDate(profile.createdAt)}</span>
                <span>
                  Consent {formatDate(profile.consent?.acceptedAt)}
                </span>
              </div>

              <div className="ip-card-actions">
                <button
                  type="button"
                  className="ip-secondary-btn"
                  onClick={() => openEditModal(profile)}
                >
                  Edit
                </button>
                <button
                  type="button"
                  className="ip-danger-btn"
                  onClick={() => openDeleteConfirm(profile)}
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
          onClick={() => {
            if (!submitting) resetModalState();
          }}
        >
          <div
            className="ip-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ip-modal-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="ip-modal-header">
              <div>
                <h2 id="ip-modal-title">
                  {editingProfile
                    ? "Edit Investor Profile"
                    : "Add Investor Profile"}
                </h2>
                <p>
                  {editingProfile
                    ? `Updating ${editingProfile.displayName} (${editingProfile.maskedPan})`
                    : "PAN is encrypted before storage and cannot be viewed again."}
                </p>
              </div>
              <button
                type="button"
                className="ip-close-btn"
                onClick={() => {
                  if (!submitting) resetModalState();
                }}
                aria-label="Close modal"
              >
                ×
              </button>
            </div>

            <form className="ip-form" onSubmit={handleFormSubmit} noValidate>
              <div className="ip-field">
                <label htmlFor="ip-display-name">Display Name</label>
                <input
                  id="ip-display-name"
                  type="text"
                  value={displayName}
                  onChange={(event) => setDisplayName(event.target.value)}
                  placeholder="e.g., Asha Sharma"
                  minLength={2}
                  maxLength={50}
                  disabled={submitting}
                  required
                />
              </div>

              <div className="ip-field">
                <label htmlFor="ip-relationship">Relationship</label>
                <select
                  id="ip-relationship"
                  value={relationship}
                  onChange={(event) => setRelationship(event.target.value)}
                  disabled={submitting}
                >
                  {RELATIONSHIP_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              {editingProfile && (
                <label className="ip-toggle-row">
                  <input
                    type="checkbox"
                    checked={replacePan}
                    onChange={(event) => {
                      const checked = event.target.checked;
                      setReplacePan(checked);
                      if (!checked) {
                        setPanInput("");
                        setConsentAccepted(false);
                      }
                      setFormError("");
                    }}
                    disabled={submitting}
                  />
                  <span>
                    Replace stored PAN ({editingProfile.maskedPan})
                  </span>
                </label>
              )}

              {(!editingProfile || replacePan) && (
                <>
                  <div className="ip-field">
                    <label htmlFor="ip-pan-input">
                      {editingProfile ? "New PAN Number" : "PAN Number"}
                    </label>
                    <input
                      id="ip-pan-input"
                      type="text"
                      value={panInput}
                      onChange={(event) =>
                        setPanInput(event.target.value.toUpperCase())
                      }
                      placeholder="10-character PAN (e.g. AAAAA9999A)"
                      maxLength={10}
                      autoComplete="off"
                      spellCheck={false}
                      disabled={submitting}
                      required
                    />
                  </div>

                  <label className="ip-consent-box">
                    <input
                      type="checkbox"
                      checked={consentAccepted}
                      onChange={(event) =>
                        setConsentAccepted(event.target.checked)
                      }
                      disabled={submitting}
                    />
                    <span>{CONSENT_TEXT}</span>
                  </label>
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
                    : editingProfile
                      ? "Save Changes"
                      : "Save Profile"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {profileToDelete && (
        <div
          className="ip-modal-backdrop"
          role="presentation"
          onClick={closeDeleteConfirm}
        >
          <div
            className="ip-modal ip-modal-sm"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="ip-delete-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="ip-modal-header">
              <div>
                <h2 id="ip-delete-title">Delete Investor Profile?</h2>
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
              You are about to delete{" "}
              <strong>{profileToDelete.displayName}</strong> (
              <code>{profileToDelete.maskedPan}</code>). Deleting this profile
              permanently removes its stored encrypted PAN and consent record
              from FinWise AI.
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
                {deleting ? "Deleting..." : "Delete Profile"}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

export default InvestorProfilesManager;
