import { useEffect, useState } from "react";
import { api } from "../api.js";

export default function Claims({ reload }) {
  const [data, setData] = useState({ received: [], sent: [] });
  const [message, setMessage] = useState("");
  const load = () => api("/claims").then(setData).catch((e) => setMessage(e.message));

  useEffect(() => { load(); reload(); }, []);

  async function decide(id, status) {
    try {
      await api(`/claims/${id}`, "PATCH", { status });
      load();
    } catch (err) {
      setMessage(err.message);
    }
  }

  return (
    <>
      <p role="status">{message}</p>
      <h2>Claims on my reports</h2>
      {data.received.length === 0 && <p>No claims received.</p>}
      {data.received.map((c) => (
        <div className="panel" key={c._id}>
          <strong>{c.item?.title}</strong>
          <span>From {c.claimant?.name}: {c.message}</span>
          <span>Status: {c.status}</span>
          {c.contact && <span>Contact: {c.contact}</span>}
          {c.status === "pending" && (
            <div>
              <button onClick={() => confirm("Accept and share contacts?") && decide(c._id, "accepted")}>Accept</button>
              <button className="danger" onClick={() => decide(c._id, "rejected")}>Reject</button>
            </div>
          )}
        </div>
      ))}
      <h2>Claims I sent</h2>
      {data.sent.length === 0 && <p>No claims sent.</p>}
      {data.sent.map((c) => (
        <div className="panel" key={c._id}>
          <strong>{c.item?.title}</strong>
          <span>{c.message}</span>
          <span>Status: {c.status}</span>
          {c.item?.contact && <span>Contact: {c.item.contact}</span>}
        </div>
      ))}
    </>
  );
}