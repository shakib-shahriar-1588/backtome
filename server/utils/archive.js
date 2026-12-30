import zlib from "zlib";

export function compressJson(obj) {
  const raw = Buffer.from(JSON.stringify(obj), "utf8");
  const gz = zlib.gzipSync(raw, { level: 9 });
  return {
    data: gz.toString("base64"),
    originalSize: raw.length,
    compressedSize: gz.length,
  };
}

export function decompressJson(base64) {
  if (!base64) return null;
  const buf = Buffer.from(base64, "base64");
  return JSON.parse(zlib.gunzipSync(buf).toString("utf8"));
}

export function getRangeStart(range) {
  const now = new Date();
  if (range === "today") {
    const d = new Date(now);
    d.setHours(0, 0, 0, 0);
    return d;
  }
  if (range === "7d") {
    return new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  }
  if (range === "30d") {
    return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  }
  return null; // all
}

export function rangeLabel(range) {
  if (range === "today") return "Today";
  if (range === "7d") return "Last 7 days";
  if (range === "30d") return "Last month";
  return "All time";
}