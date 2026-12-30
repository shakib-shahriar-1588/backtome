import { Router } from "express";
import User from "../models/User.js";
import Item from "../models/Item.js";
import Claim from "../models/Claim.js";
import Report from "../models/Report.js";
import Archive from "../models/Archive.js";
import Announcement from "../models/Announcement.js";
import auth from "../middleware/auth.js";
import admin from "../middleware/admin.js";
import { removeImages } from "../cloud.js";
import { removeUserData } from "../utils/removeUser.js";
import { decompressJson, getRangeStart } from "../utils/archive.js";

const router = Router();
router.use(auth, admin);

const csvCell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
const sendCsv = (res, filename, rows) => {
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  res.send(rows.map((r) => r.map(csvCell).join(",")).join("\n"));
};

router.get("/stats", async (req, res) => {
  try {
    const [
      users,
      activeUsers,
      items,
      lost,
      found,
      reserved,
      returned,
      openReports,
      pendingClaims,
      announcements,
      archived,
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ active: { $ne: false } }),
      Item.countDocuments({ archived: { $ne: true } }),
      Item.countDocuments({ type: "lost", archived: { $ne: true } }),
      Item.countDocuments({ type: "found", archived: { $ne: true } }),
      Item.countDocuments({ status: "reserved", archived: { $ne: true } }),
      Item.countDocuments({ status: "returned" }),
      Report.countDocuments({ status: "open" }),
      Claim.countDocuments({ status: "pending" }),
      Announcement.countDocuments(),
      Archive.countDocuments(),
    ]);

    // Categories breakdown (active items)
    const categoryAgg = await Item.aggregate([
      { $match: { archived: { $ne: true } } },
      { $group: { _id: { $ifNull: ["$category", "Other"] }, count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]);

    // Last 7 days daily counts
    const days = [];
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() - 6);

    for (let i = 0; i < 7; i++) {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      days.push({
        date: d.toISOString().slice(0, 10),
        label: d.toLocaleDateString("en-GB", { weekday: "short" }),
        count: 0,
      });
    }

    const dailyAgg = await Item.aggregate([
      { $match: { createdAt: { $gte: start } } },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
          count: { $sum: 1 },
        },
      },
    ]);

    const dayMap = new Map(dailyAgg.map((x) => [x._id, x.count]));
    for (const d of days) d.count = dayMap.get(d.date) || 0;

    res.json({
      users,
      activeUsers,
      items,
      lost,
      found,
      reserved,
      returned,
      openReports,
      pendingClaims,
      announcements,
      archived,
      categories: categoryAgg.map((c) => ({ name: c._id || "Other", count: c.count })),
      daily: days,
    });
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ message: "Could not load stats." });
  }
});

router.get("/users", async (req, res) => {
  const users = await User.find()
    .select("-password -verifyToken -resetToken -actionCode")
    .sort({ createdAt: -1 })
    .lean();
  res.json(users);
});

router.patch("/users/:id", async (req, res) => {
  const { active, role } = req.body || {};
  const user = await User.findById(req.params.id);
  if (!user) return res.status(404).json({ message: "User not found" });

  if (String(user._id) === req.userId && (active === false || (role && role !== "admin"))) {
    return res.status(400).json({ message: "You cannot deactivate or demote your own admin account." });
  }

  if (typeof active === "boolean") {
    user.active = active;
    if (!active) user.tokenVersion += 1;
  }
  if (role && ["user", "admin"].includes(role)) user.role = role;
  await user.save();

  res.json({
    message: "User updated",
    user: { _id: user._id, name: user.name, email: user.email, role: user.role, active: user.active },
  });
});

router.delete("/users/:id", async (req, res) => {
  if (req.params.id === req.userId) {
    return res.status(400).json({ message: "You cannot delete your own admin account." });
  }
  const user = await User.findById(req.params.id);
  if (!user) return res.status(404).json({ message: "User not found" });
  await removeUserData(user._id);
  res.json({ message: "User deleted" });
});

router.get("/items", async (req, res) => {
  const items = await Item.find({ archived: { $ne: true } })
    .sort({ createdAt: -1 })
    .populate("owner", "name email")
    .lean();
  res.json(items);
});

router.patch("/items/:id", async (req, res) => {
  const allowed = ["type", "title", "category", "description", "location", "district", "upazila", "status"];
  const update = Object.fromEntries(
    allowed.filter((f) => req.body?.[f] !== undefined).map((f) => [f, req.body[f]])
  );
  const item = await Item.findByIdAndUpdate(req.params.id, update, { new: true });
  if (!item) return res.status(404).json({ message: "Item not found" });
  res.json(item);
});

router.delete("/items/:id", async (req, res) => {
  const item = await Item.findById(req.params.id);
  if (!item) return res.status(404).json({ message: "Item not found" });
  const claims = await Claim.find({ item: item._id });
  for (const c of claims) await removeImages(c);
  await Claim.deleteMany({ item: item._id });
  await removeImages(item);
  await item.deleteOne();
  res.json({ message: "Item deleted" });
});

