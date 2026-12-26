import { useEffect, useState } from "react";
import BookingInvoiceModal from "./BookingInvoiceModal.jsx";
import {
  apiRequest,
  CATEGORY_LABELS,
  formatDate,
  formatPKR,
  formatTelUrl,
  formatWhatsAppUrl,
} from "../../utils/api.js";

function AdminContactLinks({ phone, whatsappNumber, labelName, refCode }) {
  const callHref = formatTelUrl(phone || whatsappNumber);
  const waHref = formatWhatsAppUrl(
    whatsappNumber || phone,
    `Assalam-o-Alaikum ${labelName || ""}, regarding Kissan Markaz ${refCode || ""}.`,
  );
  if (!callHref && !waHref) return null;
  return (
    <div className="db-contact-links" style={{ marginTop: "6px" }}>
      {callHref && (
        <a href={callHref} className="db-btn-contact db-btn-call">
          Call
        </a>
      )}
      {waHref && (
        <a
          href={waHref}
          target="_blank"
          rel="noreferrer"
          className="db-btn-contact db-btn-wa"
        >
          WhatsApp
        </a>
      )}
    </div>
  );
}

function DocPreview({ label, url }) {
  if (!url) {
    return (
      <div className="adm-doc-card adm-doc-missing">
        <span>{label}</span>
        <div className="adm-doc-empty">Not uploaded</div>
      </div>
    );
  }
  const isPdf = String(url).toLowerCase().includes(".pdf");
  return (
    <div className="adm-doc-card">
      <span>{label}</span>
      {isPdf ? (
        <a href={url} target="_blank" rel="noreferrer" className="adm-pdf-link">
          Open PDF
        </a>
      ) : (
        <a href={url} target="_blank" rel="noreferrer">
          <img src={url} alt={label} />
        </a>
      )}
    </div>
  );
}

function MachineStatusBadges({ item }) {
  return (
    <div className="db-badges">
      <span className={`db-status db-status-${item.verificationStatus}`}>
        {(item.verificationStatus || "pending").replace("_", " ")}
      </span>
      {item.status && item.status !== "available" && (
        <span className={`db-status db-status-${item.status}`}>
          {item.status === "maintenance" ? "Faulty / Maintenance" : item.status}
        </span>
      )}
    </div>
  );
}

