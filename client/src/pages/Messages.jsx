import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api } from "../api.js";

function formatTime(dateStr) {
  if (!dateStr) return "";
  return new Date(dateStr).toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatListTime(dateStr) {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  if (sameDay) return formatTime(dateStr);
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit" });
}

function formatDayLabel(dateStr) {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  const now = new Date();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);

  if (d.toDateString() === now.toDateString()) return "TODAY";
  if (d.toDateString() === yesterday.toDateString()) return "YESTERDAY";
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }).toUpperCase();
}

function Avatar({ name = "U", url = "", size = 38 }) {
  const initial = (name || "U").trim()[0]?.toUpperCase() || "U";
  if (url) {
    return (
      <img
        src={url}
        alt=""
        style={{
          width: size,
          height: size,
          borderRadius: "50%",
          objectFit: "cover",
          flexShrink: 0,
        }}
      />
    );
  }
  return (
    <span
      style={{
        width: size,
        height: size,
        borderRadius: "50%",
        background: "var(--brand)",
        color: "#fff",
        display: "grid",
        placeItems: "center",
        fontWeight: 800,
        fontSize: size * 0.4,
        flexShrink: 0,
      }}
    >
      {initial}
    </span>
  );
}

export default function Messages({ user }) {
  const { id } = useParams();
  const navigate = useNavigate();

  const [conversations, setConversations] = useState([]);
  const [search, setSearch] = useState("");
  const [active, setActive] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [files, setFiles] = useState([]);
  const [filePreviews, setFilePreviews] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const bottomRef = useRef(null);
  const fileInputRef = useRef(null);

  const loadList = useCallback(() => {
    api("/messages/conversations")
      .then((list) => setConversations(list || []))
      .catch(() => {});
  }, []);

  const loadChat = useCallback(() => {
    if (!id) {
      setActive(null);
      setMessages([]);
      return;
    }
    api(`/messages/conversations/${id}`)
      .then((data) => {
        setActive(data);
        setMessages(data.messages || []);
        loadList();
      })
      .catch((err) => setError(err.message));
  }, [id, loadList]);

  useEffect(() => {
    loadList();
  }, [loadList]);

  useEffect(() => {
    setError("");
    setFiles([]);
    setFilePreviews([]);
    if (!id) {
      setActive(null);
      setMessages([]);
      return;
    }
    loadChat();
    const t = setInterval(loadChat, 7000);
    return () => clearInterval(t);
  }, [id, loadChat]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  useEffect(() => {
    return () => {
      filePreviews.forEach((p) => URL.revokeObjectURL(p.url));
    };
  }, [filePreviews]);

  function handleFileSelect(e) {
    const picked = Array.from(e.target.files || []).slice(0, 3);
    if (!picked.length) return;
    const nextPreviews = picked.map((f) => ({
      name: f.name,
      url: URL.createObjectURL(f),
    }));
    setFiles(picked);
    setFilePreviews(nextPreviews);
  }

  function clearFiles() {
    filePreviews.forEach((p) => URL.revokeObjectURL(p.url));
    setFiles([]);
    setFilePreviews([]);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  async function send(e) {
    e.preventDefault();
    if (!text.trim() && !files.length) return;
    setBusy(true);
    setError("");
    try {
      const fd = new FormData();
      fd.append("text", text.trim());
      files.forEach((f) => fd.append("images", f));
      await api(`/messages/conversations/${id}/messages`, "POST", fd);
      setText("");
      clearFiles();
      await loadChat();
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  }

  async function toggleBlock() {
    if (!active?.otherUser?._id) return;
    try {
      if (active.blocked) {
        await api(`/safety/block/${active.otherUser._id}`, "DELETE");
      } else {
        if (!confirm(`Block ${active.otherUser.name}? They will not be able to message you.`)) return;
        await api(`/safety/block/${active.otherUser._id}`, "POST");
      }
      await loadChat();
    } catch (err) {
      setError(err.message);
    }
  }

  async function reportUser() {
    if (!active?.otherUser?._id) return;
    const reason = prompt("Reason for reporting (Spam / Fake report / Asked for money / Abusive):");
    if (!reason) return;
    try {
      await api("/safety/reports", "POST", {
        reportedUser: active.otherUser._id,
        item: active.item?._id,
        reason,
      });
      setError("");
      alert("Report submitted. Thank you.");
    } catch (err) {
      setError(err.message);
    }
  }

  const filteredConversations = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter((c) =>
      `${c.other?.name || ""} ${c.item?.title || ""} ${c.lastMessage || ""}`
        .toLowerCase()
        .includes(q)
    );
  }, [conversations, search]);

  // Group messages with day dividers
  const messageBlocks = useMemo(() => {
    const blocks = [];
    let lastDay = "";
    for (const m of messages) {
      const day = new Date(m.createdAt).toDateString();
      if (day !== lastDay) {
        blocks.push({ type: "day", label: formatDayLabel(m.createdAt), key: `day-${m._id}` });
        lastDay = day;
      }
      blocks.push({ type: "msg", msg: m, key: m._id });
    }
    return blocks;
  }, [messages]);

  return (
    <div className={`wa-shell ${id ? "has-chat" : ""}`}>
      {/* LEFT SIDEBAR */}
      <aside className="wa-sidebar">
        <div className="wa-sidebar-top">
          <div className="wa-sidebar-user">
            <Avatar name={user?.name} url={user?.avatar} size={34} />
            <span>Chats</span>
          </div>
          <button
            type="button"
            className="wa-top-action"
            onClick={() => navigate("/browse")}
            title="Find an item to message about"
          >
            + New chat
          </button>
        </div>

        <div className="wa-search-wrap">
          <div className="wa-search-box">
            <span className="wa-search-icon">⌕</span>
            <input
              placeholder="Search or start a new chat"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search && (
              <button type="button" className="wa-clear-btn" onClick={() => setSearch("")}>
                ×
              </button>
            )}
          </div>
        </div>

        <div className="wa-conv-list">
          {filteredConversations.length === 0 ? (
            <div className="wa-empty-side">
              <strong>No conversations yet</strong>
              <p className="item-meta">
                Open any item and click “Message owner” or “Message finder” to start a private chat.
              </p>
            </div>
          ) : (
            filteredConversations.map((c) => {
              const isSelected = String(c._id) === String(id);
              const unread = c.unreadCount || 0;
              return (
                <button
                  key={c._id}
                  type="button"
                  onClick={() => navigate(`/messages/${c._id}`)}
                  className={`wa-conv-row ${isSelected ? "active" : ""}`}
                >
                  <Avatar name={c.other?.name} size={42} />
                  <div className="wa-conv-main">
                    <div className="wa-conv-top">
                      <strong>{c.other?.name || "User"}</strong>
                      <small>{formatListTime(c.lastMessageAt)}</small>
                    </div>
                    <div className="wa-conv-bottom">
                      <span className="wa-conv-preview">
                        {c.item?.title ? `Re: ${c.item.title} · ` : ""}
                        {c.lastMessage || "Start chatting"}
                      </span>
                      {unread > 0 && <span className="wa-unread-dot">{unread}</span>}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* RIGHT THREAD PANE */}
      <section className="wa-chat">
        {!id ? (
          <div className="wa-no-chat">
            <div className="wa-no-chat-box">
              <div className="wa-no-chat-icon">💬</div>
              <h3>BackToMe Private Messages</h3>
              <p className="item-meta">
                Select a conversation on the left, or open a lost/found item and click “Message owner / finder”.
              </p>
            </div>
          </div>
        ) : (
          <>
            {/* Chat top bar */}
            <header className="wa-chat-head">
              <div className="wa-chat-head-left">
                <button
                  type="button"
                  className="wa-back-btn"
                  onClick={() => navigate("/messages")}
                  title="Back to conversations"
                >
                  ←
                </button>
                <Avatar name={active?.otherUser?.name} size={38} />
                <div>
                  <strong className="wa-chat-name">{active?.otherUser?.name || "Chat"}</strong>
                  {active?.item && (
                    <div className="wa-chat-item-link">
                      <a href={`/items/${active.item._id}`}>
                        {active.item.type === "lost" ? "Lost" : "Found"}: {active.item.title} →
                      </a>
                    </div>
                  )}
                </div>
              </div>

              <div className="wa-chat-head-actions">
                <button type="button" className="btn btn-secondary btn-sm" onClick={toggleBlock}>
                  {active?.blocked ? "Unblock" : "Block"}
                </button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={reportUser}>
                  Report
                </button>
              </div>
            </header>

            {/* Safety / private banner (like WhatsApp encryption bar) */}
            <div className="wa-notice-bar">
              🔒 Messages are private between you and the other person. Never send money, OTP, or
              advance payment before verifying the item in person.
            </div>

            {/* Message bubbles */}
            <div className="wa-messages">
              {messageBlocks.length === 0 && (
                <div className="wa-no-msgs">
                  No messages yet. Say hello and share details about the item.
                </div>
              )}

              {messageBlocks.map((block) => {
                if (block.type === "day") {
                  return (
                    <div key={block.key} className="wa-day-divider">
                      <span>{block.label}</span>
                    </div>
                  );
                }

                const m = block.msg;
                const mine = String(m.sender?._id || m.sender) === String(user?.id);

                return (
                  <div key={block.key} className={`wa-bubble-row ${mine ? "mine" : "theirs"}`}>
                    <div className={`wa-bubble ${mine ? "mine" : "theirs"}`}>
                      {m.text && <div className="wa-bubble-text">{m.text}</div>}

                      {m.images?.length > 0 && (
                        <div className="wa-bubble-imgs">
                          {m.images.map((img, idx) => (
                            <a key={idx} href={img.url} target="_blank" rel="noreferrer">
                              <img src={img.url} alt="attachment" />
                            </a>
                          ))}
                        </div>
                      )}

                      <div className="wa-bubble-meta">
                        <span>{formatTime(m.createdAt)}</span>
                        {mine && <span className="wa-ticks">✓✓</span>}
                      </div>
                    </div>
                  </div>
                );
              })}
              <div ref={bottomRef} />
            </div>

            {/* Composer */}
            {active?.blocked ? (
              <div className="wa-blocked-bar">
                Messaging is blocked between you and {active?.otherUser?.name || "this user"}. Unblock
                above to send messages.
              </div>
            ) : (
              <form className="wa-composer" onSubmit={send}>
                {filePreviews.length > 0 && (
                  <div className="wa-attach-preview">
                    {filePreviews.map((p, i) => (
                      <div key={i} className="wa-attach-thumb">
                        <img src={p.url} alt="" />
                        <button type="button" onClick={clearFiles} title="Remove">
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="wa-composer-row">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    className="sr-only"
                    id="wa-file-input"
                    onChange={handleFileSelect}
                  />
                  <label htmlFor="wa-file-input" className="wa-clip-btn" title="Attach photos">
                    📎
                  </label>

                  <input
                    className="wa-input"
                    placeholder="Type a message here..."
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    autoComplete="off"
                  />

                  <button
                    type="submit"
                    className="wa-send-btn"
                    disabled={busy || (!text.trim() && !files.length)}
                    title="Send"
                  >
                    {busy ? "..." : "➤"}
                  </button>
                </div>
              </form>
            )}

            {error && (
              <div className="notice notice-warn" style={{ margin: "0 12px 8px" }}>
                {error}
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}