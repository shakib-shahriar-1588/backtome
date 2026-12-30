import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import ItemCard from "../components/ItemCard.jsx";
import MapView from "../components/MapView.jsx";
import { CATEGORIES, DISTRICTS } from "../api.js";

export default function Browse({ items }) {
  const [params] = useSearchParams();
  const [search, setSearch] = useState(params.get("q") || "");
  const [type, setType] = useState(params.get("type") || "");
  const [category, setCategory] = useState(params.get("category") || "");
  const [district, setDistrict] = useState(params.get("district") || "");
  const [area, setArea] = useState(params.get("area") || "");
  const [withinDays, setWithinDays] = useState("");
  const [sort, setSort] = useState("new");
  const [view, setView] = useState("grid");
  const [selectedId, setSelectedId] = useState(null);

  const counts = useMemo(() => {
    const base = items.filter((i) => {
      const text = `${i.title} ${i.description} ${i.location} ${i.upazila || ""} ${i.district || ""}`.toLowerCase();
      if (search && !text.includes(search.toLowerCase())) return false;
      if (category && (i.category || "Other") !== category) return false;
      if (district && i.district !== district) return false;
      if (area && !`${i.upazila || ""} ${i.location || ""}`.toLowerCase().includes(area.toLowerCase())) return false;
      if (withinDays && Date.now() - new Date(i.date).getTime() > Number(withinDays) * 86400000) return false;
      return true;
    });
    return {
      all: base.length,
      lost: base.filter((i) => i.type === "lost").length,
      found: base.filter((i) => i.type === "found").length,
    };
  }, [items, search, category, district, area, withinDays]);

  const shown = useMemo(() => {
    const list = items.filter((i) => {
      const text = `${i.title} ${i.description} ${i.location} ${i.upazila || ""} ${i.district || ""}`.toLowerCase();
      if (search && !text.includes(search.toLowerCase())) return false;
      if (type && i.type !== type) return false;
      if (category && (i.category || "Other") !== category) return false;
      if (district && i.district !== district) return false;
      if (area && !`${i.upazila || ""} ${i.location || ""}`.toLowerCase().includes(area.toLowerCase())) return false;
      if (withinDays && Date.now() - new Date(i.date).getTime() > Number(withinDays) * 86400000) return false;
      return true;
    });
    return sort === "old" ? [...list].reverse() : list;
  }, [items, search, type, category, district, area, withinDays, sort]);

  return (
    <div className="page-wide">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: 14 }}>
        <h1 style={{ margin: 0, fontSize: "clamp(1.5rem, 2.6vw, 2.1rem)" }}>Browse items</h1>
        <Link className="btn btn-lime" to="/post">Report item</Link>
      </div>

      <div className="browse-bar">
        <input
          className="input"
          placeholder="Search by name or keyword"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => {
            setSearch(""); setType(""); setCategory(""); setDistrict(""); setArea(""); setWithinDays("");
          }}
        >
          Reset
        </button>
      </div>

      <div className="filter-card">
        <div className="filter-grid">
          <div className="field">
            <label>Category</label>
            <select className="select" value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="">All categories</option>
              {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
          <div className="field">
            <label>District</label>
            <select className="select" value={district} onChange={(e) => setDistrict(e.target.value)}>
              <option value="">All districts</option>
              {DISTRICTS.map((d) => <option key={d}>{d}</option>)}
            </select>
          </div>
          <div className="field">
            <label>Upazila / area</label>
            <input className="input" placeholder="e.g. Dhanmondi" value={area} onChange={(e) => setArea(e.target.value)} />
          </div>
          <div className="field">
            <label>Within</label>
            <select className="select" value={withinDays} onChange={(e) => setWithinDays(e.target.value)}>
              <option value="">Any time</option>
              <option value="3">Last 3 days</option>
              <option value="7">Last 7 days</option>
              <option value="30">Last month</option>
            </select>
          </div>
        </div>
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 14 }}>
        <div className="segmented-pills">
          <button className={type === "" ? "active" : ""} onClick={() => setType("")}>All {counts.all}</button>
          <button className={type === "lost" ? "active lost" : ""} onClick={() => setType("lost")}>Lost {counts.lost}</button>
          <button className={type === "found" ? "active found" : ""} onClick={() => setType("found")}>Found {counts.found}</button>
        </div>

        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <div className="segmented-pills">
            <button className={view === "grid" ? "active" : ""} onClick={() => setView("grid")}>Grid</button>
            <button className={view === "split" ? "active" : ""} onClick={() => setView("split")}>Map</button>
          </div>
          <select className="select" style={{ width: "auto" }} value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="new">Newest first</option>
            <option value="old">Oldest first</option>
          </select>
        </div>
      </div>

      {view === "split" ? (
        <div className="split-layout">
          <div className="split-list">
            {shown.map((i) => (
              <ItemCard
                key={i._id}
                item={i}
                active={String(selectedId) === String(i._id)}
                onClick={() => setSelectedId(i._id)}
              />
            ))}
          </div>
          <div className="split-map">
            <MapView items={shown} height={540} selectedId={selectedId} onSelect={(it) => setSelectedId(it._id)} />
          </div>
        </div>
      ) : (
        <div className="cards-grid">
          {shown.map((i) => <ItemCard key={i._id} item={i} />)}
        </div>
      )}
    </div>
  );
}