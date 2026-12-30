import { Router } from "express";
import multer from "multer";
import Conversation from "../models/Conversation.js";
import Message from "../models/Message.js";
import Block from "../models/Block.js";
import Item from "../models/Item.js";
import auth from "../middleware/auth.js";
import { uploadImage } from "../cloud.js";
import { notify } from "../utils/notify.js";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) =>
    cb(null, ["image/jpeg", "image/png", "image/webp"].includes(file.mimetype)),
});

const router = Router();
router.use(auth);

async function isBlockedBetween(a, b) {
  return Boolean(
    await Block.findOne({
      $or: [
        { blocker: a, blocked: b },
        { blocker: b, blocked: a },
      ],
    }).lean()
  );
}

router.get("/conversations", async (req, res) => {
  const list = await Conversation.find({ participants: req.userId })
    .sort({ lastMessageAt: -1 })
    .populate("participants", "name email")
    .populate("item", "title type category images imageUrl status")
    .lean();

  const result = await Promise.all(
    list.map(async (c) => {
      const other = c.participants.find((p) => String(p._id) !== req.userId);
      const unreadCount = await Message.countDocuments({
        conversation: c._id,
        sender: { $ne: req.userId },
        readBy: { $ne: req.userId },
      });
      return {
        _id: c._id,
        item: c.item,
        other: other ? { _id: other._id, name: other.name } : null,
        lastMessage: c.lastMessage,
        lastMessageAt: c.lastMessageAt,
        unreadCount,
      };
    })
  );

  res.json(result);
});

router.post("/conversations", async (req, res) => {
  try {
    const { itemId } = req.body || {};
    if (!itemId) return res.status(400).json({ message: "Item is required." });

    const item = await Item.findById(itemId).lean();
    if (!item) return res.status(404).json({ message: "Item not found." });

    const recipientId = String(item.owner);
    if (recipientId === req.userId) {
      return res.status(400).json({ message: "You cannot message yourself about your own item." });
    }

    if (await isBlockedBetween(req.userId, recipientId)) {
      return res.status(403).json({ message: "Messaging is unavailable because one of you blocked the other." });
    }

    let conversation = await Conversation.findOne({
      item: item._id,
      participants: { $all: [req.userId, recipientId], $size: 2 },
    });

    if (!conversation) {
      conversation = await Conversation.create({
        item: item._id,
        participants: [req.userId, recipientId],
      });
    }

    res.status(201).json({ _id: conversation._id });
  } catch (err) {
    console.error(err.message);
    res.status(400).json({ message: "Could not start conversation." });
  }
});

router.get("/conversations/:id", async (req, res) => {
  try {
    const conversation = await Conversation.findById(req.params.id)
      .populate("participants", "name email")
      .populate("item", "title type category images imageUrl status owner")
      .lean();

    if (!conversation) return res.status(404).json({ message: "Conversation not found." });
    if (!conversation.participants.some((p) => String(p._id) === req.userId)) {
      return res.status(403).json({ message: "Not your conversation." });
    }

    const other = conversation.participants.find((p) => String(p._id) !== req.userId);
    if (!other) return res.status(400).json({ message: "Invalid conversation." });

    await Message.updateMany(
      {
        conversation: conversation._id,
        sender: { $ne: req.userId },
        readBy: { $ne: req.userId },
      },
      { $addToSet: { readBy: req.userId } }
    );

    const messages = await Message.find({ conversation: conversation._id })
      .sort({ createdAt: 1 })
      .limit(300)
      .populate("sender", "name")
      .lean();

    const blocked = await isBlockedBetween(req.userId, other._id);

    res.json({
      conversation: {
        _id: conversation._id,
        item: conversation.item,
      },
      messages,
      otherUser: { _id: other._id, name: other.name },
      item: conversation.item,
      blocked,
    });
  } catch (err) {
    console.error(err.message);
    res.status(400).json({ message: "Could not load conversation." });
  }
});

router.post("/conversations/:id/messages", upload.array("images", 3), async (req, res) => {
  try {
    const conversation = await Conversation.findById(req.params.id);
    if (!conversation) return res.status(404).json({ message: "Conversation not found." });
    if (!conversation.participants.some((p) => String(p) === req.userId)) {
      return res.status(403).json({ message: "Not your conversation." });
    }

    const otherId = conversation.participants.find((p) => String(p) !== req.userId);
    if (await isBlockedBetween(req.userId, otherId)) {
      return res.status(403).json({ message: "Messaging is blocked between you." });
    }

    const text = (req.body.text || "").trim();
    if (!text && !req.files?.length) {
      return res.status(400).json({ message: "Write a message or add a photo." });
    }

    const message = new Message({
      conversation: conversation._id,
      sender: req.userId,
      text,
      readBy: [req.userId],
    });

    if (req.files?.length) {
      for (const file of req.files.slice(0, 3)) {
        message.images.push(await uploadImage(file.buffer));
      }
    }

    await message.save();

    conversation.lastMessage = text ? text.slice(0, 120) : "[photo]";
    conversation.lastMessageAt = new Date();
    await conversation.save();

    await notify(otherId, {
      type: "message",
      title: "New message",
      body: `${req.user.name}: ${text ? text.slice(0, 60) : "[photo]"}`,
      link: `/messages/${conversation._id}`,
    });

    const populated = await Message.findById(message._id).populate("sender", "name").lean();
    res.status(201).json(populated);
  } catch (err) {
    console.error(err.message);
    res.status(400).json({ message: err.message || "Could not send message." });
  }
});

export default router;