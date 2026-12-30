import { Router } from "express";
import multer from "multer";
import Conversation from "../models/Conversation.js";
import Message from "../models/Message.js";
import Block from "../models/Block.js";
import Item from "../models/Item.js";
import User from "../models/User.js";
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

function makePairKey(a, b) {
  return [String(a), String(b)].sort().join("_");
}

// List conversations for current user (one per other user)
router.get("/conversations", async (req, res) => {
  try {
    const list = await Conversation.find({ participants: req.userId })
      .sort({ lastMessageAt: -1 })
      .populate("participants", "name email avatar")
      .populate("item", "title type category images imageUrl status")
      .lean();

    const result = await Promise.all(
      list.map(async (c) => {
        const other = c.participants.find((p) => String(p._id) !== String(req.userId));
        const unreadCount = await Message.countDocuments({
          conversation: c._id,
          sender: { $ne: req.userId },
          readBy: { $ne: req.userId },
        });
        return {
          _id: c._id,
          item: c.item,
          other: other
            ? { _id: other._id, name: other.name, avatar: other.avatar?.url || "" }
            : null,
          lastMessage: c.lastMessage,
          lastMessageAt: c.lastMessageAt,
          unreadCount,
        };
      })
    );

    res.json(result);
  } catch (err) {
    console.error(err.message);
    res.status(400).json({ message: "Could not load conversations." });
  }
});

// List other active users to start a new chat
router.get("/users", async (req, res) => {
  try {
    const users = await User.find({
      _id: { $ne: req.userId },
      active: { $ne: false },
    })
      .select("name email avatar role")
      .sort({ name: 1 })
      .limit(100)
      .lean();

    res.json(
      users.map((u) => ({
        _id: u._id,
        name: u.name,
        email: u.email,
        avatar: u.avatar?.url || "",
      }))
    );
  } catch (err) {
    res.status(400).json({ message: "Could not load users." });
  }
});

// Start or reuse ONE conversation between two users
router.post("/conversations", async (req, res) => {
  try {
    const { itemId, userId } = req.body || {};
    let recipientId = null;
    let item = null;

    if (itemId) {
      item = await Item.findById(itemId).lean();
      if (!item) return res.status(404).json({ message: "Item not found." });
      recipientId = String(item.owner);
    } else if (userId) {
      const target = await User.findById(userId).select("_id active").lean();
      if (!target) return res.status(404).json({ message: "User not found." });
      recipientId = String(target._id);
    } else {
      return res.status(400).json({ message: "Item or user is required." });
    }

    if (recipientId === String(req.userId)) {
      return res.status(400).json({ message: "You cannot message yourself." });
    }

    if (await isBlockedBetween(req.userId, recipientId)) {
      return res
        .status(403)
        .json({ message: "Messaging is unavailable because one of you blocked the other." });
    }

    const pairKey = makePairKey(req.userId, recipientId);
    const participants = [String(req.userId), recipientId].sort();

    let conversation = await Conversation.findOne({ pairKey });

    if (!conversation) {
      conversation = await Conversation.create({
        pairKey,
        participants,
        ...(item ? { item: item._id } : {}),
      });
    } else if (item) {
      conversation.item = item._id;
      conversation.lastMessageAt = new Date();
      await conversation.save();
    }

    res.status(201).json({ _id: conversation._id });
  } catch (err) {
    console.error(err.message);
    res.status(400).json({ message: "Could not start conversation." });
  }
});

// Load a single conversation & mark incoming messages read
router.get("/conversations/:id", async (req, res) => {
  try {
    const conversation = await Conversation.findById(req.params.id)
      .populate("participants", "name email avatar")
      .populate("item", "title type category images imageUrl status owner")
      .lean();

    if (!conversation) return res.status(404).json({ message: "Conversation not found." });
    if (!conversation.participants.some((p) => String(p._id) === String(req.userId))) {
      return res.status(403).json({ message: "Not your conversation." });
    }

    const other = conversation.participants.find((p) => String(p._id) !== String(req.userId));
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
      .limit(400)
      .populate("sender", "name")
      .lean();

    const blocked = await isBlockedBetween(req.userId, other._id);

    res.json({
      conversation: { _id: conversation._id, item: conversation.item },
      messages,
      otherUser: {
        _id: other._id,
        name: other.name,
        avatar: other.avatar?.url || "",
      },
      item: conversation.item,
      blocked,
    });
  } catch (err) {
    console.error(err.message);
    res.status(400).json({ message: "Could not load conversation." });
  }
});

// Send message + notify recipient
router.post("/conversations/:id/messages", upload.array("images", 3), async (req, res) => {
  try {
    const conversation = await Conversation.findById(req.params.id);
    if (!conversation) return res.status(404).json({ message: "Conversation not found." });
    if (!conversation.participants.some((p) => String(p) === String(req.userId))) {
      return res.status(403).json({ message: "Not your conversation." });
    }

    const otherId = conversation.participants.find((p) => String(p) !== String(req.userId));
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
        message.images.push(await uploadImage(file.buffer, "backtome/messages"));
      }
    }

    await message.save();

    conversation.lastMessage = text ? text.slice(0, 140) : "[photo]";
    conversation.lastMessageAt = new Date();
    await conversation.save();

    const senderName = req.user?.name || "Someone";
    await notify(otherId, {
      type: "message",
      title: `New message from ${senderName}`,
      body: text ? text.slice(0, 80) : "[photo]",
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