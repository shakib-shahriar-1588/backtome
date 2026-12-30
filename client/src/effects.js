const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
let active = null;

function reset() {
  active?.style.removeProperty("--rx");
  active?.style.removeProperty("--ry");
  active = null;
}

document.addEventListener("pointermove", (e) => {
  if (calm.matches || e.pointerType !== "mouse") return;
  const el = e.target.closest(".card, .hero");
  if (el !== active) reset();
  if (!el) return;
  active = el;
  const box = el.getBoundingClientRect();
  const x = (e.clientX - box.left) / box.width - 0.5;
  const y = (e.clientY - box.top) / box.height - 0.5;
  const strength = el.classList.contains("hero") ? 6 : 14;
  el.style.setProperty("--rx", `${-y * strength}deg`);
  el.style.setProperty("--ry", `${x * strength}deg`);
});

document.documentElement.addEventListener("pointerleave", reset);