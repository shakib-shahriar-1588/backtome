import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api.js";

export default function Notifications() {
  const navigate = useNavigate();
  const [list, setList] = useState([]);
  const [unread, setUnread] = useState(0);
  const [filter, setFilter] = useState("all"); // all | unread
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  const load = useCallback(() => {
    api("/notifications")
      .then((d) => {
        setList(d.notifications || []);
        setUnread(d.unread || 0);
      })
      .catch((err) => setMessage(err.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 15000);
    return () => clearInterval(t);
  }, [load]);

  async function markRead(n) {
    if (!n.read) {
      try {
        await api(`/notifications/${n._id}/read`, "PATCH");
        setList((prev) =>
          prev.map((x) => (x._id === n._id ? { ...x, read: true } : x))
        );
        setUnread((u) => Math.max(0, u - 1));
      } catch {
        // ignore and still navigate
      }
    }
    if (n.link) navigate(n.link);
  }

  async function markAll() {
    try {
      await api("/notifications/read-all", "PATCH");
      setList((prev) => prev.map((x) => ({ ...x, read: true })));
      setUnread(0);
      setMessage("All notifications marked as read.");
    } catch (err) {
      setMessage(err.message);
    }
  }

  const shown = filter === "unread" ? list.filter((n) => !n.read) : list;

  const typeBadge = (type) => {
    if (type === "match") return <span className="badge badge-match">Match</span>;
    if (type === "claim" || type === "claim_approved" || type === "claim_rejected")
      return <span className="badge badge-brand">Claim</span>;
    if (type === "message") return <span className="badge">Message</span>;
    if (type === "recovery" || type === "item")
      return <span className="badge badge-found">{type === "item" ? "Report" : "Recovery"}</span>;
    return <span className="badge">System</span>;
  };

  return (
    <div className="page-narrow">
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
          <h1 style={{ margin: "0 0 4px", fontSize: "clamp(1.5rem, 2.5vw, 2rem)" }}>
            Notifications{" "}
            {unread > 0 && (
              <span className="badge badge-lost" style={{ verticalAlign: "middle", marginLeft: 6 }}>
                {unread} unread
              </span>
            )}
          </h1>
          <p className="item-meta" style={{ margin: 0 }}>
            Match alerts, claim updates, messages, and recovery confirmations.
          </p>
        </div>

        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <div className="type-pills">
            <button
              type="button"
              className={filter === "all" ? "active" : ""}
              onClick={() => setFilter("all")}
            >
              All ({list.length})
            </button>
            <button
              type="button"
              className={filter === "unread" ? "active" : ""}
              onClick={() => setFilter("unread")}
            >
              Unread ({unread})
            </button>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={markAll}
            disabled={unread === 0}
          >
            Mark all as read
          </button>
        </div>
      </div>

      {message && <div className="notice notice-ok">{message}</div>}

      {loading ? (
        <div className="card card-pad">Loading notifications...</div>
      ) : shown.length === 0 ? (
        <div className="card card-pad" style={{ textAlign: "center" }}>
          <p className="item-meta" style={{ marginTop: 0 }}>
            {filter === "unread" ? "You have no unread notifications." : "No notifications yet."}
          </p>
        </div>
      ) : (
        <div style={{ display: "grid", gap: 10 }}>
          {shown.map((n) => (
            <div
              key={n._id}
              className={`activity-row ${n.read ? "" : "notice-info"}`}
              onClick={() => markRead(n)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter") markRead(n);
              }}
              style={{
                cursor: "pointer",
                marginBottom: 0,
                alignItems: "flex-start",
              }}
            >
              <div style={{ display: "grid", gap: 4 }}>
                <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                  {typeBadge(n.type)}
                  <strong style={{ fontSize: "0.94rem" }}>{n.title}</strong>
                  {!n.read && <span className="badge badge-brand">New</span>}
                </div>
                {n.body && (
                  <div style={{ fontSize: "0.88rem", color: "var(--ink-2)" }}>{n.body}</div>
                )}
                <span className="item-meta">
                  {new Date(n.createdAt).toLocaleString()}
                </span>
              </div>
              {n.link && (
                <span className="item-meta" style={{ color: "var(--brand)", fontWeight: 600 }}>
                  Open →
                </span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}