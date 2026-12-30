import mongoose from "mongoose";

const archiveSchema = new mongoose.Schema(
  {
    itemId: { type: mongoose.Schema.Types.ObjectId, index: true },
    itemTitle: { type: String, required: true, index: true },
    type: { type: String, enum: ["lost", "found"], required: true, index: true },
    category: { type: String, default: "Other" },
    district: { type: String, default: "" },
    upazila: { type: String, default: "" },
    location: { type: String, default: "" },
    deliveredAt: { type: Date, default: Date.now, index: true },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", index: true },
    finder: { type: mongoose.Schema.Types.ObjectId, ref: "User", index: true },
    ownerName: { type: String, default: "" },
    ownerEmail: { type: String, default: "" },
    finderName: { type: String, default: "" },
    finderEmail: { type: String, default: "" },
    claimCode: { type: String, default: "" },
    compressedData: { type: String, required: true },
    originalSize: { type: Number, default: 0 },
    compressedSize: { type: Number, default: 0 },
  },
  { timestamps: true }
);

archiveSchema.index({ owner: 1, deliveredAt: -1 });
archiveSchema.index({ finder: 1, deliveredAt: -1 });

export default mongoose.models.Archive || mongoose.model("Archive", archiveSchema);