import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import multer from "multer";
import { rateLimit } from "express-rate-limit";
import User from "../models/User.js";
import auth from "../middleware/auth.js";
import { notify } from "../utils/notify.js";
import { uploadImage, deleteImage } from "../cloud.js";
import { sendMail } from "../utils/mail.js";
import { removeUserData } from "../utils/removeUser.js";

const router = Router();
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  message: { message: "Too many attempts. Try later." },
});
const actionLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  message: { message: "Too many verification code requests. Try later." },
});
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) =>
    cb(null, ["image/jpeg", "image/png", "image/webp"].includes(file.mimetype)),
});

const emailEnabled = () => Boolean(process.env.SMTP_HOST);
const clientUrl = () => process.env.CLIENT_URL || "http://localhost:5173";
const makeToken = () => crypto.randomBytes(24).toString("hex");
const makeCode = () => String(crypto.randomInt(100000, 1000000));
const filled = (...values) => values.every((v) => typeof v === "string" && v.trim());
const isAdminEmail = (email) =>
  process.env.ADMIN_EMAIL &&
  email.trim().toLowerCase() === process.env.ADMIN_EMAIL.trim().toLowerCase();

const profile = (u) => ({
  id: String(u._id),
  name: u.name,
  email: u.email,
  phone: u.phone,
  role: u.role,
  avatar: u.avatar?.url || "",
  isVerified: u.isVerified !== false,
});

const session = (u) => ({
  token: jwt.sign({ id: u._id, v: u.tokenVersion }, process.env.JWT_SECRET, { expiresIn: "7d" }),
  user: profile(u),
});

async function issueActionCode(user, action) {
  const code = makeCode();
  user.actionCode = code;
  user.actionCodeType = action;
  user.actionCodeExpires = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes
  await user.save();

  const labels = {
    password: "Change password",
    deactivate: "Deactivate account",
    delete: "Delete account",
  };
  const label = labels[action] || "Security action";

  if (emailEnabled()) {
    const sent = await sendMail({
      to: user.email,
      subject: `BackToMe verification code: ${label}`,
      text: `Your verification code for "${label}" is: ${code}\nThis code expires in 10 minutes.`,
      html: `<p>Your verification code for <strong>${label}</strong> is:</p>
             <p style="font-size:24px;font-weight:800;letter-spacing:4px">${code}</p>
             <p>This code expires in 10 minutes. If you did not request this, ignore this email.</p>`,
    });
    return { sent, code: null };
  }

  console.log(`[action-code:dev] ${user.email} (${action}) => ${code}`);
  return { sent: true, code };
}

async function verifyActionCode(user, code, action) {
  if (!filled(code)) return "Enter the 6-digit verification code sent to your email.";
  if (
    !user.actionCode ||
    !user.actionCodeExpires ||
    user.actionCodeExpires < new Date()
  ) {
    return "Verification code expired or was not requested. Click Send code first.";
  }
  if (user.actionCodeType !== action) {
    return "This code was not requested for this action.";
  }
  if (String(user.actionCode) !== String(code).trim()) {
    return "Incorrect verification code.";
  }
  user.actionCode = "";
  user.actionCodeType = "";
  user.actionCodeExpires = undefined;
  return null;
}

router.post("/action-code", auth, actionLimiter, async (req, res) => {
  try {
    const { action } = req.body || {};
    if (!["password", "deactivate", "delete"].includes(action)) {
      return res.status(400).json({ message: "Invalid action." });
    }

    const result = await issueActionCode(req.user, action);
    if (!result.sent) {
      return res.status(500).json({ message: "Could not send email. Check SMTP settings." });
    }

    res.json({
      message: `Verification code sent to ${req.user.email}.`,
      ...(result.code ? { devCode: result.code } : {}),
    });
  } catch (err) {
    console.error(err.message);
    res.status(400).json({ message: "Could not create verification code." });
  }
});

