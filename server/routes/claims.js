import { Router } from "express";
import Claim from "../models/Claim.js";
import Item from "../models/Item.js";
import Archive from "../models/Archive.js";
import Report from "../models/Report.js";
import User from "../models/User.js";
import auth from "../middleware/auth.js";
import { notify } from "../utils/notify.js";
import { makeHandoverPin } from "../utils/verify.js";
import { compressJson } from "../utils/archive.js";

const router = Router();
router.use(auth);

router.patch("/:claimId", async (req, res) => {
  try {
    const { status, reviewNote = "" } = req.body || {};
    if (!["approved", "rejected"].includes(status)) {
      return res.status(400).json({ message: "Status must be approved or rejected." });
    }

    const claim = await Claim.findById(req.params.claimId);
    if (!claim) return res.status(404).json({ message: "Claim not found" });

    const item = await Item.findById(claim.item);
    if (!item) return res.status(404).json({ message: "Item not found" });
    if (String(item.owner) !== req.userId) {
      return res.status(403).json({ message: "Only the reporter can review claims." });
    }

    claim.status = status;
    claim.reviewNote = String(reviewNote).trim();

    if (status === "approved") {
      claim.handoverPin = makeHandoverPin();
      item.status = "reserved";
      await item.save();

      await Claim.updateMany(
        { item: item._id, _id: { $ne: claim._id }, status: "pending" },
        { status: "rejected", reviewNote: "Another claim was approved." }
      );

      await notify(claim.claimant, {
        type: "claim_approved",
        title:
          item.type === "lost"
            ? "Owner approved your found report"
            : "Claim approved — verify handover",
        body:
          item.type === "lost"
            ? `The owner approved your report for "${item.title}". Show Claim Code ${claim.claimCode} and enter their Handover PIN in person.`
            : `Your claim for "${item.title}" was approved. Show claim code ${claim.claimCode} and enter their 6-digit handover PIN in person.`,
        link: `/items/${item._id}`,
      });

      await notify(item.owner, {
        type: "recovery",
        title: "Approved — share contact & verify handover",
        body: `Give the item only after checking Claim Code ${claim.claimCode} and completing Handover PIN for "${item.title}".`,
        link: `/items/${item._id}`,
      });
    } else {
      await notify(claim.claimant, {
        type: "claim_rejected",
        title: item.type === "lost" ? "Found report rejected" : "Claim rejected",
        body: `Your submission for "${item.title}" was rejected.`,
        link: `/items/${item._id}`,
      });
    }

    await claim.save();
    res.json(claim);
  } catch (err) {
    console.error(err.message);
    res.status(400).json({ message: "Could not update claim" });
  }
});

