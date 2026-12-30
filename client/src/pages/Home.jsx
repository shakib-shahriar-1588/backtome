import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { CardsGrid } from "../components/ItemCard.jsx";
import CategoryIcon from "../components/CategoryIcon.jsx";
import { api, DISTRICTS } from "../api.js";

const QUICK_CATS = ["All", "Electronics", "Keys", "Bags", "Documents", "Wallets and bags"];

export default function Home({ user, items }) {
  const navigate = useNavigate();
  const [mode, setMode] = useState("lost");
  const [query, setQuery] = useState("");
  const [place, setPlace] = useState("");
  const [cat, setCat] = useState("All");
  const [announcements, setAnnouncements] = useState([]);

  useEffect(() => {
    if (!user) return;
    api("/announcements").then(setAnnouncements).catch(() => {});
  }, [user]);

  function search(e) {
    e.preventDefault();
    const p = new URLSearchParams();
    if (query.trim()) p.set("q", query.trim());
    if (place) p.set("district", place);
    if (mode) p.set("type", mode);
    navigate(`/browse?${p.toString()}`);
  }

  const filtered = cat === "All" ? items : items.filter((i) => i.category === cat);
  const lostSample = items.find((i) => i.type === "lost") || {
    title: "Brown leather wallet", upazila: "Dhanmondi 27", date: "2026-12-24", category: "Wallets and bags",
  };
  const foundSample = items.find((i) => i.type === "found") || {
    title: "Men's wallet, brown", upazila: "Dhanmondi Lake", date: "2026-12-24", category: "Wallets and bags",
  };

  return (
    <>
      {announcements.length > 0 && (
        <div className="page" style={{ paddingBottom: 0 }}>
          <div className="notice notice-warn">
            <strong>{announcements[0].title}:</strong> {announcements[0].body}
          </div>
        </div>
      )}

      <section className="home-hero">
        <div>
          <span className="hero-kicker">Lost and found, made for Bangladesh</span>
          <h1 className="hero-title">
            Lost something?<br />Let’s bring it back to you.
          </h1>
          <p className="hero-lead">
            Report what you lost or found. BackToMe compares names, categories, places and dates, then tells you when two reports look like the same item.
          </p>

          <div className="hero-toggle-row">
            <button
              type="button"
              className={`pill-btn ${mode === "lost" ? "active-lost" : ""}`}
              onClick={() => setMode("lost")}
            >
              I lost something
            </button>
            <button
              type="button"
              className={`pill-btn ${mode === "found" ? "active-found" : ""}`}
              onClick={() => setMode("found")}
            >
              I found something
            </button>
          </div>

          <form className="hero-search-box" onSubmit={search}>
            <input placeholder="Wallet, phone, ID card..." value={query} onChange={(e) => setQuery(e.target.value)} />
            <select value={place} onChange={(e) => setPlace(e.target.value)}>
              <option value="">District or upazila</option>
              {DISTRICTS.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
            <button className="btn btn-lime">Search</button>
          </form>
        </div>

        <aside className="match-preview">
          <div className="match-preview-top">
            <span className="badge badge-found">Possible match</span>
            <span className="badge badge-match">92% match</span>
          </div>

          <div className="match-pair-grid">
            <div className="match-mini-card lost">
              <div className="match-mini-icon">
                <CategoryIcon category={lostSample.category} type="lost" size={34} />
              </div>
              <span className="mini-type">LOST</span>
              <strong>{lostSample.title}</strong>
              <small>{lostSample.upazila || lostSample.location} · 24 Dec, 6 PM</small>
            </div>

            <div className="match-arrow">↔</div>

            <div className="match-mini-card found">
              <div className="match-mini-icon">
                <CategoryIcon category={foundSample.category} type="found" size={34} />
              </div>
              <span className="mini-type">FOUND</span>
              <strong>{foundSample.title}</strong>
              <small>{foundSample.upazila || foundSample.location} · 24 Dec, 8 PM</small>
            </div>
          </div>

          <Link
            to={items[0] ? `/items/${items[0]._id}` : user ? "/browse" : "/register"}
            className="btn btn-lime btn-block"
            style={{ marginTop: 16 }}
          >
            Review this match
          </Link>
        </aside>
      </section>

      <section className="section-block">
        <div className="section-head">
          <h2>Recently reported</h2>
          <Link to="/browse" style={{ color: "var(--lime)", fontWeight: 700, fontSize: ".88rem" }}>
            View all reports →
          </Link>
        </div>

        <div className="chip-row">
          {QUICK_CATS.map((c) => (
            <button key={c} type="button" className={`chip ${cat === c ? "active" : ""}`} onClick={() => setCat(c)}>
              {c}
            </button>
          ))}
        </div>

        <CardsGrid items={filtered.slice(0, 8)} />
      </section>

      <section className="section-block" id="how-it-works">
        <h2>Three steps to get it back</h2>
        <div className="steps-grid">
          <div className="step-card">
            <span className="step-num">1</span>
            <h3>Report it</h3>
            <p className="item-meta">Add photos, category, place, time and the small details only you would know.</p>
          </div>
          <div className="step-card">
            <span className="step-num">2</span>
            <h3>Get matched</h3>
            <p className="item-meta">We notify you when a lost and a found report line up. You confirm or reject.</p>
          </div>
          <div className="step-card">
            <span className="step-num">3</span>
            <h3>Verify and collect</h3>
            <p className="item-meta">Prove ownership, chat privately and record the handover.</p>
          </div>
        </div>
      </section>

      <section className="privacy-banner" id="privacy">
        <div>
          <h2>Your details stay private</h2>
          <p>Phone numbers and email addresses are hidden by default. Items are released only after a claim is reviewed.</p>
        </div>
        <div className="privacy-tags">
          <span>Verified ownership claims</span>
          <span>Private in-app messaging</span>
          <span>Report and block users</span>
          <span>Admin moderation</span>
        </div>
      </section>
    </>
  );
}