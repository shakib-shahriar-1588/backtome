import { Router } from "express";
import Archive from "../models/Archive.js";
import auth from "../middleware/auth.js";
import { decompressJson, getRangeStart, rangeLabel } from "../utils/archive.js";

const router = Router();
router.use(auth);

router.get("/mine", async (req, res) => {
  try {
    const range = req.query.range || "all";
    const start = getRangeStart(range);
    const query = { $or: [{ owner: req.userId }, { finder: req.userId }] };
    if (start) query.deliveredAt = { $gte: start };

    const list = await Archive.find(query)
      .sort({ deliveredAt: -1 })
      .select("-compressedData")
      .lean();

    const totalOriginal = list.reduce((s, a) => s + (a.originalSize || 0), 0);
    const totalCompressed = list.reduce((s, a) => s + (a.compressedSize || 0), 0);

    res.json({
      range,
      label: rangeLabel(range),
      list,
      stats: { totalOriginal, totalCompressed },
    });
  } catch (err) {
    console.error(err.message);
    res.status(400).json({ message: "Could not load delivered list." });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const doc = await Archive.findById(req.params.id).lean();
    if (!doc) return res.status(404).json({ message: "Archive not found." });

    const isOwner = String(doc.owner) === req.userId;
    const isFinder = String(doc.finder) === req.userId;
    const me = await Archive.db
      .collection("users")
      .findOne({ _id: doc.owner }, { projection: { role: 1 } });
    const isAdmin = me?.role === "admin";

    if (!isOwner && !isFinder && !isAdmin) {
      return res.status(403).json({ message: "Not allowed to view this archive." });
    }

    res.json({
      archive: { ...doc, compressedData: undefined },
      snapshot: decompressJson(doc.compressedData),
      savings:
        doc.originalSize > 0
          ? Math.round((1 - doc.compressedSize / doc.originalSize) * 100)
          : 0,
    });
  } catch (err) {
    console.error(err.message);
    res.status(400).json({ message: "Could not decompress archive." });
  }
});

export default router;