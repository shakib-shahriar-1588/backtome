export function normalizeAnswer(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/[^a-z0-9\u0980-\u09FF]+/g, "")
    .trim();
}

export function makeClaimCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "BTM-";
  for (let i = 0; i < 4; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

export function makeHandoverPin() {
  return String(Math.floor(100000 + Math.random() * 900000));
}