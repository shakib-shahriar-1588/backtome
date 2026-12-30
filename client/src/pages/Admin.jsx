import { useEffect, useState } from "react";
import { api } from "../api.js";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

const RANGES = [
  { id: "today", label: "Today" },
  { id: "7d", label: "7 days" },
  { id: "30d", label: "Last month" },
  { id: "all", label: "All" },
];

function formatBytes(n) {
  if (!n) return "0 B";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

function DonutChart({ segments, total }) {
  const size = 190;
  const stroke = 26;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;

  let offset = 0;
  const safeTotal = total || 1;

  return (
    <div className="donut-wrap">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="donut-svg">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--surface-3)"
          strokeWidth={stroke}
        />
        {segments.map((seg, i) => {
          const fraction = seg.value / safeTotal;
          const dash = fraction * circumference;
          const gap = circumference - dash;
          const el = (
            <circle
              key={i}
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={seg.color}
              strokeWidth={stroke}
              strokeDasharray={`${dash} ${gap}`}
              strokeDashoffset={-offset}
              strokeLinecap="butt"
              transform={`rotate(-90 ${size / 2} ${size / 2})`}
              style={{ transition: "stroke-dasharray 0.5s ease" }}
            />
          );
          offset += dash;
          return el;
        })}
      </svg>
      <div className="donut-center">
        <strong>{total}</strong>
        <span>Total</span>
      </div>
    </div>
  );
}

function EmptyState({ title, subtitle }) {
  return (
    <div
      className="card card-pad"
      style={{
        textAlign: "center",
        padding: "48px 24px",
        display: "grid",
        gap: 8,
        placeItems: "center",
      }}
    >
      <div
        style={{
          width: 48,
          height: 48,
          borderRadius: 14,
          background: "var(--surface-2)",
          border: "1px solid var(--border)",
          display: "grid",
          placeItems: "center",
          fontSize: "1.3rem",
          marginBottom: 4,
        }}
      >
        ∅
      </div>
      <h3 style={{ margin: 0, fontSize: "1.1rem" }}>{title}</h3>
      <p className="item-meta" style={{ margin: 0, maxWidth: 420 }}>
        {subtitle}
      </p>
    </div>
  );
}

