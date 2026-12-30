import mongoose from "mongoose";

const itemSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ["lost", "found"], required: true },
    title: { type: String, required: true, trim: true },
    category: { type: String, default: "Other" },
    description: { type: String, required: true, trim: true },
    location: { type: String, required: true, trim: true },
    district: { type: String, default: "", trim: true },
    upazila: { type: String, default: "", trim: true },
    coordinates: {
      lat: { type: Number },
      lng: { type: Number },
    },
    date: { type: Date, required: true },
    approxTime: { type: String, default: "", trim: true },
    privateDetails: { type: String, default: "", trim: true },
    secretChecks: [
      {
        question: { type: String, required: true, trim: true },
        answer: { type: String, required: true, trim: true },
      },
    ],
    contactPreference: { type: String, enum: ["in-app", "direct"], default: "in-app" },
    contact: { type: String, default: "", trim: true },
    status: {
      type: String,
      enum: ["open", "reserved", "returned"],
      default: "open",
    },
    archived: { type: Boolean, default: false, index: true },
    deliveredAt: { type: Date },
    images: [{ url: String, publicId: String }],
    imageUrl: String,
    imageId: String,
    confirmedMatch: { type: mongoose.Schema.Types.ObjectId, ref: "Item", default: null },
    rejectedMatches: [{ type: mongoose.Schema.Types.ObjectId, ref: "Item" }],
    owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

export default mongoose.models.Item || mongoose.model("Item", itemSchema);