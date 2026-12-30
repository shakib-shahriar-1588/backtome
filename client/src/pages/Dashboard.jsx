import { useCallback, useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { api } from "../api.js";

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

export default function Dashboard({ user, items }) {
  const location = useLocation();
  const [successMsg, setSuccessMsg] = useState(location.state?.success || "");
  const [tab, setTab] = useState("active"); // active | delivered
  const [alerts, setAlerts] = useState([]);
  const [convs, setConvs] = useState([]);
  const [range, setRange] = useState("7d");
  const [delivered, setDelivered] = useState(null);
  const [stats, setStats] = useState({ totalOriginal: 0, totalCompressed: 0 });

  useEffect(() => {
    if (location.state?.success) {
      setSuccessMsg(location.state.success);
      const t = setTimeout(() => setSuccessMsg(""), 6000);
      return () => clearTimeout(t);
    }
  }, [location.state]);

  useEffect(() => {
    api("/notifications")
      .then((d) => setAlerts(d.notifications || []))
      .catch(() => {});
    api("/messages/conversations").then(setConvs).catch(() => {});
  }, []);

  const loadDelivered = useCallback(() => {
    api(`/archive/mine?range=${range}`)
      .then((d) => {
        setDelivered(d.list || []);
        setStats(d.stats || { totalOriginal: 0, totalCompressed: 0 });
      })
      .catch(() => setDelivered([]));
  }, [range]);

  useEffect(() => {
    if (tab === "delivered") loadDelivered();
  }, [tab, loadDelivered]);

  const mine = items.filter((i) => i.mine);
  const active = mine.filter((i) => i.status !== "returned" && !i.archived);
  const lost = mine.filter((i) => i.type === "lost").length;
  const found = mine.filter((i) => i.type === "found").length;
  const recovered = mine.filter((i) => i.status === "returned").length;

  const savedPct =
    stats.totalOriginal > 0
      ? Math.round((1 - stats.totalCompressed / stats.totalOriginal) * 100)
      : 0;

  return (
    <div className="page">
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 12,
          marginBottom: 18,
        }}
      >
        <div>
          <h1 style={{ fontSize: "clamp(1.5rem, 2.5vw, 2rem)", margin: "0 0 4px" }}>
            Hi {user.name.split(" ")[0]}, lost something?
          </h1>
          <p className="item-meta">Your reports, delivered products, claims, and messages.</p>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <Link className="btn btn-lime" to="/post?type=lost">
            + Report lost
          </Link>
          <Link className="btn btn-secondary" to="/post?type=found">
            + Report found
          </Link>
        </div>
      </div>

      {successMsg && <div className="notice notice-ok">{successMsg}</div>}

      <div className="kpi-strip">
        <div className="kpi">
          <strong>{lost}</strong>
          <span>Lost reported</span>
        </div>
        <div className="kpi">
          <strong>{found}</strong>
          <span>Found reported</span>
        </div>
        <div className="kpi">
          <strong>{recovered}</strong>
          <span>Recovered</span>
        </div>
        <div className="kpi">
          <strong>{active.length}</strong>
          <span>Active reports</span>
        </div>
      </div>

      <div className="segmented-pills" style={{ marginBottom: 18 }}>
        <button
          type="button"
          className={tab === "active" ? "active" : ""}
          onClick={() => setTab("active")}
        >
          Active reports ({active.length})
        </button>
        <button
          type="button"
          className={tab === "delivered" ? "active" : ""}
          onClick={() => setTab("delivered")}
        >
          Delivered products
        </button>
      </div>

      {tab === "active" && (
        <div className="dash-grid">
          <div>
            <h3 style={{ marginBottom: 10 }}>My active reports</h3>
            {!active.length && (
              <div className="card card-pad">
                <p className="item-meta">
                  No active reports. Start by reporting a lost or found item.
                </p>
              </div>
            )}
            {active.map((i) => (
              <Link key={i._id} to={`/items/${i._id}`} className="activity-row">
                <div>
                  <span className={`badge ${i.type === "lost" ? "badge-lost" : "badge-found"}`}>
                    {i.type.toUpperCase()}
                  </span>
                  <strong style={{ display: "block", marginTop: 4 }}>{i.title}</strong>
                  <span className="item-meta">
                    {i.upazila || i.location}
                    {i.district ? `, ${i.district}` : ""}
                  </span>
                </div>
                <span className="badge">
                  {i.status === "reserved" ? "Reserved" : "Searching"}
                </span>
              </Link>
            ))}
          </div>

          <div style={{ display: "grid", gap: 14, alignContent: "start" }}>
            <div className="card card-pad">
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 8,
                }}
              >
                <h3 style={{ margin: 0 }}>Recent alerts</h3>
                <Link
                  to="/notifications"
                  style={{ color: "var(--lime)", fontWeight: 700, fontSize: ".82rem" }}
                >
                  All
                </Link>
              </div>
              {!alerts.length && <p className="item-meta">No alerts yet.</p>}
              {alerts.slice(0, 4).map((n) => (
                <div key={n._id} style={{ padding: "8px 0", borderTop: "1px solid var(--border)" }}>
                  <strong style={{ fontSize: ".88rem", display: "block" }}>{n.title}</strong>
                  <span className="item-meta">{n.body}</span>
                </div>
              ))}
            </div>

            <div className="card card-pad">
              <h3 style={{ marginBottom: 8 }}>Recent messages</h3>
              {!convs.length && <p className="item-meta">No messages yet.</p>}
              {convs.slice(0, 4).map((c) => (
                <Link
                  key={c._id}
                  to={`/messages/${c._id}`}
                  style={{
                    display: "block",
                    padding: "8px 0",
                    borderTop: "1px solid var(--border)",
                  }}
                >
                  <strong style={{ fontSize: ".88rem" }}>{c.other?.name || "User"}</strong>
                  <div className="item-meta">{c.lastMessage || "Open chat"}</div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === "delivered" && (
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
                  className={range === r.id ? "active" : ""}
                  onClick={() => setRange(r.id)}
                >
                  {r.label}
                </button>
              ))}
            </div>
            <div className="item-meta">
              Compressed storage: <strong>{formatBytes(stats.totalCompressed)}</strong> (saved ~
              {savedPct}% from {formatBytes(stats.totalOriginal)})
            </div>
          </div>

          {delivered === null ? (
            <div className="card card-pad">Loading delivered archive...</div>
          ) : delivered.length === 0 ? (
            <div className="card card-pad">
              <p className="item-meta" style={{ margin: 0 }}>
                No delivered items in this range. Once a handover is completed, the item is removed
                from public listing and stored here (compressed).
              </p>
            </div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Item</th>
                    <th>Type</th>
                    <th>Role</th>
                    <th>Other person</th>
                    <th>Delivered</th>
                    <th>Archive size</th>
                  </tr>
                </thead>
                <tbody>
                  {delivered.map((a) => {
                    const isOwner = String(a.owner) === String(user.id);
                    const saved =
                      a.originalSize > 0
                        ? Math.round((1 - a.compressedSize / a.originalSize) * 100)
                        : 0;
                    return (
                      <tr key={a._id}>
                        <td>
                          <strong>{a.itemTitle}</strong>
                          <div className="item-meta">
                            {a.upazila || a.location}
                            {a.district ? `, ${a.district}` : ""}
                          </div>
                        </td>
                        <td>
                          <span
                            className={`badge ${a.type === "lost" ? "badge-lost" : "badge-found"}`}
                          >
                            {a.type}
                          </span>
                        </td>
                        <td>
                          <span className="badge">{isOwner ? "Reporter" : "Finder / Claimant"}</span>
                        </td>
                        <td>
                          {isOwner
                            ? a.finderName || a.finderEmail || "—"
                            : a.ownerName || a.ownerEmail || "—"}
                          {a.claimCode ? (
                            <div className="item-meta">Code: {a.claimCode}</div>
                          ) : null}
                        </td>
                        <td>{new Date(a.deliveredAt).toLocaleString()}</td>
                        <td>
                          <div>{formatBytes(a.compressedSize)}</div>
                          <div className="item-meta">saved {saved}%</div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}