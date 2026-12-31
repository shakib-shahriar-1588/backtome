# BackToMe – Lost & Found Platform

> **Lost and found, made for Bangladesh.**  
> A full-stack web platform to report, match, verify, and safely return lost belongings.

[![Live Demo](https://img.shields.io/badge/Live%20Demo-Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://backtome-lovat.vercel.app/)
[![Backend API](https://img.shields.io/badge/Backend%20API-Render-46E3B7?style=for-the-badge&logo=render&logoColor=black)](https://backtome-api.onrender.com/api/health)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![Node.js](https://img.shields.io/badge/Node.js-Express-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![MongoDB](https://img.shields.io/badge/MongoDB-Atlas-47A248?style=for-the-badge&logo=mongodb&logoColor=white)](https://www.mongodb.com/atlas)

---

## 🌐 Live Links

- **Frontend (Vercel):** https://backtome-lovat.vercel.app/
- **Backend API (Render):** https://backtome-api.onrender.com
- **Health Check:** https://backtome-api.onrender.com/api/health
- **GitHub Repo:** https://github.com/shakib-shahriar-1588/backtome

---

## 📖 About the Project

**BackToMe** helps people recover lost belongings across Bangladesh. Users can report lost or found items with photos, categories, districts/upazilas, map pins, and private security questions. The platform automatically compares lost and found reports to suggest possible matches, keeps contact details private, and uses a two-step Claim Code + Handover PIN verification flow so only the real owner receives the item.

The UI supports **Dark Mode** (default) and **Light Mode**, a custom responsive layout with mobile bottom navigation, interactive Leaflet maps, and an Admin dashboard with charts and downloadable CSV reports.

---

## ✨ Key Features

### 1. Authentication & Account Security
- User registration and login with JWT + bcrypt password hashing.
- Email verification (supports real SMTP like Gmail App Password; auto-verifies in local mode).
- Forgot password & reset link flow.
- Profile management and profile picture upload (Cloudinary).
- **Email verification codes required for:**
  - Changing password
  - Deactivating account
  - Permanently deleting account
- Role-based access control (`user` / `admin`).

### 2. Lost & Found Reporting
- 3-step report wizard:
  1. **Details & photos** – up to 5 images, title, category, date, description.
  2. **Location & time** – district (64 Bangladesh districts), upazila/area, specific place, approximate time, interactive map pin, "Use current location", and paste Google Maps coordinates.
  3. **Security & contact** – secret verification questions, private notes, contact preference.
- Owner's own post shows **Edit** and **Delete** only.
- All photos are automatically optimized/compressed via Cloudinary (`quality: auto:eco`, max 1200px, auto format).

### 3. Anti-Scam Ownership Verification
- **Lost item posted by Owner** → other users see **“I found it”** (must answer owner's security questions, describe where/how found, optional contact, proof photos).
- **Found item posted by Finder** → other users see **“This is mine”** (must answer finder's secret questions + proof photos).
- Automatic answer matching count (`X/Y security answers matched`).
- **Two-Step Handover:**
  - Owner approves submission → generates a **6-digit Handover PIN**.
  - Finder/Claimant receives a **Claim Code (`BTM-XXXX`)**.
  - In person, both verify Claim Code + Handover PIN to complete delivery.
- One-tap **Report scam** for suspicious claims or money/OTP requests.

### 4. Matching & Discovery
- Match confidence % based on category, keywords, location, and date proximity.
- Confirm or dismiss potential matches.
- Browse with keyword search, category, district, upazila, date/within-days filters, sort options, and Grid / Split Map view.
- Clicking a map pin or card highlights the item and flies the map to its coordinates.

### 5. Private Messaging & Notifications
- WhatsApp-style split-pane inbox (one conversation per user pair).
- Text and image attachments (up to 3 images per message).
- Unread badges, read indicators (`✓` unread / `✓✓` read), block user, and report user.
- In-app notifications for report confirmation, potential matches, claims, messages, and handover recovery.

### 6. Delivered Archive (Compressed Storage)
- Once a handover is completed, the item is **removed from the public listing**.
- A full snapshot (item + claim + users) is compressed with **Node.js `zlib.gzip` (level 9)** and stored in the `Archive` collection.
- Heavy fields are stripped from the active `Item` document to save database memory.
- Users can view **Delivered products** by **Today / 7 days / Last month / All** with compression savings stats.

### 7. Admin Dashboard
- Interactive charts (pure SVG, no heavy chart libraries):
  - Donut chart: Lost / Found / Reserved / Delivered distribution.
  - 7-day vertical bar chart: daily report volume.
  - Horizontal bars: reports by category.
- Manage Users (activate/deactivate, role toggle, delete), Items, Reports, Claims, Announcements.
- View decompressed snapshots in **Delivered / Archive**.
- **CSV Exports:**
  - Active items CSV
  - Recovery / Delivered archive CSV (includes original vs compressed bytes & % saved)

### 8. UI/UX
- Custom **BackToMe** gradient map-pin logo with curved return arrow.
- Dark & Light theme switcher persisted in `localStorage`.
- Custom SVG category icons (wallet, phone, keys, ID card, glasses, etc.).
- Fully responsive for desktop, tablet, and mobile (bottom tab bar on small screens).

---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | React (Vite), React Router DOM, Leaflet + OpenStreetMap, Custom CSS (Dark/Light themes) |
| **Backend** | Node.js, Express.js (ES Modules), Multer, Helmet, express-rate-limit |
| **Database** | MongoDB Atlas + Mongoose |
| **Auth & Security** | JWT, bcryptjs, Email verification action codes |
| **Image Storage** | Cloudinary (auto-compression & transformation) |
| **Compression** | Node `zlib.gzip` (Delivered archive snapshots) |
| **Email (Optional)** | Nodemailer / SMTP (Gmail App Password supported) |
| **Deployment** | Vercel (Frontend) + Render (Backend) |

---

## 📁 Project Structure

```text
backtome/
├── client/                     # React + Vite frontend
│   ├── public/
│   │   └── favicon.svg
│   ├── src/
│   │   ├── components/
│   │   │   ├── CategoryIcon.jsx
│   │   │   ├── ItemCard.jsx
│   │   │   ├── LocationPicker.jsx
│   │   │   ├── Logo.jsx
│   │   │   └── MapView.jsx
│   │   ├── pages/
│   │   │   ├── Admin.jsx
│   │   │   ├── Auth.jsx
│   │   │   ├── Browse.jsx
│   │   │   ├── Dashboard.jsx
│   │   │   ├── Details.jsx
│   │   │   ├── Forgot.jsx
│   │   │   ├── Home.jsx
│   │   │   ├── ItemForm.jsx
│   │   │   ├── Messages.jsx
│   │   │   ├── Notifications.jsx
│   │   │   ├── Profile.jsx
│   │   │   ├── Reset.jsx
│   │   │   ├── Settings.jsx
│   │   │   └── Verify.jsx
│   │   ├── api.js
│   │   ├── App.jsx
│   │   ├── index.css
│   │   ├── main.jsx
│   │   └── mapConfig.js
│   ├── index.html
│   ├── package.json
│   └── vercel.json
│
└── server/                     # Node.js + Express backend
    ├── middleware/
    │   ├── admin.js
    │   └── auth.js
    ├── models/
    │   ├── Announcement.js
    │   ├── Archive.js
    │   ├── Block.js
    │   ├── Claim.js
    │   ├── Conversation.js
    │   ├── Item.js
    │   ├── Message.js
    │   ├── Notification.js
    │   ├── Report.js
    │   └── User.js
    ├── routes/
    │   ├── admin.js
    │   ├── announcements.js
    │   ├── archive.js
    │   ├── auth.js
    │   ├── claims.js
    │   ├── items.js
    │   ├── messages.js
    │   ├── notifications.js
    │   └── safety.js
    ├── utils/
    │   ├── archive.js
    │   ├── mail.js
    │   ├── match.js
    │   ├── notify.js
    │   ├── removeUser.js
    │   └── verify.js
    ├── cloud.js
    ├── package.json
    └── server.js