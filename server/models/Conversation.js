import mongoose from "mongoose";

const conversationSchema = new mongoose.Schema(
  {
    pairKey: { type: String, required: true, unique: true, index: true },
    participants: [{ type: mongoose.Schema.Types.ObjectId, ref: "User", required: true }],
    item: { type: mongoose.Schema.Types.ObjectId, ref: "Item", default: null },
    lastMessage: { type: String, default: "" },
    lastMessageAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

conversationSchema.index({ participants: 1 });

export default mongoose.models.Conversation || mongoose.model("Conversation", conversationSchema);