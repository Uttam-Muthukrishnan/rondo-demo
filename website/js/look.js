/* Rondo website — © 2026 Uttam Muthukrishnan. All rights reserved.
   Dark or light, chosen before the first letter is drawn. The button for it is in js/main.js. */
(() => {
  let look = "dark";
  try {
    if (localStorage.getItem("rondo.site.look") === "light") look = "light";
  } catch {
    /* a private window */
  }
  document.documentElement.dataset.look = look;
  document.querySelector('meta[name="theme-color"]').content = look === "light" ? "#DCDDE0" : "#1A1B1E";
})();
