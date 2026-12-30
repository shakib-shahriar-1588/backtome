import { Router } from "express";
import Notification from "../models/Notification.js";
import auth from "../middleware/auth.js";

const router = Router();
router.use(auth);

router.get("/", async (req, res) => {
  const notifications = await Notification.find({ user: req.userId })
    .sort({ createdAt: -1 })
    .limit(60)
    .lean();
  const unread = await Notification.countDocuments({ user: req.userId, read: false });
  res.json({ notifications, unread });
});

router.patch("/read-all", async (req, res) => {
  await Notification.updateMany({ user: req.userId, read: false }, { read: true });
  res.json({ message: "All marked as read" });
});

router.patch("/:id/read", async (req, res) => {
  await Notification.updateOne(
    { _id: req.params.id, user: req.userId },
    { read: true }
  );
  res.json({ message: "Marked as read" });
});

export default router;