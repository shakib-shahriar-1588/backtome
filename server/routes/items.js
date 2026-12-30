import { Router } from "express";
import multer from "multer";
import Item from "../models/Item.js";
import Claim from "../models/Claim.js";
import auth from "../middleware/auth.js";
import { uploadImage, removeImages } from "../cloud.js";
import { scoreMatch } from "../utils/match.js";
import { notify } from "../utils/notify.js";
import { normalizeAnswer, makeClaimCode } from "../utils/verify.js";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) =>
    cb(null, ["image/jpeg", "image/png", "image/webp"].includes(file.mimetype)),
});

const FIELDS = [
  "type",
  "title",
  "category",
  "description",
  "location",
  "district",
  "upazila",
  "date",
  "approxTime",
  "privateDetails",
  "contactPreference",
  "contact",
];

const pick = (body) =>
  Object.fromEntries(FIELDS.filter((f) => body[f] !== undefined).map((f) => [f, body[f]]));
const mine = (req) => Item.findOne({ _id: req.params.id, owner: req.userId });
const missing = (res) => res.status(404).json({ message: "Item not found" });

function parseSecretChecks(body) {
  const checks = [];
  for (let i = 0; i < 3; i++) {
    const q = (body[`secretQuestion${i}`] || "").trim();
    const a = (body[`secretAnswer${i}`] || "").trim();
    if (q && a) checks.push({ question: q, answer: a });
  }
  return checks;
}

const router = Router();
router.use(auth);

// Only active listing: not archived and not returned
router.get("/", async (req, res) => {
  const items = await Item.find({
    archived: { $ne: true },
    status: { $in: ["open", "reserved"] },
  })
    .sort({ createdAt: -1 })
    .populate("owner", "name avatar")
    .lean();

  res.json(
    items.map((i) => {
      const isMine = String(i.owner?._id) === req.userId;
      const { contact, privateDetails, secretChecks, ...rest } = i;
      return {
        ...rest,
        mine: isMine,
        ...(isMine
          ? { contact, privateDetails, secretChecksCount: (secretChecks || []).length }
          : { hasContact: Boolean(contact), contactHidden: true }),
      };
    })
  );
});

router.get("/:id", async (req, res) => {
  const item = await Item.findById(req.params.id)
    .populate("owner", "name avatar isVerified")
    .lean();
  if (!item) return missing(res);

  const isMine = String(item.owner?._id) === req.userId;

  const claimQuery = isMine ? { item: item._id } : { item: item._id, claimant: req.userId };
  const claims = await Claim.find(claimQuery)
    .sort({ createdAt: -1 })
    .populate("claimant", isMine ? "name email phone isVerified" : "name")
    .lean();

  const myApproved = !isMine && claims.some((c) => c.status === "approved");
  const canSeeContact = isMine || myApproved;

  const { contact, privateDetails, secretChecks, ...publicItem } = item;

  res.json({
    item: {
      ...publicItem,
      mine: isMine,
      hasContact: Boolean(contact),
      contactHidden: !canSeeContact,
      ...(canSeeContact ? { contact } : {}),
      ...(isMine ? { privateDetails } : {}),
      secretQuestions: (secretChecks || []).map((s) => ({ question: s.question })),
    },
    claims,
    myClaim: !isMine ? claims[0] || null : null,
    canSeeContact,
  });
});

router.get("/:id/matches", async (req, res) => {
  const item = await Item.findById(req.params.id).lean();
  if (!item) return missing(res);

  const opposite = item.type === "lost" ? "found" : "lost";
  const rejected = new Set((item.rejectedMatches || []).map(String));

  const candidates = await Item.find({
    _id: { $ne: item._id },
    type: opposite,
    status: { $in: ["open", "reserved"] },
    archived: { $ne: true },
  })
    .populate("owner", "name avatar")
    .lean();

  const matches = candidates
    .filter((c) => !rejected.has(String(c._id)))
    .map((c) => {
      const { score, reasons } = scoreMatch(item, c);
      const { contact, privateDetails, secretChecks, ...safe } = c;
      return { ...safe, mine: String(c.owner?._id) === req.userId, score, reasons };
    })
    .filter((m) => m.score >= 35)
    .sort((a, b) => b.score - a.score)
    .slice(0, 6);

  res.json({ confirmedMatch: item.confirmedMatch || null, matches });
});

