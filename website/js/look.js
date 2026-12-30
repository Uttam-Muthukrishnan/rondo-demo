/* Rondo website — © 2026 Uttam Muthukrishnan. All rights reserved.
   White or black, before the first letter is drawn: what was chosen before, otherwise as the device is set. The button is in js/looks.js. */
(() => {
  let look = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  try {
    const kept = localStorage.getItem("rondo.site.look");
    if (kept === "light" || kept === "dark") look = kept;
  } catch {
    /* a private window */
  }
  document.documentElement.dataset.look = look;
  document.querySelector('meta[name="theme-color"]').content = look === "dark" ? "#000000" : "#FFFFFF";
})();
