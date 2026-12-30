/* Rondo — © 2026 Uttam Muthukrishnan. All rights reserved.
   Light or dark. The app is light unless you choose dark; the choice stays on this device.
   Loaded before the page is drawn, so it never flashes in the wrong colours. */
(function () {
  "use strict";
  const KEY = "rondo.look", root = document.documentElement;
  const COLORS = { dark: "#152A70", light: "#1B47C9" }; // the bar at the top is blue in both;
  let now = "light";
  try { if (localStorage.getItem(KEY) === "dark") now = "dark"; } catch { /* private mode */ }
  function apply() {
    root.dataset.theme = now;
    const m = document.querySelector('meta[name="theme-color"]');
    if (m) m.content = COLORS[now];
    document.querySelectorAll("[data-theme-switch]").forEach((b) => b.setAttribute("aria-pressed", String(now === "dark")));
    // In the phone app, the clock and battery stand on the blue bar, so they are always white.
    const bar = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.StatusBar;
    if (bar && bar.setStyle) Promise.resolve(bar.setStyle({ style: "DARK" })).catch(() => {});
  }
  apply();
  document.addEventListener("DOMContentLoaded", apply);
  document.addEventListener("click", (e) => {
    if (!(e.target.closest && e.target.closest("[data-theme-switch]"))) return;
    const flip = () => {
      now = now === "dark" ? "light" : "dark";
      try { localStorage.setItem(KEY, now); } catch { /* ignore */ }
      apply();
    };
    // The new colours open like a circle from the button. Browsers that can't do that simply change.
    // The page takes no taps while it runs, so it is short.
    if (!document.startViewTransition || document.hidden || matchMedia("(prefers-reduced-motion: reduce)").matches) { flip(); return; }
    const r = e.target.closest("[data-theme-switch]").getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    const far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    root.classList.add("turning");
    const change = document.startViewTransition(flip);
    change.ready.then(() => root.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`] }, { duration: 340, easing: "cubic-bezier(.3, 0, .2, 1)", pseudoElement: "::view-transition-new(root)" })).catch(() => {});
    change.finished.catch(() => {}).then(() => root.classList.remove("turning"));
  });
})();
