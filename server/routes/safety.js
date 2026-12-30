import { Router } from "express";
import Block from "../models/Block.js";
import Report from "../models/Report.js";
import auth from "../middleware/auth.js";

const router = Router();
router.use(auth);

router.get("/blocked", async (req, res) => {
  const blocks = await Block.find({ blocker: req.userId })
    .populate("blocked", "name email")
    .sort({ createdAt: -1 })
    .lean();
  res.json(blocks);
});

router.post("/block/:userId", async (req, res) => {
  if (req.params.userId === req.userId) {
    return res.status(400).json({ message: "You cannot block yourself." });
  }
  await Block.updateOne(
    { blocker: req.userId, blocked: req.params.userId },
    { $setOnInsert: { blocker: req.userId, blocked: req.params.userId } },
    { upsert: true }
  );
  res.json({ message: "User blocked" });
});

router.delete("/block/:userId", async (req, res) => {
  await Block.deleteOne({ blocker: req.userId, blocked: req.params.userId });
  res.json({ message: "User unblocked" });
});

router.post("/reports", async (req, res) => {
  try {
    const { reportedUser, item, reason, details = "" } = req.body || {};
    if (!reason || !String(reason).trim()) {
      return res.status(400).json({ message: "Please choose a reason." });
    }

    await Report.create({
      reporter: req.userId,
      reportedUser: reportedUser || undefined,
      item: item || undefined,
      reason: String(reason).trim(),
      details: String(details).trim(),
    });

    res.status(201).json({ message: "Report submitted. Thank you." });
  } catch (err) {
    console.error(err.message);
    res.status(400).json({ message: "Could not submit report." });
  }
});

export default router;