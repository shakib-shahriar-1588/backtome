import mongoose from "mongoose";

const claimSchema = new mongoose.Schema(
  {
    item: { type: mongoose.Schema.Types.ObjectId, ref: "Item", required: true },
    claimant: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    claimKind: { type: String, enum: ["ownership", "finder"], default: "ownership" },
    claimCode: { type: String, required: true, index: true },
    characteristics: { type: String, required: true, trim: true },
    extraDetails: { type: String, default: "", trim: true },
    submitterContact: { type: String, default: "", trim: true },
    answers: [
      {
        question: String,
        answer: String,
        matched: { type: Boolean, default: false },
      },
    ],
    autoMatchCount: { type: Number, default: 0 },
    autoMatchTotal: { type: Number, default: 0 },
    proofImages: [{ url: String, publicId: String }],
    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
    },
    reviewNote: { type: String, default: "", trim: true },
    handoverPin: { type: String, default: "" },
    handoverCompleted: { type: Boolean, default: false },
    handoverCompletedAt: Date,
    reportedScam: { type: Boolean, default: false },
  },
  { timestamps: true }
);

claimSchema.index({ item: 1, claimant: 1 });

export default mongoose.models.Claim || mongoose.model("Claim", claimSchema);