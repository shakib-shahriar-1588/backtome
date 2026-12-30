import Notification from "../models/Notification.js";

export async function notify(userId, { type = "system", title, body = "", link = "" }) {
  try {
    await Notification.create({ user: userId, type, title, body, link });
  } catch (err) {
    console.error("Notification failed:", err.message);
  }
}