router.post("/:claimId/handover", async (req, res) => {
  try {
    const { handoverPin, claimCode } = req.body || {};
    const claim = await Claim.findById(req.params.claimId).populate(
      "claimant",
      "name email"
    );
    if (!claim) return res.status(404).json({ message: "Claim not found" });
    if (claim.status !== "approved") {
      return res.status(400).json({ message: "Only an approved claim can complete handover." });
    }

    const item = await Item.findById(claim.item).populate("owner", "name email");
    if (!item) return res.status(404).json({ message: "Item not found" });

    const isOwner = String(item.owner?._id || item.owner) === req.userId;
    const isClaimant = String(claim.claimant?._id || claim.claimant) === req.userId;
    if (!isOwner && !isClaimant) {
      return res.status(403).json({ message: "Not part of this claim." });
    }

    if (isOwner) {
      if (
        String(claimCode || "").trim().toUpperCase() !==
        String(claim.claimCode).toUpperCase()
      ) {
        return res
          .status(400)
          .json({ message: "Claimant's claim code does not match." });
      }
      if (handoverPin && String(handoverPin).trim() !== String(claim.handoverPin)) {
        return res.status(400).json({ message: "Incorrect handover PIN." });
      }
    }

    if (isClaimant) {
      if (String(handoverPin || "").trim() !== String(claim.handoverPin)) {
        return res
          .status(400)
          .json({ message: "Handover PIN does not match." });
      }
      if (
        claimCode &&
        String(claimCode).trim().toUpperCase() !==
          String(claim.claimCode).toUpperCase()
      ) {
        return res.status(400).json({ message: "Incorrect claim code." });
      }
    }

    const now = new Date();
    claim.handoverCompleted = true;
    claim.handoverCompletedAt = now;
    await claim.save();

    // 1. Build compact snapshot and compress with gzip
    const snapshot = {
      item: {
        _id: item._id,
        type: item.type,
        title: item.title,
        category: item.category,
        description: item.description,
        location: item.location,
        district: item.district,
        upazila: item.upazila,
        date: item.date,
        approxTime: item.approxTime,
        privateDetails: item.privateDetails,
        secretChecks: item.secretChecks,
        images: item.images,
        coordinates: item.coordinates,
        contact: item.contact,
        createdAt: item.createdAt,
        deliveredAt: now,
      },
      claim: {
        _id: claim._id,
        claimKind: claim.claimKind,
        claimCode: claim.claimCode,
        characteristics: claim.characteristics,
        extraDetails: claim.extraDetails,
        submitterContact: claim.submitterContact,
        answers: claim.answers,
        autoMatchCount: claim.autoMatchCount,
        autoMatchTotal: claim.autoMatchTotal,
        proofImages: claim.proofImages,
        status: claim.status,
        reviewNote: claim.reviewNote,
        handoverCompletedAt: now,
      },
      owner: {
        _id: item.owner?._id,
        name: item.owner?.name || "",
        email: item.owner?.email || "",
      },
      finder: {
        _id: claim.claimant?._id,
        name: claim.claimant?.name || "",
        email: claim.claimant?.email || "",
      },
    };

    const { data, originalSize, compressedSize } = compressJson(snapshot);

    await Archive.findOneAndUpdate(
      { itemId: item._id },
      {
        itemId: item._id,
        itemTitle: item.title,
        type: item.type,
        category: item.category,
        district: item.district,
        upazila: item.upazila,
        location: item.location,
        deliveredAt: now,
        owner: item.owner?._id,
        finder: claim.claimant?._id,
        ownerName: item.owner?.name || "",
        ownerEmail: item.owner?.email || "",
        finderName: claim.claimant?.name || "",
        finderEmail: claim.claimant?.email || "",
        claimCode: claim.claimCode,
        compressedData: data,
        originalSize,
        compressedSize,
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    // 2. Remove from public listing & strip heavy fields from Item to save DB memory
    item.set({
      status: "returned",
      archived: true,
      deliveredAt: now,
      description: "[Delivered — archived compressed copy available in Delivered list]",
      privateDetails: "",
      secretChecks: [],
      images: [],
      imageUrl: "",
      imageId: "",
      coordinates: undefined,
      contact: "",
    });
    await item.save();

    await notify(item.owner?._id, {
      type: "recovery",
      title: "Handover completed — item archived",
      body: `"${item.title}" is delivered and removed from public listing. A compressed copy is saved in Delivered.`,
      link: `/dashboard`,
    });
    await notify(claim.claimant?._id, {
      type: "recovery",
      title: "Item received — archived",
      body: `Handover for "${item.title}" is completed and saved in your Delivered list.`,
      link: `/dashboard`,
    });

    res.json({
      message: "Handover verified. Item removed from listing and archived (compressed).",
      status: "returned",
      originalSize,
      compressedSize,
    });
  } catch (err) {
    console.error(err.message);
    res.status(400).json({ message: "Could not complete handover." });
  }
});

router.post("/:claimId/report-scam", async (req, res) => {
  try {
    const { reason = "Asked for money or OTP" } = req.body || {};
    const claim = await Claim.findById(req.params.claimId);
    if (!claim) return res.status(404).json({ message: "Claim not found" });

    const item = await Item.findById(claim.item).lean();
    if (!item) return res.status(404).json({ message: "Item not found" });

    const isOwner = String(item.owner) === req.userId;
    const isClaimant = String(claim.claimant) === req.userId;
    if (!isOwner && !isClaimant) {
      return res.status(403).json({ message: "Not part of this claim." });
    }

    claim.reportedScam = true;
    await claim.save();

    await Report.create({
      reporter: req.userId,
      reportedUser: isOwner ? claim.claimant : item.owner,
      item: item._id,
      reason: "Scam / extortion attempt",
      details: `${reason} (Claim ${claim.claimCode})`,
    });

    res.json({ message: "Scam report submitted. Admin will review this claim." });
  } catch (err) {
    console.error(err.message);
    res.status(400).json({ message: "Could not report scam." });
  }
});

export default router;