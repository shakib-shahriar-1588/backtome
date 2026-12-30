import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import mongoose from "mongoose";

import authRoutes from "./routes/auth.js";
import itemRoutes from "./routes/items.js";
import claimRoutes from "./routes/claims.js";
import messageRoutes from "./routes/messages.js";
import notificationRoutes from "./routes/notifications.js";
import safetyRoutes from "./routes/safety.js";
import adminRoutes from "./routes/admin.js";
import announcementRoutes from "./routes/announcements.js";
import archiveRoutes from "./routes/archive.js";

const app = express();
const PORT = process.env.PORT || 5000;

app.set("trust proxy", 1);
app.use(helmet());

// Allow CLIENT_URL(s), localhost, and *.vercel.app preview URLs
const allowedOrigins = (
  process.env.CLIENT_URL || "http://localhost:5173,http://localhost:4173"
)
  .split(",")
  .map((o) => o.trim().replace(/\/+$/, ""))
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      const clean = origin.replace(/\/+$/, "");
      const isAllowed =
        allowedOrigins.includes(clean) ||
        clean.startsWith("http://localhost:") ||
        clean.endsWith(".vercel.app");
      return callback(null, isAllowed ? true : false);
    },
    credentials: true,
  })
);

app.use(express.json({ limit: "50kb" }));

// Health check endpoint
app.get("/api/health", (req, res) => {
  res.json({
    server: "running",
    database: mongoose.connection.readyState === 1 ? "connected" : "disconnected",
    time: new Date().toISOString(),
  });
});

// API routes
app.use("/api/auth", authRoutes);
app.use("/api/items", itemRoutes);
app.use("/api/claims", claimRoutes);
app.use("/api/messages", messageRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/safety", safetyRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/announcements", announcementRoutes);
app.use("/api/archive", archiveRoutes);

// Global error handler
app.use((err, req, res, next) => {
  console.error(err.message);
  const message =
    err.code === "LIMIT_FILE_SIZE"
      ? "Photo must be under 5 MB"
      : "Request failed. Check your input.";
  res.status(400).json({ message });
});

// Connect DB and start server
try {
  await mongoose.connect(process.env.MONGO_URI);
  console.log("MongoDB connected");
  app.listen(PORT, "0.0.0.0", () =>
    console.log(`Server running on port ${PORT}`)
  );
} catch (error) {
  console.error("MongoDB connection failed:", error.message);
  process.exit(1);
}