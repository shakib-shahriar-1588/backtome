import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../api.js";
import Logo from "../components/Logo.jsx";

export default function Auth({ isRegister, onLogin }) {
  const navigate = useNavigate();
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    setMsg("");
    try {
      const body = Object.fromEntries(new FormData(e.target));
      const data = await api(`/auth/${isRegister ? "register" : "login"}`, "POST", body);
      if (data.requiresVerification) {
        setMsg(data.message || "We'll send a verification link to your email.");
      } else {
        localStorage.setItem("token", data.token);
        onLogin(data.user);
        navigate("/dashboard");
      }
    } catch (error) {
      setErr(error.message);
    }
    setBusy(false);
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div style={{ display: "flex", justifyContent: "center", marginBottom: 14 }}>
          <Logo height={52} />
        </div>

        <h1 style={{ fontSize: "1.35rem", textAlign: "center", marginBottom: 18 }}>
          What’s lost can find its way back.
        </h1>

        <div className="auth-tabs">
          <Link to="/login" className={!isRegister ? "active" : ""}>Log in</Link>
          <Link to="/register" className={isRegister ? "active" : ""}>Create account</Link>
        </div>

        {err && <div className="notice notice-warn">{err}</div>}
        {msg && <div className="notice notice-ok">{msg}</div>}

        <form className="form-grid" onSubmit={submit}>
          {isRegister && (
            <div className="field">
              <label>Full name</label>
              <input className="input" name="name" placeholder="Your name" required />
            </div>
          )}
          <div className="field">
            <label>Email</label>
            <input className="input" name="email" type="email" placeholder="you@example.com" required />
          </div>
          <div className="field">
            <label>Password</label>
            <input
              className="input"
              name="password"
              type={showPw ? "text" : "password"}
              placeholder="At least 8 characters"
              minLength={isRegister ? 8 : undefined}
              required
            />
            <button type="button" className="btn btn-ghost btn-sm" style={{ justifySelf: "start" }} onClick={() => setShowPw((v) => !v)}>
              {showPw ? "Hide password" : "Show password"}
            </button>
          </div>

          {!isRegister && (
            <Link to="/forgot" style={{ color: "var(--lime)", fontWeight: 700, fontSize: ".84rem" }}>
              Forgot password?
            </Link>
          )}

          <button className="btn btn-lime btn-block btn-lg" disabled={busy}>
            {busy ? "Please wait..." : isRegister ? "Create account" : "Log in"}
          </button>
        </form>

        <p className="item-meta" style={{ textAlign: "center", marginTop: 14 }}>
          {isRegister ? "Already registered? " : "New here? "}
          <Link to={isRegister ? "/login" : "/register"} style={{ color: "var(--lime)", fontWeight: 700 }}>
            {isRegister ? "Log in" : "Create an account"}
          </Link>
        </p>
        <p className="item-meta" style={{ textAlign: "center", marginTop: 6 }}>
          We&apos;ll send a verification link to your email.
        </p>
      </div>
    </div>
  );
}