function UserDetailInspector({
  userRecord,
  reasons,
  onReasonFor,
  onAction,
  operatorProfile,
  onOpenOperatorTab,
}) {
  const u = userRecord;
  const reasonVal = reasons[u._id] || "";
  const eqSummary = u.equipmentSummary || {
    total: 0,
    approved: 0,
    pending: 0,
    rejected: 0,
    changes_requested: 0,
    maintenance: 0,
  };
  const eqList = u.equipmentList || [];
  const coords =
    u.location?.coordinates?.length === 2
      ? `${u.location.coordinates[1]}, ${u.location.coordinates[0]}`
      : "Not set";

  return (
    <div className="adm-inspect-box adm-detail-pane-box">
      <div className="adm-detail-head">
        <div>
          <div className="adm-user-id-line">
            {u.userCode && <span className="db-mono">{u.userCode}</span>}
            <span className="adm-role-pill">{u.role}</span>
          </div>
          <h3>{u.name}</h3>
          <p className="db-meta">{u.email}</p>
        </div>
        <div className="db-badges">
          <span className={`db-status db-status-${u.kycStatus || "not_submitted"}`}>
            KYC: {(u.kycStatus || "not_submitted").replace("_", " ")}
          </span>
          <span className={`db-status db-status-${u.accountStatus}`}>
            {u.accountStatus}
          </span>
        </div>
      </div>

      <div className="adm-section-label">Identity &amp; Contact Details</div>
      <div className="adm-detail-grid">
        <span>
          <strong>Account ID:</strong> {u.userCode || "Pending ID"}
        </span>
        <span>
          <strong>Full Name:</strong> {u.name}
        </span>
        <span>
          <strong>Father / Business Name:</strong>{" "}
          {u.fatherOrBusinessName || "—"}
        </span>
        <span>
          <strong>Email:</strong> {u.email}
        </span>
            <span>
              <strong>Phone / WhatsApp:</strong> {u.phone || "—"} /{" "}
              {u.whatsappNumber || "—"}
            </span>
            <span>
              <strong>CNIC Number:</strong> {u.cnicNumber || "Not provided"}
            </span>
            <span>
              <strong>Account Created:</strong> {formatDate(u.createdAt)}
            </span>
            <span>
              <strong>Area:</strong>{" "}
              {[u.tehsil, u.district, u.province].filter(Boolean).join(", ") || "—"}
            </span>
            <span>
              <strong>Address &amp; GPS:</strong> {u.address || "—"} ({coords})
            </span>
          </div>

          {u.role === "farmer" && (
            <>
              <div className="adm-section-label">Farmer &amp; Land Information</div>
              <div className="adm-detail-grid">
                <span>
                  <strong>Farm Name:</strong> {u.farmDetails?.farmName || "—"}
                </span>
                <span>
                  <strong>Total Acres:</strong>{" "}
                  {u.farmDetails?.totalAcres ?? "—"}
                </span>
                <span>
                  <strong>Primary Crops:</strong>{" "}
                  {u.farmDetails?.primaryCrops || "—"}
                </span>
                <span>
                  <strong>Irrigation Type:</strong>{" "}
                  {u.farmDetails?.irrigationType || "—"}
                </span>
              </div>
            </>
          )}

          {u.role === "owner" && (
            <>
              <div className="adm-section-label">Machinery Hub &amp; Business Details</div>
              <div className="adm-detail-grid">
                <span>
                  <strong>Business / Hub Name:</strong>{" "}
                  {u.ownerBusinessDetails?.businessName || "—"}
                </span>
                <span>
                  <strong>Years in Business:</strong>{" "}
                  {u.ownerBusinessDetails?.yearsInBusiness ?? "—"}
                </span>
                <span>
                  <strong>Delivery Service:</strong>{" "}
                  {u.ownerBusinessDetails?.deliveryAvailable
                    ? `Yes (PKR ${u.ownerBusinessDetails?.deliveryRatePerKm || 0}/km)`
                    : "Self-pickup / Not offered"}
                </span>
              </div>
            </>
          )}

          <div className="adm-section-label">Submitted Documents &amp; Photos</div>
          <div className="adm-docs-grid">
            <DocPreview label="Profile Photo" url={u.profilePhoto} />
            <DocPreview label="CNIC Front" url={u.cnicFrontImage} />
            <DocPreview label="CNIC Back" url={u.cnicBackImage} />
            {u.role === "farmer" && (
              <DocPreview
                label="Farm / Fard Proof"
                url={u.farmDetails?.farmDocumentImage}
              />
            )}
            {u.role === "owner" &&
              (u.ownerBusinessDetails?.ownershipProofDocs || []).map(
                (docUrl, idx) => (
                  <DocPreview
                    key={idx}
                    label={`Business Proof #${idx + 1}`}
                    url={docUrl}
                  />
                ),
              )}
          </div>

          {u.kycReviewNote && (
            <p className="db-meta">
              <strong>Previous Admin Note:</strong> {u.kycReviewNote}
            </p>
          )}

          <div className="adm-decision-bar">
            <input
              type="text"
              placeholder="Write approval note, rejection reason, or deletion reason..."
              value={reasonVal}
              onChange={(e) => onReasonFor(u._id, e.target.value)}
            />
            <div className="db-card-actions">
              <button
                type="button"
                className="db-btn db-btn-primary"
                onClick={() =>
                  onAction(() =>
                    apiRequest(`/api/admin/users/${u._id}/kyc`, {
                      method: "PATCH",
                      body: {
                        kycStatus: "approved",
                        reason: reasonVal || "Documents verified",
                      },
                    }),
                  )
                }
              >
                Approve &amp; Verify KYC
              </button>
              <button
                type="button"
                className="db-btn db-btn-secondary"
                onClick={() =>
                  onAction(() =>
                    apiRequest(`/api/admin/users/${u._id}/kyc`, {
                      method: "PATCH",
                      body: {
                        kycStatus: "changes_requested",
                        reason: reasonVal,
                      },
                    }),
                  )
                }
              >
                Request Changes
              </button>
              <button
                type="button"
                className="db-btn db-btn-danger"
                onClick={() =>
                  onAction(() =>
                    apiRequest(`/api/admin/users/${u._id}/kyc`, {
                      method: "PATCH",
                      body: { kycStatus: "rejected", reason: reasonVal },
                    }),
                  )
                }
              >
                Reject KYC
              </button>
              <button
                type="button"
                className="db-btn db-btn-secondary"
                onClick={() =>
                  onAction(() =>
                    apiRequest(`/api/admin/users/${u._id}/status`, {
                      method: "PATCH",
                      body: {
                        accountStatus:
                          u.accountStatus === "active" ? "suspended" : "active",
                        reason: reasonVal,
                      },
                    }),
                  )
                }
              >
                {u.accountStatus === "active" ? "Suspend Account" : "Restore Account"}
              </button>
              <button
                type="button"
                className="db-btn db-btn-danger"
                onClick={() => {
                  const extra =
                    u.role === "owner"
                      ? ` and ALL ${eqList.length} owned machinery listings`
                      : "";
                  if (
                    window.confirm(
                      `Delete ${u.name} (${u.userCode || u.role})${extra} permanently?`,
                    )
                  ) {
                    onAction(() =>
                      apiRequest(`/api/admin/users/${u._id}`, {
                        method: "DELETE",
                        body: { reason: reasonVal },
                      }),
                    );
                  }
                }}
              >
                {u.role === "owner" ? "Delete Owner & All Machines" : "Delete User"}
              </button>
            </div>
          </div>

          {u.role === "owner" && (
            <div className="adm-owner-machines">
              <div className="adm-section-label">
                Owner&apos;s Machinery Portfolio ({eqSummary.total})
              </div>
              <div className="adm-summary-pills">
                <span className="adm-pill">Total: {eqSummary.total}</span>
                <span className="adm-pill adm-pill-ok">
                  Approved: {eqSummary.approved}
                </span>
                <span className="adm-pill adm-pill-warn">
                  Pending: {eqSummary.pending}
                </span>
                <span className="adm-pill adm-pill-bad">
                  Rejected: {eqSummary.rejected}
                </span>
                <span className="adm-pill">
                  Changes Req: {eqSummary.changes_requested}
                </span>
                <span className="adm-pill adm-pill-fault">
                  Faulty / Maint: {eqSummary.maintenance}
                </span>
              </div>

              {eqList.length === 0 ? (
                <p className="db-empty" style={{ marginTop: "8px" }}>
                  This owner has not submitted any machinery yet.
                </p>
              ) : (
                <div className="adm-machine-list">
                  {eqList.map((eq) => {
                    const eqReason = reasons[eq._id] || "";
                    return (
                      <div key={eq._id} className="adm-machine-row">
                        <div className="adm-machine-head">
                          <div className="adm-machine-id-wrap">
                            {eq.images?.[0] && (
                              <img
                                src={eq.images[0]}
                                alt={eq.name}
                                className="eq-fleet-thumb"
                              />
                            )}
                            <div>
                              {eq.equipmentCode && (
                                <span className="db-mono">{eq.equipmentCode}</span>
                              )}
                              <h4>{eq.name}</h4>
                              <p className="db-meta">
                                {CATEGORY_LABELS[eq.category] || eq.category} ·{" "}
                                {eq.location} · Reg/Serial:{" "}
                                <strong>
                                  {eq.registrationOrSerialNumber || "—"}
                                </strong>{" "}
                                · {formatPKR(eq.pricePerDay || eq.pricePerHour)}
                              </p>
                            </div>
                          </div>
                          <MachineStatusBadges item={eq} />
                        </div>

                        <div className="adm-detail-grid" style={{ marginTop: "8px" }}>
                          <span>
                            <strong>Brand / Model / Year:</strong>{" "}
                            {[eq.brand, eq.model, eq.manufacturingYear]
                              .filter(Boolean)
                              .join(" / ") || "—"}
                          </span>
                          <span>
                            <strong>Power / Capacity:</strong>{" "}
                            {eq.horsepower || "—"} / {eq.capacity || "—"}
                          </span>
                          <span>
                            <strong>Rates (Day / Hr / Acre):</strong>{" "}
                            {formatPKR(eq.pricePerDay)} /{" "}
                            {formatPKR(eq.pricePerHour)} /{" "}
                            {formatPKR(eq.pricePerAcre)}
                          </span>
                          <span>
                            <strong>Condition Notes:</strong>{" "}
                            {eq.conditionNotes || "—"}
                          </span>
                        </div>

                        {(eq.ownershipDocument || (eq.images || []).length > 0) && (
                          <div className="adm-docs-grid" style={{ marginTop: "8px" }}>
                            <DocPreview
                              label="Ownership / Reg Book"
                              url={eq.ownershipDocument}
                            />
                            {(eq.images || []).slice(0, 3).map((imgUrl, idx) => (
                              <DocPreview
                                key={idx}
                                label={`Photo #${idx + 1}`}
                                url={imgUrl}
                              />
                            ))}
                          </div>
                        )}

                        {eq.moderationReason && (
                          <p className="db-meta" style={{ marginTop: "6px" }}>
                            <strong>Previous Reason:</strong> {eq.moderationReason}
                          </p>
                        )}

                        <div className="adm-decision-bar" style={{ marginTop: "10px" }}>
                          <input
                            type="text"
                            placeholder="Write machine approval note, rejection, faulty reason, or delete reason..."
                            value={eqReason}
                            onChange={(e) => onReasonFor(eq._id, e.target.value)}
                          />
                          <div className="db-card-actions">
                            <button
                              type="button"
                              className="db-btn db-btn-primary"
                              onClick={() =>
                                onAction(() =>
                                  apiRequest(
                                    `/api/admin/equipment/${eq._id}/verification`,
                                    {
                                      method: "PATCH",
                                      body: {
                                        verificationStatus: "approved",
                                        reason: eqReason || "Machine verified",
                                      },
                                    },
                                  ),
                                )
                              }
                            >
                              Approve Machine
                            </button>
                            <button
                              type="button"
                              className="db-btn db-btn-secondary"
                              onClick={() =>
                                onAction(() =>
                                  apiRequest(
                                    `/api/admin/equipment/${eq._id}/verification`,
                                    {
                                      method: "PATCH",
                                      body: {
                                        verificationStatus: "changes_requested",
                                        reason: eqReason,
                                      },
                                    },
                                  ),
                                )
                              }
                            >
                              Request Changes
                            </button>
                            <button
                              type="button"
                              className="db-btn db-btn-danger"
                              onClick={() =>
                                onAction(() =>
                                  apiRequest(
                                    `/api/admin/equipment/${eq._id}/verification`,
                                    {
                                      method: "PATCH",
                                      body: {
                                        verificationStatus: "rejected",
                                        reason: eqReason,
                                      },
                                    },
                                  ),
                                )
                              }
                            >
                              Reject Machine
                            </button>
                            <button
                              type="button"
                              className="db-btn db-btn-secondary"
                              onClick={() =>
                                onAction(() =>
                                  apiRequest(`/api/admin/equipment/${eq._id}/status`, {
                                    method: "PATCH",
                                    body: {
                                      status:
                                        eq.status === "maintenance"
                                          ? "available"
                                          : "maintenance",
                                      reason: eqReason,
                                    },
                                  }),
                                )
                              }
                            >
                              {eq.status === "maintenance"
                                ? "Mark Working / Available"
                                : "Mark Faulty (Maintenance)"}
                            </button>
                            <button
                              type="button"
                              className="db-btn db-btn-danger"
                              onClick={() => {
                                if (
                                  window.confirm(
                                    `Delete machine "${eq.name}" (${eq.equipmentCode || eq._id}) permanently?`,
                                  )
                                ) {
                                  onAction(() =>
                                    apiRequest(`/api/admin/equipment/${eq._id}`, {
                                      method: "DELETE",
                                      body: { reason: eqReason },
                                    }),
                                  );
                                }
                              }}
                            >
                              Delete Machine
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {u.role === "operator" && operatorProfile && (
            <div className="adm-owner-machines">
              <div className="adm-section-label">
                Operator License &amp; Services Summary
              </div>
              <div className="adm-detail-grid" style={{ marginTop: "8px" }}>
                <span>
                  <strong>Operator Code:</strong> {operatorProfile.operatorCode || "—"}
                </span>
                <span>
                  <strong>Verification:</strong>{" "}
                  {(operatorProfile.verificationStatus || "pending").replace("_", " ")}
                </span>
                <span>
                  <strong>Service Area:</strong> {operatorProfile.serviceArea || "—"}
                </span>
                <span>
                  <strong>Machinery Services:</strong>{" "}
                  {(operatorProfile.machineryServices || []).length}
                </span>
              </div>
              {onOpenOperatorTab && (
                <div style={{ marginTop: "10px" }}>
                  <button
                    type="button"
                    className="db-btn db-btn-secondary"
                    onClick={() => onOpenOperatorTab(operatorProfile._id)}
                  >
                    Inspect Operator License &amp; Services &rarr;
                  </button>
                </div>
              )}
            </div>
          )}
    </div>
  );
}

function escapeCsvCell(val) {
  const s = String(val ?? "");
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export default function AdminPanel() {
  const [adminTab, setAdminTab] = useState("overview");
  const [counts, setCounts] = useState(null);
  const [commissionReport, setCommissionReport] = useState(null);
  const [metrics, setMetrics] = useState(null);
  const [users, setUsers] = useState([]);
  const [equipment, setEquipment] = useState([]);
  const [operators, setOperators] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [disputes, setDisputes] = useState([]);
  const [logs, setLogs] = useState([]);
  const [emailStatus, setEmailStatus] = useState(null);
  const [testEmailTo, setTestEmailTo] = useState("");
  const [maintConfig, setMaintConfig] = useState({
    maintenanceMode: false,
    maintenanceTitle: "Kissan Markaz is Under Scheduled Maintenance",
    maintenanceMessage:
      "We are upgrading our machinery and operator services for Dera Ghazi Khan Division. We will be back shortly — thank you for your patience.",
    estimatedResumeAt: "",
  });
  const [savingMaint, setSavingMaint] = useState(false);

  const [userSearch, setUserSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [kycFilter, setKycFilter] = useState("all");
  const [selectedUserId, setSelectedUserId] = useState("");
  const [eqFilter, setEqFilter] = useState("all");
  const [eqSearch, setEqSearch] = useState("");
  const [opFilter, setOpFilter] = useState("all");
  const [bkSearch, setBkSearch] = useState("");
  const [bkFilter, setBkFilter] = useState("all");
  const [bkPayFilter, setBkPayFilter] = useState("all");
  const [invoiceBooking, setInvoiceBooking] = useState(null);

  const [inspectId, setInspectId] = useState("");
  const [reasons, setReasons] = useState({});
  const [feedback, setFeedback] = useState({ type: "", text: "" });
  const [loading, setLoading] = useState(true);

  async function fetchAdminPayload() {
    const [
      dashRes,
      usersRes,
      eqRes,
      opRes,
      bkRes,
      dispRes,
      logsRes,
      emailRes,
      maintRes,
    ] = await Promise.all([
      apiRequest("/api/admin/dashboard"),
      apiRequest("/api/admin/users"),
      apiRequest("/api/admin/equipment"),
      apiRequest("/api/admin/operators"),
      apiRequest("/api/admin/bookings"),
      apiRequest("/api/admin/disputes"),
      apiRequest("/api/admin/audit-logs"),
      apiRequest("/api/admin/email-status").catch(() => null),
      apiRequest("/api/admin/maintenance").catch(() => null),
    ]);
    return {
      dashRes,
      usersRes,
      eqRes,
      opRes,
      bkRes,
      dispRes,
      logsRes,
      emailRes,
      maintRes,
    };
  }

  async function loadAdminData() {
    try {
      const {
        dashRes,
        usersRes,
        eqRes,
        opRes,
        bkRes,
        dispRes,
        logsRes,
        emailRes,
        maintRes,
      } = await fetchAdminPayload();
      setCounts(dashRes.counts || null);
      setCommissionReport(dashRes.commissionReport || null);
      setMetrics(dashRes.metrics);
      setUsers(usersRes.users || []);
      setEquipment(eqRes.equipment || []);
      setOperators(opRes.operators || []);
      setBookings(bkRes.bookings || []);
      setDisputes(dispRes.disputes || []);
      setLogs(logsRes.logs || []);
      if (emailRes) setEmailStatus(emailRes);
      if (maintRes) setMaintConfig(maintRes);
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    fetchAdminPayload()
      .then(
        ({
          dashRes,
          usersRes,
          eqRes,
          opRes,
          bkRes,
          dispRes,
          logsRes,
          emailRes,
          maintRes,
        }) => {
          if (!active) return;
          setCounts(dashRes.counts || null);
          setCommissionReport(dashRes.commissionReport || null);
          setMetrics(dashRes.metrics);
          setUsers(usersRes.users || []);
          setEquipment(eqRes.equipment || []);
          setOperators(opRes.operators || []);
          setBookings(bkRes.bookings || []);
          setDisputes(dispRes.disputes || []);
          setLogs(logsRes.logs || []);
          if (emailRes) setEmailStatus(emailRes);
          if (maintRes) setMaintConfig(maintRes);
        },
      )
      .catch((err) => {
        if (!active) return;
        setFeedback({ type: "error", text: err.message });
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  function handleDownloadCommissionCsv() {
    const headers = [
      "Booking Number",
      "Created At",
      "Start Date",
      "End Date",
      "Equipment ID",
      "Equipment Name",
      "Farmer ID",
      "Farmer Name",
      "Owner ID",
      "Owner Name",
      "Booking Status",
      "Payment Status",
      "Rental PKR",
      "Operator PKR",
      "1% Commission PKR",
      "Total PKR",
    ];
    const rows = bookings.map((b) => [
      b.bookingNumber || b._id,
      b.createdAt ? new Date(b.createdAt).toISOString().slice(0, 10) : "",
      b.startDate ? new Date(b.startDate).toISOString().slice(0, 10) : "",
      b.endDate ? new Date(b.endDate).toISOString().slice(0, 10) : "",
      b.equipment?.equipmentCode || b.requestedServiceCode || "",
      b.equipment?.name ||
        (b.bookingType === "operator"
          ? `${CATEGORY_LABELS[b.requestedMachineryType] || b.requestedMachineryType || "Skilled"} Operator Service`
          : ""),
      b.farmer?.userCode || "",
      b.farmer?.name || "",
      b.owner?.userCode || b.operator?.operatorCode || "",
      b.owner?.name || b.operator?.user?.name || "",
      b.status || "",
      b.paymentStatus || "",
      b.priceBreakdown?.rental ?? 0,
      b.priceBreakdown?.operator ?? 0,
      b.priceBreakdown?.platformFee ?? Math.round((b.totalPrice || 0) * 0.01),
      b.totalPrice ?? 0,
    ]);
    const csv = [headers, ...rows]
      .map((row) => row.map(escapeCsvCell).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `kissan-markaz-1pct-commission-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function handleSaveMaintenance(nextMode) {
    setFeedback({ type: "", text: "" });
    setSavingMaint(true);
    try {
      const res = await apiRequest("/api/admin/maintenance", {
        method: "PATCH",
        body: {
          maintenanceMode: nextMode,
          maintenanceTitle: maintConfig.maintenanceTitle,
          maintenanceMessage: maintConfig.maintenanceMessage,
          estimatedResumeAt: maintConfig.estimatedResumeAt,
        },
      });
      setMaintConfig({
        maintenanceMode: Boolean(res.maintenanceMode),
        maintenanceTitle: res.maintenanceTitle || maintConfig.maintenanceTitle,
        maintenanceMessage:
          res.maintenanceMessage || maintConfig.maintenanceMessage,
        estimatedResumeAt: res.estimatedResumeAt || "",
      });
      setFeedback({ type: "success", text: res.message });
      window.dispatchEvent(new Event("km:maintenance-updated"));
      await loadAdminData();
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    } finally {
      setSavingMaint(false);
    }
  }

  function setReasonFor(id, val) {
    setReasons((prev) => ({ ...prev, [id]: val }));
  }

  async function runAction(fn) {
    setFeedback({ type: "", text: "" });
    try {
      const res = await fn();
      setFeedback({ type: "success", text: res.message || "Action completed." });
      await loadAdminData();
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    }
  }

  if (loading) return <p className="db-empty">Loading Admin Control Center...</p>;

  function filterUsersByRole(roleName) {
    return users.filter((u) => {
      if (u.role !== roleName) return false;
      if (kycFilter !== "all" && (u.kycStatus || "not_submitted") !== kycFilter) {
        return false;
      }
      if (userSearch.trim()) {
        const q = userSearch.trim().toLowerCase();
        return (
          u.userCode?.toLowerCase().includes(q) ||
          u.name?.toLowerCase().includes(q) ||
          u.email?.toLowerCase().includes(q) ||
          u.cnicNumber?.toLowerCase().includes(q) ||
          u.phone?.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }

  const registeredUsersAll = users.filter((u) => {
    if (u.role === "admin") return false;
    if (roleFilter !== "all" && u.role !== roleFilter) return false;
    if (kycFilter !== "all" && (u.kycStatus || "not_submitted") !== kycFilter) {
      return false;
    }
    if (userSearch.trim()) {
      const q = userSearch.trim().toLowerCase();
      return (
        u.userCode?.toLowerCase().includes(q) ||
        u.name?.toLowerCase().includes(q) ||
        u.email?.toLowerCase().includes(q) ||
        u.cnicNumber?.toLowerCase().includes(q) ||
        u.phone?.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const nonAdminUsersCount = users.filter((u) => u.role !== "admin").length;
  const ownersList = filterUsersByRole("owner");
  const farmersList = filterUsersByRole("farmer");
  const filteredEquipment = equipment.filter((e) => {
    if (eqFilter === "maintenance") {
      if (e.status !== "maintenance") return false;
    } else if (eqFilter !== "all" && e.verificationStatus !== eqFilter) {
      return false;
    }
    if (eqSearch.trim()) {
      const q = eqSearch.trim().toLowerCase();
      return (
        e.equipmentCode?.toLowerCase().includes(q) ||
        e.name?.toLowerCase().includes(q) ||
        e.location?.toLowerCase().includes(q) ||
        e.registrationOrSerialNumber?.toLowerCase().includes(q) ||
        e.owner?.name?.toLowerCase().includes(q) ||
        e.owner?.userCode?.toLowerCase().includes(q)
      );
    }
    return true;
  });
  const filteredOperators =
    opFilter === "all"
      ? operators
      : operators.filter((o) => o.verificationStatus === opFilter);

  const filteredBookings = bookings.filter((b) => {
    if (bkFilter !== "all" && b.status !== bkFilter) return false;
    if (bkPayFilter !== "all" && b.paymentStatus !== bkPayFilter) return false;
    if (bkSearch.trim()) {
      const q = bkSearch.trim().toLowerCase();
      return (
        b.bookingNumber?.toLowerCase().includes(q) ||
        b.equipment?.equipmentCode?.toLowerCase().includes(q) ||
        b.equipment?.name?.toLowerCase().includes(q) ||
        b.farmer?.userCode?.toLowerCase().includes(q) ||
        b.farmer?.name?.toLowerCase().includes(q) ||
        b.farmer?.phone?.toLowerCase().includes(q) ||
        b.farmer?.cnicNumber?.toLowerCase().includes(q) ||
        b.owner?.userCode?.toLowerCase().includes(q) ||
        b.owner?.name?.toLowerCase().includes(q) ||
        b.owner?.phone?.toLowerCase().includes(q) ||
        b.fieldLocation?.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const ownerStats = counts?.owners || {
    total: users.filter((u) => u.role === "owner").length,
    approved: users.filter((u) => u.role === "owner" && u.kycStatus === "approved").length,
    pending: users.filter((u) => u.role === "owner" && u.kycStatus === "pending").length,
    rejected: users.filter((u) => u.role === "owner" && u.kycStatus === "rejected").length,
    changes_requested: users.filter((u) => u.role === "owner" && u.kycStatus === "changes_requested").length,
    not_submitted: users.filter((u) => u.role === "owner" && (!u.kycStatus || u.kycStatus === "not_submitted")).length,
  };
  const farmerStats = counts?.farmers || {
    total: users.filter((u) => u.role === "farmer").length,
    approved: users.filter((u) => u.role === "farmer" && u.kycStatus === "approved").length,
    pending: users.filter((u) => u.role === "farmer" && u.kycStatus === "pending").length,
    rejected: users.filter((u) => u.role === "farmer" && u.kycStatus === "rejected").length,
    changes_requested: users.filter((u) => u.role === "farmer" && u.kycStatus === "changes_requested").length,
    not_submitted: users.filter((u) => u.role === "farmer" && (!u.kycStatus || u.kycStatus === "not_submitted")).length,
  };
  const opStats = counts?.operators || {
    total: operators.length,
    approved: operators.filter((o) => o.verificationStatus === "approved").length,
    pending: operators.filter((o) => o.verificationStatus === "pending").length,
    rejected: operators.filter((o) => o.verificationStatus === "rejected").length,
    changes_requested: operators.filter((o) => o.verificationStatus === "changes_requested").length,
  };
  const eqStats = counts?.equipment || {
    total: equipment.length,
    approved: equipment.filter((e) => e.verificationStatus === "approved").length,
    pending: equipment.filter((e) => e.verificationStatus === "pending").length,
    rejected: equipment.filter((e) => e.verificationStatus === "rejected").length,
    changes_requested: equipment.filter((e) => e.verificationStatus === "changes_requested").length,
    maintenance: equipment.filter((e) => e.status === "maintenance").length,
  };
  const bkStats = counts?.bookings || {
    total: bookings.length,
    pending: bookings.filter((b) => b.status === "pending").length,
    accepted: bookings.filter((b) => b.status === "accepted").length,
    in_progress: bookings.filter((b) => b.status === "in_progress").length,
    completed: bookings.filter((b) => b.status === "completed").length,
    cancelled: bookings.filter((b) => b.status === "cancelled").length,
    rejected: bookings.filter((b) => b.status === "rejected").length,
    disputed: bookings.filter((b) => b.status === "disputed").length,
  };
  const dispStats = counts?.disputes || {
    total: disputes.length,
    open: disputes.filter((d) => d.status === "open").length,
    under_review: disputes.filter((d) => d.status === "under_review").length,
    resolved: disputes.filter((d) => d.status === "resolved").length,
    rejected: disputes.filter((d) => d.status === "rejected").length,
  };

  const pendingOwnersCount = ownerStats.pending;
  const pendingFarmersCount = farmerStats.pending;

  return (
    <div className="db-stack">
      {feedback.text && (
        <p
          className={`db-feedback ${
            feedback.type === "error"
              ? "db-feedback-error"
              : "db-feedback-success"
          }`}
          role="status"
        >
          {feedback.text}
        </p>
      )}

      <nav className="db-tabs" aria-label="Admin sections">
        <button
          type="button"
          className={adminTab === "overview" ? "is-active" : ""}
          onClick={() => setAdminTab("overview")}
        >
          Overview
        </button>
        <button
          type="button"
          className={adminTab === "users" ? "is-active" : ""}
          onClick={() => setAdminTab("users")}
        >
          Registered Users ({nonAdminUsersCount})
        </button>
        <button
          type="button"
          className={adminTab === "owners" ? "is-active" : ""}
          onClick={() => setAdminTab("owners")}
        >
          Equipment Owners ({ownerStats.total})
        </button>
        <button
          type="button"
          className={adminTab === "farmers" ? "is-active" : ""}
          onClick={() => setAdminTab("farmers")}
        >
          Farmers ({farmerStats.total})
        </button>
        <button
          type="button"
          className={adminTab === "operators" ? "is-active" : ""}
          onClick={() => setAdminTab("operators")}
        >
          Operators ({opStats.total})
        </button>
        <button
          type="button"
          className={adminTab === "equipment" ? "is-active" : ""}
          onClick={() => setAdminTab("equipment")}
        >
          Equipment ({eqStats.total})
        </button>
        <button
          type="button"
          className={adminTab === "bookings" ? "is-active" : ""}
          onClick={() => setAdminTab("bookings")}
        >
          Bookings ({bkStats.total})
        </button>
        <button
          type="button"
          className={adminTab === "disputes" ? "is-active" : ""}
          onClick={() => setAdminTab("disputes")}
        >
          Disputes ({dispStats.total})
        </button>
        <button
          type="button"
          className={adminTab === "logs" ? "is-active" : ""}
          onClick={() => setAdminTab("logs")}
        >
          Audit Logs ({logs.length})
        </button>
      </nav>

      {adminTab === "overview" && metrics && (
        <div className="db-stack">
          <div className="db-metrics-grid">
            <div className="db-metric">
              <span>Registered Users</span>
              <strong>{metrics.totalUsers}</strong>
            </div>
            <div className="db-metric">
              <span>Pending Owners KYC</span>
              <strong>{pendingOwnersCount}</strong>
            </div>
            <div className="db-metric">
              <span>Pending Farmers KYC</span>
              <strong>{pendingFarmersCount}</strong>
            </div>
            <div className="db-metric">
              <span>Pending Operators</span>
              <strong>{metrics.pendingOperators}</strong>
            </div>
            <div className="db-metric">
              <span>Pending Equipment</span>
              <strong>{metrics.pendingEquipment}</strong>
            </div>
            <div className="db-metric">
              <span>Total Bookings</span>
              <strong>{metrics.totalBookings}</strong>
            </div>
            <div className="db-metric">
              <span>Open Disputes</span>
              <strong>{metrics.openDisputes}</strong>
            </div>
            <div className="db-metric">
              <span>Recorded Payments</span>
              <strong>{formatPKR(metrics.totalRevenue)}</strong>
            </div>
          </div>

          <section className="db-section">
            <h2>Live Status Breakdown Across Platform</h2>
            <div className="adm-counts-grid">
              <div className="adm-count-card">
                <div className="adm-count-head">
                  <strong>Equipment Owners</strong>
                  <span>{ownerStats.total}</span>
                </div>
                <div className="adm-summary-pills">
                  <span className="adm-pill adm-pill-ok">Approved: {ownerStats.approved}</span>
                  <span className="adm-pill adm-pill-warn">Pending: {ownerStats.pending}</span>
                  <span className="adm-pill">Changes: {ownerStats.changes_requested}</span>
                  <span className="adm-pill adm-pill-bad">Rejected: {ownerStats.rejected}</span>
                  <span className="adm-pill">Not Sent: {ownerStats.not_submitted}</span>
                </div>
              </div>

              <div className="adm-count-card">
                <div className="adm-count-head">
                  <strong>Farmers</strong>
                  <span>{farmerStats.total}</span>
                </div>
                <div className="adm-summary-pills">
                  <span className="adm-pill adm-pill-ok">Approved: {farmerStats.approved}</span>
                  <span className="adm-pill adm-pill-warn">Pending: {farmerStats.pending}</span>
                  <span className="adm-pill">Changes: {farmerStats.changes_requested}</span>
                  <span className="adm-pill adm-pill-bad">Rejected: {farmerStats.rejected}</span>
                  <span className="adm-pill">Not Sent: {farmerStats.not_submitted}</span>
                </div>
              </div>

              <div className="adm-count-card">
                <div className="adm-count-head">
                  <strong>Machinery Listings</strong>
                  <span>{eqStats.total}</span>
                </div>
                <div className="adm-summary-pills">
                  <span className="adm-pill adm-pill-ok">Approved: {eqStats.approved}</span>
                  <span className="adm-pill adm-pill-warn">Pending: {eqStats.pending}</span>
                  <span className="adm-pill">Changes: {eqStats.changes_requested}</span>
                  <span className="adm-pill adm-pill-bad">Rejected: {eqStats.rejected}</span>
                  <span className="adm-pill adm-pill-fault">Faulty/Maint: {eqStats.maintenance}</span>
                </div>
              </div>

              <div className="adm-count-card">
                <div className="adm-count-head">
                  <strong>Operators</strong>
                  <span>{opStats.total}</span>
                </div>
                <div className="adm-summary-pills">
                  <span className="adm-pill adm-pill-ok">Approved: {opStats.approved}</span>
                  <span className="adm-pill adm-pill-warn">Pending: {opStats.pending}</span>
                  <span className="adm-pill">Changes: {opStats.changes_requested}</span>
                  <span className="adm-pill adm-pill-bad">Rejected: {opStats.rejected}</span>
                </div>
              </div>

              <div className="adm-count-card">
                <div className="adm-count-head">
                  <strong>Bookings</strong>
                  <span>{bkStats.total}</span>
                </div>
                <div className="adm-summary-pills">
                  <span className="adm-pill adm-pill-warn">Pending: {bkStats.pending}</span>
                  <span className="adm-pill">Accepted: {bkStats.accepted}</span>
                  <span className="adm-pill">Active: {bkStats.in_progress}</span>
                  <span className="adm-pill adm-pill-ok">Done: {bkStats.completed}</span>
                  <span className="adm-pill">Expired: {bkStats.expired || 0}</span>
                  <span className="adm-pill adm-pill-bad">
                    Cancelled/Disp: {bkStats.cancelled + bkStats.rejected + bkStats.disputed}
                  </span>
                </div>
              </div>

              <div className="adm-count-card">
                <div className="adm-count-head">
                  <strong>Disputes</strong>
                  <span>{dispStats.total}</span>
                </div>
                <div className="adm-summary-pills">
                  <span className="adm-pill adm-pill-bad">Open: {dispStats.open}</span>
                  <span className="adm-pill adm-pill-warn">Review: {dispStats.under_review}</span>
                  <span className="adm-pill adm-pill-ok">Resolved: {dispStats.resolved}</span>
                  <span className="adm-pill">Dismissed: {dispStats.rejected}</span>
                </div>
              </div>
            </div>
          </section>

          <section className="db-section">
            <div className="db-section-head">
              <h2>1% Commission &amp; Earnings Report</h2>
              <button
                type="button"
                className="db-btn db-btn-primary"
                onClick={handleDownloadCommissionCsv}
              >
                Export Bookings &amp; 1% Commission CSV
              </button>
            </div>
            <div className="db-metrics-grid">
              <div className="db-metric">
                <span>Paid Gross Volume</span>
                <strong>{formatPKR(commissionReport?.paidGrossVolume || 0)}</strong>
              </div>
              <div className="db-metric">
                <span>Earned 1% Commission</span>
                <strong>{formatPKR(commissionReport?.earnedCommission1Percent || 0)}</strong>
              </div>
              <div className="db-metric">
                <span>Pending 1% Commission</span>
                <strong>{formatPKR(commissionReport?.pendingCommission1Percent || 0)}</strong>
              </div>
              <div className="db-metric">
                <span>Paid Bookings</span>
                <strong>{commissionReport?.paidBookingsCount || 0}</strong>
              </div>
            </div>

            {(commissionReport?.monthlyBreakdown || []).length > 0 && (
              <div className="adm-table-wrap">
                <table className="adm-commission-table">
                  <thead>
                    <tr>
                      <th>Month</th>
                      <th>Active Bookings</th>
                      <th>Paid Bookings</th>
                      <th>Paid Gross Volume</th>
                      <th>1% Commission Earned</th>
                    </tr>
                  </thead>
                  <tbody>
                    {commissionReport.monthlyBreakdown.map((m) => (
                      <tr key={m.month}>
                        <td>{m.month}</td>
                        <td>{m.bookingsCount}</td>
                        <td>{m.paidCount}</td>
                        <td>{formatPKR(m.grossVolume)}</td>
                        <td>
                          <strong>{formatPKR(m.commission1Percent)}</strong>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="db-section">
            <div className="db-section-head">
              <div>
                <h2>Global Site Maintenance Mode</h2>
                <p className="db-meta" style={{ margin: 0 }}>
                  When enabled, public visitors see a clean maintenance screen and only Admins can log in and test.
                </p>
              </div>
              <span
                className={`db-status ${
                  maintConfig.maintenanceMode ? "db-status-suspended" : "db-status-approved"
                }`}
              >
                {maintConfig.maintenanceMode ? "MAINTENANCE ACTIVE" : "LIVE & PUBLIC"}
              </span>
            </div>

            <div className="db-form-grid" style={{ marginTop: "14px" }}>
              <div className="db-field">
                <label>Headline Shown on Maintenance Page</label>
                <input
                  type="text"
                  value={maintConfig.maintenanceTitle}
                  onChange={(e) =>
                    setMaintConfig((prev) => ({
                      ...prev,
                      maintenanceTitle: e.target.value,
                    }))
                  }
                />
              </div>
              <div className="db-field">
                <label>Expected Back Online (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. Today at 8:30 PM PKT"
                  value={maintConfig.estimatedResumeAt}
                  onChange={(e) =>
                    setMaintConfig((prev) => ({
                      ...prev,
                      estimatedResumeAt: e.target.value,
                    }))
                  }
                />
              </div>
              <div className="db-field db-field-full">
                <label>Visitor Notice Message</label>
                <textarea
                  rows="2"
                  value={maintConfig.maintenanceMessage}
                  onChange={(e) =>
                    setMaintConfig((prev) => ({
                      ...prev,
                      maintenanceMessage: e.target.value,
                    }))
                  }
                />
              </div>
            </div>

            <div className="db-card-actions">
              <button
                type="button"
                className={`db-btn ${
                  maintConfig.maintenanceMode ? "db-btn-primary" : "db-btn-danger"
                }`}
                disabled={savingMaint}
                onClick={() => {
                  const next = !maintConfig.maintenanceMode;
                  if (
                    !next ||
                    window.confirm(
                      "Enable Global Maintenance Mode? All non-admin visitors will see the maintenance screen.",
                    )
                  ) {
                    handleSaveMaintenance(next);
                  }
                }}
              >
                {savingMaint
                  ? "Updating..."
                  : maintConfig.maintenanceMode
                    ? "Turn Off Maintenance & Go Live"
                    : "Enable Maintenance Mode"}
              </button>
              <button
                type="button"
                className="db-btn db-btn-secondary"
                disabled={savingMaint}
                onClick={() => handleSaveMaintenance(maintConfig.maintenanceMode)}
              >
                Save Maintenance Text
              </button>
            </div>
          </section>

          <section className="db-section">
            <div className="db-section-head">
              <div>
                <h2>Email Delivery Service Status</h2>
                <p className="db-meta" style={{ margin: 0 }}>
                  Active Provider:{" "}
                  <strong>{emailStatus?.provider || "checking..."}</strong> · Sender:{" "}
                  {emailStatus?.from || "—"}
                </p>
              </div>
              <div className="adm-filters">
                <input
                  type="email"
                  className="db-select"
                  placeholder="Recipient email (default: Admin)"
                  value={testEmailTo}
                  onChange={(e) => setTestEmailTo(e.target.value)}
                />
                <button
                  type="button"
                  className="db-btn db-btn-secondary"
                  onClick={() =>
                    runAction(() =>
                      apiRequest("/api/admin/email-test", {
                        method: "POST",
                        body: testEmailTo.trim()
                          ? { to: testEmailTo.trim() }
                          : {},
                      }),
                    )
                  }
                >
                  Send Test Email
                </button>
              </div>
            </div>
            {emailStatus?.renderSmtpWarning && (
              <p className="db-feedback db-feedback-error" style={{ marginTop: "8px" }}>
                {emailStatus.renderSmtpWarning}
              </p>
            )}
            {(emailStatus?.recentLogs || []).length > 0 && (
              <div className="adm-table-wrap" style={{ marginTop: "12px" }}>
                <table className="adm-commission-table">
                  <thead>
                    <tr>
                      <th>Time</th>
                      <th>Recipient</th>
                      <th>Alert</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {emailStatus.recentLogs.map((row) => (
                      <tr key={row._id}>
                        <td>{formatDate(row.createdAt)}</td>
                        <td>{row.recipientEmail}</td>
                        <td>{row.title}</td>
                        <td>
                          <span
                            className={`db-status ${
                              row.emailStatus === "sent"
                                ? "db-status-approved"
                                : "db-status-rejected"
                            }`}
                          >
                            {row.emailStatus}
                          </span>
                          {row.emailError ? ` (${row.emailError})` : ""}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="db-section">
            <h2>Pending Moderation Queues</h2>
            <div className="adm-quick-queues">
              <button
                type="button"
                className="adm-queue-card"
                onClick={() => {
                  setRoleFilter("all");
                  setKycFilter("all");
                  setAdminTab("users");
                }}
              >
                <strong>{nonAdminUsersCount}</strong>
                <span>Manage Registered Users (2-Column View) &rarr;</span>
              </button>
              <button
                type="button"
                className="adm-queue-card"
                onClick={() => {
                  setKycFilter("pending");
                  setAdminTab("owners");
                }}
              >
                <strong>{pendingOwnersCount}</strong>
                <span>Review Equipment Owners KYC &rarr;</span>
              </button>
              <button
                type="button"
                className="adm-queue-card"
                onClick={() => {
                  setKycFilter("pending");
                  setAdminTab("farmers");
                }}
              >
                <strong>{pendingFarmersCount}</strong>
                <span>Review Farmers KYC &rarr;</span>
              </button>
              <button
                type="button"
                className="adm-queue-card"
                onClick={() => {
                  setOpFilter("pending");
                  setAdminTab("operators");
                }}
              >
                <strong>{metrics.pendingOperators}</strong>
                <span>Review Operator Licenses &rarr;</span>
              </button>
              <button
                type="button"
                className="adm-queue-card"
                onClick={() => {
                  setEqFilter("pending");
                  setAdminTab("equipment");
                }}
              >
                <strong>{metrics.pendingEquipment}</strong>
                <span>Moderate Equipment Listings &rarr;</span>
              </button>
            </div>
          </section>
        </div>
      )}

      {(adminTab === "users" || adminTab === "owners" || adminTab === "farmers") && (() => {
        const activeDirectoryList =
          adminTab === "users"
            ? registeredUsersAll
            : adminTab === "owners"
              ? ownersList
              : farmersList;
        const activeSelectedUser =
          activeDirectoryList.find((u) => u._id === selectedUserId) ||
          activeDirectoryList[0] ||
          null;
        const selectedOperatorProfile =
          activeSelectedUser?.role === "operator"
            ? operators.find(
                (op) =>
                  String(op.user?._id || op.user) ===
                  String(activeSelectedUser._id),
              )
            : null;

        return (
          <section className="db-section">
            <div className="db-section-head">
              <h2>
                {adminTab === "users"
                  ? "Registered Users — 2-Column Directory & Full Inspector"
                  : adminTab === "owners"
                    ? "Equipment Owners — 2-Column Directory & Machinery Portfolio"
                    : "Farmers — 2-Column Directory & Land Documentation"}
              </h2>
              <div className="adm-filters">
                {adminTab === "users" && (
                  <select
                    className="db-select"
                    aria-label="Filter by user role"
                    value={roleFilter}
                    onChange={(e) => setRoleFilter(e.target.value)}
                  >
                    <option value="all">
                      All Roles ({nonAdminUsersCount})
                    </option>
                    <option value="owner">
                      Owners ({users.filter((u) => u.role === "owner").length})
                    </option>
                    <option value="farmer">
                      Farmers ({users.filter((u) => u.role === "farmer").length})
                    </option>
                    <option value="operator">
                      Operators ({users.filter((u) => u.role === "operator").length})
                    </option>
                  </select>
                )}
                <input
                  type="text"
                  className="db-select"
                  placeholder="Search ID, name, email, phone, CNIC..."
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                />
                <select
                  className="db-select"
                  aria-label="Filter by KYC status"
                  value={kycFilter}
                  onChange={(e) => setKycFilter(e.target.value)}
                >
                  <option value="all">All KYC ({activeDirectoryList.length})</option>
                  <option value="pending">Pending</option>
                  <option value="approved">Approved</option>
                  <option value="changes_requested">Changes Req</option>
                  <option value="rejected">Rejected</option>
                  <option value="not_submitted">Not Submitted</option>
                </select>
              </div>
            </div>

            {adminTab !== "users" && (
              <div className="adm-summary-pills" style={{ marginBottom: "14px" }}>
                <span className="adm-pill">
                  Total: {adminTab === "owners" ? ownerStats.total : farmerStats.total}
                </span>
                <span className="adm-pill adm-pill-ok">
                  Approved: {adminTab === "owners" ? ownerStats.approved : farmerStats.approved}
                </span>
                <span className="adm-pill adm-pill-warn">
                  Pending: {adminTab === "owners" ? ownerStats.pending : farmerStats.pending}
                </span>
                <span className="adm-pill">
                  Changes Req: {adminTab === "owners" ? ownerStats.changes_requested : farmerStats.changes_requested}
                </span>
                <span className="adm-pill adm-pill-bad">
                  Rejected: {adminTab === "owners" ? ownerStats.rejected : farmerStats.rejected}
                </span>
              </div>
            )}

            {activeDirectoryList.length === 0 ? (
              <p className="db-empty">
                No {adminTab === "users" ? "registered users" : adminTab === "owners" ? "equipment owners" : "farmers"} match this filter.
              </p>
            ) : (
              <div className="adm-users-two-col">
                <div className="adm-users-list-col" role="list" aria-label="Registered users list">
                  {activeDirectoryList.map((u) => {
                    const isSelected = activeSelectedUser?._id === u._id;
                    const quickReason = reasons[u._id] || "";
                    return (
                      <div
                        key={u._id}
                        role="listitem"
                        className={`adm-user-row ${isSelected ? "is-selected" : ""}`}
                      >
                        <div className="adm-user-row-top">
                          <div className="adm-user-id-line">
                            {u.userCode && <span className="db-mono">{u.userCode}</span>}
                            <span className="adm-role-pill">{u.role}</span>
                          </div>
                          <div className="db-badges">
                            <span className={`db-status db-status-${u.kycStatus || "not_submitted"}`}>
                              {(u.kycStatus || "not_submitted").replace("_", " ")}
                            </span>
                            <span className={`db-status db-status-${u.accountStatus}`}>
                              {u.accountStatus}
                            </span>
                          </div>
                        </div>

                        <h3 className="adm-user-name">{u.name}</h3>
                        <p className="adm-user-email">{u.email}</p>
                        <p className="adm-user-sub">
                          {u.phone || "No phone"} · {u.district || "Dera Ghazi Khan"}
                          {u.role === "owner" && ` · ${u.equipmentSummary?.total || 0} machine(s)`}
                        </p>

                        <div className="adm-user-row-actions">
                          <button
                            type="button"
                            className={`db-btn ${isSelected ? "db-btn-primary" : "db-btn-secondary"}`}
                            onClick={() => {
                              setSelectedUserId(u._id);
                              const pane = document.getElementById("adm-user-detail-pane");
                              if (pane && window.innerWidth <= 960) {
                                pane.scrollIntoView({ behavior: "smooth", block: "start" });
                              }
                            }}
                          >
                            {isSelected ? "Viewing Details" : "Full Details"}
                          </button>
                          <button
                            type="button"
                            className="db-btn db-btn-secondary"
                            onClick={() =>
                              runAction(() =>
                                apiRequest(`/api/admin/users/${u._id}/status`, {
                                  method: "PATCH",
                                  body: {
                                    accountStatus:
                                      u.accountStatus === "active"
                                        ? "suspended"
                                        : "active",
                                    reason:
                                      quickReason ||
                                      (u.accountStatus === "active"
                                        ? "Suspended from Registered Users directory"
                                        : "Restored by Admin"),
                                  },
                                }),
                              )
                            }
                          >
                            {u.accountStatus === "active" ? "Suspend" : "Restore"}
                          </button>
                          <button
                            type="button"
                            className="db-btn db-btn-danger"
                            onClick={() => {
                              const extra =
                                u.role === "owner"
                                  ? ` and ALL ${(u.equipmentList || []).length} owned machinery listings`
                                  : "";
                              if (
                                window.confirm(
                                  `Delete ${u.name} (${u.userCode || u.role})${extra} permanently?`,
                                )
                              ) {
                                runAction(() =>
                                  apiRequest(`/api/admin/users/${u._id}`, {
                                    method: "DELETE",
                                    body: {
                                      reason:
                                        quickReason ||
                                        "Removed by Admin from Registered Users directory",
                                    },
                                  }),
                                );
                              }
                            }}
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div id="adm-user-detail-pane" className="adm-user-detail-col">
                  {activeSelectedUser ? (
                    <UserDetailInspector
                      userRecord={activeSelectedUser}
                      reasons={reasons}
                      onReasonFor={setReasonFor}
                      onAction={runAction}
                      operatorProfile={selectedOperatorProfile}
                      onOpenOperatorTab={(opId) => {
                        setAdminTab("operators");
                        setInspectId(opId);
                      }}
                    />
                  ) : (
                    <p className="db-empty">
                      Select a user on the left and click Full Details to inspect documents and actions.
                    </p>
                  )}
                </div>
              </div>
            )}
          </section>
        );
      })()}

      {adminTab === "operators" && (
        <section className="db-section">
          <div className="db-section-head">
            <h2>Operators — Identity, Driving License &amp; Verification</h2>
            <select
              className="db-select"
              value={opFilter}
              onChange={(e) => setOpFilter(e.target.value)}
            >
              <option value="all">All ({opStats.total})</option>
              <option value="pending">Pending ({opStats.pending})</option>
              <option value="approved">Approved ({opStats.approved})</option>
              <option value="changes_requested">Changes Req ({opStats.changes_requested})</option>
              <option value="rejected">Rejected ({opStats.rejected})</option>
            </select>
          </div>

          <div className="adm-summary-pills" style={{ marginBottom: "14px" }}>
            <span className="adm-pill">Total: {opStats.total}</span>
            <span className="adm-pill adm-pill-ok">Approved: {opStats.approved}</span>
            <span className="adm-pill adm-pill-warn">Pending: {opStats.pending}</span>
            <span className="adm-pill">Changes Req: {opStats.changes_requested}</span>
            <span className="adm-pill adm-pill-bad">Rejected: {opStats.rejected}</span>
          </div>

          {filteredOperators.length === 0 ? (
            <p className="db-empty">No operator profiles match this filter.</p>
          ) : (
            <div className="db-cards-list">
              {filteredOperators.map((op) => {
                const isOpen = inspectId === op._id;
                const reasonVal = reasons[op._id] || "";
                const opUser = op.user || {};
                return (
                  <article key={op._id} className="db-card">
                    <div className="db-card-top">
                      <div>
                        {(op.operatorCode || opUser.userCode) && (
                          <span className="db-mono">
                            {op.operatorCode || "—"}
                            {opUser.userCode ? ` · User: ${opUser.userCode}` : ""}
                          </span>
                        )}
                        <h3>{opUser.name || "Operator"}</h3>
                        <p className="db-meta">
                          {opUser.email} · {opUser.phone || "No phone"} · License:{" "}
                          <strong>{op.licenseNumber || "Not provided"}</strong> ·{" "}
                          {op.serviceArea} ·{" "}
                          <strong>
                            {(op.machineryServices || []).length} machinery service(s)
                          </strong>
                        </p>
                        {((op.machineryServices && op.machineryServices.length > 0) ||
                          (op.machineryTypes && op.machineryTypes.length > 0)) && (
                          <div className="adm-summary-pills" style={{ marginTop: "8px" }}>
                            {op.machineryServices && op.machineryServices.length > 0
                              ? op.machineryServices.map((srv) => (
                                  <span
                                    key={srv._id || srv.serviceCode}
                                    className={`adm-pill ${
                                      srv.verificationStatus === "approved"
                                        ? "adm-pill-ok"
                                        : srv.verificationStatus === "rejected"
                                          ? "adm-pill-bad"
                                          : "adm-pill-warn"
                                    }`}
                                  >
                                    {CATEGORY_LABELS[srv.machineryType] || srv.machineryType}
                                    {srv.machineTitle ? ` (${srv.machineTitle})` : ""} ·{" "}
                                    {formatPKR(
                                      srv.pricePerDay ||
                                        srv.pricePerHour ||
                                        srv.pricePerAcre,
                                    )}{" "}
                                    · {(srv.verificationStatus || "pending").replace("_", " ")}
                                  </span>
                                ))
                              : op.machineryTypes.map((mType) => (
                                  <span key={mType} className="adm-pill">
                                    {CATEGORY_LABELS[mType] || mType}
                                  </span>
                                ))}
                          </div>
                        )}
                      </div>
                      <div className="db-badges">
                        <span
                          className={`db-status db-status-${op.verificationStatus}`}
                        >
                          {op.verificationStatus.replace("_", " ")}
                        </span>
                        <span
                          className={`db-status db-status-${opUser.accountStatus || "active"}`}
                        >
                          {opUser.accountStatus || "active"}
                        </span>
                      </div>
                    </div>

                    <div className="db-card-actions">
                      <button
                        type="button"
                        className="db-btn db-btn-secondary"
                        onClick={() => setInspectId(isOpen ? "" : op._id)}
                      >
                        {isOpen
                          ? "Hide Full Dossier"
                          : "View Full Details, License & CNIC"}
                      </button>
                    </div>

                    {isOpen && (
                      <div className="adm-inspect-box">
                        <div className="adm-section-label">
                          Operator Identity &amp; License Details
                        </div>
                        <div className="adm-detail-grid">
                          <span>
                            <strong>Operator / Account ID:</strong>{" "}
                            {op.operatorCode || "—"} / {opUser.userCode || "—"}
                          </span>
                          <span>
                            <strong>Full Name:</strong> {opUser.name || "—"}
                          </span>
                          <span>
                            <strong>CNIC Number:</strong>{" "}
                            {op.cnicNumber || opUser.cnicNumber || "Not provided"}
                          </span>
                          <span>
                            <strong>License Number:</strong>{" "}
                            {op.licenseNumber || "Not provided"}
                          </span>
                          <span>
                            <strong>Experience:</strong> {op.experienceYears} years
                          </span>
                          <span>
                            <strong>Service Area:</strong> {op.serviceArea}
                          </span>
                          <span>
                            <strong>Skills:</strong>{" "}
                            {(op.skills || []).join(", ") || "—"}
                          </span>
                          <span>
                            <strong>Machinery Types:</strong>{" "}
                            {(op.machineryTypes || []).join(", ") || "—"}
                          </span>
                          <span>
                            <strong>Languages:</strong>{" "}
                            {(op.languages || []).join(", ") || "—"}
                          </span>
                          <span>
                            <strong>Rates (Day / Hr):</strong>{" "}
                            {formatPKR(op.pricePerDay)} /{" "}
                            {formatPKR(op.pricePerHour)}
                          </span>
                          <span>
                            <strong>Emergency Contact:</strong>{" "}
                            {op.emergencyContact || "—"}
                          </span>
                          <span className="db-field-full">
                            <strong>Bio:</strong> {op.bio || "—"}
                          </span>
                        </div>

                        <div className="adm-section-label">
                          Uploaded Identity &amp; License Documents
                        </div>
                        <div className="adm-docs-grid">
                          <DocPreview label="Profile Photo" url={opUser.profilePhoto} />
                          <DocPreview label="CNIC Front" url={opUser.cnicFrontImage} />
                          <DocPreview label="CNIC Back" url={opUser.cnicBackImage} />
                          <DocPreview
                            label="Operator License"
                            url={op.licenseImage}
                          />
                          <DocPreview
                            label="Training Certificate"
                            url={op.experienceCertificateImage}
                          />
                        </div>

                        <div className="adm-section-label">
                          Machinery Operation Services &amp; Separate Photos (
                          {(op.machineryServices || []).length})
                        </div>
                        {!op.machineryServices || op.machineryServices.length === 0 ? (
                          <p className="db-meta">
                            No individual machinery service sections submitted yet.
                          </p>
                        ) : (
                          <div className="adm-op-services-grid">
                            {op.machineryServices.map((srv) => {
                              const srvReason = reasons[srv._id] || "";
                              const srvLabel =
                                CATEGORY_LABELS[srv.machineryType] ||
                                srv.machineryType;
                              return (
                                <div
                                  key={srv._id || srv.serviceCode}
                                  className="adm-op-service-card"
                                >
                                  <div className="adm-op-service-head">
                                    <div>
                                      <span className="db-mono">
                                        {srv.serviceCode || "SRV"} · {srvLabel}
                                      </span>
                                      <h4 style={{ margin: "2px 0", color: "#163624" }}>
                                        {srvLabel}
                                        {srv.machineTitle
                                          ? ` — ${srv.machineTitle}`
                                          : ""}
                                      </h4>
                                    </div>
                                    <div className="db-badges">
                                      <span
                                        className={`db-status db-status-${srv.verificationStatus || "pending"}`}
                                      >
                                        {(srv.verificationStatus || "pending").replace(
                                          "_",
                                          " ",
                                        )}
                                      </span>
                                      <span className="db-status">
                                        {srv.isActive !== false ? "Active" : "Paused"}
                                      </span>
                                    </div>
                                  </div>

                                  <div className="adm-detail-grid">
                                    <span>
                                      <strong>Experience:</strong>{" "}
                                      {srv.experienceYears || 0} year(s)
                                    </span>
                                    <span>
                                      <strong>Rates (Day / Hr / Acre):</strong>{" "}
                                      {formatPKR(srv.pricePerDay)} /{" "}
                                      {formatPKR(srv.pricePerHour)} /{" "}
                                      {formatPKR(srv.pricePerAcre)}
                                    </span>
                                    <span>
                                      <strong>Permit / Cert No:</strong>{" "}
                                      {srv.certificateNumber || "—"}
                                    </span>
                                    <span>
                                      <strong>Area:</strong>{" "}
                                      {srv.serviceArea || op.serviceArea || "—"}
                                    </span>
                                    {srv.description && (
                                      <span className="db-field-full">
                                        <strong>Work Notes:</strong> {srv.description}
                                      </span>
                                    )}
                                  </div>

                                  {Array.isArray(srv.images) && srv.images.length > 0 ? (
                                    <div className="adm-docs-grid">
                                      {srv.images.map((imgUrl, idx) => (
                                        <DocPreview
                                          key={`${srv._id}-${idx}`}
                                          label={`${srvLabel} Photo #${idx + 1}`}
                                          url={imgUrl}
                                        />
                                      ))}
                                    </div>
                                  ) : (
                                    <p className="db-meta">
                                      No photos uploaded for this machinery service.
                                    </p>
                                  )}

                                  {srv.verificationNote && (
                                    <p className="db-meta">
                                      <strong>Service Review Note:</strong>{" "}
                                      {srv.verificationNote}
                                    </p>
                                  )}

                                  {srv._id && (
                                    <div className="adm-decision-bar">
                                      <input
                                        type="text"
                                        placeholder={`Reason / note for ${srvLabel} service...`}
                                        value={srvReason}
                                        onChange={(e) =>
                                          setReasonFor(srv._id, e.target.value)
                                        }
                                      />
                                      <div className="db-card-actions">
                                        <button
                                          type="button"
                                          className="db-btn db-btn-primary"
                                          onClick={() =>
                                            runAction(() =>
                                              apiRequest(
                                                `/api/admin/operators/${op._id}/services/${srv._id}/verification`,
                                                {
                                                  method: "PATCH",
                                                  body: {
                                                    verificationStatus: "approved",
                                                    reason:
                                                      srvReason ||
                                                      `${srvLabel} service approved`,
                                                  },
                                                },
                                              ),
                                            )
                                          }
                                        >
                                          Approve {srvLabel}
                                        </button>
                                        <button
                                          type="button"
                                          className="db-btn db-btn-secondary"
                                          onClick={() =>
                                            runAction(() =>
                                              apiRequest(
                                                `/api/admin/operators/${op._id}/services/${srv._id}/verification`,
                                                {
                                                  method: "PATCH",
                                                  body: {
                                                    verificationStatus:
                                                      "changes_requested",
                                                    reason: srvReason,
                                                  },
                                                },
                                              ),
                                            )
                                          }
                                        >
                                          Request Changes
                                        </button>
                                        <button
                                          type="button"
                                          className="db-btn db-btn-danger"
                                          onClick={() =>
                                            runAction(() =>
                                              apiRequest(
                                                `/api/admin/operators/${op._id}/services/${srv._id}/verification`,
                                                {
                                                  method: "PATCH",
                                                  body: {
                                                    verificationStatus: "rejected",
                                                    reason: srvReason,
                                                  },
                                                },
                                              ),
                                            )
                                          }
                                        >
                                          Reject {srvLabel}
                                        </button>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {op.verificationNote && (
                          <p className="db-meta">
                            <strong>Previous Reason:</strong> {op.verificationNote}
                          </p>
                        )}

                        <div className="adm-decision-bar">
                          <input
                            type="text"
                            placeholder="Enter approval note, rejection reason, or deletion reason..."
                            value={reasonVal}
                            onChange={(e) => setReasonFor(op._id, e.target.value)}
                          />
                          <div className="db-card-actions">
                            <button
                              type="button"
                              className="db-btn db-btn-primary"
                              onClick={() =>
                                runAction(() =>
                                  apiRequest(
                                    `/api/admin/operators/${op._id}/verification`,
                                    {
                                      method: "PATCH",
                                      body: {
                                        verificationStatus: "approved",
                                        reason: reasonVal || "License & KYC verified",
                                      },
                                    },
                                  ),
                                )
                              }
                            >
                              Approve Operator
                            </button>
                            <button
                              type="button"
                              className="db-btn db-btn-secondary"
                              onClick={() =>
                                runAction(() =>
                                  apiRequest(
                                    `/api/admin/operators/${op._id}/verification`,
                                    {
                                      method: "PATCH",
                                      body: {
                                        verificationStatus: "changes_requested",
                                        reason: reasonVal,
                                      },
                                    },
                                  ),
                                )
                              }
                            >
                              Request Changes
                            </button>
                            <button
                              type="button"
                              className="db-btn db-btn-danger"
                              onClick={() =>
                                runAction(() =>
                                  apiRequest(
                                    `/api/admin/operators/${op._id}/verification`,
                                    {
                                      method: "PATCH",
                                      body: {
                                        verificationStatus: "rejected",
                                        reason: reasonVal,
                                      },
                                    },
                                  ),
                                )
                              }
                            >
                              Reject Operator
                            </button>
                            {opUser._id && (
                              <button
                                type="button"
                                className="db-btn db-btn-secondary"
                                onClick={() =>
                                  runAction(() =>
                                    apiRequest(`/api/admin/users/${opUser._id}/status`, {
                                      method: "PATCH",
                                      body: {
                                        accountStatus:
                                          opUser.accountStatus === "suspended"
                                            ? "active"
                                            : "suspended",
                                        reason: reasonVal,
                                      },
                                    }),
                                  )
                                }
                              >
                                {opUser.accountStatus === "suspended"
                                  ? "Restore Account"
                                  : "Suspend Account"}
                              </button>
                            )}
                            <button
                              type="button"
                              className="db-btn db-btn-danger"
                              onClick={() => {
                                if (window.confirm("Delete this operator profile?")) {
                                  runAction(() =>
                                    apiRequest(`/api/admin/operators/${op._id}`, {
                                      method: "DELETE",
                                      body: { reason: reasonVal },
                                    }),
                                  );
                                }
                              }}
                            >
                              Delete Operator
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {adminTab === "equipment" && (
        <section className="db-section">
          <div className="db-section-head">
            <h2>Equipment Moderation &amp; Document Review</h2>
            <div className="adm-filters">
              <input
                type="text"
                className="db-select"
                placeholder="Search ID (EQP/OWN), name, reg no..."
                value={eqSearch}
                onChange={(e) => setEqSearch(e.target.value)}
              />
              <select
                className="db-select"
                value={eqFilter}
                onChange={(e) => setEqFilter(e.target.value)}
              >
                <option value="all">All ({eqStats.total})</option>
                <option value="pending">Pending ({eqStats.pending})</option>
                <option value="approved">Approved ({eqStats.approved})</option>
                <option value="changes_requested">
                  Changes Req ({eqStats.changes_requested})
                </option>
                <option value="rejected">Rejected ({eqStats.rejected})</option>
                <option value="maintenance">
                  Faulty / Maintenance ({eqStats.maintenance})
                </option>
              </select>
            </div>
          </div>

          <div className="adm-summary-pills" style={{ marginBottom: "14px" }}>
            <span className="adm-pill">Total: {eqStats.total}</span>
            <span className="adm-pill adm-pill-ok">Approved: {eqStats.approved}</span>
            <span className="adm-pill adm-pill-warn">Pending: {eqStats.pending}</span>
            <span className="adm-pill">Changes Req: {eqStats.changes_requested}</span>
            <span className="adm-pill adm-pill-bad">Rejected: {eqStats.rejected}</span>
            <span className="adm-pill adm-pill-fault">
              Faulty / Maint: {eqStats.maintenance}
            </span>
          </div>

          {filteredEquipment.length === 0 ? (
            <p className="db-empty">No equipment listings in this filter.</p>
          ) : (
            <div className="db-cards-list">
              {filteredEquipment.map((item) => {
                const isOpen = inspectId === item._id;
                const reasonVal = reasons[item._id] || "";
                return (
                  <article key={item._id} className="db-card">
                    <div className="db-card-top">
                      <div>
                        {(item.equipmentCode || item.owner?.userCode) && (
                          <span className="db-mono">
                            {item.equipmentCode || "—"}
                            {item.owner?.userCode
                              ? ` · Owner: ${item.owner.userCode}`
                              : ""}
                          </span>
                        )}
                        <h3>{item.name}</h3>
                        <p className="db-meta">
                          {CATEGORY_LABELS[item.category]} · {item.location} · Owner:{" "}
                          {item.owner?.name} (KYC: {item.owner?.kycStatus || "—"}) ·{" "}
                          {formatPKR(item.pricePerDay || item.pricePerHour)}
                        </p>
                      </div>
                      <MachineStatusBadges item={item} />
                    </div>

                    <div className="db-card-actions">
                      <button
                        type="button"
                        className="db-btn db-btn-secondary"
                        onClick={() => setInspectId(isOpen ? "" : item._id)}
                      >
                        {isOpen ? "Hide Photos & Docs" : "Inspect Photos, Specs & Docs"}
                      </button>
                    </div>

                    {isOpen && (
                      <div className="adm-inspect-box">
                        <div className="adm-section-label">
                          Machine Specifications &amp; Owner Details
                        </div>
                        <div className="adm-detail-grid">
                          <span>
                            <strong>Equipment / Owner ID:</strong>{" "}
                            {item.equipmentCode || "—"} / {item.owner?.userCode || "—"}
                          </span>
                          <span>
                            <strong>Brand / Model / Year:</strong>{" "}
                            {[item.brand, item.model, item.manufacturingYear]
                              .filter(Boolean)
                              .join(" / ") || "—"}
                          </span>
                          <span>
                            <strong>Power / Capacity:</strong>{" "}
                            {item.horsepower || "—"} / {item.capacity || "—"}
                          </span>
                          <span>
                            <strong>Registration / Serial No:</strong>{" "}
                            {item.registrationOrSerialNumber || "Not provided"}
                          </span>
                          <span>
                            <strong>Rates (Day / Hr / Acre):</strong>{" "}
                            {formatPKR(item.pricePerDay)} /{" "}
                            {formatPKR(item.pricePerHour)} /{" "}
                            {formatPKR(item.pricePerAcre)}
                          </span>
                          <span>
                            <strong>Compatible Crops:</strong>{" "}
                            {(item.compatibleCrops || []).join(", ") || "—"}
                          </span>
                          <span>
                            <strong>Delivery:</strong>{" "}
                            {item.deliveryAvailable
                              ? `Yes (${formatPKR(item.deliveryFee)})`
                              : "At Hub"}
                          </span>
                          <span>
                            <strong>Condition Notes:</strong>{" "}
                            {item.conditionNotes || "—"}
                          </span>
                          <span>
                            <strong>Owner Contact &amp; CNIC:</strong>{" "}
                            {item.owner?.phone || item.owner?.email} (CNIC:{" "}
                            {item.owner?.cnicNumber || "—"})
                          </span>
                        </div>

                        <div className="adm-section-label">
                          Uploaded Machine Photos &amp; Ownership Proof
                        </div>
                        <div className="adm-docs-grid">
                          <DocPreview
                            label="Ownership / Reg Book"
                            url={item.ownershipDocument}
                          />
                          {(item.images || []).map((imgUrl, idx) => (
                            <DocPreview
                              key={idx}
                              label={`Machine Photo #${idx + 1}`}
                              url={imgUrl}
                            />
                          ))}
                        </div>

                        {item.moderationReason && (
                          <p className="db-meta">
                            <strong>Previous Reason:</strong>{" "}
                            {item.moderationReason}
                          </p>
                        )}

                        <div className="adm-decision-bar">
                          <input
                            type="text"
                            placeholder="Enter approval note, rejection reason, or deletion reason..."
                            value={reasonVal}
                            onChange={(e) => setReasonFor(item._id, e.target.value)}
                          />
                          <div className="db-card-actions">
                            <button
                              type="button"
                              className="db-btn db-btn-primary"
                              onClick={() =>
                                runAction(() =>
                                  apiRequest(
                                    `/api/admin/equipment/${item._id}/verification`,
                                    {
                                      method: "PATCH",
                                      body: {
                                        verificationStatus: "approved",
                                        reason: reasonVal,
                                      },
                                    },
                                  ),
                                )
                              }
                            >
                              Approve Listing
                            </button>
                            <button
                              type="button"
                              className="db-btn db-btn-secondary"
                              onClick={() =>
                                runAction(() =>
                                  apiRequest(
                                    `/api/admin/equipment/${item._id}/verification`,
                                    {
                                      method: "PATCH",
                                      body: {
                                        verificationStatus: "changes_requested",
                                        reason: reasonVal,
                                      },
                                    },
                                  ),
                                )
                              }
                            >
                              Request Changes
                            </button>
                            <button
                              type="button"
                              className="db-btn db-btn-danger"
                              onClick={() =>
                                runAction(() =>
                                  apiRequest(
                                    `/api/admin/equipment/${item._id}/verification`,
                                    {
                                      method: "PATCH",
                                      body: {
                                        verificationStatus: "rejected",
                                        reason: reasonVal,
                                      },
                                    },
                                  ),
                                )
                              }
                            >
                              Reject Listing
                            </button>
                            <button
                              type="button"
                              className="db-btn db-btn-secondary"
                              onClick={() =>
                                runAction(() =>
                                  apiRequest(`/api/admin/equipment/${item._id}/status`, {
                                    method: "PATCH",
                                    body: {
                                      status:
                                        item.status === "maintenance"
                                          ? "available"
                                          : "maintenance",
                                      reason: reasonVal,
                                    },
                                  }),
                                )
                              }
                            >
                              {item.status === "maintenance"
                                ? "Mark Working / Available"
                                : "Mark Faulty (Maintenance)"}
                            </button>
                            <button
                              type="button"
                              className="db-btn db-btn-danger"
                              onClick={() => {
                                if (
                                  window.confirm(
                                    `Delete "${item.name}" permanently?`,
                                  )
                                ) {
                                  runAction(() =>
                                    apiRequest(`/api/admin/equipment/${item._id}`, {
                                      method: "DELETE",
                                      body: { reason: reasonVal },
                                    }),
                                  );
                                }
                              }}
                            >
                              Delete Listing
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {adminTab === "bookings" && (
        <section className="db-section">
          <div className="db-section-head">
            <h2>All Platform Bookings — Full Customer, Owner &amp; Payment Details</h2>
            <div className="adm-filters">
              <input
                type="text"
                className="db-select"
                placeholder="Search KM / EQP / FRM / OWN ID, name, phone..."
                value={bkSearch}
                onChange={(e) => setBkSearch(e.target.value)}
              />
              <select
                className="db-select"
                value={bkFilter}
                onChange={(e) => setBkFilter(e.target.value)}
              >
                <option value="all">All Statuses ({bkStats.total})</option>
                <option value="pending">Pending ({bkStats.pending})</option>
                <option value="accepted">Accepted ({bkStats.accepted})</option>
                <option value="in_progress">In Progress ({bkStats.in_progress})</option>
                <option value="completed">Completed ({bkStats.completed})</option>
                <option value="expired">Expired ({bkStats.expired || 0})</option>
                <option value="cancelled">Cancelled ({bkStats.cancelled})</option>
                <option value="rejected">Rejected ({bkStats.rejected})</option>
                <option value="disputed">Disputed ({bkStats.disputed})</option>
              </select>
              <select
                className="db-select"
                value={bkPayFilter}
                onChange={(e) => setBkPayFilter(e.target.value)}
              >
                <option value="all">All Payments</option>
                <option value="unpaid">Unpaid</option>
                <option value="pending">Proof Pending</option>
                <option value="paid">Paid &amp; Verified</option>
              </select>
              <button
                type="button"
                className="db-btn db-btn-primary"
                onClick={handleDownloadCommissionCsv}
              >
                Export CSV (1% Commission)
              </button>
            </div>
          </div>

          <div className="adm-summary-pills" style={{ marginBottom: "16px" }}>
            <span className="adm-pill">Total: {bkStats.total}</span>
            <span className="adm-pill adm-pill-warn">Pending: {bkStats.pending}</span>
            <span className="adm-pill">Accepted: {bkStats.accepted}</span>
            <span className="adm-pill">Active: {bkStats.in_progress}</span>
            <span className="adm-pill adm-pill-ok">Completed: {bkStats.completed}</span>
            <span className="adm-pill">Expired: {bkStats.expired || 0}</span>
            <span className="adm-pill adm-pill-bad">
              Cancelled/Disputed: {bkStats.cancelled + bkStats.rejected + bkStats.disputed}
            </span>
          </div>

          {filteredBookings.length === 0 ? (
            <p className="db-empty">No bookings match this filter.</p>
          ) : (
            <div className="db-cards-list">
              {filteredBookings.map((b) => {
                const isOpen = inspectId === b._id;
                const reasonVal = reasons[b._id] || "";
                const farmerArea = [
                  b.farmer?.address,
                  b.farmer?.tehsil,
                  b.farmer?.district,
                  b.farmer?.province,
                ]
                  .filter(Boolean)
                  .join(", ");
                const ownerArea = [
                  b.owner?.address,
                  b.owner?.tehsil,
                  b.owner?.district,
                  b.owner?.province,
                ]
                  .filter(Boolean)
                  .join(", ");

                return (
                  <article key={b._id} className="db-card">
                    <div className="db-card-top">
                      <div className="db-fleet-title">
                        {b.equipment?.images?.[0] && (
                          <img
                            src={b.equipment.images[0]}
                            alt={b.equipment?.name || "Equipment"}
                            className="eq-fleet-thumb"
                          />
                        )}
                        <div>
                          <span className="db-mono">
                            {b.bookingNumber || b._id.slice(-6)}
                            {b.equipment?.equipmentCode
                              ? ` · ${b.equipment.equipmentCode}`
                              : b.requestedServiceCode
                                ? ` · ${b.requestedServiceCode}`
                                : b.operator?.operatorCode
                                  ? ` · ${b.operator.operatorCode}`
                                  : ""}
                            {b.createdAt ? ` · Booked ${formatDate(b.createdAt)}` : ""}
                          </span>
                          <h3>
                            {b.equipment?.name ||
                              `${CATEGORY_LABELS[b.requestedMachineryType] || b.requestedMachineryType || "Skilled"} Operator Service`}
                          </h3>
                          <p className="db-meta">
                            {formatDate(b.startDate)} &rarr; {formatDate(b.endDate)} (
                            {b.quantity} {b.rentalUnit}) · Work Field:{" "}
                            <strong>{b.fieldLocation}</strong>
                            {b.acres ? ` (${b.acres} acres)` : ""}
                          </p>
                        </div>
                      </div>

                      <div className="db-badges">
                        <span className={`db-status db-status-${b.status}`}>
                          {b.status.replace("_", " ")}
                        </span>
                        <span className="db-pay-badge">
                          Payment: {b.paymentStatus}
                        </span>
                        {b.myReview && (
                          <span className="db-status db-status-approved">
                            ★ {b.myReview.rating}/5
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="db-party-grid">
                      <div className="db-party-box">
                        <div className="db-party-title">
                          <strong>Customer / Farmer</strong>
                          <span className="db-mono">
                            {b.farmer?.userCode || "No ID"}
                          </span>
                        </div>
                        <p>
                          <strong>Name:</strong> {b.farmer?.name || "—"}{" "}
                          {b.farmer?.kycStatus && (
                            <span className={`db-status db-status-${b.farmer.kycStatus}`}>
                              KYC: {b.farmer.kycStatus.replace("_", " ")}
                            </span>
                          )}
                        </p>
                        <p>
                          <strong>Phone:</strong> {b.farmer?.phone || "Not provided"}
                          {b.farmer?.whatsappNumber
                            ? ` · WhatsApp: ${b.farmer.whatsappNumber}`
                            : ""}
                        </p>
                        <p>
                          <strong>Email:</strong> {b.farmer?.email || "—"}
                        </p>
                        <p>
                          <strong>CNIC:</strong> {b.farmer?.cnicNumber || "Not provided"}
                        </p>
                        <p>
                          <strong>Address:</strong> {farmerArea || "Not provided"}
                        </p>
                        <AdminContactLinks
                          phone={b.farmer?.phone}
                          whatsappNumber={b.farmer?.whatsappNumber}
                          labelName={b.farmer?.name}
                          refCode={b.bookingNumber}
                        />
                      </div>

                      {b.bookingType === "operator" ? (
                        <div className="db-party-box">
                          <div className="db-party-title">
                            <strong>Booked Skilled Operator</strong>
                            <span className="db-mono">
                              {b.operator?.operatorCode || "No ID"}
                            </span>
                          </div>
                          <p>
                            <strong>Name:</strong> {b.operator?.user?.name || "—"}
                          </p>
                          <p>
                            <strong>Machinery Service:</strong>{" "}
                            {CATEGORY_LABELS[b.requestedMachineryType] ||
                              b.requestedMachineryType ||
                              "—"}
                            {b.requestedServiceCode ? ` (${b.requestedServiceCode})` : ""}
                          </p>
                          <p>
                            <strong>Phone:</strong> {b.operator?.user?.phone || "Not provided"}
                            {b.operator?.user?.whatsappNumber
                              ? ` · WhatsApp: ${b.operator.user.whatsappNumber}`
                              : ""}
                          </p>
                          <p>
                            <strong>Service Area:</strong> {b.operator?.serviceArea || "—"}
                          </p>
                          <p>
                            <strong>Total Payable:</strong>{" "}
                            <strong>{formatPKR(b.totalPrice)}</strong> (1% Fee:{" "}
                            {formatPKR(
                              b.priceBreakdown?.platformFee ??
                                Math.round((b.totalPrice || 0) * 0.01),
                            )}
                            )
                          </p>
                          <AdminContactLinks
                            phone={b.operator?.user?.phone}
                            whatsappNumber={b.operator?.user?.whatsappNumber}
                            labelName={b.operator?.user?.name}
                            refCode={b.bookingNumber}
                          />
                        </div>
                      ) : (
                        <div className="db-party-box">
                          <div className="db-party-title">
                            <strong>Equipment Owner / Hub</strong>
                            <span className="db-mono">
                              {b.owner?.userCode || "No ID"}
                            </span>
                          </div>
                          <p>
                            <strong>Name:</strong> {b.owner?.name || "—"}
                            {b.owner?.ownerBusinessDetails?.businessName
                              ? ` (${b.owner.ownerBusinessDetails.businessName})`
                              : ""}
                            {b.owner?.kycStatus && (
                              <>
                                {" "}
                                <span className={`db-status db-status-${b.owner.kycStatus}`}>
                                  KYC: {b.owner.kycStatus.replace("_", " ")}
                                </span>
                              </>
                            )}
                          </p>
                          <p>
                            <strong>Phone:</strong> {b.owner?.phone || "Not provided"}
                            {b.owner?.whatsappNumber
                              ? ` · WhatsApp: ${b.owner.whatsappNumber}`
                              : ""}
                          </p>
                          <p>
                            <strong>Email:</strong> {b.owner?.email || "—"}
                          </p>
                          <p>
                            <strong>Address:</strong> {ownerArea || "Not provided"}
                          </p>
                          <p>
                            <strong>Total Payable:</strong>{" "}
                            <strong>{formatPKR(b.totalPrice)}</strong> (1% Fee:{" "}
                            {formatPKR(
                              b.priceBreakdown?.platformFee ??
                                Math.round((b.totalPrice || 0) * 0.01),
                            )}
                            )
                          </p>
                          <AdminContactLinks
                            phone={b.owner?.phone}
                            whatsappNumber={b.owner?.whatsappNumber}
                            labelName={b.owner?.name}
                            refCode={b.bookingNumber}
                          />
                        </div>
                      )}
                    </div>

                    <div className="db-card-actions">
                      <button
                        type="button"
                        className="db-btn db-btn-secondary"
                        onClick={() => setInspectId(isOpen ? "" : b._id)}
                      >
                        {isOpen
                          ? "Hide Full Dossier"
                          : "Inspect Payment Proof, Timeline & Actions"}
                      </button>
                      <button
                        type="button"
                        className="db-btn db-btn-secondary"
                        onClick={() => setInvoiceBooking(b)}
                      >
                        Booking Slip / Invoice
                      </button>
                    </div>

                    {isOpen && (
                      <div className="adm-inspect-box">
                        <div className="adm-section-label">
                          Price Breakdown &amp; Assignment Details
                        </div>
                        <div className="adm-detail-grid">
                          <span>
                            <strong>Booking / Equipment ID:</strong>{" "}
                            {b.bookingNumber || b._id} / {b.equipment?.equipmentCode || "—"}
                          </span>
                          <span>
                            <strong>Machine Reg/Serial:</strong>{" "}
                            {b.equipment?.registrationOrSerialNumber || "—"}
                          </span>
                          <span>
                            <strong>Rental Amount:</strong>{" "}
                            {formatPKR(b.priceBreakdown?.rental)}
                          </span>
                          <span>
                            <strong>Operator Fee:</strong>{" "}
                            {formatPKR(b.priceBreakdown?.operator || 0)}
                          </span>
                          <span>
                            <strong>1% Platform Commission:</strong>{" "}
                            {formatPKR(b.priceBreakdown?.platformFee)}
                          </span>
                          <span>
                            <strong>Total Booking Price:</strong>{" "}
                            <strong>{formatPKR(b.totalPrice)}</strong>
                          </span>
                          <span>
                            <strong>Assigned Operator:</strong>{" "}
                            {b.operator
                              ? `${b.operator.user?.name || "Operator"} (${b.operator.operatorCode || "—"}) · ${b.operator.user?.phone || "No phone"}`
                              : b.operatorIncluded
                                ? "Included with Machine Owner"
                                : "None assigned"}
                          </span>
                          <span>
                            <strong>Farmer Review:</strong>{" "}
                            {b.myReview
                              ? `★ ${b.myReview.rating}/5 — "${b.myReview.comment || "No comment"}"`
                              : "Not submitted yet"}
                          </span>
                        </div>

                        {b.latestPayment && (
                          <>
                            <div className="adm-section-label">
                              Submitted Payment Proof
                            </div>
                            <div className="adm-detail-grid">
                              <span>
                                <strong>Method:</strong>{" "}
                                {String(b.latestPayment.method || "").toUpperCase()}
                              </span>
                              <span>
                                <strong>Transaction ID (TID):</strong>{" "}
                                {b.latestPayment.transactionId || "—"}
                              </span>
                              <span>
                                <strong>Sender Account / Phone:</strong>{" "}
                                {[
                                  b.latestPayment.senderAccountTitle,
                                  b.latestPayment.senderPhoneOrAccount,
                                ]
                                  .filter(Boolean)
                                  .join(" · ") || "—"}
                              </span>
                              <span>
                                <strong>Verification Status:</strong>{" "}
                                {b.latestPayment.status} (
                                {b.latestPayment.verificationNote || "—"})
                              </span>
                            </div>
                            {b.latestPayment.proofImage && (
                              <div className="adm-docs-grid">
                                <DocPreview
                                  label="Payment Receipt"
                                  url={b.latestPayment.proofImage}
                                />
                              </div>
                            )}
                          </>
                        )}

                        <div className="adm-section-label">
                          Booking Status Timeline
                        </div>
                        <ul className="db-log-list">
                          {(b.statusHistory || []).map((entry, idx) => (
                            <li key={idx}>
                              <strong>{String(entry.status || "").replace("_", " ")}</strong> —{" "}
                              {entry.reason || "Updated"} ({formatDate(entry.changedAt)})
                            </li>
                          ))}
                        </ul>

                        {(b.beforePhotos?.length > 0 || b.afterPhotos?.length > 0) && (
                          <>
                            <div className="adm-section-label">
                              Condition Evidence Photos
                            </div>
                            <div className="adm-docs-grid">
                              {(b.beforePhotos || []).map((url, idx) => (
                                <DocPreview key={`b-${idx}`} label={`Before #${idx + 1}`} url={url} />
                              ))}
                              {(b.afterPhotos || []).map((url, idx) => (
                                <DocPreview key={`a-${idx}`} label={`After #${idx + 1}`} url={url} />
                              ))}
                            </div>
                          </>
                        )}

                        {["pending", "accepted", "in_progress"].includes(b.status) && (
                          <div className="adm-decision-bar">
                            <input
                              type="text"
                              placeholder="Write admin note / reason for booking override..."
                              value={reasonVal}
                              onChange={(e) => setReasonFor(b._id, e.target.value)}
                            />
                            <div className="db-card-actions">
                              {b.status === "pending" && (
                                <button
                                  type="button"
                                  className="db-btn db-btn-primary"
                                  onClick={() =>
                                    runAction(() =>
                                      apiRequest(`/api/booking/${b._id}/status`, {
                                        method: "PATCH",
                                        body: {
                                          status: "accepted",
                                          reason: reasonVal || "Approved by Admin",
                                        },
                                      }),
                                    )
                                  }
                                >
                                  Admin Accept
                                </button>
                              )}
                              {b.status === "in_progress" && (
                                <button
                                  type="button"
                                  className="db-btn db-btn-primary"
                                  onClick={() =>
                                    runAction(() =>
                                      apiRequest(`/api/booking/${b._id}/status`, {
                                        method: "PATCH",
                                        body: {
                                          status: "completed",
                                          reason: reasonVal || "Marked completed by Admin",
                                        },
                                      }),
                                    )
                                  }
                                >
                                  Mark Completed
                                </button>
                              )}
                              {["pending", "accepted"].includes(b.status) && (
                                <button
                                  type="button"
                                  className="db-btn db-btn-danger"
                                  onClick={() =>
                                    runAction(() =>
                                      apiRequest(`/api/booking/${b._id}/status`, {
                                        method: "PATCH",
                                        body: {
                                          status: "cancelled",
                                          reason: reasonVal || "Cancelled by Admin",
                                        },
                                      }),
                                    )
                                  }
                                >
                                  Cancel Booking
                                </button>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {adminTab === "disputes" && (
        <section className="db-section">
          <h2>Disputes ({disputes.length})</h2>
          {disputes.length === 0 ? (
            <p className="db-empty">No disputes reported.</p>
          ) : (
            <div className="db-cards-list">
              {disputes.map((d) => {
                const reasonVal = reasons[d._id] || "";
                return (
                  <article key={d._id} className="db-card">
                    <div className="db-card-top">
                      <div>
                        <span className="db-mono">
                          Booking: {d.booking?.bookingNumber || "—"}
                        </span>
                        <h3>{d.reason}</h3>
                        <p className="db-meta">
                          Raised by: {d.raisedBy?.name} ({d.raisedBy?.userCode || d.raisedBy?.role} ·{" "}
                          {d.raisedBy?.phone || d.raisedBy?.email}) ·{" "}
                          {d.booking?.fieldLocation || ""}
                        </p>
                        <p className="db-meta" style={{ marginTop: "4px" }}>
                          {d.description}
                        </p>
                      </div>
                      <span className={`db-status db-status-${d.status}`}>
                        {d.status}
                      </span>
                    </div>

                    {d.evidenceImages?.length > 0 && (
                      <div className="adm-docs-grid" style={{ marginTop: "10px" }}>
                        {d.evidenceImages.map((url, idx) => (
                          <DocPreview
                            key={idx}
                            label={`Evidence #${idx + 1}`}
                            url={url}
                          />
                        ))}
                      </div>
                    )}

                    {d.resolution && (
                      <p className="db-meta" style={{ marginTop: "8px" }}>
                        <strong>Resolution:</strong> {d.resolution}
                      </p>
                    )}

                    {["open", "under_review"].includes(d.status) && (
                      <div className="adm-decision-bar" style={{ marginTop: "12px" }}>
                        <input
                          type="text"
                          placeholder="Write dispute resolution reason / decision..."
                          value={reasonVal}
                          onChange={(e) => setReasonFor(d._id, e.target.value)}
                        />
                        <div className="db-card-actions">
                          <button
                            type="button"
                            className="db-btn db-btn-primary"
                            onClick={() =>
                              runAction(() =>
                                apiRequest(`/api/admin/disputes/${d._id}/resolve`, {
                                  method: "PATCH",
                                  body: { status: "resolved", resolution: reasonVal },
                                }),
                              )
                            }
                          >
                            Mark Resolved
                          </button>
                          <button
                            type="button"
                            className="db-btn db-btn-danger"
                            onClick={() =>
                              runAction(() =>
                                apiRequest(`/api/admin/disputes/${d._id}/resolve`, {
                                  method: "PATCH",
                                  body: { status: "rejected", resolution: reasonVal },
                                }),
                              )
                            }
                          >
                            Dismiss Dispute
                          </button>
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {adminTab === "logs" && (
        <section className="db-section">
          <h2>Admin Audit Logs</h2>
          {logs.length === 0 ? (
            <p className="db-empty">No audit logs recorded yet.</p>
          ) : (
            <ul className="db-log-list">
              {logs.map((log) => (
                <li key={log._id}>
                  <strong>{log.action}</strong>{" "}
                  ({log.severity ? `${log.severity.toUpperCase()} · ` : ""}{log.targetType}) — {log.details} ·{" "}
                  <span>
                    by{" "}
                    {log.performedBy?.name ||
                      (log.targetType === "Security"
                        ? log.ipAddress || "External IP"
                        : "Admin")}{" "}
                    on {formatDate(log.createdAt)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
      {invoiceBooking && (
        <BookingInvoiceModal
          booking={invoiceBooking}
          onClose={() => setInvoiceBooking(null)}
        />
      )}
    </div>
  );
}
