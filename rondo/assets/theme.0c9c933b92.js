/* Rondo — © 2026 Uttam Muthukrishnan. All rights reserved.
   White or black, as your device is set, and at once when it changes there. Who wants it otherwise chooses it in the settings; that
   stays on this device. Loaded before the page is drawn, so it never flashes in the wrong colours. */
(function () {
  "use strict";
  const KEY = "rondo.theme", root = document.documentElement;
  const COLORS = { dark: "#000000", light: "#FFFFFF" }; // the ground of the page
  const night = matchMedia("(prefers-color-scheme: dark)"), real = (x) => (x === "light" || x === "dark" ? x : "");
  let chosen = "", now;
  try { chosen = real(localStorage.getItem(KEY)); localStorage.removeItem("rondo.look"); /* an earlier version kept a colour that nobody had chosen */ } catch { /* private mode */ }
  chosen = real(new URLSearchParams(location.search).get("look")) || chosen; // the website shows the app in its own colours
  const pick = () => { now = chosen || (night.matches ? "dark" : "light"); };
  pick();
  function apply() {
    root.dataset.theme = now;
    const m = document.querySelector('meta[name="theme-color"]');
    if (m) m.content = COLORS[now];
    document.querySelectorAll("[data-look]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.look === chosen)));
    // In the phone app, the clock and battery stand on the ground of the page: white on black, black on white.
    const bar = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.StatusBar;
    if (bar && bar.setStyle) Promise.resolve(bar.setStyle({ style: now === "dark" ? "DARK" : "LIGHT" })).catch(() => {});
  }
  apply();
  document.addEventListener("DOMContentLoaded", apply);
  night.addEventListener("change", () => { pick(); apply(); });
  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest("[data-look]");
    if (!b || b.dataset.look === chosen) return;
    chosen = real(b.dataset.look);
    try { if (chosen) localStorage.setItem(KEY, chosen); else localStorage.removeItem(KEY); } catch { /* ignore */ }
    const before = now;
    pick();
    // The new colours open like a circle from the button. Browsers that can't do that simply change.
    if (before === now || !document.startViewTransition || document.hidden || matchMedia("(prefers-reduced-motion: reduce)").matches) { apply(); return; }
    const r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    const far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    root.classList.add("turning");
    const change = document.startViewTransition(apply);
    change.ready.then(() => root.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`] }, { duration: 340, easing: "cubic-bezier(.3, 0, .2, 1)", pseudoElement: "::view-transition-new(root)" })).catch(() => {});
    // Meanwhile the browser gives every tap to the page as a whole. Whoever is quick still gets what lies there.
    const early = (tap) => {
      if (tap.target !== root) return;
      change.skipTransition();
      change.finished.then(() => { const at = document.elementFromPoint(tap.clientX, tap.clientY), hit = at && at.closest("a, button"); if (hit) hit.click(); });
    };
    addEventListener("click", early);
    change.finished.catch(() => {}).then(() => { root.classList.remove("turning"); removeEventListener("click", early); });
  });
})();
