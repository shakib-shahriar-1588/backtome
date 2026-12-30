import { useEffect, useState } from "react";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

async function request(path = "", options = {}) {
  const res = await fetch(`${API_URL}/api/items${path}`, {
    ...options,
    headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message);
  return data;
}

export default function Items() {
  const [items, setItems] = useState([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState("");
  const [type, setType] = useState("all");
  const [onlyMine, setOnlyMine] = useState(false);

  const load = () => request().then(setItems).catch((err) => setMessage(err.message));

  useEffect(() => { load(); }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    const form = e.target;
    setBusy(true);
    setMessage("");
    try {
      await request("", { method: "POST", body: new FormData(form) });
      form.reset();
      setMessage("Item posted");
      load();
    } catch (err) {
      setMessage(err.message);
    }
    setBusy(false);
  }

  async function act(path, method) {
    try {
      await request(path, { method });
      setMessage("Updated");
      load();
    } catch (err) {
      setMessage(err.message);
    }
  }

  const shown = items.filter((item) => {
    const text = `${item.title} ${item.description} ${item.location}`.toLowerCase();
    return (
      text.includes(search.trim().toLowerCase()) &&
      (type === "all" || item.type === type) &&
      (!onlyMine || item.mine)
    );
  });

  return (
    <>
      <h2>Post an item</h2>
      <form onSubmit={handleSubmit}>
        <select name="type">
          <option value="lost">I lost something</option>
          <option value="found">I found something</option>
        </select>
        <input name="title" placeholder="Item name" required />
        <textarea name="description" placeholder="Description" required />
        <input name="location" placeholder="Location" required />
        <input name="date" type="date" required />
        <input name="contact" placeholder="Phone or email (shown to other users)" required />
        <input name="image" type="file" accept="image/jpeg,image/png,image/webp" />
        <button disabled={busy}>{busy ? "Posting..." : "Post item"}</button>
      </form>
      <p>{message}</p>

      <h2>Browse items</h2>
      <div className="filters">
        <input placeholder="Search items" value={search} onChange={(e) => setSearch(e.target.value)} />
        <select value={type} onChange={(e) => setType(e.target.value)}>
          <option value="all">Lost and found</option>
          <option value="lost">Lost only</option>
          <option value="found">Found only</option>
        </select>
        <label>
          <input type="checkbox" checked={onlyMine} onChange={(e) => setOnlyMine(e.target.checked)} />
          My posts only
        </label>
      </div>

      {shown.length === 0 && <p>No items to show.</p>}

      {shown.map((item) => (
        <article key={item._id}>
          {item.imageUrl && <img src={item.imageUrl} alt={item.title} />}
          <h3>{item.type === "lost" ? "Lost" : "Found"}: {item.title}</h3>
          {item.status === "returned" && <p className="returned">Returned to owner</p>}
          <p>{item.description}</p>
          <p>{item.location}, {new Date(item.date).toLocaleDateString()}</p>
          <p>Posted by {item.owner?.name}</p>
          {item.contact && <p>Contact: {item.contact}</p>}
          {item.mine && (
            <div className="actions">
              <button onClick={() => act(`/${item._id}/status`, "PATCH")}>
                {item.status === "returned" ? "Reopen" : "Mark as returned"}
              </button>
              <button className="danger" onClick={() => confirm("Delete this post?") && act(`/${item._id}`, "DELETE")}>
                Delete
              </button>
            </div>
          )}
        </article>
      ))}
    </>
  );
}