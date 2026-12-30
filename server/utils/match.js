const STOP = new Set([
  "the", "and", "for", "with", "from", "this", "that", "have", "has", "was",
  "were", "are", "near", "around", "inside", "outside", "lost", "found",
  "item", "please", "help", "into", "about", "very", "some", "any",
]);

function tokenize(text) {
  return new Set(
    (text || "")
      .toLowerCase()
      .replace(/[^a-z0-9\u0980-\u09FF]+/g, " ")
      .split(/\s+/)
      .filter((w) => w.length > 2 && !STOP.has(w))
  );
}

export function scoreMatch(a, b) {
  if (a.type === b.type) return { score: 0, reasons: [] };

  let score = 0;
  const reasons = [];

  if (a.category && b.category && a.category.toLowerCase() === b.category.toLowerCase()) {
    score += 30;
    reasons.push(`Same category: ${a.category}`);
  }

  const ta = tokenize(`${a.title} ${a.description}`);
  const tb = tokenize(`${b.title} ${b.description}`);
  const shared = [...ta].filter((w) => tb.has(w));
  if (ta.size && tb.size && shared.length) {
    const ratio = shared.length / Math.min(ta.size, tb.size);
    score += Math.min(40, Math.round(ratio * 40));
    reasons.push(`Shared keywords: ${shared.slice(0, 3).join(", ")}`);
  }

  let locPoints = 0;
  if (a.district && b.district && a.district.toLowerCase() === b.district.toLowerCase()) {
    locPoints += 10;
    reasons.push(`Same district: ${a.district}`);
  }
  if (a.upazila && b.upazila && a.upazila.toLowerCase() === b.upazila.toLowerCase()) {
    locPoints += 5;
  }
  const la = tokenize(a.location);
  const lb = tokenize(b.location);
  if ([...la].some((w) => lb.has(w))) {
    locPoints += 5;
  }
  score += Math.min(15, locPoints);

  const diffDays = Math.abs(new Date(a.date) - new Date(b.date)) / 86400000;
  if (diffDays <= 3) {
    score += 15;
    reasons.push("Reported within 3 days");
  } else if (diffDays <= 7) {
    score += 10;
    reasons.push("Reported within 7 days");
  } else if (diffDays <= 30) {
    score += 5;
  }

  return { score: Math.min(100, score), reasons };
}