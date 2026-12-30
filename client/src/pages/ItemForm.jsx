import { useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { api, CATEGORIES, DISTRICTS } from "../api.js";
import LocationPicker from "../components/LocationPicker.jsx";

export default function ItemForm({ items, reload }) {
  const { id } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const existing = items.find((i) => i._id === id);

  const [step, setStep] = useState(1);
  const [type, setType] = useState(existing?.type || params.get("type") || "lost");
  const [contactPref, setContactPref] = useState(existing?.contactPreference || "in-app");
  const [coords, setCoords] = useState(existing?.coordinates || null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  if (id && !existing?.mine) return <div className="page">You can only edit your own posts.</div>;

  const isLost = type === "lost";

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    const fd = new FormData(e.target);
    fd.set("type", type);
    fd.set("contactPreference", contactPref);
    if (coords) {
      fd.set("lat", coords.lat);
      fd.set("lng", coords.lng);
    }
    try {
      if (id) await api(`/items/${id}`, "PUT", fd);
      else await api("/items", "POST", fd);
      await reload();
      navigate(id ? `/items/${id}` : "/dashboard");
    } catch (err) {
      setMessage(err.message);
      setBusy(false);
    }
  }

  return (
    <div className="wizard-shell">
      <h1 style={{ fontSize: "clamp(1.5rem, 3vw, 2.1rem)", marginBottom: 6 }}>
        {id ? "Edit report" : isLost ? "Report a lost item" : "Report a found item"}
      </h1>
      <p className="item-meta" style={{ marginBottom: 16 }}>
        Three quick steps. Security questions protect against fake claims.
      </p>

      <div className="stepper">
        <div className={`step ${step === 1 ? "active" : ""}`}><span className="step-num">1</span> Details &amp; photos</div>
        <div className={`step ${step === 2 ? "active" : ""}`}><span className="step-num">2</span> Location &amp; time</div>
        <div className={`step ${step === 3 ? "active" : ""}`}><span className="step-num">3</span> Security &amp; contact</div>
      </div>

      <form className="wizard-card form-grid" onSubmit={submit}>
        <div className="segmented-pills" style={{ justifySelf: "start", marginBottom: 6 }}>
          <button type="button" className={type === "lost" ? "active lost" : ""} onClick={() => setType("lost")}>
            I lost it
          </button>
          <button type="button" className={type === "found" ? "active found" : ""} onClick={() => setType("found")}>
            I found it
          </button>
        </div>

        {/* STEP 1 */}
        <div style={{ display: step === 1 ? "grid" : "none", gap: 14 }}>
          <div className="upload-area" onClick={() => document.getElementById("file-upload")?.click()}>
            <strong>Add photos</strong>
            <p className="item-meta">Up to 5 images, JPG/PNG, 5 MB each</p>
            <input id="file-upload" name="images" type="file" accept="image/*" multiple style={{ marginTop: 8 }} />
          </div>

          <div className="field">
            <label>Item name</label>
            <input className="input" name="title" placeholder="e.g. Brown leather wallet" defaultValue={existing?.title} required />
          </div>

          <div className="two-col">
            <div className="field">
              <label>Category</label>
              <select className="select" name="category" defaultValue={existing?.category || CATEGORIES[0]}>
                {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
            <div className="field">
              <label>Date {isLost ? "lost" : "found"}</label>
              <input className="input" name="date" type="date" defaultValue={existing?.date?.slice(0, 10)} required />
            </div>
          </div>

          <div className="field">
            <label>Public description</label>
            <textarea
              className="textarea"
              name="description"
              placeholder="Colour, brand, size — do NOT put secret answers here"
              defaultValue={existing?.description}
              required
            />
          </div>

          <div className="wizard-actions">
            <span />
            <button type="button" className="btn btn-lime" onClick={() => setStep(2)}>Next: Location →</button>
          </div>
        </div>

        {/* STEP 2 */}
        <div style={{ display: step === 2 ? "grid" : "none", gap: 14 }}>
          <div className="two-col">
            <div className="field">
              <label>District</label>
              <select className="select" name="district" defaultValue={existing?.district || "Dhaka"}>
                <option value="">Select district</option>
                {DISTRICTS.map((d) => <option key={d}>{d}</option>)}
              </select>
            </div>
            <div className="field">
              <label>Upazila / area</label>
              <input className="input" name="upazila" placeholder="e.g. Dhanmondi" defaultValue={existing?.upazila} />
            </div>
          </div>

          <div className="field">
            <label>Specific place</label>
            <input className="input" name="location" placeholder="e.g. Dhanmondi Lake or Farmgate bus stop" defaultValue={existing?.location} required />
          </div>

          <div className="field">
            <label>Approximate time</label>
            <input className="input" name="approxTime" type="time" defaultValue={existing?.approxTime} />
          </div>

          <div className="field">
            <label>Pin approximate spot on map (optional)</label>
            <LocationPicker value={coords} onChange={setCoords} />
          </div>

          <div className="wizard-actions">
            <button type="button" className="btn btn-secondary" onClick={() => setStep(1)}>← Back</button>
            <button type="button" className="btn btn-lime" onClick={() => setStep(3)}>Next: Security →</button>
          </div>
        </div>

        {/* STEP 3 */}
        <div style={{ display: step === 3 ? "grid" : "none", gap: 14 }}>
          <div className="notice notice-info">
            <strong>
              {isLost ? "Security questions for the finder to answer" : "Secret ownership questions for the real owner to answer"}
            </strong>
            <p className="item-meta" style={{ margin: "4px 0 10px" }}>
              {isLost
                ? "When someone clicks “I found it”, they must answer at least one question correctly before you see their details."
                : "When someone clicks “This is mine”, they must answer at least one question correctly."}
            </p>
            <div className="form-grid">
              <div className="two-col">
                <div className="field">
                  <label>Question 1</label>
                  <input className="input" name="secretQuestion1" placeholder="e.g. What is inside the wallet?" defaultValue={existing?.secretChecks?.[0]?.question} />
                </div>
                <div className="field">
                  <label>Secret answer 1</label>
                  <input className="input" name="secretAnswer1" placeholder="e.g. 500 taka and blue card" defaultValue={existing?.secretChecks?.[0]?.answer} />
                </div>
              </div>
              <div className="two-col">
                <div className="field">
                  <label>Question 2 (optional)</label>
                  <input className="input" name="secretQuestion2" placeholder="e.g. Sticker/scratch on back" defaultValue={existing?.secretChecks?.[1]?.question} />
                </div>
                <div className="field">
                  <label>Secret answer 2 (optional)</label>
                  <input className="input" name="secretAnswer2" placeholder="e.g. white sticker near camera" defaultValue={existing?.secretChecks?.[1]?.answer} />
                </div>
              </div>
              <div className="two-col">
                <div className="field">
                  <label>Question 3 (optional)</label>
                  <input className="input" name="secretQuestion3" placeholder="e.g. Last 4 digits of IMEI" defaultValue={existing?.secretChecks?.[2]?.question} />
                </div>
                <div className="field">
                  <label>Secret answer 3 (optional)</label>
                  <input className="input" name="secretAnswer3" placeholder="e.g. 4829" defaultValue={existing?.secretChecks?.[2]?.answer} />
                </div>
              </div>
            </div>
          </div>

          <div className="field">
            <label>Other private notes (hidden from public)</label>
            <textarea className="textarea" name="privateDetails" defaultValue={existing?.privateDetails} placeholder="Optional extra verification notes" />
          </div>

          <div className="field">
            <label>How should people contact you?</label>
            <select className="select" value={contactPref} onChange={(e) => setContactPref(e.target.value)}>
              <option value="in-app">In-app messages only</option>
              <option value="direct">Share phone/email after I approve</option>
            </select>
          </div>

          {contactPref === "direct" && (
            <div className="field">
              <label>Phone or email (shared only after approval)</label>
              <input className="input" name="contact" placeholder="017xxxxxxxx or you@example.com" defaultValue={existing?.contact} required />
            </div>
          )}

          <div className="wizard-actions">
            <button type="button" className="btn btn-secondary" onClick={() => setStep(2)}>← Back</button>
            <button className="btn btn-lime" disabled={busy}>{busy ? "Saving..." : id ? "Save changes" : "Submit report"}</button>
          </div>
        </div>

        {message && <div className="notice notice-warn">{message}</div>}
      </form>
    </div>
  );
}