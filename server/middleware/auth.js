import jwt from "jsonwebtoken";
import User from "../models/User.js";

export default async function auth(req, res, next) {
  try {
    const token = req.headers.authorization?.split(" ")[1];
    const { id, v = 0 } = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(id);
    if (!user || user.active === false || user.tokenVersion !== v) throw new Error("Session ended");
    req.userId = id;
    req.user = user;
    next();
  } catch {
    res.status(401).json({ message: "Please log in again" });
  }
}