router.post("/:id/matches/:matchId/confirm", async (req, res) => {
  const item = await mine(req);
  if (!item) return missing(res);

  const target = await Item.findById(req.params.matchId).lean();
  if (!target || target.type === item.type) {
    return res.status(400).json({ message: "Invalid match" });
  }

  item.confirmedMatch = target._id;
  item.rejectedMatches = (item.rejectedMatches || []).filter(
    (id) => String(id) !== String(target._id)
  );
  await item.save();

  await notify(target.owner, {
    type: "match",
    title: "Match confirmed",
    body: `Someone confirmed a match for "${target.title}".`,
    link: `/items/${target._id}`,
  });

  res.json({ confirmedMatch: item.confirmedMatch });
});

router.post("/:id/matches/:matchId/reject", async (req, res) => {
  const item = await mine(req);
  if (!item) return missing(res);

  await Item.updateOne(
    { _id: item._id },
    { $addToSet: { rejectedMatches: req.params.matchId } }
  );
  if (String(item.confirmedMatch) === String(req.params.matchId)) {
    item.confirmedMatch = null;
    await item.save();
  }
  res.json({ rejected: true });
});

router.post("/", upload.array("images", 5), async (req, res) => {
  try {
    const body = pick(req.body);
    if (body.contactPreference !== "direct") body.contact = body.contact || "";

    const item = new Item({
      ...body,
      secretChecks: parseSecretChecks(req.body),
      owner: req.userId,
    });

    if (req.body.lat && req.body.lng) {
      item.coordinates = { lat: Number(req.body.lat), lng: Number(req.body.lng) };
    }
    await item.validate();

    if (req.files?.length) {
      for (const file of req.files.slice(0, 5)) {
        item.images.push(await uploadImage(file.buffer));
      }
    }

    await item.save();

    await notify(req.userId, {
      type: "item",
      title: "Report submitted",
      body: `Your ${item.type} report "${item.title}" is now live.`,
      link: `/items/${item._id}`,
    });

    const opposite = item.type === "lost" ? "found" : "lost";
    const candidates = await Item.find({
      _id: { $ne: item._id },
      type: opposite,
      status: "open",
      archived: { $ne: true },
    })
      .limit(100)
      .lean();

    const best = candidates
      .map((c) => ({ c, ...scoreMatch(item, c) }))
      .sort((a, b) => b.score - a.score)[0];

    if (best && best.score >= 50) {
      await notify(req.userId, {
        type: "match",
        title: "Possible match found",
        body: `"${item.title}" may match "${best.c.title}" (${best.score}%).`,
        link: `/items/${item._id}`,
      });
    }

    res.status(201).json(item);
  } catch (err) {
    console.error(err.message);
    res.status(400).json({ message: err.message || "Could not post the item" });
  }
});

router.put("/:id", upload.array("images", 5), async (req, res) => {
  try {
    const item = await mine(req);
    if (!item) return missing(res);
    if (item.archived) {
      return res.status(400).json({ message: "Archived/delivered items cannot be edited." });
    }

    item.set(pick(req.body || {}));
    const checks = parseSecretChecks(req.body || {});
    if (checks.length) item.secretChecks = checks;

    if (req.body.lat && req.body.lng) {
      item.coordinates = { lat: Number(req.body.lat), lng: Number(req.body.lng) };
    }

    if (req.files?.length) {
      const room = Math.max(0, 5 - item.images.length);
      for (const file of req.files.slice(0, room)) {
        item.images.push(await uploadImage(file.buffer));
      }
    }

    await item.save();
    res.json(item);
  } catch (err) {
    console.error(err.message);
    res.status(400).json({ message: err.message || "Could not update the item" });
  }
});