router.post("/register", limiter, async (req, res) => {
  const { name, email, password } = req.body;
  if (!filled(name, email, password)) return res.status(400).json({ message: "Fill in all fields" });
  if (password.length < 8) return res.status(400).json({ message: "Password needs at least 8 characters" });

  const clean = email.trim().toLowerCase();
  if (await User.findOne({ email: clean }))
    return res.status(409).json({ message: "Email is already registered" });

  const data = {
    name: name.trim(),
    email: clean,
    password: await bcrypt.hash(password, 10),
    role: isAdminEmail(clean) ? "admin" : "user",
  };

  if (emailEnabled()) {
    data.isVerified = false;
    data.verifyToken = makeToken();
  } else {
    data.isVerified = true;
  }

  const user = await User.create(data);

  await notify(user._id, {
    type: "system",
    title: "Welcome to BackToMe",
    body: "Start by reporting a lost or found item.",
    link: "/post",
  });

  if (emailEnabled()) {
    const link = `${clientUrl()}/verify/${user.verifyToken}`;
    await sendMail({
      to: user.email,
      subject: "Verify your BackToMe email",
      text: `Verify your account: ${link}`,
      html: `<p>Verify your BackToMe account: <a href="${link}">${link}</a></p>`,
    });
    return res.status(201).json({
      requiresVerification: true,
      message: "Check your email for the verification link.",
    });
  }

  res.status(201).json(session(user));
});

router.post("/login", limiter, async (req, res) => {
  const { email, password } = req.body;
  if (!filled(email, password)) return res.status(400).json({ message: "Fill in all fields" });

  const user = await User.findOne({ email: email.trim().toLowerCase() });
  if (!user || !(await bcrypt.compare(password, user.password)))
    return res.status(401).json({ message: "Wrong email or password" });

  if (user.active === false)
    return res.status(403).json({ message: "This account is deactivated. Reactivate it or contact support." });

  if (emailEnabled() && user.isVerified === false)
    return res.status(403).json({ message: "Please verify your email first." });

  if (isAdminEmail(user.email) && user.role !== "admin") {
    user.role = "admin";
    await user.save();
  }

  res.json(session(user));
});

router.get("/verify/:token", async (req, res) => {
  const user = await User.findOne({ verifyToken: req.params.token });
  if (!user) return res.status(400).json({ message: "Invalid or expired verification link." });
  user.isVerified = true;
  user.verifyToken = undefined;
  await user.save();
  res.json({ message: "Email verified. You can log in now." });
});

router.post("/resend-verification", limiter, async (req, res) => {
  const { email } = req.body || {};
  if (!filled(email)) return res.status(400).json({ message: "Email is required" });
  const user = await User.findOne({ email: email.trim().toLowerCase() });

  if (user && user.isVerified === false) {
    user.verifyToken = makeToken();
    await user.save();
    const link = `${clientUrl()}/verify/${user.verifyToken}`;
    if (emailEnabled()) {
      await sendMail({
        to: user.email,
        subject: "Verify your BackToMe email",
        text: `Verify your account: ${link}`,
        html: `<p>Verify: <a href="${link}">${link}</a></p>`,
      });
      return res.json({ message: "Verification email sent." });
    }
    return res.json({ message: "Verification link created.", devVerifyLink: link });
  }
  res.json({ message: "If that account needs verification, an email has been sent." });
});

router.post("/forgot", limiter, async (req, res) => {
  const { email } = req.body || {};
  if (!filled(email)) return res.status(400).json({ message: "Email is required" });

  const user = await User.findOne({ email: email.trim().toLowerCase() });
  let devResetLink;

  if (user) {
    user.resetToken = makeToken();
    user.resetExpires = new Date(Date.now() + 60 * 60 * 1000);
    await user.save();

    const link = `${clientUrl()}/reset/${user.resetToken}`;
    if (emailEnabled()) {
      await sendMail({
        to: user.email,
        subject: "Reset your BackToMe password",
        text: `Reset password: ${link}`,
        html: `<p>Reset your password: <a href="${link}">${link}</a></p>`,
      });
    } else {
      devResetLink = link;
    }
  }

  res.json({
    message: "If that email exists, a reset link was created.",
    ...(devResetLink ? { devResetLink } : {}),
  });
});

