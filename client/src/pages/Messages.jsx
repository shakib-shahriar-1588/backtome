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
  if (d.toDateString() === now.toDateString()) return formatTime(dateStr);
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
  return d
    .toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
    .toUpperCase();
}

function Avatar({ name = "U", url = "", size = 38 }) {
  const [broken, setBroken] = useState(false);
  const initial = (name || "U").trim()[0]?.toUpperCase() || "U";

  if (url && !broken) {
    return (
      <img
        src={url}
        alt={name}
        onError={() => setBroken(true)}
        style={{
          width: size,
          height: size,
          borderRadius: "50%",
          objectFit: "cover",
          flexShrink: 0,
          display: "block",
        }}
      />
    );
  }

  return (
    <span
      className="wa-avatar-fallback"
      style={{
        width: size,
        height: size,
        fontSize: Math.max(12, size * 0.4),
        flexShrink: 0,
      }}
    >
      {initial}
    </span>
  );
}

export default function Messages({ user, onRead }) {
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

  const [showNewModal, setShowNewModal] = useState(false);
  const [allUsers, setAllUsers] = useState([]);
  const [userSearch, setUserSearch] = useState("");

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
        onRead?.();
      })
      .catch((err) => setError(err.message));
  }, [id, loadList, onRead]);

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
    const t = setInterval(loadChat, 6000);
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

  async function openNewChatModal() {
    setShowNewModal(true);
    setUserSearch("");
    try {
      const list = await api("/messages/users");
      setAllUsers(list || []);
    } catch (err) {
      setError(err.message);
    }
  }

  async function startChatWithUser(targetId) {
    setShowNewModal(false);
    try {
      const c = await api("/messages/conversations", "POST", { userId: targetId });
      navigate(`/messages/${c._id}`);
    } catch (err) {
      setError(err.message);
    }
  }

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
        if (!confirm(`Block ${active.otherUser.name}?`)) return;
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

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return allUsers;
    return allUsers.filter((u) =>
      `${u.name || ""} ${u.email || ""}`.toLowerCase().includes(q)
    );
  }, [allUsers, userSearch]);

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

  const otherUserId = active?.otherUser?._id;

  return (
    <div className={`wa-shell ${id ? "has-chat" : ""}`}>
      {/* LEFT SIDEBAR */}
      <aside className="wa-sidebar">
        <div className="wa-sidebar-top">
          <div className="wa-sidebar-user">
            <Avatar name={user?.name} url={user?.avatar} size={34} />
            <span>Chats</span>
          </div>
          <button type="button" className="wa-top-action" onClick={openNewChatModal}>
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
                Click “+ New chat” or open an item and click “Message owner / finder”.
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
                  <Avatar name={c.other?.name} url={c.other?.avatar} size={42} />
                  <div className="wa-conv-main">
                    <div className="wa-conv-top">
                      <strong>{c.other?.name || "User"}</strong>
                      <small>{formatListTime(c.lastMessageAt)}</small>
                    </div>
                    <div className="wa-conv-bottom">
                      <span className="wa-conv-preview">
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
                Select a conversation on the left, or click “+ New chat” to message another user.
              </p>
              <button
                type="button"
                className="btn btn-lime btn-sm"
                style={{ marginTop: 12 }}
                onClick={openNewChatModal}
              >
                + Start a new chat
              </button>
            </div>
          </div>
        ) : (
          <>
            <header className="wa-chat-head">
              <div className="wa-chat-head-left">
                <button
                  type="button"
                  className="wa-back-btn"
                  onClick={() => navigate("/messages")}
                  title="Back"
                >
                  ←
                </button>
                <Avatar name={active?.otherUser?.name} url={active?.otherUser?.avatar} size={38} />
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

            <div className="wa-notice-bar">
              🔒 Messages are private between you and the other person. Never send money, OTP, or
              advance payment before verifying the item in person.
            </div>

            <div className="wa-messages">
              {messageBlocks.length === 0 && (
                <div className="wa-no-msgs">No messages yet. Say hello 👋</div>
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

                // Blue ticks ONLY when the other participant has read this message
                const readByOther =
                  mine &&
                  otherUserId &&
                  Array.isArray(m.readBy) &&
                  m.readBy.some((uid) => String(uid) === String(otherUserId));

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
                        {mine && (
                          <span className={`wa-ticks ${readByOther ? "read" : ""}`}>
                            {readByOther ? "✓✓" : "✓"}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
              <div ref={bottomRef} />
            </div>

            {active?.blocked ? (
              <div className="wa-blocked-bar">
                Messaging is blocked between you and {active?.otherUser?.name || "this user"}.
              </div>
            ) : (
              <form className="wa-composer" onSubmit={send}>
                {filePreviews.length > 0 && (
                  <div className="wa-attach-preview">
                    {filePreviews.map((p, i) => (
                      <div key={i} className="wa-attach-thumb">
                        <img src={p.url} alt="" />
                        <button type="button" onClick={clearFiles}>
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
                  <label htmlFor="wa-file-input" className="wa-clip-btn" title="Attach photo">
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
                    {busy ? "…" : "➤"}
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

      {/* NEW CHAT MODAL */}
      {showNewModal && (
        <div className="wa-modal-backdrop" onClick={() => setShowNewModal(false)}>
          <div className="wa-modal" onClick={(e) => e.stopPropagation()}>
            <div className="wa-modal-head">
              <strong>Start a new chat</strong>
              <button type="button" className="wa-modal-close" onClick={() => setShowNewModal(false)}>
                ×
              </button>
            </div>
            <div className="wa-modal-search">
              <input
                autoFocus
                placeholder="Search user by name or email..."
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
              />
            </div>
            <div className="wa-modal-list">
              {filteredUsers.length === 0 ? (
                <p className="item-meta" style={{ padding: 14 }}>
                  No users found.
                </p>
              ) : (
                filteredUsers.map((u) => (
                  <button
                    key={u._id}
                    type="button"
                    className="wa-user-pick"
                    onClick={() => startChatWithUser(u._id)}
                  >
                    <Avatar name={u.name} url={u.avatar} size={38} />
                    <div>
                      <strong>{u.name}</strong>
                      <small>{u.email}</small>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}