import User from "../models/User.js";
import Item from "../models/Item.js";
import Claim from "../models/Claim.js";
import Conversation from "../models/Conversation.js";
import Message from "../models/Message.js";
import Notification from "../models/Notification.js";
import Block from "../models/Block.js";
import Report from "../models/Report.js";
import { deleteImage, removeImages } from "../cloud.js";

export async function removeUserData(userId) {
  const user = await User.findById(userId);
  if (user?.avatar?.publicId) await deleteImage(user.avatar.publicId);

  const items = await Item.find({ owner: userId });
  for (const item of items) {
    const claims = await Claim.find({ item: item._id });
    for (const c of claims) await removeImages(c);
    await Claim.deleteMany({ item: item._id });
    await removeImages(item);
  }
  await Item.deleteMany({ owner: userId });

  const myClaims = await Claim.find({ claimant: userId });
  for (const c of myClaims) await removeImages(c);
  await Claim.deleteMany({ claimant: userId });

  const convs = await Conversation.find({ participants: userId });
  const convIds = convs.map((c) => c._id);
  if (convIds.length) {
    const msgs = await Message.find({ conversation: { $in: convIds } });
    for (const m of msgs) await removeImages(m);
    await Message.deleteMany({ conversation: { $in: convIds } });
    await Conversation.deleteMany({ _id: { $in: convIds } });
  }

  await Notification.deleteMany({ user: userId });
  await Block.deleteMany({ $or: [{ blocker: userId }, { blocked: userId }] });
  await Report.deleteMany({ $or: [{ reporter: userId }, { reportedUser: userId }] });
  await User.deleteOne({ _id: userId });
}