import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api } from "../api.js";

export default function Messages({ user }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const [conversations, setConversations] = useState([]);
  const [active, setActive] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const bottomRef = useRef(null);

  const loadList = useCallback(() => {
    api("/messages/conversations").then(setConversations).catch(() => {});
  }, []);

  const loadChat = useCallback(() => {
    if (!id) return;
    api(`/messages/conversations/${id}`)
      .then((data) => {
        setActive(data);
        setMessages(data.messages || []);
        loadList();
      })
      .catch(() => {});
  }, [id, loadList]);

  useEffect(() => {
    loadList();
    if (!id) return;
    loadChat();
    const t = setInterval(loadChat, 8000);
    return () => clearInterval(t);
  }, [id, loadList, loadChat]);

  useEffect(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), [messages.length]);

  async function send(e) {
    e.preventDefault();
    if (!text.trim()) return;
    setBusy(true);
    try {
      await api(`/messages/conversations/${id}/messages`, "POST", { text });
      setText("");
      await loadChat();
    } catch (err) {
      alert(err.message);
    }
    setBusy(false);
  }

  return (
    <div className="inbox-layout">
      <aside className="inbox-list">
        <div className="inbox-list-head">Messages</div>
        {!conversations.length && <p className="item-meta" style={{ padding: 16 }}>No conversations yet. Open an item and click “Message reporter”.</p>}
        {conversations.map((c) => (
          <div key={c._id} className={`conv-row ${id === c._id ? "active" : ""}`} onClick={() => navigate(`/messages/${c._id}`)}>
            <div>
              <strong>{c.other?.name || "User"}</strong>
              <small>{c.item?.title}</small>
              <small style={{ display: "block" }}>{c.lastMessage || "No messages yet"}</small>
            </div>
            {c.unreadCount > 0 && <span className="badge badge-lost">{c.unreadCount}</span>}
          </div>
        ))}
      </aside>

      <section className="inbox-thread">
        {!id ? (
          <div className="page" style={{ textAlign: "center", margin: "auto" }}>
            <h2>Select a conversation</h2>
            <p className="item-meta">Messages stay private between you and the other person.</p>
          </div>
        ) : (
          <>
            <div className="thread-head">
              <div>
                <strong>{active?.otherUser?.name || "Chat"}</strong>
                {active?.item && <div className="item-meta">{active.item.type.toUpperCase()}: {active.item.title}</div>}
              </div>
              {active?.blocked && <span className="badge badge-lost">Blocked</span>}
            </div>

            <div className="thread-messages">
              {messages.map((m) => {
                const mine = String(m.sender?._id || m.sender) === String(user?.id);
                return (
                  <div key={m._id} className={`msg ${mine ? "mine" : ""}`}>
                    {m.text && <div>{m.text}</div>}
                    {m.images?.map((img, i) => <img key={i} src={img.url} alt="" width="120" style={{ borderRadius: 8, marginTop: 6 }} />)}
                    <small>{new Date(m.createdAt).toLocaleString()}</small>
                  </div>
                );
              })}
              <div ref={bottomRef} />
            </div>

            {!active?.blocked && (
              <form className="thread-compose" onSubmit={send}>
                <div className="search-row" style={{ margin: 0, boxShadow: "none" }}>
                  <input placeholder="Write a message..." value={text} onChange={(e) => setText(e.target.value)} />
                  <button className="btn btn-brand" disabled={busy}>{busy ? "..." : "Send"}</button>
                </div>
              </form>
            )}
          </>
        )}
      </section>
    </div>
  );
}