import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";

export default function Profile({ user, setUser }) {
  const [name, setName] = useState(user.name || "");
  const [phone, setPhone] = useState(user.phone || "");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState("");
  const inputRef = useRef(null);

  useEffect(() => { setName(user.name || ""); setPhone(user.phone || ""); }, [user.name, user.phone]);
  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);

  function onFile(e) {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 5 * 1024 * 1024) { setErr("Photo must be under 5 MB."); return; }
    if (preview) URL.revokeObjectURL(preview);
    setFile(f); setPreview(URL.createObjectURL(f)); setErr("");
  }

  async function upload() {
    if (!file) return;
    setBusy(true);
    try {
      const fd = new FormData(); fd.append("avatar", file);
      const updated = await api("/auth/avatar", "POST", fd);
      setUser(updated);
      setMsg("Profile picture updated.");
      setFile(null); setPreview("");
      if (inputRef.current) inputRef.current.value = "";
    } catch (e) { setErr(e.message); }
    setBusy(false);
  }

  async function save(e) {
    e.preventDefault(); setBusy(true);
    try {
      const updated = await api("/auth/me", "PUT", { name, phone });
      setUser(updated); setMsg("Profile saved.");
    } catch (e) { setErr(e.message); }
    setBusy(false);
  }

  const img = preview || user.avatar;

  return (
    <div className="page">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 18 }}>
        <div><h1 style={{ margin: "0 0 4px", fontSize: "clamp(1.5rem,2.5vw,2rem)" }}>Profile</h1><p className="item-meta">Your personal information and photo.</p></div>
        <Link to="/settings" className="btn btn-secondary">Settings →</Link>
      </div>

      {msg && <div className="notice notice-ok">{msg}</div>}
      {err && <div className="notice notice-warn">{err}</div>}

      <div className="settings-grid">
        <div className="card card-pad">
          <h3 style={{ marginBottom: 12 }}>Profile picture</h3>
          <div style={{ display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap" }}>
            {img ? <img src={img} alt="" className="avatar avatar-lg" /> : <div className="avatar avatar-lg">{user.name?.[0]?.toUpperCase()}</div>}
            <div style={{ display: "grid", gap: 8 }}>
              <input ref={inputRef} id="pfp" type="file" accept="image/*" className="sr-only" onChange={onFile} />
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <label htmlFor="pfp" className="btn btn-secondary">Choose photo</label>
                {file && <button type="button" className="btn btn-primary" onClick={upload} disabled={busy}>{busy ? "Uploading..." : "Save photo"}</button>}
                {file && <button type="button" className="btn btn-ghost" onClick={() => { setFile(null); setPreview(""); if (inputRef.current) inputRef.current.value = ""; }}>Cancel</button>}
              </div>
              <span className="item-meta">JPG, PNG or WEBP up to 5 MB.</span>
            </div>
          </div>
        </div>

        <div className="card card-pad">
          <h3 style={{ marginBottom: 12 }}>Profile information</h3>
          <form className="form-grid" onSubmit={save}>
            <div className="field"><label>Full name</label><input className="input" value={name} onChange={(e) => setName(e.target.value)} required /></div>
            <div className="field"><label>Email</label><input className="input" value={user.email} disabled /></div>
            <div className="field"><label>Phone number</label><input className="input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="017xxxxxxxx" /></div>
            <button className="btn btn-primary" disabled={busy}>{busy ? "Saving..." : "Save profile"}</button>
          </form>
        </div>
      </div>
    </div>
  );
}