router.get("/reports", async (req, res) => {
  const reports = await Report.find()
    .sort({ createdAt: -1 })
    .populate("reporter", "name email")
    .populate("reportedUser", "name email")
    .populate("item", "title type status")
    .lean();
  res.json(reports);
});

router.patch("/reports/:id", async (req, res) => {
  const { status } = req.body || {};
  if (!["open", "resolved", "dismissed"].includes(status)) {
    return res.status(400).json({ message: "Invalid status" });
  }
  const report = await Report.findByIdAndUpdate(req.params.id, { status }, { new: true });
  if (!report) return res.status(404).json({ message: "Report not found" });
  res.json(report);
});

router.get("/claims", async (req, res) => {
  const claims = await Claim.find()
    .sort({ createdAt: -1 })
    .populate("claimant", "name email")
    .populate({
      path: "item",
      select: "title type status owner",
      populate: { path: "owner", select: "name email" },
    })
    .lean();
  res.json(claims);
});

router.get("/announcements", async (req, res) => {
  const list = await Announcement.find().sort({ createdAt: -1 }).lean();
  res.json(list);
});

router.post("/announcements", async (req, res) => {
  const { title, body } = req.body || {};
  if (!title?.trim() || !body?.trim()) {
    return res.status(400).json({ message: "Title and body are required" });
  }
  const announcement = await Announcement.create({ title: title.trim(), body: body.trim() });
  res.status(201).json(announcement);
});

router.delete("/announcements/:id", async (req, res) => {
  await Announcement.deleteOne({ _id: req.params.id });
  res.json({ message: "Announcement deleted" });
});

router.get("/archive", async (req, res) => {
  try {
    const range = req.query.range || "all";
    const start = getRangeStart(range);
    const query = {};
    if (start) query.deliveredAt = { $gte: start };

    const list = await Archive.find(query)
      .sort({ deliveredAt: -1 })
      .select("-compressedData")
      .lean();

    const totalOriginal = list.reduce((s, a) => s + (a.originalSize || 0), 0);
    const totalCompressed = list.reduce((s, a) => s + (a.compressedSize || 0), 0);

    res.json({ range, list, stats: { totalOriginal, totalCompressed } });
  } catch (err) {
    console.error(err.message);
    res.status(400).json({ message: "Could not load archive." });
  }
});

router.get("/archive/:id", async (req, res) => {
  try {
    const doc = await Archive.findById(req.params.id).lean();
    if (!doc) return res.status(404).json({ message: "Archive not found" });
    res.json({
      archive: { ...doc, compressedData: undefined },
      snapshot: decompressJson(doc.compressedData),
      savings:
        doc.originalSize > 0
          ? Math.round((1 - doc.compressedSize / doc.originalSize) * 100)
          : 0,
    });
  } catch (err) {
    res.status(400).json({ message: "Could not decompress archive." });
  }
});

router.get("/export/items.csv", async (req, res) => {
  const items = await Item.find({ archived: { $ne: true } })
    .sort({ createdAt: -1 })
    .populate("owner", "name email")
    .lean();
  const rows = [
    ["Title", "Type", "Category", "Status", "Location", "District", "Upazila", "Date", "Reporter", "Reporter Email", "Created"],
  ];
  for (const i of items) {
    rows.push([
      i.title,
      i.type,
      i.category || "Other",
      i.status,
      i.location,
      i.district || "",
      i.upazila || "",
      i.date ? new Date(i.date).toISOString().slice(0, 10) : "",
      i.owner?.name || "",
      i.owner?.email || "",
      i.createdAt ? new Date(i.createdAt).toISOString() : "",
    ]);
  }
  sendCsv(res, "backtome-items.csv", rows);
});

router.get("/export/recovery.csv", async (req, res) => {
  const range = req.query.range || "all";
  const start = getRangeStart(range);
  const query = {};
  if (start) query.deliveredAt = { $gte: start };

  const list = await Archive.find(query).sort({ deliveredAt: -1 }).lean();
  const rows = [
    ["Title", "Type", "Category", "District", "Upazila", "Owner", "Owner Email", "Finder", "Finder Email", "Claim Code", "Delivered At", "Original Bytes", "Compressed Bytes", "Saved %"],
  ];
  for (const a of list) {
    const saved = a.originalSize > 0 ? Math.round((1 - a.compressedSize / a.originalSize) * 100) : 0;
    rows.push([
      a.itemTitle,
      a.type,
      a.category || "Other",
      a.district || "",
      a.upazila || "",
      a.ownerName || "",
      a.ownerEmail || "",
      a.finderName || "",
      a.finderEmail || "",
      a.claimCode || "",
      a.deliveredAt ? new Date(a.deliveredAt).toISOString() : "",
      a.originalSize || 0,
      a.compressedSize || 0,
      `${saved}%`,
    ]);
  }
  sendCsv(res, "backtome-recovery.csv", rows);
});

export default router;