export default function Admin({ user }) {
  const [tab, setTab] = useState("overview");
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [items, setItems] = useState([]);
  const [reports, setReports] = useState([]);
  const [claims, setClaims] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [archives, setArchives] = useState([]);
  const [archiveStats, setArchiveStats] = useState({ totalOriginal: 0, totalCompressed: 0 });
  const [archiveRange, setArchiveRange] = useState("all");
  const [expanded, setExpanded] = useState(null);
  const [annForm, setAnnForm] = useState({ title: "", body: "" });
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const fail = (err) => setError(err.message || "Request failed");
  const clearMsgs = () => {
    setError("");
    setMessage("");
  };

  const loadStats = () =>
    api("/admin/stats")
      .then(setStats)
      .catch(fail)
      .finally(() => setLoading(false));
  const loadUsers = () =>
    api("/admin/users")
      .then((res) => setUsers(res || []))
      .catch(fail)
      .finally(() => setLoading(false));
  const loadItems = () =>
    api("/admin/items")
      .then((res) => setItems(res || []))
      .catch(fail)
      .finally(() => setLoading(false));
  const loadReports = () =>
    api("/admin/reports")
      .then((res) => setReports(res || []))
      .catch(fail)
      .finally(() => setLoading(false));
  const loadClaims = () =>
    api("/admin/claims")
      .then((res) => setClaims(res || []))
      .catch(fail)
      .finally(() => setLoading(false));
  const loadAnnouncements = () =>
    api("/admin/announcements")
      .then((res) => setAnnouncements(res || []))
      .catch(fail)
      .finally(() => setLoading(false));
  const loadArchive = (r = archiveRange) =>
    api(`/admin/archive?range=${r}`)
      .then((d) => {
        setArchives(d.list || []);
        setArchiveStats(d.stats || { totalOriginal: 0, totalCompressed: 0 });
      })
      .catch(fail)
      .finally(() => setLoading(false));

  useEffect(() => {
    clearMsgs();
    setLoading(true);
    if (tab === "overview") loadStats();
    else if (tab === "users") loadUsers();
    else if (tab === "items") loadItems();
    else if (tab === "reports") loadReports();
    else if (tab === "claims") loadClaims();
    else if (tab === "announcements") loadAnnouncements();
    else if (tab === "archive") loadArchive(archiveRange);
  }, [tab]);

  useEffect(() => {
    if (tab === "archive") {
      setLoading(true);
      loadArchive(archiveRange);
    }
  }, [archiveRange]);

  async function downloadCsv(path, filename) {
    clearMsgs();
    try {
      const res = await fetch(`${API_URL}/api${path}`, {
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
      });
      if (!res.ok) throw new Error("Download failed");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
      setMessage(`Downloaded ${filename}`);
    } catch (err) {
      setError(err.message);
    }
  }

  async function viewArchive(id) {
    clearMsgs();
    try {
      const data = await api(`/admin/archive/${id}`);
      setExpanded(data);
    } catch (err) {
      fail(err);
    }
  }

  async function patchUser(id, body) {
    clearMsgs();
    try {
      await api(`/admin/users/${id}`, "PATCH", body);
      setMessage("User updated");
      loadUsers();
    } catch (err) {
      fail(err);
    }
  }

  async function deleteUser(id) {
    if (!confirm("Delete this user and all their data?")) return;
    clearMsgs();
    try {
      await api(`/admin/users/${id}`, "DELETE");
      setMessage("User deleted");
      loadUsers();
    } catch (err) {
      fail(err);
    }
  }

  async function patchItem(id, body) {
    clearMsgs();
    try {
      await api(`/admin/items/${id}`, "PATCH", body);
      setMessage("Item updated");
      loadItems();
    } catch (err) {
      fail(err);
    }
  }

  async function deleteItem(id) {
    if (!confirm("Delete this item and its claims?")) return;
    clearMsgs();
    try {
      await api(`/admin/items/${id}`, "DELETE");
      setMessage("Item deleted");
      loadItems();
    } catch (err) {
      fail(err);
    }
  }

  async function patchReport(id, status) {
    clearMsgs();
    try {
      await api(`/admin/reports/${id}`, "PATCH", { status });
      setMessage(`Report marked ${status}`);
      loadReports();
    } catch (err) {
      fail(err);
    }
  }

  async function addAnnouncement(e) {
    e.preventDefault();
    clearMsgs();
    try {
      await api("/admin/announcements", "POST", annForm);
      setAnnForm({ title: "", body: "" });
      setMessage("Announcement published");
      loadAnnouncements();
    } catch (err) {
      fail(err);
    }
  }

  async function deleteAnnouncement(id) {
    clearMsgs();
    try {
      await api(`/admin/announcements/${id}`, "DELETE");
      setMessage("Announcement deleted");
      loadAnnouncements();
    } catch (err) {
      fail(err);
    }
  }

  const tabs = [
    { id: "overview", label: "Overview" },
    { id: "users", label: "Users" },
    { id: "items", label: "Items" },
    { id: "reports", label: "Reports" },
    { id: "claims", label: "Claims" },
    { id: "archive", label: "Delivered / Archive" },
    { id: "announcements", label: "Announcements" },
  ];

  const savedPct =
    archiveStats.totalOriginal > 0
      ? Math.round((1 - archiveStats.totalCompressed / archiveStats.totalOriginal) * 100)
      : 0;

  const donutSegments = stats
    ? [
        { label: "Lost (active)", value: stats.lost || 0, color: "#f45d9d" },
        { label: "Found (active)", value: stats.found || 0, color: "#7279ff" },
        { label: "Reserved", value: stats.reserved || 0, color: "#fbbf24" },
        { label: "Delivered / Archive", value: stats.archived || 0, color: "#cbf729" },
      ]
    : [];
  const donutTotal = donutSegments.reduce((s, x) => s + x.value, 0);

  const maxDaily = stats?.daily?.length
    ? Math.max(1, ...stats.daily.map((d) => d.count))
    : 1;

  const maxCat = stats?.categories?.length
    ? Math.max(1, ...stats.categories.map((c) => c.count))
    : 1;

  return (
    <div className="page">
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-end",
          gap: 12,
          flexWrap: "wrap",
          marginBottom: 16,
        }}
      >
        <div>
          <h1 style={{ margin: "0 0 4px", fontSize: "clamp(1.6rem, 3vw, 2.2rem)" }}>
            Admin dashboard
          </h1>
          <p className="item-meta" style={{ margin: 0 }}>
            Signed in as <strong>{user.name}</strong> ({user.email})
          </p>
        </div>
      </div>

      <div className="admin-tabs-scroll">
        <div className="segmented-pills" style={{ flexWrap: "nowrap" }}>
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              className={tab === t.id ? "active" : ""}
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {message && <div className="notice notice-ok">{message}</div>}
      {error && <div className="notice notice-warn">{error}</div>}

      {/* ================= OVERVIEW ================= */}
      {tab === "overview" && (
        loading || !stats ? (
          <div className="card card-pad">Loading dashboard...</div>
        ) : (
          <>
            <div className="admin-kpi-grid">
              <div className="kpi kpi-brand">
                <span className="kpi-label">Registered users</span>
                <strong>{stats.users}</strong>
                <small className="item-meta">{stats.activeUsers} active</small>
              </div>
              <div className="kpi kpi-lost">
                <span className="kpi-label">Lost reports</span>
                <strong>{stats.lost}</strong>
                <small className="item-meta">Active listings</small>
              </div>
              <div className="kpi kpi-found">
                <span className="kpi-label">Found reports</span>
                <strong>{stats.found}</strong>
                <small className="item-meta">Active listings</small>
              </div>
              <div className="kpi kpi-ok">
                <span className="kpi-label">Recovered / Delivered</span>
                <strong>{stats.archived}</strong>
                <small className="item-meta">{stats.returned} returned total</small>
              </div>
            </div>

            <div className="admin-mini-grid">
              <div className="card card-pad admin-mini">
                <strong>{stats.items}</strong>
                <span className="item-meta">Total active reports</span>
              </div>
              <div className="card card-pad admin-mini">
                <strong>{stats.reserved}</strong>
                <span className="item-meta">Reserved for handover</span>
              </div>
              <div className="card card-pad admin-mini">
                <strong>{stats.openReports}</strong>
                <span className="item-meta">Open user reports</span>
              </div>
              <div className="card card-pad admin-mini">
                <strong>{stats.pendingClaims}</strong>
                <span className="item-meta">Pending claims</span>
              </div>
            </div>

            <div className="charts-grid">
              <div className="card card-pad chart-card">
                <div className="chart-head">
                  <h3>Item status distribution</h3>
                  <span className="item-meta">Live overview</span>
                </div>
                <div className="donut-layout">
                  <DonutChart segments={donutSegments} total={donutTotal} />
                  <div className="donut-legend">
                    {donutSegments.map((s) => (
                      <div key={s.label} className="legend-row">
                        <span className="legend-dot" style={{ background: s.color }} />
                        <span className="legend-label">{s.label}</span>
                        <strong>{s.value}</strong>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="card card-pad chart-card">
                <div className="chart-head">
                  <h3>Reports · Last 7 days</h3>
                  <span className="item-meta">Daily volume</span>
                </div>
                <div className="bars-chart">
                  {stats.daily?.map((d) => {
                    const pct = Math.round((d.count / maxDaily) * 100);
                    return (
                      <div className="bar-col" key={d.date}>
                        <span className="bar-val">{d.count}</span>
                        <div className="bar-track">
                          <div
                            className="bar-fill"
                            style={{ height: `${Math.max(6, pct)}%` }}
                          />
                        </div>
                        <span className="bar-label">{d.label}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="card card-pad chart-card" style={{ gridColumn: "1 / -1" }}>
                <div className="chart-head">
                  <h3>Reports by category</h3>
                  <span className="item-meta">Active listings</span>
                </div>
                {stats.categories?.length ? (
                  <div className="hbar-list">
                    {stats.categories.map((c) => {
                      const pct = Math.round((c.count / maxCat) * 100);
                      const share =
                        stats.items > 0 ? Math.round((c.count / stats.items) * 100) : 0;
                      return (
                        <div key={c.name} className="hbar-row">
                          <div className="hbar-top">
                            <strong>{c.name}</strong>
                            <span className="item-meta">
                              {c.count} ({share}%)
                            </span>
                          </div>
                          <div className="hbar-track">
                            <div className="hbar-fill" style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="item-meta">No active items yet.</p>
                )}
              </div>
            </div>

            <div className="card card-pad" style={{ marginTop: 18 }}>
              <h3 style={{ marginBottom: 8 }}>Downloadable recovery reports</h3>
              <p className="item-meta" style={{ marginTop: 0, marginBottom: 14 }}>
                Export platform data as CSV. Delivered items are compressed in the archive.
              </p>
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="btn btn-lime"
                  onClick={() => downloadCsv("/admin/export/items.csv", "backtome-items.csv")}
                >
                  Download active items CSV
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() =>
                    downloadCsv("/admin/export/recovery.csv", "backtome-recovery.csv")
                  }
                >
                  Download recovery CSV
                </button>
              </div>
            </div>
          </>
        )
      )}

      {/* ================= USERS ================= */}
      {tab === "users" && (
        loading ? (
          <div className="card card-pad">Loading users...</div>
        ) : users.length === 0 ? (
          <EmptyState
            title="No users found"
            subtitle="Registered users will appear here so you can manage roles, deactivate accounts, or remove spam accounts."
          />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Joined</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u._id}>
                    <td>
                      <strong>{u.name}</strong>
                      {u.phone ? <div className="item-meta">{u.phone}</div> : null}
                    </td>
                    <td>{u.email}</td>
                    <td>
                      <span className={`badge ${u.role === "admin" ? "badge-brand" : ""}`}>
                        {u.role}
                      </span>
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          u.active === false ? "badge-lost" : "badge-returned"
                        }`}
                      >
                        {u.active === false ? "Deactivated" : "Active"}
                      </span>
                    </td>
                    <td>{new Date(u.createdAt).toLocaleDateString()}</td>
                    <td>
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => patchUser(u._id, { active: u.active === false })}
                        >
                          {u.active === false ? "Activate" : "Deactivate"}
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() =>
                            patchUser(u._id, {
                              role: u.role === "admin" ? "user" : "admin",
                            })
                          }
                        >
                          {u.role === "admin" ? "Make user" : "Make admin"}
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => deleteUser(u._id)}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}

      {/* ================= ITEMS ================= */}
      {tab === "items" && (
        loading ? (
          <div className="card card-pad">Loading items...</div>
        ) : items.length === 0 ? (
          <EmptyState
            title="No active items reported yet"
            subtitle="Lost and found reports currently open on the platform will appear here. Delivered items move to Delivered / Archive."
          />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Type</th>
                  <th>Status</th>
                  <th>Owner</th>
                  <th>Location</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((i) => (
                  <tr key={i._id}>
                    <td>
                      <strong>{i.title}</strong>
                      <div className="item-meta">{i.category || "Other"}</div>
                    </td>
                    <td>
                      <span className={`badge ${i.type === "lost" ? "badge-lost" : "badge-found"}`}>
                        {i.type}
                      </span>
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          i.status === "returned"
                            ? "badge-returned"
                            : i.status === "reserved"
                              ? "badge-brand"
                              : ""
                        }`}
                      >
                        {i.status}
                      </span>
                    </td>
                    <td>
                      {i.owner?.name || "User"}
                      <div className="item-meta">{i.owner?.email || ""}</div>
                    </td>
                    <td>
                      {i.location}
                      {i.district ? `, ${i.district}` : ""}
                    </td>
                    <td>
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() =>
                            patchItem(i._id, {
                              status: i.status === "returned" ? "open" : "returned",
                            })
                          }
                        >
                          {i.status === "returned" ? "Reopen" : "Mark returned"}
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => deleteItem(i._id)}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}

      {/* ================= REPORTS ================= */}
      {tab === "reports" && (
        loading ? (
          <div className="card card-pad">Loading reports...</div>
        ) : reports.length === 0 ? (
          <EmptyState
            title="No user reports yet"
            subtitle="Nothing has been flagged for fake posts, spam, or scam attempts. Reported posts and users will show up here for moderation."
          />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Reporter</th>
                  <th>Reported user</th>
                  <th>Item</th>
                  <th>Reason</th>
                  <th>Details</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {reports.map((r) => (
                  <tr key={r._id}>
                    <td>
                      {r.reporter?.name || "User"}
                      <div className="item-meta">{r.reporter?.email || ""}</div>
                    </td>
                    <td>
                      {r.reportedUser?.name || "-"}
                      <div className="item-meta">{r.reportedUser?.email || ""}</div>
                    </td>
                    <td>{r.item?.title || "-"}</td>
                    <td>{r.reason}</td>
                    <td>{r.details || "-"}</td>
                    <td>
                      <span
                        className={`badge ${
                          r.status === "open"
                            ? "badge-lost"
                            : r.status === "resolved"
                              ? "badge-returned"
                              : ""
                        }`}
                      >
                        {r.status}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => patchReport(r._id, "resolved")}
                        >
                          Resolve
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => patchReport(r._id, "dismissed")}
                        >
                          Dismiss
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}

      {/* ================= CLAIMS ================= */}
      {tab === "claims" && (
        loading ? (
          <div className="card card-pad">Loading claims...</div>
        ) : claims.length === 0 ? (
          <EmptyState
            title="No claims or finder submissions yet"
            subtitle="When someone clicks 'This is mine' or 'I found it' and answers security questions, their verification details will appear here."
          />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Reporter</th>
                  <th>Claimant</th>
                  <th>Verification</th>
                  <th>Status</th>
                  <th>Characteristics</th>
                  <th>Note</th>
                </tr>
              </thead>
              <tbody>
                {claims.map((c) => (
                  <tr key={c._id}>
                    <td>
                      <strong>{c.item?.title || "-"}</strong>
                      <div className="item-meta">
                        {c.item?.type} · {c.item?.status}
                      </div>
                    </td>
                    <td>
                      {c.item?.owner?.name || "-"}
                      <div className="item-meta">{c.item?.owner?.email || ""}</div>
                    </td>
                    <td>
                      {c.claimant?.name || "-"}
                      <div className="item-meta">{c.claimant?.email || ""}</div>
                    </td>
                    <td>
                      {c.autoMatchTotal > 0 ? (
                        <span
                          className={`badge ${
                            c.autoMatchCount === c.autoMatchTotal
                              ? "badge-returned"
                              : "badge-match"
                          }`}
                        >
                          {c.autoMatchCount}/{c.autoMatchTotal} secret matched
                        </span>
                      ) : (
                        <span className="item-meta">No secret Qs</span>
                      )}
                      {c.reportedScam && (
                        <div style={{ marginTop: 4 }}>
                          <span className="badge badge-lost">Scam reported</span>
                        </div>
                      )}
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          c.status === "approved"
                            ? "badge-returned"
                            : c.status === "rejected"
                              ? "badge-lost"
                              : "badge-brand"
                        }`}
                      >
                        {c.status}
                      </span>
                    </td>
                    <td>{c.characteristics}</td>
                    <td>{c.reviewNote || "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}

      {/* ================= DELIVERED / ARCHIVE ================= */}
      {tab === "archive" && (
        <>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 12,
              marginBottom: 14,
            }}
          >
            <div className="segmented-pills">
              {RANGES.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  className={archiveRange === r.id ? "active" : ""}
                  onClick={() => setArchiveRange(r.id)}
                >
                  {r.label}
                </button>
              ))}
            </div>
            <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
              <span className="item-meta">
                Compressed: <strong>{formatBytes(archiveStats.totalCompressed)}</strong> (saved ~
                {savedPct}% from {formatBytes(archiveStats.totalOriginal)})
              </span>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() =>
                  downloadCsv(
                    `/admin/export/recovery.csv?range=${archiveRange}`,
                    "backtome-recovery.csv"
                  )
                }
              >
                Download CSV
              </button>
            </div>
          </div>

          {loading ? (
            <div className="card card-pad">Loading archive...</div>
          ) : archives.length === 0 ? (
            <EmptyState
              title="No delivered items in this range"
              subtitle="Completed handovers are removed from public listing, compressed with gzip, and saved here."
            />
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Item</th>
                    <th>Type</th>
                    <th>Owner</th>
                    <th>Finder / Claimant</th>
                    <th>Claim Code</th>
                    <th>Delivered</th>
                    <th>Size</th>
                    <th>Details</th>
                  </tr>
                </thead>
                <tbody>
                  {archives.map((a) => {
                    const saved =
                      a.originalSize > 0
                        ? Math.round((1 - a.compressedSize / a.originalSize) * 100)
                        : 0;
                    return (
                      <tr key={a._id}>
                        <td>
                          <strong>{a.itemTitle}</strong>
                          <div className="item-meta">
                            {a.category} · {a.upazila || a.location}
                            {a.district ? `, ${a.district}` : ""}
                          </div>
                        </td>
                        <td>
                          <span
                            className={`badge ${
                              a.type === "lost" ? "badge-lost" : "badge-found"
                            }`}
                          >
                            {a.type}
                          </span>
                        </td>
                        <td>
                          {a.ownerName}
                          <div className="item-meta">{a.ownerEmail}</div>
                        </td>
                        <td>
                          {a.finderName}
                          <div className="item-meta">{a.finderEmail}</div>
                        </td>
                        <td>{a.claimCode || "—"}</td>
                        <td>{new Date(a.deliveredAt).toLocaleString()}</td>
                        <td>
                          <div>{formatBytes(a.compressedSize)}</div>
                          <div className="item-meta">
                            saved {saved}% ({formatBytes(a.originalSize)})
                          </div>
                        </td>
                        <td>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => viewArchive(a._id)}
                          >
                            View snapshot
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {expanded && (
            <div className="card card-pad" style={{ marginTop: 16 }}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 10,
                }}
              >
                <h3 style={{ margin: 0 }}>
                  Decompressed snapshot: {expanded.archive.itemTitle}
                </h3>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setExpanded(null)}
                >
                  Close
                </button>
              </div>
              <p className="item-meta">
                Original: {formatBytes(expanded.archive.originalSize)} → Compressed:{" "}
                {formatBytes(expanded.archive.compressedSize)} (saved {expanded.savings}%)
              </p>
              <pre
                style={{
                  whiteSpace: "pre-wrap",
                  background: "var(--surface-2)",
                  padding: 14,
                  borderRadius: 10,
                  fontSize: ".82rem",
                  overflowX: "auto",
                }}
              >
                {JSON.stringify(expanded.snapshot, null, 2)}
              </pre>
            </div>
          )}
        </>
      )}

      {/* ================= ANNOUNCEMENTS ================= */}
      {tab === "announcements" && (
        <div className="settings-grid">
          <section className="card card-pad">
            <h3 style={{ marginBottom: 12 }}>New announcement</h3>
            <form className="form-grid" onSubmit={addAnnouncement}>
              <div className="field">
                <label>Title</label>
                <input
                  className="input"
                  placeholder="e.g. Safe handover reminder"
                  value={annForm.title}
                  onChange={(e) => setAnnForm({ ...annForm, title: e.target.value })}
                  required
                />
              </div>
              <div className="field">
                <label>Message shown on Home page</label>
                <textarea
                  className="textarea"
                  placeholder="Write a short notice for users..."
                  value={annForm.body}
                  onChange={(e) => setAnnForm({ ...annForm, body: e.target.value })}
                  required
                />
              </div>
              <button className="btn btn-lime">Publish announcement</button>
            </form>
          </section>

          <section style={{ display: "grid", gap: 12, alignContent: "start" }}>
            <h3 style={{ margin: 0 }}>Published ({announcements.length})</h3>
            {announcements.length === 0 ? (
              <EmptyState
                title="No announcements published"
                subtitle="Publish a notice on the left and it will appear at the top of the Home page."
              />
            ) : (
              announcements.map((a) => (
                <div key={a._id} className="card card-pad">
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: 10,
                    }}
                  >
                    <strong>{a.title}</strong>
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      onClick={() => deleteAnnouncement(a._id)}
                    >
                      Delete
                    </button>
                  </div>
                  <p style={{ margin: "8px 0", fontSize: ".9rem" }}>{a.body}</p>
                  <span className="item-meta">
                    {new Date(a.createdAt).toLocaleString()}
                  </span>
                </div>
              ))
            )}
          </section>
        </div>
      )}
    </div>
  );
}