import { useEffect, useState } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Link,
  NavLink,
  Navigate,
  useLocation,
} from "react-router-dom";
import { api } from "./api.js";
import Logo from "./components/Logo.jsx";

import Home from "./pages/Home.jsx";
import Browse from "./pages/Browse.jsx";
import Details from "./pages/Details.jsx";
import ItemForm from "./pages/ItemForm.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import Profile from "./pages/Profile.jsx";
import Settings from "./pages/Settings.jsx";
import Auth from "./pages/Auth.jsx";
import Messages from "./pages/Messages.jsx";
import Notifications from "./pages/Notifications.jsx";
import Admin from "./pages/Admin.jsx";
import Forgot from "./pages/Forgot.jsx";
import Reset from "./pages/Reset.jsx";
import Verify from "./pages/Verify.jsx";

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

const MailIcon = () => (
  <svg
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
  >
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <path d="m3 7 9 6 9-6" />
  </svg>
);

const BellIcon = () => (
  <svg
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
  >
    <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
    <path d="M13.73 21a2 2 0 0 1-3.46 0" />
  </svg>
);

const SunIcon = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
  >
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
  </svg>
);

const MoonIcon = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
  >
    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
  </svg>
);

export default function App() {
  const [theme, setTheme] = useState(() => localStorage.getItem("theme") || "dark");
  const [user, setUser] = useState(null);
  const [items, setItems] = useState(null);
  const [ready, setReady] = useState(!localStorage.getItem("token"));
  const [badges, setBadges] = useState({ notifications: 0, messages: 0 });
  const [menuOpen, setMenuOpen] = useState(false);
  const [userMenu, setUserMenu] = useState(false);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("theme", theme);
  }, [theme]);

  const toggleTheme = () => setTheme((t) => (t === "dark" ? "light" : "dark"));

  const reload = () => api("/items").then(setItems).catch(() => setItems([]));

  const loadBadges = () => {
    api("/notifications")
      .then((d) => setBadges((b) => ({ ...b, notifications: d.unread || 0 })))
      .catch(() => {});
    api("/messages/conversations")
      .then((list) =>
        setBadges((b) => ({
          ...b,
          messages: (list || []).reduce((s, c) => s + (c.unreadCount || 0), 0),
        }))
      )
      .catch(() => {});
  };

  useEffect(() => {
    if (ready) return;
    api("/auth/me")
      .then(setUser)
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);

  useEffect(() => {
    if (!user) return;
    reload();
    loadBadges();
    const t = setInterval(loadBadges, 20000);
    return () => clearInterval(t);
  }, [user?.id, user?.name]);

  if (!ready) return <div className="page">Loading BackToMe...</div>;

  const list = items || [];
  const guard = (page) => {
    if (!user) return <Navigate to="/login" />;
    return items ? page : <div className="page">Loading...</div>;
  };
  const adminGuard = (page) => {
    if (!user) return <Navigate to="/login" />;
    if (user.role !== "admin") return <Navigate to="/dashboard" />;
    return page;
  };

  const logout = () => {
    localStorage.removeItem("token");
    setUser(null);
    setItems(null);
    setMenuOpen(false);
    setUserMenu(false);
    setBadges({ notifications: 0, messages: 0 });
  };

  const auth = (isRegister) =>
    user ? (
      <Navigate to="/dashboard" />
    ) : (
      <Auth key={String(isRegister)} isRegister={isRegister} onLogin={setUser} />
    );

  return (
    <BrowserRouter>
      <ScrollToTop />
      <div className="app-shell">
        <header className="site-header">
          <div className="nav-wrap">
            <Link
              to="/"
              className="brand"
              onClick={() => setMenuOpen(false)}
              aria-label="BackToMe home"
            >
              <Logo height={38} />
            </Link>

            <nav
              className={`nav-links ${menuOpen ? "open" : ""}`}
              onClick={() => setMenuOpen(false)}
            >
              <NavLink to="/browse">Browse items</NavLink>
              <a href="/#how-it-works">How it works</a>
              <a href="/#privacy">Privacy</a>
              {user && <NavLink to="/dashboard">Dashboard</NavLink>}
            </nav>

            <div className="nav-right">
              <button
                type="button"
                className="theme-btn"
                onClick={toggleTheme}
                title="Switch theme"
              >
                {theme === "dark" ? <SunIcon /> : <MoonIcon />}
                <span>{theme === "dark" ? "Light mode" : "Dark mode"}</span>
              </button>

              {user ? (
                <>
                  <NavLink to="/messages" className="icon-btn" title="Messages">
                    <MailIcon />
                    {badges.messages > 0 && (
                      <span className="count">{badges.messages}</span>
                    )}
                  </NavLink>

                  <NavLink to="/notifications" className="icon-btn" title="Alerts">
                    <BellIcon />
                    {badges.notifications > 0 && (
                      <span className="count">{badges.notifications}</span>
                    )}
                  </NavLink>

                  <Link className="btn btn-lime top-cta" to="/post">
                    Report an item
                  </Link>

                  <div className="dropdown-wrap">
                    <button
                      type="button"
                      className="avatar-btn"
                      onClick={() => setUserMenu((v) => !v)}
                      aria-label="Account menu"
                    >
                      {user.avatar ? (
                        <img src={user.avatar} alt="" className="avatar" />
                      ) : (
                        <span className="avatar">
                          {user.name?.[0]?.toUpperCase() || "U"}
                        </span>
                      )}
                    </button>

                    {userMenu && (
                      <div className="dropdown" onClick={() => setUserMenu(false)}>
                        <div className="dropdown-head">
                          <strong>{user.name}</strong>
                          <small>{user.email}</small>
                        </div>
                        <Link to="/dashboard">Dashboard</Link>
                        <Link to="/profile">Profile</Link>
                        <Link to="/settings">Settings</Link>
                        {user.role === "admin" && <Link to="/admin">Admin panel</Link>}
                        <button className="danger-text" onClick={logout}>
                          Log out
                        </button>
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <Link to="/login" className="btn btn-ghost">
                    Log in
                  </Link>
                  <Link to="/register" className="btn btn-lime top-cta">
                    Report an item
                  </Link>
                </>
              )}

              <button
                type="button"
                className="hamburger"
                onClick={() => setMenuOpen((v) => !v)}
                aria-label="Menu"
              >
                ☰
              </button>
            </div>
          </div>
        </header>

        <main className="site-main">
          <Routes>
            <Route path="/" element={<Home user={user} items={list} />} />
            <Route path="/browse" element={guard(<Browse items={list} />)} />
            <Route path="/items/:id" element={guard(<Details reload={reload} />)} />
            <Route
              path="/items/:id/edit"
              element={guard(<ItemForm items={list} reload={reload} />)}
            />
            <Route path="/post" element={guard(<ItemForm items={list} reload={reload} />)} />
            <Route
              path="/dashboard"
              element={guard(<Dashboard user={user} items={list} />)}
            />
            <Route
              path="/profile"
              element={guard(<Profile user={user} setUser={setUser} />)}
            />
            <Route
              path="/settings"
              element={guard(
                <Settings user={user} setUser={setUser} logout={logout} />
              )}
            />
            <Route
              path="/messages"
              element={guard(<Messages user={user} onRead={loadBadges} />)}
            />
            <Route
              path="/messages/:id"
              element={guard(<Messages user={user} onRead={loadBadges} />)}
            />
            <Route path="/notifications" element={guard(<Notifications />)} />
            <Route path="/admin" element={adminGuard(<Admin user={user} />)} />
            <Route path="/login" element={auth(false)} />
            <Route path="/register" element={auth(true)} />
            <Route path="/forgot" element={<Forgot />} />
            <Route path="/reset/:token" element={<Reset />} />
            <Route path="/verify/:token" element={<Verify />} />
            <Route
              path="*"
              element={
                <div className="page">
                  <div className="card card-pad">
                    Page not found.{" "}
                    <Link to="/" className="text-ok">
                      Go home
                    </Link>
                  </div>
                </div>
              }
            />
          </Routes>
        </main>

        <nav className="mobile-tabbar">
          <NavLink to="/" end>
            Home
          </NavLink>
          <NavLink to="/browse">Browse</NavLink>
          <NavLink to="/post">Report</NavLink>
          <NavLink to="/messages">Chat</NavLink>
          <NavLink to={user ? "/dashboard" : "/login"}>
            {user ? "Me" : "Log in"}
          </NavLink>
        </nav>
      </div>
    </BrowserRouter>
  );
}