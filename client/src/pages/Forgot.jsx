import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";

export default function Forgot() {
  const [message, setMessage] = useState("");
  const [devLink, setDevLink] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    setDevLink("");
    try {
      const body = Object.fromEntries(new FormData(e.target));
      const data = await api("/auth/forgot", "POST", body);
      setMessage(data.message);
      if (data.devResetLink) setDevLink(data.devResetLink);
    } catch (err) {
      setMessage(err.message);
    }
    setBusy(false);
  }

  return (
    <form className="panel" onSubmit={submit}>
      <h2>Forgot password</h2>
      <p className="muted">Enter your email and we will create a reset link.</p>
      <input name="email" type="email" placeholder="Email" required />
      <button disabled={busy}>{busy ? "Sending..." : "Send reset link"}</button>
      {message && <p className="muted">{message}</p>}
      {devLink && (
        <div className="box ok">
          <strong>Local testing link:</strong><br />
          <a href={devLink}>{devLink}</a>
        </div>
      )}
      <Link to="/login">Back to login</Link>
    </form>
  );
}