router.post("/reset/:token", limiter, async (req, res) => {
  const { password } = req.body || {};
  if (!filled(password) || password.length < 8)
    return res.status(400).json({ message: "New password needs at least 8 characters" });

  const user = await User.findOne({
    resetToken: req.params.token,
    resetExpires: { $gt: new Date() },
  });
  if (!user) return res.status(400).json({ message: "Invalid or expired reset link." });

  user.password = await bcrypt.hash(password, 10);
  user.tokenVersion += 1;
  user.resetToken = undefined;
  user.resetExpires = undefined;
  await user.save();

  res.json({ message: "Password reset. Please log in." });
});

router.get("/me", auth, (req, res) => res.json(profile(req.user)));

router.put("/me", auth, async (req, res) => {
  const { name, phone = "" } = req.body;
  if (!filled(name) || typeof phone !== "string")
    return res.status(400).json({ message: "Name is required" });
  req.user.set({ name: name.trim(), phone: phone.trim() });
  await req.user.save();
  res.json(profile(req.user));
});

router.post("/avatar", auth, upload.single("avatar"), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ message: "Choose an image." });
    const oldId = req.user.avatar?.publicId;
    const uploaded = await uploadImage(req.file.buffer, "backtome/avatars");
    req.user.avatar = { url: uploaded.url, publicId: uploaded.publicId };
    await req.user.save();
    if (oldId) await deleteImage(oldId);
    res.json(profile(req.user));
  } catch (err) {
    console.error(err.message);
    res.status(400).json({ message: "Could not upload profile picture." });
  }
});

router.put("/password", auth, limiter, async (req, res) => {
  const { current, next, emailCode } = req.body || {};
  if (!filled(current, next) || next.length < 8)
    return res.status(400).json({ message: "New password needs at least 8 characters" });
  if (!(await bcrypt.compare(current, req.user.password)))
    return res.status(400).json({ message: "Current password is wrong" });

  const codeError = await verifyActionCode(req.user, emailCode, "password");
  if (codeError) return res.status(400).json({ message: codeError });

  req.user.password = await bcrypt.hash(next, 10);
  req.user.tokenVersion += 1;
  await req.user.save();
  res.json(session(req.user));
});

router.patch("/deactivate", auth, limiter, async (req, res) => {
  const { password, emailCode } = req.body || {};
  if (!filled(password) || !(await bcrypt.compare(password, req.user.password)))
    return res.status(400).json({ message: "Password is wrong" });

  const codeError = await verifyActionCode(req.user, emailCode, "deactivate");
  if (codeError) return res.status(400).json({ message: codeError });

  req.user.active = false;
  req.user.tokenVersion += 1;
  await req.user.save();
  res.json({ message: "Account deactivated." });
});

router.post("/reactivate", limiter, async (req, res) => {
  const { email, password } = req.body || {};
  if (!filled(email, password)) return res.status(400).json({ message: "Fill in all fields" });

  const user = await User.findOne({ email: email.trim().toLowerCase() });
  if (!user || !(await bcrypt.compare(password, user.password)))
    return res.status(401).json({ message: "Wrong email or password" });

  if (user.active === false) {
    user.active = true;
    await user.save();
  }
  res.json(session(user));
});

router.delete("/me", auth, limiter, async (req, res) => {
  const { password, emailCode } = req.body || {};
  if (!filled(password) || !(await bcrypt.compare(password, req.user.password)))
    return res.status(400).json({ message: "Password is wrong" });

  const codeError = await verifyActionCode(req.user, emailCode, "delete");
  if (codeError) return res.status(400).json({ message: codeError });

  await removeUserData(req.userId);
  res.json({ message: "Account deleted" });
});

export default router;