// Legacy manual status toggle (kept for admin/backup; owner UI only exposes Edit/Delete)
router.patch("/:id/status", async (req, res) => {
  const item = await mine(req);
  if (!item) return missing(res);
  const status = item.status === "returned" ? "open" : "returned";
  await Item.updateOne({ _id: item._id }, { status });
  res.json({ status });
});

router.delete("/:id", async (req, res) => {
  const item = await mine(req);
  if (!item) return missing(res);

  const claims = await Claim.find({ item: item._id });
  for (const claim of claims) await removeImages(claim);
  await Claim.deleteMany({ item: item._id });
  await removeImages(item);
  await item.deleteOne();

  res.json({ message: "Deleted" });
});

router.post("/:id/claims", upload.array("proofImages", 3), async (req, res) => {
  try {
    const item = await Item.findById(req.params.id);
    if (!item) return missing(res);
    if (item.archived || item.status === "returned") {
      return res.status(400).json({ message: "This item is already delivered and archived." });
    }
    if (String(item.owner) === req.userId) {
      return res.status(400).json({
        message:
          item.type === "lost"
            ? "You cannot report finding your own lost item."
            : "You cannot claim your own item.",
      });
    }
    if (item.status === "reserved") {
      return res.status(400).json({ message: "This item is currently reserved for handover." });
    }

    const existing = await Claim.findOne({
      item: item._id,
      claimant: req.userId,
      status: { $in: ["pending", "approved"] },
    });
    if (existing) {
      return res.status(409).json({
        message:
          existing.status === "approved"
            ? "Your request is already approved."
            : "You already have a pending submission for this item.",
      });
    }

    const characteristics = (req.body.characteristics || "").trim();
    if (!characteristics) {
      return res.status(400).json({
        message:
          item.type === "lost"
            ? "Describe where and how you found the item."
            : "Describe the identifying characteristics.",
      });
    }

    const secretChecks = item.secretChecks || [];
    const answers = secretChecks.map((check, idx) => {
      const given = String(req.body[`answer${idx}`] || "").trim();
      const matched =
        Boolean(given) && normalizeAnswer(given) === normalizeAnswer(check.answer);
      return { question: check.question, answer: given, matched };
    });

    const autoMatchCount = answers.filter((a) => a.matched).length;
    const autoMatchTotal = secretChecks.length;

    if (autoMatchTotal > 0 && autoMatchCount === 0) {
      return res.status(400).json({
        message:
          item.type === "lost"
            ? "None of your answers matched the owner's security questions."
            : "None of your answers matched the reporter's private verification questions.",
      });
    }

    const claim = new Claim({
      item: item._id,
      claimant: req.userId,
      claimKind: item.type === "lost" ? "finder" : "ownership",
      claimCode: makeClaimCode(),
      characteristics,
      extraDetails: (req.body.extraDetails || "").trim(),
      submitterContact: (req.body.submitterContact || "").trim(),
      answers,
      autoMatchCount,
      autoMatchTotal,
    });

    if (req.files?.length) {
      for (const file of req.files.slice(0, 3)) {
        claim.proofImages.push(await uploadImage(file.buffer));
      }
    }

    await claim.save();

    await notify(item.owner, {
      type: "claim",
      title: item.type === "lost" ? "Someone reports finding your item" : "New ownership claim",
      body: `${item.title} (${autoMatchCount}/${autoMatchTotal} answers matched).`,
      link: `/items/${item._id}`,
    });

    await notify(req.userId, {
      type: "claim",
      title: item.type === "lost" ? "Found report sent" : "Claim submitted",
      body: `Code: ${claim.claimCode} for "${item.title}".`,
      link: `/items/${item._id}`,
    });

    res.status(201).json(claim);
  } catch (err) {
    console.error(err.message);
    res.status(400).json({ message: err.message || "Could not submit" });
  }
});

export default router;