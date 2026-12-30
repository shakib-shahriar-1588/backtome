import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../api.js";

export default function Settings({ user, setUser, logout }) {
  const navigate = useNavigate();
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");

  const [codeAction, setCodeAction] = useState(null);
  const [sendingCode, setSendingCode] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [devCode, setDevCode] = useState("");

  const [passwordCode, setPasswordCode] = useState("");
  const [deactivateCode, setDeactivateCode] = useState("");
  const [deleteCode, setDeleteCode] = useState("");

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  async function requestCode(action) {
    setError("");
    setMessage("");
    setDevCode("");
    setSendingCode(true);
    setCodeAction(action);
    try {
      const data = await api("/auth/action-code", "POST", { action });
      setMessage(data.message || `Verification code sent to ${user.email}`);
      if (data.devCode) setDevCode(data.devCode);
      setCooldown(60);
    } catch (err) {
      setError(err.message);
    }
    setSendingCode(false);
    setCodeAction(null);
  }

  async function changePassword(e) {
    e.preventDefault();
    const form = e.target;
    setBusy("password");
    setMessage("");
    setError("");
    try {
      const body = Object.fromEntries(new FormData(form));
      const data = await api("/auth/password", "PUT", {
        current: body.current,
        next: body.next,
        emailCode: passwordCode,
      });
      localStorage.setItem("token", data.token);
      setUser(data.user);
      form.reset();
      setPasswordCode("");
      setMessage("Password changed successfully.");
    } catch (err) {
      setError(err.message);
    }
    setBusy("");
  }

  async function deactivateAccount(e) {
    e.preventDefault();
    if (!confirm("Deactivate your account? You will be logged out.")) return;
    setBusy("deactivate");
    setMessage("");
    setError("");
    try {
      const body = Object.fromEntries(new FormData(e.target));
      await api("/auth/deactivate", "PATCH", {
        password: body.password,
        emailCode: deactivateCode,
      });
      logout();
      navigate("/login");
    } catch (err) {
      setError(err.message);
      setBusy("");
    }
  }

  async function deleteAccount(e) {
    e.preventDefault();
    if (
      !confirm(
        "Delete your account and all your posts permanently? This cannot be undone."
      )
    )
      return;
    setBusy("delete");
    setMessage("");
    setError("");
    try {
      const body = Object.fromEntries(new FormData(e.target));
      await api("/auth/me", "DELETE", {
        password: body.password,
        emailCode: deleteCode,
      });
      logout();
      navigate("/");
    } catch (err) {
      setError(err.message);
      setBusy("");
    }
  }

  const codeButtonLabel = (action) => {
    if (sendingCode && codeAction === action) return "Sending...";
    if (cooldown > 0) return `Resend in ${cooldown}s`;
    return "Send code";
  };

  const codeBox = (action, value, setValue) => (
    <div className="field">
      <label>Email verification code</label>
      <div className="code-row">
        <input
          className="input"
          value={value}
          onChange={(e) =>
            setValue(e.target.value.replace(/\D/g, "").slice(0, 6))
          }
          placeholder="6-digit code sent to your email"
          inputMode="numeric"
          maxLength={6}
          required
        />
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => requestCode(action)}
          disabled={sendingCode || cooldown > 0}
        >
          {codeButtonLabel(action)}
        </button>
      </div>
      <span className="item-meta">
        Code will be sent to <strong>{user.email}</strong>. Valid for 10 minutes.
      </span>
      {devCode && (
        <div className="notice notice-ok" style={{ marginTop: 6 }}>
          Local dev code: <strong>{devCode}</strong>
        </div>
      )}
    </div>
  );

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
          <h1 style={{ margin: "0 0 4px", fontSize: "clamp(1.5rem,2.5vw,2rem)" }}>
            Settings
          </h1>
          <p className="item-meta" style={{ margin: 0 }}>
            Password and account security — email verification is required for each action.
          </p>
        </div>
        <Link to="/profile" className="btn btn-secondary">
          ← Profile
        </Link>
      </div>

      {message && <div className="notice notice-ok">{message}</div>}
      {error && <div className="notice notice-warn">{error}</div>}

      <div className="settings-grid">
        {/* Change password */}
        <section className="card card-pad">
          <h3 style={{ marginBottom: 14 }}>Change password</h3>
          <form className="form-grid" onSubmit={changePassword}>
            <div className="field">
              <label>Current password</label>
              <input className="input" name="current" type="password" required />
            </div>

            <div className="field">
              <label>New password</label>
              <input
                className="input"
                name="next"
                type="password"
                minLength={8}
                placeholder="At least 8 characters"
                required
              />
            </div>

            {codeBox("password", passwordCode, setPasswordCode)}

            <button
              className="btn btn-primary"
              disabled={busy === "password"}
            >
              {busy === "password" ? "Saving..." : "Change password"}
            </button>
          </form>
        </section>

        {/* Deactivate account */}
        <section className="card card-pad">
          <h3 style={{ marginBottom: 8 }}>Deactivate account</h3>
          <p className="item-meta" style={{ marginTop: 0, marginBottom: 14 }}>
            Logging out temporarily hides your account. Log in again with your email
            and password to reactivate.
          </p>
          <form className="form-grid" onSubmit={deactivateAccount}>
            <div className="field">
              <label>Confirm password</label>
              <input className="input" name="password" type="password" required />
            </div>

            {codeBox("deactivate", deactivateCode, setDeactivateCode)}

            <button
              className="btn btn-secondary"
              disabled={busy === "deactivate"}
            >
              {busy === "deactivate" ? "Deactivating..." : "Deactivate account"}
            </button>
          </form>
        </section>

        {/* Delete account */}
        <section
          className="card card-pad"
          style={{ borderColor: "#f2cdc6", background: "#fffafa" }}
        >
          <h3 style={{ marginBottom: 8, color: "var(--danger)" }}>
            Delete account
          </h3>
          <p className="item-meta" style={{ marginTop: 0, marginBottom: 14 }}>
            Permanently removes your profile, posts, claims, and messages. This
            cannot be undone.
          </p>
          <form className="form-grid" onSubmit={deleteAccount}>
            <div className="field">
              <label>Confirm password</label>
              <input className="input" name="password" type="password" required />
            </div>

            {codeBox("delete", deleteCode, setDeleteCode)}

            <button className="btn btn-danger" disabled={busy === "delete"}>
              {busy === "delete" ? "Deleting..." : "Delete my account"}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}