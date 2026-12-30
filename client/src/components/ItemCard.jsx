import { useState } from "react";
import { Link } from "react-router-dom";
import CategoryIcon from "./CategoryIcon.jsx";

export function itemPhoto(item) {
  if (item?.images?.length) return item.images[0].url;
  if (item?.imageUrl) return item.imageUrl;
  return null;
}

export function formatShortDate(dateStr) {
  if (!dateStr) return "";
  return new Date(dateStr).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

export default function ItemCard({ item, matchScore, active, onClick }) {
  const [broken, setBroken] = useState(false);
  const src = itemPhoto(item);
  const showImg = src && !broken;
  const isLost = item.type === "lost";

  const inner = (
    <>
      <div className="item-media">
        {showImg ? (
          <img src={src} alt={item.title} loading="lazy" onError={() => setBroken(true)} />
        ) : (
          <div className="item-media-icon">
            <CategoryIcon category={item.category} type={item.type} size={68} />
          </div>
        )}
        <div className="item-media-badges">
          {item.status === "returned" && <span className="badge badge-returned">Returned</span>}
          {item.status === "reserved" && <span className="badge badge-brand">Reserved</span>}
          {matchScore != null && (
            <span className="badge badge-match" style={{ marginLeft: "auto" }}>
              {matchScore}% match
            </span>
          )}
        </div>
      </div>
      <div className="item-body">
        <span className="item-type-tag">{isLost ? "LOST" : "FOUND"}</span>
        <h3>{item.title}</h3>
        <p className="item-meta-line">
          {item.upazila || item.location}
          {item.district ? `, ${item.district}` : ""} · {formatShortDate(item.date)}
        </p>
      </div>
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`item-card ${item.type} ${active ? "is-active" : ""}`}
      >
        {inner}
      </button>
    );
  }

  return (
    <Link to={`/items/${item._id}`} className={`item-card ${item.type} ${active ? "is-active" : ""}`}>
      {inner}
    </Link>
  );
}

export function CardsGrid({ items }) {
  if (!items.length) {
    return (
      <div className="card card-pad" style={{ textAlign: "center" }}>
        <p className="item-meta">No items reported yet.</p>
        <Link to="/post" className="btn btn-lime">Report an item</Link>
      </div>
    );
  }
  return (
    <div className="cards-grid">
      {items.map((i) => (
        <ItemCard key={i._id} item={i} />
      ))}
    </div>
  );
}