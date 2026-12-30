import { Router } from "express";
import Announcement from "../models/Announcement.js";
import auth from "../middleware/auth.js";

const router = Router();
router.use(auth);

router.get("/", async (req, res) => {
  const list = await Announcement.find().sort({ createdAt: -1 }).limit(5).lean();
  res.json(list);
});

export default router;