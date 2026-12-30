import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams, useLocation } from "react-router-dom";
import { api } from "../api.js";
import MapView from "../components/MapView.jsx";
import CategoryIcon from "../components/CategoryIcon.jsx";
import { formatShortDate } from "../components/ItemCard.jsx";

export default function Details({ reload }) {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();

  const [detail, setDetail] = useState(null);
  const [matches, setMatches] = useState({ confirmedMatch: null, matches: [] });
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [successMsg, setSuccessMsg] = useState(location.state?.success || "");
  const [photo, setPhoto] = useState(0);
  const [showClaim, setShowClaim] = useState(false);
  const [claimBusy, setClaimBusy] = useState(false);
  const [chatBusy, setChatBusy] = useState(false);
  const [secretInputs, setSecretInputs] = useState({});
  const [handoverPin, setHandoverPin] = useState("");
  const [claimCode, setClaimCode] = useState("");

  const load = useCallback(async () => {
    try {
      const [d, m] = await Promise.all([api(`/items/${id}`), api(`/items/${id}/matches`)]);
      setDetail(d);
      setMatches(m);
    } catch (err) {
      setMessage(err.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    setLoading(true);
    load();
  }, [load]);

  useEffect(() => {
    if (location.state?.success) {
      setSuccessMsg(location.state.success);
      const t = setTimeout(() => setSuccessMsg(""), 6000);
      return () => clearTimeout(t);
    }
  }, [location.state]);

  if (loading) return <div className="page">Loading...</div>;
  if (!detail?.item) {
    return (
      <div className="page">
        Item not found. <Link to="/browse" className="text-ok">Back to browse</Link>
      </div>
    );
  }

  const { item, claims, myClaim } = detail;
  const isLostItem = item.type === "lost";
  const isArchived = Boolean(item.archived) || item.status === "returned";
  const photos = item.images?.length
    ? item.images.map((i) => i.url)
    : item.imageUrl
      ? [item.imageUrl]
      : [];

  const refresh = () => Promise.all([load(), reload?.()]);

  async function startChat() {
    setChatBusy(true);
    setMessage("");
    try {
      const c = await api("/messages/conversations", "POST", { itemId: id });
      navigate(`/messages/${c._id}`);
    } catch (err) {
      setMessage(err.message);
    }
    setChatBusy(false);
  }

  async function submitClaim(e) {
    e.preventDefault();
    const form = e.target;
    setClaimBusy(true);
    setMessage("");
    try {
      const fd = new FormData(form);
      (item.secretQuestions || []).forEach((_, idx) =>
        fd.set(`answer${idx}`, secretInputs[idx] || "")
      );
      await api(`/items/${id}/claims`, "POST", fd);
      form.reset();
      setSecretInputs({});
      setShowClaim(false);
      setSuccessMsg(
        isLostItem
          ? "Sent to the owner. They will verify your details and approve to share contact."
          : "Claim submitted. The reporter will review your answers."
      );
      await refresh();
    } catch (err) {
      setMessage(err.message);
    }
    setClaimBusy(false);
  }

  async function reviewClaim(claimId, status) {
    const note = status === "rejected" ? prompt("Reason (optional):") || "" : "";
    try {
      await api(`/claims/${claimId}`, "PATCH", { status, reviewNote: note });
      setSuccessMsg(status === "approved" ? "Claim approved. Share Claim Code / Handover PIN in person." : "Claim rejected.");
      await refresh();
    } catch (err) {
      setMessage(err.message);
    }
  }

  async function completeHandover(claimId) {
    try {
      const res = await api(`/claims/${claimId}/handover`, "POST", {
        handoverPin,
        claimCode,
      });
      setHandoverPin("");
      setClaimCode("");
      setSuccessMsg(
        res.message ||
          "Handover verified. Item removed from listing and archived (compressed)."
      );
      await refresh();
    } catch (err) {
      setMessage(err.message);
    }
  }

  async function reportScam(claimId) {
    if (!confirm("Report this submission for scam / asking for money or OTP?")) return;
    try {
      const res = await api(`/claims/${claimId}/report-scam`, "POST", {
        reason: "Asked for money or OTP",
      });
      setSuccessMsg(res.message);
      await refresh();
    } catch (err) {
      setMessage(err.message);
    }
  }

  async function matchAction(matchId, action) {
    try {
      await api(`/items/${id}/matches/${matchId}/${action}`, "POST");
      setSuccessMsg(action === "confirm" ? "Match confirmed." : "Marked as not mine.");
      await refresh();
    } catch (err) {
      setMessage(err.message);
    }
  }

  const contact = item.contact || "";
  const best = matches.matches[0];
  const confirmed = matches.matches.find((m) => m._id === matches.confirmedMatch);

  return (
    <div className="page">
      <Link
        to={item.mine ? "/dashboard" : "/browse"}
        className="item-meta"
        style={{ display: "inline-block", marginBottom: 12 }}
      >
        ← Back to {item.mine ? "dashboard" : "results"}
      </Link>

      {successMsg && <div className="notice notice-ok">{successMsg}</div>}

      {!isArchived && (
        <div className="notice notice-warn">
          <strong>Safety rule:</strong> Never send advance bKash/Nagad money, pay courier fees, or
          share OTP. Meet in public and verify Claim Code + Handover PIN in person.
        </div>
      )}

      {isArchived && (
        <div className="notice notice-ok">
          <strong>Delivered &amp; archived:</strong> Removed from public listing. Compressed copy is
          stored in Delivered list.
        </div>
      )}

      <div className="detail-layout">
        <div>
          <div className={`gallery-main ${isLostItem ? "lost-bg" : "found-bg"}`}>
            {photos.length ? (
              <img src={photos[photo]} alt={item.title} />
            ) : (
              <CategoryIcon category={item.category} type={item.type} size={96} />
            )}
          </div>

          {photos.length > 1 && (
            <div className="gallery-thumbs">
              {photos.map((p, i) => (
                <img
                  key={i}
                  src={p}
                  alt=""
                  className={i === photo ? "active" : ""}
                  onClick={() => setPhoto(i)}
                />
              ))}
            </div>
          )}
        </div>

        <div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 8 }}>
            <span className={`badge ${isLostItem ? "badge-lost" : "badge-found"}`}>
              {isLostItem ? "LOST" : "FOUND"}
            </span>
            {isArchived && <span className="badge badge-returned">Delivered</span>}
            {item.status === "reserved" && <span className="badge badge-brand">Reserved</span>}
            {confirmed && <span className="badge badge-match">Match confirmed</span>}
          </div>

          <h1 style={{ fontSize: "clamp(1.45rem, 2.6vw, 2rem)", margin: "0 0 10px" }}>
            {item.title}
          </h1>

          <div className="detail-meta">
            <div className="detail-meta-row">
              <span>Category</span>
              <strong>{item.category || "Other"}</strong>
            </div>
            <div className="detail-meta-row">
              <span>Area</span>
              <strong>
                {item.location}
                {item.upazila ? `, ${item.upazila}` : ""}
                {item.district ? `, ${item.district}` : ""}
              </strong>
            </div>
            <div className="detail-meta-row">
              <span>{isLostItem ? "Lost on" : "Found on"}</span>
              <strong>
                {formatShortDate(item.date)}
                {item.approxTime ? `, ${item.approxTime}` : ""}
              </strong>
            </div>
            <div className="detail-meta-row">
              <span>Reported by</span>
              <strong>{item.owner?.name || "User"}</strong>
            </div>
          </div>

          <p style={{ margin: "0 0 10px" }}>{item.description}</p>

          {!item.mine && !isArchived && (
            <p className="item-meta" style={{ fontStyle: "italic" }}>
              {isLostItem
                ? "Owner's security questions are hidden until you click “I found it”."
                : "Some identifying details are hidden so only the true owner can confirm them."}
            </p>
          )}

          {item.mine && item.privateDetails && (
            <div className="notice notice-info">
              <strong>Private notes:</strong> {item.privateDetails}
            </div>
          )}

          {/* Non-owner action buttons */}
          {!item.mine && !isArchived && (
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "14px 0" }}>
              <button
                className="btn btn-lime"
                onClick={() => {
                  setShowClaim(true);
                  document.getElementById("claim-card")?.scrollIntoView({ behavior: "smooth" });
                }}
              >
                {isLostItem ? "I found it" : "This is mine"}
              </button>
              <button className="btn btn-secondary" onClick={startChat} disabled={chatBusy}>
                {chatBusy ? "Opening..." : isLostItem ? "Message owner" : "Message finder"}
              </button>
            </div>
          )}

          {detail.canSeeContact && contact && (
            <div className="notice notice-ok">
              <strong>Contact:</strong> {contact}
            </div>
          )}

          {/* Owner actions: ONLY Edit & Delete */}
          {item.mine && (
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "14px 0" }}>
              {!isArchived && (
                <Link className="btn btn-secondary" to={`/items/${id}/edit`}>
                  Edit
                </Link>
              )}
              <button
                className="btn btn-danger"
                onClick={async () => {
                  if (confirm("Delete this post?")) {
                    await api(`/items/${id}`, "DELETE");
                    navigate("/dashboard");
                  }
                }}
              >
                Delete
              </button>
            </div>
          )}

          {best && !isArchived && (
            <div className="claim-card">
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 8,
                }}
              >
                <strong>Potential match</strong>
                <span className="badge badge-match">{best.score}% match</span>
              </div>
              <Link
                to={`/items/${best._id}`}
                style={{ fontWeight: 700, display: "block", margin: "6px 0", color: "var(--lime)" }}
              >
                {best.title}
              </Link>
              <p className="item-meta">{best.reasons?.join(" · ")}</p>
              {item.mine && (
                <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
                  <button
                    className="btn btn-lime btn-sm"
                    onClick={() => matchAction(best._id, "confirm")}
                  >
                    Confirm match
                  </button>
                  <button
                    className="btn btn-secondary btn-sm"
                    onClick={() => matchAction(best._id, "reject")}
                  >
                    Not mine
                  </button>
                </div>
              )}
            </div>
          )}

          {item.coordinates?.lat && (
            <div style={{ marginTop: 16 }}>
              <h3 style={{ marginBottom: 8 }}>Approximate location</h3>
              <MapView items={[item]} height={230} />
            </div>
          )}
        </div>
      </div>

      {/* Owner claim/finder review section */}
      {item.mine && (
        <section className="claim-card" id="claim-card" style={{ marginTop: 22 }}>
          <h3>
            {isLostItem
              ? `People who found your item (${claims.length})`
              : `Ownership claims (${claims.length})`}
          </h3>

          {!claims.length && (
            <p className="item-meta">
              {isLostItem
                ? "No one has reported finding it yet. When someone clicks “I found it”, their answers will appear here."
                : "No claims yet."}
            </p>
          )}

          {claims.map((c) => (
            <div key={c._id} className="claim-item">
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: 8,
                  flexWrap: "wrap",
                }}
              >
                <strong>{c.claimant?.name || "User"}</strong>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  {c.autoMatchTotal > 0 && (
                    <span
                      className={`badge ${
                        c.autoMatchCount === c.autoMatchTotal ? "badge-returned" : "badge-lost"
                      }`}
                    >
                      {c.autoMatchCount}/{c.autoMatchTotal} security answers matched
                    </span>
                  )}
                  <span className="badge">{c.status}</span>
                </div>
              </div>

              <p className="item-meta">
                Code: <strong>{c.claimCode}</strong> · {c.claimant?.email}
              </p>

              {c.submitterContact && (
                <p className="item-meta">
                  Finder contact: <strong>{c.submitterContact}</strong>
                </p>
              )}

              <p style={{ margin: "6px 0" }}>
                <strong>{isLostItem ? "Where/how found:" : "Characteristics:"}</strong>{" "}
                {c.characteristics}
              </p>
              {c.extraDetails && <p className="item-meta">Notes: {c.extraDetails}</p>}

              {c.answers?.length > 0 && (
                <div className="notice" style={{ background: "var(--surface-2)" }}>
                  <strong>Answers to security questions:</strong>
                  {c.answers.map((a, i) => (
                    <div key={i} className="item-meta" style={{ marginTop: 4 }}>
                      {a.question} → <strong>{a.answer || "(blank)"}</strong>{" "}
                      {a.matched ? "✓" : "✗"}
                    </div>
                  ))}
                </div>
              )}

              {c.proofImages?.length > 0 && (
                <div style={{ display: "flex", gap: 6, marginTop: 8, flexWrap: "wrap" }}>
                  {c.proofImages.map((p, i) => (
                    <a key={i} href={p.url} target="_blank" rel="noreferrer">
                      <img
                        src={p.url}
                        alt=""
                        width="64"
                        height="64"
                        style={{ objectFit: "cover", borderRadius: 8 }}
                      />
                    </a>
                  ))}
                </div>
              )}

              {c.status === "pending" && !isArchived && (
                <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
                  <button
                    className="btn btn-lime btn-sm"
                    onClick={() => reviewClaim(c._id, "approved")}
                  >
                    Approve &amp; share contact
                  </button>
                  <button
                    className="btn btn-secondary btn-sm"
                    onClick={() => reviewClaim(c._id, "rejected")}
                  >
                    Reject
                  </button>
                  <button className="btn btn-ghost btn-sm" onClick={() => reportScam(c._id)}>
                    Report scam
                  </button>
                </div>
              )}

              {c.status === "approved" && !c.handoverCompleted && (
                <div className="notice notice-ok" style={{ marginTop: 10 }}>
                  <strong>Contact unlocked.</strong> Handover PIN:{" "}
                  <strong>{c.handoverPin}</strong> (share only in person)
                  <div className="code-row">
                    <input
                      className="input"
                      placeholder="Claimant's Claim Code (BTM-XXXX)"
                      value={claimCode}
                      onChange={(e) => setClaimCode(e.target.value)}
                    />
                    <button
                      className="btn btn-lime btn-sm"
                      onClick={() => completeHandover(c._id)}
                    >
                      Confirm handover
                    </button>
                  </div>
                  <button
                    className="btn btn-ghost btn-sm"
                    style={{ marginTop: 6 }}
                    onClick={() => reportScam(c._id)}
                  >
                    Report scam
                  </button>
                </div>
              )}

              {c.handoverCompleted && (
                <div className="notice notice-ok">Handover completed &amp; archived.</div>
              )}
            </div>
          ))}
        </section>
      )}

      {/* Non-owner claim/finder submission section */}
      {!item.mine && !isArchived && (
        <section className="claim-card" id="claim-card" style={{ marginTop: 22 }}>
          <h3>{isLostItem ? "I found this item" : "Ownership claim"}</h3>

          {myClaim && (
            <div
              className={`notice ${myClaim.status === "approved" ? "notice-ok" : "notice-warn"}`}
            >
              Your {isLostItem ? "found report" : "claim"} is{" "}
              <strong>{myClaim.status}</strong>. Claim Code:{" "}
              <strong>{myClaim.claimCode}</strong>.
            </div>
          )}

          {myClaim?.status === "approved" && !myClaim.handoverCompleted && (
            <div className="notice notice-ok">
              <strong>Verify handover in person</strong>
              <p className="item-meta">
                Show Claim Code <strong>{myClaim.claimCode}</strong>, then enter their 6-digit
                Handover PIN.
              </p>
              <div className="code-row">
                <input
                  className="input"
                  placeholder="6-digit Handover PIN"
                  value={handoverPin}
                  onChange={(e) =>
                    setHandoverPin(e.target.value.replace(/\D/g, "").slice(0, 6))
                  }
                />
                <button
                  className="btn btn-lime btn-sm"
                  onClick={() => completeHandover(myClaim._id)}
                >
                  Confirm received
                </button>
              </div>
              <button
                className="btn btn-ghost btn-sm"
                style={{ marginTop: 6 }}
                onClick={() => reportScam(myClaim._id)}
              >
                Report scam
              </button>
            </div>
          )}

          {myClaim?.handoverCompleted && (
            <div className="notice notice-ok">
              Handover completed. Item delivered &amp; archived.
            </div>
          )}

          {(!myClaim || myClaim.status === "rejected") &&
            item.status === "open" &&
            (showClaim ? (
              <form className="form-grid" onSubmit={submitClaim} style={{ marginTop: 10 }}>
                <div className="notice notice-info">
                  <strong>
                    {isLostItem
                      ? "Answer the owner's security questions to prove you found it"
                      : "Answer the reporter's secret questions to prove ownership"}
                  </strong>
                  {item.secretQuestions?.length > 0 ? (
                    item.secretQuestions.map((q, idx) => (
                      <div className="field" key={idx} style={{ marginTop: 8 }}>
                        <label>{q.question}</label>
                        <input
                          className="input"
                          value={secretInputs[idx] || ""}
                          onChange={(e) =>
                            setSecretInputs((p) => ({ ...p, [idx]: e.target.value }))
                          }
                          placeholder="Your answer"
                          required
                        />
                      </div>
                    ))
                  ) : (
                    <p className="item-meta" style={{ marginTop: 6 }}>
                      No security questions set. Describe details below.
                    </p>
                  )}
                </div>

                <div className="field">
                  <label>
                    {isLostItem
                      ? "Where and how did you find it?"
                      : "Identifying characteristics"}
                  </label>
                  <textarea className="textarea" name="characteristics" required />
                </div>

                <div className="field">
                  <label>
                    {isLostItem ? "Share your contact (optional)" : "Extra details (optional)"}
                  </label>
                  <input
                    className="input"
                    name={isLostItem ? "submitterContact" : "extraDetails"}
                    placeholder={
                      isLostItem ? "Phone or email" : "Where and when did you lose it?"
                    }
                  />
                </div>

                {!isLostItem && (
                  <div className="field">
                    <label>Your contact (optional — shown after owner approves)</label>
                    <input className="input" name="submitterContact" placeholder="Phone or email" />
                  </div>
                )}

                <div className="field">
                  <label>Proof photos (up to 3)</label>
                  <input className="input" type="file" name="proofImages" accept="image/*" multiple />
                </div>

                <button className="btn btn-lime" disabled={claimBusy}>
                  {claimBusy ? "Sending..." : isLostItem ? "Send to owner" : "Submit claim"}
                </button>
              </form>
            ) : (
              <button className="btn btn-secondary" onClick={() => setShowClaim(true)}>
                {isLostItem ? "I found this item" : "Submit ownership claim"}
              </button>
            ))}
        </section>
      )}

      {message && <div className="notice notice-warn">{message}</div>}
    </div>
  );
}