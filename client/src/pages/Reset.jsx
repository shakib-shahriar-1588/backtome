import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../api.js";

export default function Reset() {
  const { token } = useParams();
  const [message, setMessage] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const body = Object.fromEntries(new FormData(e.target));
      const data = await api(`/auth/reset/${token}`, "POST", body);
      setMessage(data.message);
      setDone(true);
    } catch (err) {
      setMessage(err.message);
    }
    setBusy(false);
  }

  return (
    <form className="panel" onSubmit={submit}>
      <h2>Reset password</h2>
      {done ? (
        <>
          <div className="box ok">{message}</div>
          <Link to="/login">Go to login</Link>
        </>
      ) : (
        <>
          <input name="password" type="password" placeholder="New password (min 8)" minLength={8} required />
          <button disabled={busy}>{busy ? "Saving..." : "Reset password"}</button>
          {message && <p className="muted">{message}</p>}
        </>
      )}
    </form>
  );
}