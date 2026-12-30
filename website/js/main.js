/* Rondo — © 2026 Uttam Muthukrishnan. All rights reserved. */
/* ../rondo/src/core/languages.js */
const m0 = (() => {
const LANGUAGES = [
  ["en", "English", "English", "en-GB"],
  ["de", "Deutsch", "German", "de-DE"],
  ["ar", "العربية", "Arabic", "ar-AE-u-ca-gregory-nu-latn"],
  ["bn", "বাংলা", "Bengali", "bn-BD-u-nu-latn"],
  ["zh", "简体中文", "Chinese (Simplified)", "zh-CN"],
  ["es", "Español", "Spanish", "es-ES"],
  ["fr", "Français", "French", "fr-FR"],
  ["hi", "हिन्दी", "Hindi", "hi-IN-u-nu-latn"],
  ["id", "Bahasa Indonesia", "Indonesian", "id-ID"],
  ["it", "Italiano", "Italian", "it-IT"],
  ["ja", "日本語", "Japanese", "ja-JP"],
  ["sw", "Kiswahili", "Swahili", "sw-KE"],
  ["ko", "한국어", "Korean", "ko-KR"],
  ["nl", "Nederlands", "Dutch", "nl-NL"],
  ["fa", "فارسی", "Persian", "fa-IR-u-ca-gregory-nu-latn"],
  ["pl", "Polski", "Polish", "pl-PL"],
  ["pt", "Português", "Portuguese", "pt-BR"],
  ["ru", "Русский", "Russian", "ru-RU"],
  ["ta", "தமிழ்", "Tamil", "ta-IN-u-nu-latn"],
  ["te", "తెలుగు", "Telugu", "te-IN-u-nu-latn"],
  ["th", "ไทย", "Thai", "th-TH-u-ca-gregory-nu-latn"],
  ["tr", "Türkçe", "Turkish", "tr-TR"],
  ["uk", "Українська", "Ukrainian", "uk-UA"],
  ["ur", "اردو", "Urdu", "ur-PK-u-nu-latn"],
  ["vi", "Tiếng Việt", "Vietnamese", "vi-VN"],
].map(([code, name, english, locale]) => ({ code, name, english, locale, rtl: ["ar", "fa", "ur"].includes(code) }));

/** The first language of the device that the app speaks, or English. */
function best(wanted) {
  for (const w of wanted) {
    const two = String(w).toLowerCase().split("-")[0],
      hit = LANGUAGES.find((l) => l.code === two);
    if (hit) return hit.code;
  }
  return "en";
}
return { LANGUAGES, best };
})();
/* ../rondo/src/domain/qr.js */
const m1 = (() => {
const ECC = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22];
const BLOCKS = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9];
const EXP = new Uint8Array(512);
const LOG = new Uint8Array(256);

for (let i = 0, x = 1; i < 255; i++) {
  EXP[i] = EXP[i + 255] = x;
  LOG[x] = i;
  x <<= 1;
  if (x & 256) x ^= 0x11d;
}
const mul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);

function rs(data, n) {
  let g = [1];
  for (let i = 0; i < n; i++) {
    const h = new Array(g.length + 1).fill(0);
    g.forEach((c, k) => {
      h[k] ^= c;
      h[k + 1] ^= mul(c, EXP[i]);
    });
    g = h;
  }
  const r = [...data, ...new Array(n).fill(0)];
  for (let i = 0; i < data.length; i++) {
    const f = r[i];
    if (f) for (let k = 0; k < g.length; k++) r[i + k] ^= mul(g[k], f);
  }
  return r.slice(data.length);
}
const marks = (v) => {
  if (v === 1) return [];
  const n = Math.floor(v / 7) + 2,
    step = Math.ceil((v * 4 + 4) / (n * 2 - 2)) * 2,
    out = [6];
  for (let p = v * 4 + 10; out.length < n; p -= step) out.splice(1, 0, p);
  return out;
};
const room = (v) => {
  const a = marks(v).length;
  return Math.floor(((16 * v + 128) * v + 64 - (a ? (25 * a - 10) * a - 55 : 0) - (v > 6 ? 36 : 0)) / 8);
};

/** The code as rows of true (dark) and false. Throws if the text is too long. */
function matrix(text) {
  const bytes = [...new TextEncoder().encode(text)];
  let v = 1;
  const fits = (n) => room(n) - ECC[n] * BLOCKS[n];
  while (v < 14 && bytes.length + (v < 10 ? 2 : 3) > fits(v)) v++;
  if (v > 13) throw new Error("too long");
  let bits =
    "0100" + bytes.length.toString(2).padStart(v < 10 ? 8 : 16, "0") + bytes.map((b) => b.toString(2).padStart(8, "0")).join("");
  const all = fits(v) * 8;
  bits += "0".repeat(Math.min(4, all - bits.length));
  bits += "0".repeat((8 - (bits.length % 8)) % 8);
  const data = bits.match(/.{8}/g).map((b) => parseInt(b, 2));
  for (let p = 0xec; data.length < all / 8; p ^= 0xec ^ 0x11) data.push(p);
  const n = BLOCKS[v],
    short = n - (room(v) % n),
    size = Math.floor(room(v) / n) - ECC[v],
    blocks = [];
  for (let i = 0, at = 0; i < n; i++) {
    const d = data.slice(at, (at += size + (i < short ? 0 : 1)));
    blocks.push([d, rs(d, ECC[v])]);
  }
  const words = [];
  for (let i = 0; i <= size; i++)
    blocks.forEach(([d]) => {
      if (i < d.length) words.push(d[i]);
    });
  for (let i = 0; i < ECC[v]; i++) blocks.forEach(([, e]) => words.push(e[i]));

  const w = v * 4 + 17,
    m = Array.from({ length: w }, () => new Array(w).fill(null)),
    put = (y, x, d) => {
      if (y >= 0 && x >= 0 && y < w && x < w) m[y][x] = d;
    };
  for (let i = 0; i < w; i++) {
    m[6][i] = m[i][6] = i % 2 === 0;
  }
  [
    [3, 3],
    [3, w - 4],
    [w - 4, 3],
  ].forEach(([y, x]) => {
    for (let a = -4; a < 5; a++)
      for (let b = -4; b < 5; b++) {
        const d = Math.max(Math.abs(a), Math.abs(b));
        put(y + a, x + b, d !== 2 && d !== 4);
      }
  });
  const al = marks(v);
  al.forEach((y, i) =>
    al.forEach((x, k) => {
      if ((!i && !k) || (!i && k === al.length - 1) || (i === al.length - 1 && !k)) return;
      for (let a = -2; a < 3; a++) for (let b = -2; b < 3; b++) m[y + a][x + b] = Math.max(Math.abs(a), Math.abs(b)) !== 1;
    }),
  );
  const format = (mask) => {
    let r = mask;
    for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >> 9) * 0x537);
    const f = ((mask << 10) | r) ^ 0x5412,
      bit = (i) => ((f >> i) & 1) === 1; // level M is 00
    for (let i = 0; i < 6; i++) m[i][8] = bit(i);
    m[7][8] = bit(6);
    m[8][8] = bit(7);
    m[8][7] = bit(8);
    for (let i = 9; i < 15; i++) m[8][14 - i] = bit(i);
    for (let i = 0; i < 8; i++) m[8][w - 1 - i] = bit(i);
    for (let i = 8; i < 15; i++) m[w - 15 + i][8] = bit(i);
    m[w - 8][8] = true;
  };
  if (v > 6) {
    let r = v;
    for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >> 11) * 0x1f25);
    const f = (v << 12) | r;
    for (let i = 0; i < 18; i++) {
      const d = ((f >> i) & 1) === 1,
        a = w - 11 + (i % 3),
        b = Math.floor(i / 3);
      m[b][a] = d;
      m[a][b] = d;
    }
  }
  format(0);
  const free = m.map((r) => r.map((c) => c === null)),
    stream = words.map((b) => b.toString(2).padStart(8, "0")).join("");
  let k = 0;
  for (let x = w - 1; x > 0; x -= 2) {
    if (x === 6) x = 5;
    for (let s = 0; s < w; s++)
      for (let j = 0; j < 2; j++) {
        const up = ((x + 1) & 2) === 0,
          y = up ? w - 1 - s : s;
        if (free[y][x - j]) m[y][x - j] = stream[k++] === "1";
      }
  }

  const MASK = [
    (y, x) => (y + x) % 2,
    (y) => y % 2,
    (y, x) => x % 3,
    (y, x) => (y + x) % 3,
    (y, x) => (Math.floor(y / 2) + Math.floor(x / 3)) % 2,
    (y, x) => ((y * x) % 2) + ((y * x) % 3),
    (y, x) => (((y * x) % 2) + ((y * x) % 3)) % 2,
    (y, x) => (((y + x) % 2) + ((y * x) % 3)) % 2,
  ];
  const flip = (i) => {
    for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) if (free[y][x] && MASK[i](y, x) === 0) m[y][x] = !m[y][x];
  };
  const bad = () => {
    let p = 0,
      dark = 0;
    const lines = [...m, ...m.map((_, x) => m.map((r) => r[x]))];
    lines.forEach((l) => {
      let run = 1;
      for (let i = 1; i <= w; i++) {
        if (i < w && l[i] === l[i - 1]) run++;
        else {
          if (run > 4) p += run - 2;
          run = 1;
        }
      }
      const s = l.map((c) => (c ? 1 : 0)).join("");
      for (let i = 0; i + 11 <= w; i++) {
        const q = s.substr(i, 11);
        if (q === "10111010000" || q === "00001011101") p += 40;
      }
    });
    for (let y = 0; y < w; y++)
      for (let x = 0; x < w; x++) {
        if (m[y][x]) dark++;
        if (y && x && m[y][x] === m[y - 1][x] && m[y][x] === m[y][x - 1] && m[y][x] === m[y - 1][x - 1]) p += 3;
      }
    return p + Math.floor(Math.abs((dark * 20) / (w * w) - 10)) * 10;
  };
  let best = 0,
    least = Infinity;
  for (let i = 0; i < 8; i++) {
    flip(i);
    format(i);
    const b = bad();
    if (b < least) {
      least = b;
      best = i;
    }
    flip(i);
  }
  flip(best);
  format(best);
  return m;
}

/** As one SVG path in a square of `size + 8` modules (four free ones on every side). */
function path(text) {
  const m = matrix(text);
  return { size: m.length + 8, d: m.map((r, y) => r.map((c, x) => (c ? `M${x + 4} ${y + 4}h1v1h-1z` : "")).join("")).join("") };
}
return { matrix, path };
})();
/* ../website/js/tongue.js */
const m2 = (() => {
const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];

const KEY = "rondo.site.lang",
  kept = () => {
    try {
      return localStorage.getItem(KEY);
    } catch {
      return null; // a private window
    }
  },
  asked = new URLSearchParams(location.search).get("lang"),
  first = (l) => (["de", "en"].includes(l) ? l : null);
let now = first(asked) || first(kept()) || (/^de\b/i.test(navigator.language || "") ? "de" : "en");

const tongue = () => now;
const t = (de, en) => firm(now === "de" ? de : en);
/** A number and its unit stay on one line. */
const firm = (s) => s.replace(/(\d) (%|€|Euro|Mrd\.|Tage|Monate)/g, "$1\u00a0$2").replace(/§ /g, "§\u00a0");

const listeners = [],
  english = new WeakMap(),
  labels = new WeakMap();
/** Runs now and again whenever the language changes. */
function onTongue(run) {
  listeners.push(run);
  run();
}
function write() {
  document.documentElement.lang = now;
  document.title = t("Rondo: Leihen unter Menschen, die sich kennen", "Rondo: lend to people you know");
  for (const e of $$("[data-de]")) {
    if (!english.has(e)) english.set(e, e.textContent);
    e.textContent = t(e.dataset.de, english.get(e));
  }
  for (const e of $$("[data-de-label]")) {
    if (!labels.has(e)) labels.set(e, e.getAttribute("aria-label"));
    e.setAttribute("aria-label", t(e.dataset.deLabel, labels.get(e)));
  }
  for (const b of $$("[data-lang]")) b.setAttribute("aria-pressed", String(b.dataset.lang === now));
}
write();
for (const b of $$("[data-lang]"))
  b.addEventListener("click", () => {
    now = b.dataset.lang;
    try {
      localStorage.setItem(KEY, now);
    } catch {
      /* a private window */
    }
    write();
    listeners.forEach((run) => run());
  });

/* Numbers in the form of the language */
const form = (o) => (n) => new Intl.NumberFormat(now === "de" ? "de-DE" : "en-GB", o).format(n);
const cents = form({ style: "currency", currency: "EUR" }),
  whole = form({ style: "currency", currency: "EUR", maximumFractionDigits: 0 }),
  share = form({ style: "percent", maximumFractionDigits: 2 });
const eur = (c) => cents(c / 100);
const euros = (c) => whole(c / 100);
const pct = (r) => share(r / 10000);
const count = form({});

function el(tag, cls, ...kids) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  e.append(...kids.filter((k) => k !== null && k !== undefined));
  return e;
}
function icon(name) {
  const NS = "http://www.w3.org/2000/svg",
    s = document.createElementNS(NS, "svg"),
    u = document.createElementNS(NS, "use");
  s.setAttribute("class", "ic");
  s.setAttribute("aria-hidden", "true");
  u.setAttribute("href", `icons.svg#i-${name}`);
  s.append(u);
  return s;
}
return { $, $$, tongue, t, onTongue, eur, euros, pct, count, el, icon };
})();
/* ../website/js/motion.js */
const m3 = (() => {
const { $ } = m2;

const less = matchMedia("(prefers-reduced-motion: reduce)"),
  button = $("#still"),
  watchers = [],
  calmers = [],
  starters = [];
let stopped = less.matches;

const moving = () => !stopped;
/** Runs whenever the movement is switched off. */
const whenStill = (run) => calmers.push(run);
/** Runs whenever it is switched on again. */
const whenMoving = (run) => starters.push(run);
/** Calls run(true) when the element comes into view and may move, run(false) when it leaves or everything stands still. */
function whileSeen(element, run, share = 0.35) {
  const w = { seen: false, on: false, run };
  watchers.push(w);
  new IntersectionObserver(
    (list) => {
      w.seen = list[list.length - 1].isIntersecting;
      tell(w);
    },
    { threshold: share },
  ).observe(element);
}
function tell(w) {
  const on = w.seen && !stopped && !document.hidden;
  if (on !== w.on) w.run((w.on = on));
}
function stand(on) {
  stopped = on;
  button.setAttribute("aria-pressed", String(on));
  $("use", button).setAttribute("href", `icons.svg#i-${on ? "play" : "pause"}`);
  document.body.classList.toggle("still", on);
  watchers.forEach(tell);
  (on ? calmers : starters).forEach((run) => run());
}
document.addEventListener("visibilitychange", () => watchers.forEach(tell));
less.addEventListener("change", () => stand(less.matches));
button.addEventListener("click", () => stand(!stopped));
stand(stopped);

/** Goes to a part of the page. Whatever is far away comes in softly, instead of a long ride past everything. */
function travel(e) {
  if (!e.dispatchEvent(new CustomEvent("visit", { cancelable: true }))) return; // a step of the film turns by itself
  const go = (behavior) => e.scrollIntoView({ block: "start", behavior });
  if (stopped) return go("instant");
  if (Math.abs(e.getBoundingClientRect().top) < innerHeight * 1.3) return go("smooth");
  if (!document.startViewTransition) return go("instant");
  const html = document.documentElement;
  html.classList.add("fading");
  const v = document.startViewTransition(() => go("instant")),
    end = () => html.classList.remove("fading");
  v.ready.catch(() => {}); // somebody was faster
  v.finished.then(end, end);
}

/** Leans towards the mouse, as if one could look around it. Only with a real mouse, and not while off() says so. */
const mouse = matchMedia("(hover: hover) and (pointer: fine)");
function tilt(e, most, off = () => false) {
  let seen = false,
    asked = 0;
  new IntersectionObserver((list) => (seen = list[list.length - 1].isIntersecting)).observe(e);
  const lean = (x, y) => {
    e.style.setProperty("--ry", x.toFixed(2) + "deg");
    e.style.setProperty("--rx", y.toFixed(2) + "deg");
  };
  addEventListener(
    "pointermove",
    (p) => {
      if (!seen || asked || !mouse.matches) return;
      asked = requestAnimationFrame(() => {
        asked = 0;
        if (stopped || off()) return lean(0, 0);
        const r = e.getBoundingClientRect(),
          part = (at, mid, size) => Math.max(-1, Math.min(1, (at - mid) / size));
        lean(part(p.clientX, r.left + r.width / 2, innerWidth / 2) * most, -part(p.clientY, r.top + r.height / 2, innerHeight / 2) * most);
      });
    },
    { passive: true },
  );
  calmers.push(() => lean(0, 0));
}
return { moving, whenStill, whenMoving, whileSeen, stand, travel, tilt };
})();
/* ../rondo/src/domain/loans.js */
const m4 = (() => {
const DAY = 86400000;
const YEAR = 365;
const UNIT = 10000 * YEAR; // cents x rate x days / UNIT = cents of interest
const num = (iso) => Math.round(Date.parse(iso + "T00:00:00Z") / DAY);
const iso = (n) => new Date(n * DAY).toISOString().slice(0, 10);
const plus = (day, n) => iso(num(day) + n);
const gap = (a, b) => num(b) - num(a);
const months = (day, n) => {
  const [y, m, d] = day.split("-").map(Number),
    last = new Date(Date.UTC(y, m - 1 + n + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + n, Math.min(d, last))).toISOString().slice(0, 10);
};

/* Figures from outside, each with its source in docs/RULES.md. Change them here. */
const FACTS = {
  checked: "2026-12-29",
  market: 917, // what a consumer loan from a bank costs on average, effective (Bundesbank, October 2026, provisional)
  card: 1700, // paying a credit card back in instalments, about, effective
  least: 300, // what such cards ask for each month, of what is open: often only 3 %
  leastCents: 500,
  base: [
    ["2025-07-01", 127],
    ["2026-07-01", 152],
    ["2027-01-01", 202],
  ], // § 247 BGB
};
const LIMITS = {
  rate: 1200, // Rondo's own ceiling a year. Void would be about twice the market rate (§ 138, § 492 (9) BGB).
  usual: 600,
  min: 1000,
  max: 100000,
  maxBusiness: 1000000, // cents for one loan
  term: 61, // stores forbid loans that must be paid back within 60 days
  lenders: 5, // open loans one borrower may have (BaFin on deposit business: more than five, over 12,500 euros)
  withInterest: 2, // loans with interest one private person may give within 12 months without a partner bank (BaFin on lending business)
  billFree: 50,
  waiting: 10, // requests to one person that wait for an answer
  tries: 30, // wrong codes a day
  fresh: 14, // days in which a changed PayPal name is pointed out before you pay
  billFreeRemote: 14, // days a shop may wait for its money free of charge without consumer credit rules (§ 506 (1) BGB)
};
const FEES = { interest: 1000, bill: 90 }; // Rondo's share: 10 % of the interest from the lender, 0.9 % of a paid bill from the shop

/** Interest a shop may ask once the free days are over: the statutory rate, § 288 BGB. Follows the base rate, which changes twice a year. */
function late(day, business) {
  let b = FACTS.base[0][1];
  for (const [from, r] of FACTS.base) if (from <= day) b = r;
  return b + (business ? 900 : 500);
}
const rateOn = (d, day) => (d.kind === "bill" ? late(day, !!(d.debtor && d.debtor.biz)) : d.rate);

/** Where a deal stands at the end of `day`. Simple interest by the day, never interest on interest (§ 248 BGB).
The day the money arrives is free, the day it goes back counts. A payment covers the interest first, then the loan (§ 367 BGB). */
function sum(d, day, { sent = false } = {}) {
  const pays = (d.pays || [])
    .filter((p) => p.state === "confirmed" || (sent && p.state === "sent"))
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date));
  const paid = pays.reduce((a, p) => a + p.cents, 0),
    none = {
      principal: d.cents,
      interest: 0,
      total: d.cents,
      earned: 0,
      paid,
      perDay: 0,
      days: 0,
      freeLeft: d.free || 0,
      rate: 0,
      over: 0,
    };
  if (!d.start) return none;
  const from = num(d.start),
    to = Math.max(from, num(day));
  let left = d.cents,
    units = 0,
    covered = 0,
    over = 0,
    i = 0;
  const settle = (n) => {
    for (; i < pays.length && num(pays[i].date) <= n; i++) {
      const due = Math.round(units / UNIT),
        part = Math.min(pays[i].cents, due),
        rest = pays[i].cents - part;
      units = part === due ? 0 : units - part * UNIT;
      covered += part;
      const back = Math.min(rest, left);
      left -= back;
      over += rest - back;
    }
  };
  settle(from);
  for (let n = from + 1; n <= to; n++) {
    if (left && n > from + (d.free || 0)) units += left * rateOn(d, iso(n));
    settle(n);
  }
  const interest = Math.round(units / UNIT),
    next = iso(to + 1),
    rate = left && to + 1 > from + (d.free || 0) ? rateOn(d, next) : 0;
  return {
    principal: left,
    interest,
    total: left + interest,
    earned: covered + interest,
    paid,
    perDay: (left * rate) / UNIT,
    days: to - from,
    freeLeft: Math.max(0, from + (d.free || 0) - to),
    rate,
    over,
    exact: units / UNIT,
  };
}

/** The interest the lender has received by the end of `day`. It is taxed in the year it arrives. */
function received(d, day) {
  const s = sum(d, day);
  return s.earned - s.interest;
}

/** What a new loan costs if it goes back after `days`. */
const cost = (cents, rate, days, free = 0) => Math.round((cents * rate * Math.max(0, days - free)) / UNIT);

/** The same as an effective rate a year, in hundredths of a percent, all costs included (Preisangabenverordnung). */
const effective = (cents, extra, days) =>
  days > 0 && cents > 0 ? Math.round((Math.pow((cents + extra) / cents, YEAR / days) - 1) * 10000) : 0;
const cardCost = (cents, days) => Math.round(cents * (Math.pow(1 + FACTS.card / 10000, days / YEAR) - 1));

/** Paying back the same amount every month: how long it takes and what it costs. Payments go to the interest first
    (§ 367 BGB), and interest is counted by the day, on what is still open. */
function payoff(cents, rate, monthly, from) {
  return monthByMonth(
    cents,
    from,
    (left, days) => (left * rate * days) / UNIT,
    () => monthly,
  );
}
/** A credit card that only ever gets its minimum payment. */
function minimumOnly(cents, from) {
  return monthByMonth(
    cents,
    from,
    (left, days) => left * (Math.pow(1 + FACTS.card / 10000, days / YEAR) - 1),
    (open) => Math.max(FACTS.leastCents, Math.round((open * FACTS.least) / 10000)),
  );
}
function monthByMonth(cents, from, grows, pays) {
  let left = cents,
    paid = 0,
    n = 0,
    day = from;
  while (left > 0.5 && n < 1200) {
    const next = months(from, n + 1),
      open = left + grows(left, gap(day, next)),
      pay = Math.min(open, pays(open));
    if (pay >= open || pay > open - left) left = open - pay;
    else return null; // less than the interest: this never ends
    paid += pay;
    day = next;
    n++;
  }
  return { months: n, end: day, interest: Math.round(paid - cents) };
}

/** When interest starts, and the last day of a deal. */
const freeUntil = (d) => (d.start && d.free ? plus(d.start, d.free) : null);
const dueOn = (d) => (d.kind === "bill" ? freeUntil(d) || d.start : d.end || null);
const fee = (d, day) =>
  d.kind === "bill" ? Math.round((d.cents * FEES.bill) / 10000) : Math.round((sum(d, day).earned * FEES.interest) / 10000);

/** May this deal be made at all? Returns the reasons against it, [] if none. `past`: the creditor's and debtor's other deals. */
function check(d, { day, past = [], bank = false } = {}) {
  const no = [],
    c = d.creditor || {},
    b = d.debtor || {};
  if (!Number.isInteger(d.cents) || d.cents < (d.kind === "bill" ? 100 : LIMITS.min)) no.push("small");
  if (c.id && c.id === b.id && !!c.biz === !!b.biz) no.push("self");
  if (d.kind === "bill") {
    if (!c.biz) no.push("shop");
    if (d.cents > LIMITS.maxBusiness) no.push("large");
    if (!Number.isInteger(d.free) || d.free < 0 || d.free > LIMITS.billFree) no.push("free");
    return no;
  }
  if (d.cents > (c.biz && b.biz ? LIMITS.maxBusiness : LIMITS.max)) no.push("large");
  if (!Number.isInteger(d.rate) || d.rate < 0 || d.rate > LIMITS.rate) no.push("rate");
  if (!Number.isInteger(d.free) || d.free < 0 || d.free > 60) no.push("free");
  if (d.end && !(gap(day, d.end) >= LIMITS.term)) no.push("term");
  if (c.biz && d.debtor && !b.biz) no.push("consumer"); // a business lending to a private person: consumer credit, needs a licence
  const live = (x) => !["settled", "declined", "withdrawn"].includes(x.state);
  if (
    b.id &&
    past.filter((x) => x.kind === "loan" && live(x) && x.id !== d.id && x.debtor && x.debtor.id === b.id).length >= LIMITS.lenders
  )
    no.push("lenders");
  if (
    !bank &&
    c.id &&
    !c.biz &&
    d.rate > 0 &&
    past.filter(
      (x) =>
        x.kind === "loan" &&
        x.rate > 0 &&
        x.id !== d.id &&
        x.creditor &&
        x.creditor.id === c.id &&
        !["asked", "declined", "withdrawn"].includes(x.state) &&
        gap(x.made, day) < 365,
    ).length >= LIMITS.withInterest
  )
    no.push("licence");
  return no;
}

/** One step in a deal's life. `who` is "creditor" or "debtor". Returns the new deal, or throws an Error with a short code.
asked → agreed → sent → running → settled; a shop's bill goes straight from asked to running. */
function step(d, who, action, { cents = 0, id = "", pay = "", ref = "" } = {}, day) {
  const n = JSON.parse(JSON.stringify(d)),
    other = who !== d.by,
    no = (code) => {
      throw new Error(code);
    },
    is = (...s) => {
      if (!s.includes(d.state)) no("state");
    },
    only = (w) => {
      if (who !== w) no("side");
    };
  const say = (what, c) => {
    n.log = [...(n.log || []), { day, who, what, ...(c ? { cents: c } : {}) }];
  };
  const find = (state) =>
    n.pays.find((p) => p.id === pay && p.state === state && !(state === "refused" && p.ref)) || no("payment");
  // Paid back on the day the money was sent, not on the day the other side got round to confirming it.
  const close = () => {
    if (sum(n, day).total <= 0) {
      n.state = "settled";
      n.done =
        n.pays
          .filter((p) => p.state === "confirmed")
          .map((p) => p.date)
          .sort()
          .pop() || day;
    }
  };
  n.pays = n.pays || [];
  switch (action) {
    case "accept":
      is("asked");
      if (!other) no("side");
      if (d.kind === "bill") {
        n.state = "running";
        n.start = day;
      } else n.state = "agreed";
      say("accept");
      break;
    case "decline":
      is("asked");
      if (!other) no("side");
      n.state = "declined";
      n.done = day;
      say("decline");
      break;
    case "withdraw":
      is("asked", "agreed");
      if (d.state === "asked" && other) no("side");
      n.state = "withdrawn";
      n.done = day;
      say("withdraw");
      break;
    case "send":
      is("agreed");
      only("creditor");
      n.state = "sent";
      n.sent = day;
      say("send", d.cents);
      break;
    case "arrived":
      is("sent");
      only("debtor");
      n.state = "running";
      n.start = d.sent;
      say("arrived", d.cents);
      break;
    case "missing":
      is("sent");
      only("debtor");
      n.state = "agreed";
      n.sent = null;
      say("missing");
      break;
    case "pay":
    case "cash": {
      is("running");
      only(action === "pay" ? "debtor" : "creditor");
      const open = sum(n, day, { sent: true }).total;
      if (!Number.isInteger(cents) || cents <= 0) no("small");
      if (cents > open) no("much");
      n.pays.push({ id: id || `${n.pays.length + 1}`, cents, date: day, state: action === "pay" ? "sent" : "confirmed" });
      say(action, cents);
      close();
      break;
    }
    case "got": {
      is("running");
      only("creditor");
      const p = find("sent");
      p.state = "confirmed";
      say("got", p.cents);
      close();
      break;
    }
    case "notgot": {
      is("running");
      only("creditor");
      const p = find("sent");
      p.state = "refused";
      say("notgot", p.cents);
      break;
    }
    // "But I did send it": once for each payment, with something the other side can look for. It keeps its day.
    case "again": {
      is("running");
      only("debtor");
      const p = find("refused");
      if (!ref) no("ref");
      if (p.cents > sum(n, day, { sent: true }).total) no("much");
      p.state = "sent";
      p.ref = ref;
      say("again", p.cents);
      break;
    }
    case "waive":
      is("running");
      only("creditor");
      n.waived = sum(n, day).total;
      n.state = "settled";
      n.done = day;
      say("waive", n.waived);
      break;
    default:
      no("action");
  }
  return n;
}

/** What this side can or should do now. `todo` marks what the other side is waiting for. */
function moves(d, who) {
  const other = who !== d.by,
    sent = (d.pays || []).some((p) => p.state === "sent");
  if (d.state === "asked") return other ? { todo: "answer", can: ["accept", "decline"] } : { can: ["withdraw"] };
  if (d.state === "agreed") return who === "creditor" ? { todo: "send", can: ["send", "withdraw"] } : { can: ["withdraw"] };
  if (d.state === "sent") return who === "debtor" ? { todo: "arrived", can: ["arrived", "missing"] } : { can: [] };
  if (d.state === "running")
    return who === "creditor"
      ? { ...(sent ? { todo: "got" } : {}), can: [...(sent ? ["got", "notgot"] : []), "cash", "waive"] }
      : lost(d)
      ? { todo: "lost", can: [...(lost(d).ref ? [] : ["again"]), "pay"] }
      : { can: ["pay"] };
  return { can: [] };
}

/** The last payment, if the other side couldn't find it. */
function lost(d) {
  const p = (d.pays || [])[(d.pays || []).length - 1];
  return p && p.state === "refused" ? p : null;
}

/** What a private person owes altogether: loans that are agreed or running, and accepted bills. */
const owes = (deals, id, day) =>
  deals
    .filter((d) => d.debtor && d.debtor.id === id && !d.debtor.biz && ["agreed", "sent", "running"].includes(d.state))
    .reduce((a, d) => a + sum(d, day, { sent: true }).total, 0);

/** The limit somebody set for themselves. Lower counts at once, higher or none from the next day. */
const capOn = (p, day) => (p.capFrom && p.capFrom <= day ? p.capNext : p.cap) ?? null;

/** Finds the money for a request among the offers: the cheapest rates first, at most five lenders.
`need`: { cents, rate (the most to pay), days }. An offer: { id, cents, rate, days (how long the money can stay) }. */
function match(need, offers, max = LIMITS.lenders) {
  const fit = offers
    .filter((o) => o.cents > 0 && o.rate <= need.rate && o.days >= need.days)
    .sort((a, b) => a.rate - b.rate || b.cents - a.cents || String(a.id).localeCompare(String(b.id)));
  let pick = [];
  // The lowest rate up to which the five largest offers together are enough.
  for (let i = 1; i <= fit.length; i++) {
    const top = fit
      .slice(0, i)
      .sort((a, b) => b.cents - a.cents)
      .slice(0, max);
    pick = top;
    if (top.reduce((s, o) => s + o.cents, 0) >= need.cents) break;
  }
  let open = need.cents;
  const parts = [];
  pick
    .sort((a, b) => a.rate - b.rate || b.cents - a.cents)
    .forEach((o) => {
      const c = Math.min(o.cents, open);
      if (c > 0) {
        parts.push({ id: o.id, cents: c, rate: o.rate });
        open -= c;
      }
    });
  const got = need.cents - open,
    extra = parts.reduce((s, p) => s + cost(p.cents, p.rate, need.days), 0);
  return {
    parts,
    cents: got,
    missing: open,
    cost: extra,
    rate: got ? Math.round(parts.reduce((s, p) => s + p.cents * p.rate, 0) / got) : 0,
  };
}

/** What this month brings beyond the usual: the middle one of up to three months before it. `list`: oldest first, the last is this month. */
function surplus(list) {
  const now = list[list.length - 1],
    before = list
      .slice(0, -1)
      .filter((c) => c > 0)
      .slice(-3)
      .sort((a, b) => a - b);
  if (!before.length || !(now > 0)) return { usual: 0, extra: 0 };
  const mid =
    before.length % 2
      ? before[(before.length - 1) / 2]
      : Math.round((before[before.length / 2 - 1] + before[before.length / 2]) / 2);
  return { usual: mid, extra: Math.max(0, now - mid) };
}

/** How someone has paid back so far. Plain counts from real deals, on purpose no score and no judgement by a machine. */
function record(deals, id) {
  const own = deals.filter((d) => d.debtor && d.debtor.id === id && d.start),
    done = own.filter((d) => d.state === "settled" && !d.waived);
  const good = done.filter((d) => {
    const last = d.kind === "bill" ? plus(d.start, d.free + 30) : d.end;
    return !last || d.done <= last;
  });
  return {
    done: done.length,
    inTime: good.length,
    open: own.length - own.filter((d) => d.state === "settled").length,
  };
}
return { plus, gap, months, FACTS, LIMITS, FEES, late, sum, received, cost, effective, cardCost, payoff, minimumOnly, freeUntil, dueOn, fee, check, step, moves, lost, owes, capOn, match, surplus, record };
})();
/* ../website/js/ring.js */
const m5 = (() => {
const { cardCost, cost, LIMITS } = m4;
const { $, $$, el, eur, onTongue, pct, t } = m2;
const { moving, tilt, whileSeen } = m3;

const SUM = 20000,
  DAYS = 90,
  MID = 260,
  WAY = 158, // where the coin runs
  FROM = 174, // where the lines begin
  PER_EURO = 9.4,
  NS = "http://www.w3.org/2000/svg";
const box = $("#ring"),
  coin = $(".coin", box),
  gone = $(".gone", box),
  lines = [];
let day = 0,
  told = -1, // the day the words and the lines say
  size = box.clientWidth,
  free = true; // runs by itself until somebody takes the coin

const angle = (d) => (d / DAYS) * 2 * Math.PI - Math.PI / 2;
const at = (d, r) => [MID + Math.cos(angle(d)) * r, MID + Math.sin(angle(d)) * r];
function line(d, from, to, cls) {
  const l = document.createElementNS(NS, "line"),
    [x1, y1] = at(d, from),
    [x2, y2] = at(d, to);
  for (const [k, v] of Object.entries({ x1, y1, x2, y2 })) l.setAttribute(k, v.toFixed(1));
  l.setAttribute("class", cls);
  $(".ticks", box).append(l);
  return l;
}
for (let d = 1; d <= DAYS; d++) {
  const own = FROM + 6 + (cost(SUM, LIMITS.usual, d) / 100) * PER_EURO,
    card = FROM + 6 + (cardCost(SUM, d) / 100) * PER_EURO;
  lines.push([line(d, own + 5, Math.max(own + 5.1, card), "more"), line(d, FROM, own, "own")]);
}

function show(d) {
  day = d;
  const n = Math.round(d),
    [x, y] = at(d, WAY),
    [sx, sy] = at(0, WAY);
  coin.style.translate = `${((x / MID / 2) * size).toFixed(2)}px ${((y / MID / 2) * size).toFixed(2)}px`;
  gone.setAttribute(
    "d",
    d >= DAYS - 0.01
      ? `M${sx} ${sy}A${WAY} ${WAY} 0 1 1 ${sx - 0.1} ${sy}`
      : d > 0.05
        ? `M${sx} ${sy}A${WAY} ${WAY} 0 ${d > DAYS / 2 ? 1 : 0} 1 ${x} ${y}`
        : "",
  );
  if (n === told) return;
  for (let i = Math.min(n, Math.max(told, 0)); i < Math.max(n, told); i++) lines[i].forEach((l) => l.classList.toggle("on", i < n));
  told = n;
  const own = cost(SUM, LIMITS.usual, n),
    card = cardCost(SUM, n);
  $(".ring-day", box).textContent =
    n === 0 ? t("Heute verliehen", "Lent today") : n === 1 ? t("Nach 1 Tag", "After 1 day") : t(`Nach ${n} Tagen`, `After ${n} days`);
  $(".ring-sum", box).textContent = eur(SUM + own);
  $(".ring-more", box).textContent = t(`${eur(own)} Zinsen, ${pct(LIMITS.usual)} im Jahr`, `${eur(own)} interest, ${pct(LIMITS.usual)} a year`);
  $(".ring-card", box).textContent = t(`Mit Kreditkarte: ${eur(card)}`, `With a credit card: ${eur(card)}`);
  coin.setAttribute("aria-valuenow", n);
  coin.setAttribute("aria-valuetext", t(`${n} Tage, ${eur(SUM + own)}`, `${n} days, ${eur(SUM + own)}`));
}

/* By itself: once around in a quarter of a minute, a rest at home, and again. */
let turn = 0;
function run(on) {
  cancelAnimationFrame(turn);
  if (!on || !free) return;
  let last = 0,
    rest = 0;
  const step = (now) => {
    const dt = last ? Math.min(100, now - last) : 0;
    last = now;
    if (rest > 0) {
      rest -= dt;
      if (rest <= 0) show(0);
    } else {
      const before = day;
      show(Math.min(DAYS, day + (dt / 15000) * DAYS));
      if (before < DAYS / 2 && day >= DAYS / 2) greet($(".her", box));
      if (day >= DAYS) {
        rest = 3200;
        home();
      }
    }
    turn = requestAnimationFrame(step);
  };
  turn = requestAnimationFrame(step);
}
const take = () => {
  free = false;
  cancelAnimationFrame(turn);
};

/* The two moments of a loan: the money is there, and it is home again with interest. */
function greet(face) {
  const wave = el("i", "ring-wave");
  wave.style.top = getComputedStyle(face).top;
  box.append(wave);
  wave.animate([{ transform: "scale(1)", opacity: 0.8 }, { transform: "scale(3)", opacity: 0 }], { duration: 1100, easing: "ease-out" }).finished.then(() => wave.remove(), () => wave.remove());
  face.animate([{ scale: 1 }, { scale: 1.2 }, { scale: 1 }], { duration: 520, easing: "cubic-bezier(.2,.8,.2,1)" });
}
function home() {
  const plus = el("b", "ring-plus", "+" + eur(cost(SUM, LIMITS.usual, DAYS)));
  plus.setAttribute("aria-hidden", "true");
  box.append(plus);
  greet($(".you", box));
  plus.animate([{ transform: "translate(-50%, 0) scale(.6)", opacity: 0 }, { transform: "translate(-50%, -70%) scale(1)", opacity: 1, offset: 0.2 }, { transform: "translate(-50%, -90%)", opacity: 1, offset: 0.8 }, { transform: "translate(-50%, -130%)", opacity: 0 }], { duration: 2600 }).finished.then(() => plus.remove(), () => plus.remove());
}
/** The lines grow out one day after another, then the two people and the coin appear. */
function bloom(delay = 0) {
  if (!moving()) return;
  const o = (from, ms) => ({ duration: ms, delay: delay + from, easing: "cubic-bezier(.2,.8,.2,1)", fill: "backwards" });
  $(".track", box).animate([{ opacity: 0 }, { opacity: 1 }], o(0, 160));
  lines.forEach((pair, i) => {
    const [x, y] = at(i + 1, FROM);
    pair.forEach((l, k) => {
      l.style.transformOrigin = `${x}px ${y}px`;
      l.animate([{ opacity: 0, transform: "scale(0)" }, { opacity: 1, transform: "none" }], o(30 + i * 8 + (1 - k) * 90, 420));
    });
  });
  $$(".face", box).forEach((f, i) => f.animate([{ scale: 0, opacity: 0 }, { scale: 1.16, opacity: 1, offset: 0.6 }, { scale: 1, opacity: 1 }], o(40 + i * 330, 460)));
  coin.animate([{ opacity: 0 }, { opacity: 1 }], o(20, 120));
  $(".mid", box).animate([{ opacity: 0, scale: 0.86 }, { opacity: 1, scale: 1 }], o(240, 520));
  $(".ring-hint", box).animate([{ opacity: 0 }, { opacity: 1 }], o(900, 500));
}

/* By hand */
function toward(e) {
  const r = box.getBoundingClientRect(),
    a = Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2) + Math.PI / 2;
  let d = (((a + 2 * Math.PI) % (2 * Math.PI)) / (2 * Math.PI)) * DAYS;
  if (Math.abs(d - day) > DAYS / 2) d = day > DAYS / 2 ? DAYS : 0; // no jump over the start
  show(Math.round(d));
}
coin.addEventListener("pointerdown", (e) => {
  take();
  box.classList.add("held"); // it stands still while the coin is moved
  coin.setPointerCapture(e.pointerId);
});
coin.addEventListener("pointermove", (e) => coin.hasPointerCapture(e.pointerId) && toward(e));
coin.addEventListener("lostpointercapture", () => box.classList.remove("held"));
coin.addEventListener("keydown", (e) => {
  const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10 }[e.key],
    to = e.key === "Home" ? 0 : e.key === "End" ? DAYS : by ? Math.max(0, Math.min(DAYS, Math.round(day) + by)) : null;
  if (to === null) return;
  e.preventDefault();
  take();
  show(to);
});

onTongue(() => {
  told = -1;
  show(day || (moving() ? 0 : 30));
});
new ResizeObserver(() => {
  size = box.clientWidth;
  show(day);
}).observe(box);
tilt(box, 7, () => box.classList.contains("held"));
/** From now on the coin goes round by itself while it can be seen. */
const goRound = () => whileSeen(box, run, 0.2);
return { bloom, goRound };
})();
/* ../website/js/reveal.js */
const m6 = (() => {
const { $, $$, el, tongue } = m2;
const { moving, whenStill } = m3;

const EASE = "cubic-bezier(.2,.8,.2,1)",
  acts = [];
let open = false; // nothing plays behind the opening
const eye = new IntersectionObserver(
  (list) => list.filter((x) => x.isIntersecting).forEach((x) => acts.filter((a) => a.e === x.target && !a.seen).forEach(play)),
  {
    rootMargin: "0px 0px -10% 0px",
  },
);
function play(a) {
  a.seen = true;
  eye.unobserve(a.e);
  if (moving()) {
    a.e.classList.add("wait");
    void a.e.offsetWidth; // so that it can start again
  }
  a.e.classList.remove("wait");
  if (moving() && a.run) a.run(a.e);
}
/** Lets an element play when it is first seen. Its look before that is in css/motion.css, under .wait */
function act(e, run) {
  const a = { e, run, seen: false };
  acts.push(a);
  e.closest(".scene").addEventListener("enter", () => play(a));
  if (!moving()) return;
  e.classList.add("wait");
  if (open) eye.observe(e);
}
/** The opening is over. */
function begin() {
  open = true;
  acts.filter((a) => !a.seen).forEach((a) => eye.observe(a.e));
}
const showAll = () => acts.forEach((a) => a.e.classList.remove("wait"));
whenStill(showAll);
addEventListener("beforeprint", showAll);

/** A heading comes up word by word. Afterwards it is plain text again. */
function rise(h, delay = 0) {
  const full = h.textContent,
    words = full.split(" ").map((w) => el("span", "up", el("span", "", w))),
    last = delay + (words.length - 1) * 55 + 760;
  h.setAttribute("aria-label", full);
  h.replaceChildren(...words.flatMap((w, i) => (i ? [" ", w] : [w])));
  words.forEach((w, i) =>
    w.firstChild.animate([{ transform: "translateY(112%) rotate(5deg)" }, { transform: "none" }], {
      duration: 760,
      delay: delay + i * 55,
      easing: EASE,
      fill: "backwards",
    }),
  );
  setTimeout(() => {
    h.removeAttribute("aria-label");
    if (h.firstChild === words[0]) h.textContent = full; // the language may have changed meanwhile
  }, last + 40);
}

/** A number in a text counts up to its value. */
function roll(e, ms = 1200) {
  const full = e.textContent,
    found = /\d[\d.,]*/.exec(full);
  if (!found) return;
  const de = tongue() === "de",
    digits = found[0].replace(/[.,]$/, ""),
    goal = Number(de ? digits.replace(/\./g, "").replace(",", ".") : digits.replace(/,/g, "")),
    after = digits.split(de ? "," : ".")[1]?.length || 0,
    form = new Intl.NumberFormat(de ? "de-DE" : "en-GB", { minimumFractionDigits: after, maximumFractionDigits: after }),
    from = performance.now();
  let last = full;
  const step = (now) => {
    if (e.textContent !== last) return; // somebody else has written here
    const part = moving() ? Math.min(1, Math.max(0, (now - from) / ms)) : 1;
    e.textContent = last = part === 1 ? full : full.replace(digits, form.format(goal * (1 - Math.pow(1 - part, 3))));
    if (part < 1) requestAnimationFrame(step);
  };
  step(from);
}

/** Moves a slider by itself along some values, until somebody takes it. */
function drive(input, stops, ms) {
  if (input.dataset.taken) return;
  const quiet = $$("[aria-live]", input.closest(".in")), // nobody wants to hear every step read out
    from = performance.now(),
    each = ms / (stops.length - 1),
    set = (v) => {
      input.value = v;
      input.dispatchEvent(new Event("input", { bubbles: true }));
    };
  const mine = (input.dataset.run = String(from));
  quiet.forEach((q) => q.setAttribute("aria-live", "off"));
  const end = () => quiet.forEach((q) => q.setAttribute("aria-live", "polite"));
  const step = (now) => {
    if (input.dataset.taken || input.dataset.run !== mine) return end();
    const at = Math.max(0, now - from) / each,
      i = Math.min(stops.length - 2, Math.floor(at)),
      part = Math.min(1, at - i),
      soft = part < 0.5 ? 2 * part * part : 1 - Math.pow(2 - 2 * part, 2) / 2;
    if (at >= stops.length - 1 || !moving()) {
      set(stops.at(-1));
      return end();
    }
    set(stops[i] + (stops[i + 1] - stops[i]) * soft);
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
for (const i of $$('input[type="range"]'))
  for (const kind of ["pointerdown", "keydown"]) i.addEventListener(kind, () => (i.dataset.taken = "yes"));

/** Percentages as a ring: the coin stands at the end of the share. */
function pies(list) {
  const NS = "http://www.w3.org/2000/svg",
    make = (tag, at, ...kids) => {
      const e = document.createElementNS(NS, tag);
      for (const [k, v] of Object.entries(at)) e.setAttribute(k, v);
      e.append(...kids);
      return e;
    };
  $$("li", list).forEach((li, i) => {
    const b = $("b", li),
      box = el("span", "pie"),
      part = parseInt(b.textContent, 10);
    li.style.setProperty("--i", i);
    li.style.setProperty("--part", part);
    b.replaceWith(box);
    box.append(
      make(
        "svg",
        { viewBox: "0 0 80 80", "aria-hidden": "true" },
        make("circle", { class: "all", cx: 40, cy: 40, r: 34 }),
        make("circle", { class: "part", cx: 40, cy: 40, r: 34, pathLength: 100 }),
        make("g", {}, make("circle", { class: "dot", cx: 40, cy: 6, r: 5 })),
      ),
      b,
    );
  });
}

/** Everything that plays by itself, without a module of its own. */
function scenes() {
  for (const h of $$(".scene:not(.step) h2")) act(h, () => rise(h)); // the film moves its own words
  for (const group of $$(".law, .guards, .ways, .road, .facts"))
    [...group.children].forEach((x, i) => x.style.setProperty("--i", i));
  $$("#versus tr").forEach((tr, i) => tr.style.setProperty("--i", i));
  const numbers = (s) => (e) => $$(s, e).forEach((x) => roll(x));
  for (const [s, run] of [
    ["#versus"],
    [".never"],
    ["#balls", numbers("b")],
    [".facts", numbers("b")],
    [".law", numbers("dt")],
    [".guards"],
    [".ways", numbers("b")],
    [".road"],
    ["#home"],
    ["#sign"],
  ])
    act($(s), run);
  act($("#shelf .phone"));
  // A group of features that has just been chosen comes in one after another.
  $("#shelf").addEventListener("click", (e) => {
    if (!e.target.closest('[role="tab"]') || !moving()) return;
    $$("dl:not([hidden]) > div", e.currentTarget).forEach((d, i) =>
      d.animate(
        [
          { opacity: 0, transform: "translateY(14px)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 380, delay: i * 40, easing: EASE, fill: "backwards" },
      ),
    );
  });
}
return { act, begin, rise, roll, drive, pies, scenes };
})();
/* ../website/js/intro.js */
const m7 = (() => {
const { $, $$ } = m2;
const { moving } = m3;
const { rise } = m6;

const EASE = "cubic-bezier(.6,0,.2,1)",
  FLY = 760;

/** Resolves when the page is open. */
function intro() {
  const box = $("#intro"),
    again = performance.getEntriesByType("navigation")[0]?.type === "back_forward";
  if (!moving() || again) {
    box.remove();
    return Promise.resolve();
  }
  return new Promise((open) => {
    const own = box.getAnimations({ subtree: true }).filter((a) => !["give-up", "in-spin"].includes(a.animationName));
    let left = false;
    const leave = () => {
      if (left) return;
      left = true;
      for (const k of ["pointerdown", "keydown", "wheel", "touchmove"]) removeEventListener(k, leave);
      away(box).then(() => {
        box.remove();
        open();
      });
    };
    for (const k of ["pointerdown", "keydown", "wheel", "touchmove"]) addEventListener(k, leave, { passive: true });
    Promise.allSettled(own.map((a) => a.finished)).then(() => setTimeout(leave, 120));
    setTimeout(leave, 4000); // whatever happens
  });
}

function away(box) {
  box.getAnimations().forEach((a) => a.cancel()); // it no longer has to go by itself
  const mark = $(".intro-mark", box),
    from = mark.getBoundingClientRect(),
    to = $(".brand .way").getBoundingClientRect(),
    x = to.left + to.width / 2,
    y = to.top + to.height / 2,
    o = { duration: FLY, easing: EASE, fill: "both" };
  box.classList.add("away");
  // The sign goes to its place in the bar, and the blue closes around it.
  mark.animate(
    [
      { transform: "none" },
      {
        transform: `translate(${x - from.left - from.width / 2}px, ${y - from.top - from.height / 2}px) scale(${to.width / from.width})`,
      },
    ],
    o,
  );
  $(".intro-word", box).animate([{ opacity: 1 }, { opacity: 0 }], { duration: 240, fill: "both" });
  const blue = box.animate(
      [{ clipPath: `circle(${Math.hypot(innerWidth, innerHeight)}px at 50% 50%)` }, { clipPath: `circle(${to.width / 2}px at ${x}px ${y}px)` }],
      o,
    ),
    done = blue.finished.then(() => box.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: "forwards" }).finished).catch(() => {});
  if (scrollY > 60 || document.body.classList.contains("show")) return done;
  // The page comes in behind it.
  const come = (e, delay, move = "translateY(26px)", ms = 800) =>
    e.animate(
      [
        { opacity: 0, transform: move },
        { opacity: 1, transform: "none" },
      ],
      { duration: ms, delay, easing: "cubic-bezier(.16,1,.3,1)", fill: "backwards" },
    );
  rise($(".top h1"), 260);
  come($(".sub"), 560);
  come($(".top .go"), 680);
  $("#phone").animate([{ translate: "0 46vh" }, { translate: "0 0" }], {
    duration: 1300,
    delay: 260,
    easing: "cubic-bezier(.16,1,.3,1)",
    fill: "backwards",
  });
  $(".drawn path").animate([{ strokeDashoffset: 100 }, { strokeDashoffset: 0 }], {
    duration: 900,
    delay: 1050,
    easing: "cubic-bezier(.6,0,.2,1)",
    fill: "backwards",
  });
  come($(".brand .word"), 620, "translateX(-10px)", 500);
  $$(".bar nav a").forEach((e, k) => come(e, 420 + k * 40, "translateY(-14px)"));
  come($(".tools"), 560, "translateY(-14px)");
  const fab = $(".chat-fab");
  if (fab) come(fab, 1000);
  return done;
}
return { intro };
})();
/* ../website/js/judge.js */
const m8 = (() => {
const { check, LIMITS } = m4;
const { $, $$, onTongue, pct, t } = m2;
const { moving } = m3;

const day = new Date().toISOString().slice(0, 10),
  loan = (id, from, to, rate = LIMITS.usual) => ({
    id,
    kind: "loan",
    state: "running",
    made: day,
    cents: 20000,
    rate,
    free: 0,
    end: null,
    creditor: { id: from },
    debtor: { id: to },
  }),
  many = (n, make) => Array.from({ length: n }, (_, i) => make(i));
const TRIES = {
  rate: () => check(loan("new", "a", "b", 1500), { day }),
  licence: () => check(loan("new", "a", "b"), { day, past: many(LIMITS.withInterest, (i) => loan(`x${i}`, "a", `c${i}`)) }),
  lenders: () => check(loan("new", "a", "b"), { day, past: many(LIMITS.lenders, (i) => loan(`x${i}`, `c${i}`, "b", 0)) }),
  fine: () => check(loan("new", "a", "b"), { day }),
};
const why = {
  rate: () =>
    t(`Mehr als ${pct(LIMITS.rate)} im Jahr nimmt die App nicht an.`, `The app takes no more than ${pct(LIMITS.rate)} a year.`),
  licence: () =>
    t(
      `Mit Zinsen sind es höchstens ${LIMITS.withInterest} Kredite in 12 Monaten. Ohne Zinsen geht es weiter.`,
      `With interest it is ${LIMITS.withInterest} loans in 12 months at most. Without interest you can go on.`,
    ),
  lenders: () =>
    t(`Mehr als ${LIMITS.lenders} offene Kredite kann niemand haben.`, `Nobody can have more than ${LIMITS.lenders} open loans.`),
};

function judge() {
  const box = $("#judge"),
    say = $(".judge-say", box),
    buttons = $$("button", box);
  let now = "rate";
  function show(stamp) {
    const no = TRIES[now]();
    box.dataset.at = no.length ? "no" : "ok";
    $("b", say).textContent = no.length ? t("Abgelehnt", "Refused") : t("Erlaubt", "Allowed");
    $("span", say).textContent = no.length
      ? no.map((code) => why[code]()).join(" ")
      : t("Betrag, Zins und Zahl der Kredite passen.", "Amount, rate and number of loans are fine.");
    buttons.forEach((b) => b.setAttribute("aria-pressed", String(b.value === now)));
    if (stamp && moving())
      $("b", say).animate(
        [
          { transform: "rotate(-14deg) scale(2.1)", opacity: 0 },
          { transform: "rotate(-4deg) scale(.94)", opacity: 1, offset: 0.7 },
          { transform: "rotate(-4deg)" },
        ],
        { duration: 340, easing: "ease-in" },
      );
  }
  buttons.forEach((b) =>
    b.addEventListener("click", () => {
      now = b.value;
      show(true);
    }),
  );
  onTongue(() => show(false));
}
return { judge };
})();
/* ../website/js/figures.js */
const m9 = (() => {
const { cardCost, cost, FACTS, FEES, late, LIMITS, minimumOnly, payoff } = m4;
const { $, $$, count, eur, euros, onTongue, pct, t } = m2;
const { moving } = m3;
const { act, drive, roll } = m6;

const today = new Date().toISOString().slice(0, 10);
const SAVING = 54; // overnight money of households in Germany, October 2026 (Bundesbank)
/** The coloured part of a slider ends at its knob. */
const paint = (i) => i.style.setProperty("--at", ((i.value - i.min) / (i.max - i.min)) * 100 + "%");

function gap() {
  const box = $("#scale"),
    rate = $("input", box),
    now = { sum: 20000, days: 90 };
  function show() {
    const r = +rate.value,
      own = cost(now.sum, r, now.days),
      wide = rate.clientWidth,
      share = r / +rate.max;
    $(".rate", box).style.setProperty("--at", wide ? 23 + share * (wide - 46) + "px" : share * 100 + "%");
    $(".rate-say", box).textContent = `Rondo ${pct(r)}`;
    rate.setAttribute("aria-valuetext", t(`${pct(r)} im Jahr`, `${pct(r)} a year`));
    $(".gets", box).textContent = eur(own);
    $(".pays", box).textContent = eur(own);
    const bank = eur(cost(now.sum, SAVING, now.days)),
      card = eur(cardCost(now.sum, now.days));
    $(".gets-else", box).textContent = t(`Bei der Bank wären es ${bank}.`, `At the bank it would be ${bank}.`);
    $(".pays-else", box).textContent = t(`Mit der Karte wären es ${card}.`, `With the card it would be ${card}.`);
  }
  rate.addEventListener("input", show);
  for (const p of $$("[data-pick]", box))
    p.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      now[p.dataset.pick] = +b.value;
      $$("button", p).forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      show();
    });
  new ResizeObserver(show).observe(rate);
  onTongue(() => {
    $$('[data-pick="sum"] button', box).forEach((b) => (b.textContent = euros(+b.value)));
    show();
  });
  act(box, () => {
    $$(".mark b", box).forEach((b) => roll(b));
    drive(rate, [0, 1200, 600], 3200);
  });
}

function bill() {
  const box = $("#billBox"),
    day = $("input", box),
    SUM = 8000,
    FREE = 30;
  function show() {
    const d = +day.value,
      over = Math.max(0, d - FREE),
      rate = late(today, false),
      more = cost(SUM, rate, over),
      fee = Math.round((SUM * FEES.bill) / 10000);
    paint(day);
    const said = d === 0 ? t("Am Tag des Kaufs", "On the day of the purchase") : d === 1 ? t("1 Tag nach dem Kauf", "1 day after the purchase") : t(`${d} Tage nach dem Kauf`, `${d} days after the purchase`);
    $(".slide-say", box).textContent = said;
    day.setAttribute("aria-valuetext", said);
    $$(".slip-sum", box).forEach((e) => (e.textContent = eur(SUM + more)));
    const left = FREE - d;
    $(".cust .slip-why", box).textContent = over
      ? t(`Davon ${eur(more)} gesetzliche Zinsen, ${pct(rate)} im Jahr. Keine Mahngebühr.`, `${eur(more)} of it is statutory interest, ${pct(rate)} a year. No reminder fee.`)
      : left
        ? t(`Ohne Zinsen. Zeit bis zum Zahltag: noch ${left} ${left === 1 ? "Tag" : "Tage"}.`, `No interest. ${left} ${left === 1 ? "day" : "days"} left.`)
        : t("Ohne Zinsen. Heute ist der letzte freie Tag.", "No interest. Today is the last free day.");
    $(".shop .slip-why", box).textContent = over
      ? t(`Steht als überfällig ganz oben. Geplante Gebühr nach der Startphase: ${eur(fee)}.`, `Stands at the top as overdue. Planned fee after the launch phase: ${eur(fee)}.`)
      : t(`Der Eingang ist schon sichtbar. Geplante Gebühr nach der Startphase: ${eur(fee)}.`, `Already visible as money to come. Planned fee after the launch phase: ${eur(fee)}.`);
  }
  day.addEventListener("input", show);
  onTongue(show);
  act(box, () => drive(day, [0, 48, 12], 5200));
}

const span = (n) => {
  const y = Math.floor(n / 12),
    m = n % 12,
    months = m === 1 ? t("1 Monat", "1 month") : t(`${m} Monate`, `${m} months`),
    years = y === 1 ? t("1 Jahr", "1 year") : t(`${y} Jahre`, `${y} years`);
  return y && m ? t(`${years} und ${months}`, `${years} and ${months}`) : y ? years : months;
};
function race() {
  const box = $("#race"),
    debt = $('[name="debt"]', box),
    month = $('[name="month"]', box),
    lanes = $$(".lanes li", box),
    result = (r) => (r ? t(`${span(r.months)}, ${eur(r.interest)} Zinsen`, `${span(r.months)}, ${eur(r.interest)} interest`) : t("Wird so nie fertig", "Never done this way"));
  let runs = [],
    longest = 0,
    turn = 0;
  function show() {
    const cents = +debt.value,
      each = +month.value;
    paint(debt);
    paint(month);
    $(".k-debt", box).textContent = euros(cents);
    $(".k-month", box).textContent = euros(each);
    runs = [payoff(cents, LIMITS.usual, each, today), payoff(cents, FACTS.card, each, today), minimumOnly(cents, today)];
    longest = Math.max(...runs.map((r) => (r ? r.months : 0)));
    cancelAnimationFrame(turn);
    box.classList.remove("racing");
    lanes.forEach((li, i) => {
      $("span", li).textContent = result(runs[i]);
      $("u", li).style.width = runs[i] ? (runs[i].months / longest) * 100 + "%" : "100%";
    });
  }
  /** All three start on the same day, and every month takes the same time. */
  function go() {
    show();
    if (!moving()) return;
    box.classList.add("racing");
    const from = performance.now(),
      ms = Math.min(6000, Math.max(3000, longest * 45));
    const step = (now) => {
      const month = (Math.max(0, now - from) / ms) * longest;
      if (month >= longest || !moving()) return show();
      lanes.forEach((li, i) => {
        const end = runs[i] ? runs[i].months : longest,
          there = month >= end,
          said = there ? result(runs[i]) : t(`Monat ${Math.floor(month) + 1}`, `Month ${Math.floor(month) + 1}`);
        if ($("span", li).textContent !== said) $("span", li).textContent = said;
        $("u", li).style.width = (Math.min(month, end) / longest) * 100 + "%";
      });
      turn = requestAnimationFrame(step);
    };
    turn = requestAnimationFrame(step);
  }
  debt.addEventListener("input", show);
  month.addEventListener("input", show);
  $("#rerun").addEventListener("click", go);
  onTongue(show);
  act(box, go);
}

function earn() {
  const box = $("#earnBox"),
    [shops, bills, loans] = $$("input", box);
  function show() {
    [shops, bills, loans].forEach(paint);
    const a = (+shops.value * +bills.value * 100 * FEES.bill) / 10000,
      interest = (+loans.value * 100 * LIMITS.usual) / 10000 / 12,
      b = (interest * FEES.interest) / 10000,
      all = a + b;
    $(".e-shops", box).textContent = count(+shops.value);
    $(".e-bills", box).textContent = euros(+bills.value * 100);
    $(".e-loans", box).textContent = euros(+loans.value * 100);
    $(".e-month", box).textContent = euros(all);
    $(".s-bills", box).style.flexGrow = a;
    $(".s-loans", box).style.flexGrow = b;
    $(".k-bills", box).textContent = t(`Rechnungen ${euros(a)}`, `Bills ${euros(a)}`);
    $(".k-loans", box).textContent = t(`Zinsen ${euros(b)}`, `Interest ${euros(b)}`);
    $(".year", box).textContent = t(`Im Jahr ${euros(all * 12)}, vor allen Kosten.`, `${euros(all * 12)} a year, before all costs.`);
  }
  [shops, bills, loans].forEach((i) => i.addEventListener("input", show));
  onTongue(show);
  act(box, () => roll($(".e-month", box), 1500));
}
return { gap, bill, race, earn };
})();
/* ../website/js/frames.js */
const m10 = (() => {
const FRAMES = {"board-en-light":{"ms":7933,"says":[[0,0],[2433,1],[5600,2]]},"board-en-dark":{"ms":7933,"says":[[0,0],[2433,1],[5600,2]]},"board-de-light":{"ms":7933,"says":[[0,0],[2433,1],[5600,2]]},"board-de-dark":{"ms":7933,"says":[[0,0],[2433,1],[5600,2]]},"lend-en-light":{"ms":15717,"says":[[0,0],[3433,1],[6700,2],[10533,3]]},"lend-en-dark":{"ms":15717,"says":[[0,0],[3433,1],[6700,2],[10533,3]]},"lend-de-light":{"ms":15717,"says":[[0,0],[3433,1],[6700,2],[10533,3]]},"lend-de-dark":{"ms":15717,"says":[[0,0],[3433,1],[6700,2],[10533,3]]},"grow-en-light":{"ms":9767,"says":[[0,0],[3617,1],[6017,2]]},"grow-en-dark":{"ms":9767,"says":[[0,0],[3617,1],[6017,2]]},"grow-de-light":{"ms":9767,"says":[[0,0],[3617,1],[6017,2]]},"grow-de-dark":{"ms":9767,"says":[[0,0],[3617,1],[6017,2]]},"back-en-light":{"ms":10833,"says":[[0,0],[3000,1],[5567,2]]},"back-en-dark":{"ms":10833,"says":[[0,0],[3000,1],[5567,2]]},"back-de-light":{"ms":10850,"says":[[0,0],[3000,1],[5583,2]]},"back-de-dark":{"ms":10850,"says":[[0,0],[3000,1],[5583,2]]},"shop-en-light":{"ms":16267,"says":[[0,0],[7350,1],[10983,2]]},"shop-en-dark":{"ms":16267,"says":[[0,0],[7350,1],[10983,2]]},"shop-de-light":{"ms":16267,"says":[[0,0],[7350,1],[10983,2]]},"shop-de-dark":{"ms":16267,"says":[[0,0],[7350,1],[10983,2]]},"work-en-light":{"ms":8500,"says":[[0,0],[2633,1],[5567,2]]},"work-en-dark":{"ms":8500,"says":[[0,0],[2633,1],[5567,2]]},"work-de-light":{"ms":8500,"says":[[0,0],[2633,1],[5567,2]]},"work-de-dark":{"ms":8500,"says":[[0,0],[2633,1],[5567,2]]},"lock-en-light":{"ms":8967,"says":[[0,0],[2367,1],[5633,2]]},"lock-en-dark":{"ms":8967,"says":[[0,0],[2367,1],[5633,2]]},"lock-de-light":{"ms":9000,"says":[[0,0],[2367,1],[5667,2]]},"lock-de-dark":{"ms":9000,"says":[[0,0],[2367,1],[5667,2]]}};
return { FRAMES };
})();
/* ../website/js/looks.js */
const m11 = (() => {
const { $, onTongue, t } = m2;

const KEY = "rondo.site.look",
  html = document.documentElement,
  button = $("#look"),
  device = matchMedia("(prefers-color-scheme: dark)"),
  runs = [];

const look = () => (html.dataset.look === "dark" ? "dark" : "light");
/** Runs whenever the look changes. */
const onLook = (run) => runs.push(run);

function name() {
  const dark = look() === "dark";
  button.setAttribute("aria-label", dark ? t("Helle Ansicht", "Light look") : t("Dunkle Ansicht", "Dark look"));
  $("use", button).setAttribute("href", `icons.svg#i-${dark ? "sun" : "moon"}`);
  $('meta[name="theme-color"]').content = dark ? "#000000" : "#FFFFFF";
}
function dress(to) {
  if (to === look()) return;
  html.dataset.look = to;
  name();
  runs.forEach((run) => run());
}
const chosen = () => {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null; // a private window
  }
};
button.addEventListener("click", () => {
  const to = look() === "dark" ? "light" : "dark";
  try {
    localStorage.setItem(KEY, to);
  } catch {
    /* a private window */
  }
  dress(to);
});
device.addEventListener("change", () => !chosen() && dress(device.matches ? "dark" : "light"));
onTongue(name);
return { look, onLook };
})();
/* ../website/js/phones.js */
const m12 = (() => {
const { $, $$, el, onTongue, t, tongue } = m2;
const { look, onLook } = m11;
const { moving, tilt, travel, whileSeen } = m3;

const picture = (name) => `img/${name}-${tongue()}-${look()}.webp`;
/** One step of the film, and the picture that says most of it. */
const reel = (name) => `film/${name}.mp4`;
const still = (name) => `film/${name}.webp`;

/** One phone. show(names, alt) puts the pictures on its screen one after another. */
function screen(phone) {
  const glass = $(".glass", phone);
  let names = [],
    alt = "",
    at = 0,
    timer = 0,
    turn = 0,
    seen = false;
  function put(slide) {
    const mine = ++turn;
    const img = el("img");
    img.alt = alt;
    img.width = 390;
    img.height = 844;
    img.decoding = "async";
    img.src = picture(names[at]);
    img.addEventListener("error", () => img.remove());
    img.decode().then(
      () => {
        if (mine !== turn) return; // another one was chosen while this one was loading
        const old = $$("img", glass),
          done = () => old.forEach((o) => o.remove());
        glass.append(img);
        if (!slide || !moving() || !old.length) return done();
        const o = { duration: 480, easing: "cubic-bezier(.2,.8,.2,1)" };
        old.forEach((x) => x.animate([{ transform: "none" }, { transform: "translateX(-28%)" }], o));
        img.animate([{ transform: "translateX(100%)" }, { transform: "none" }], o).finished.then(done, done);
      },
      () => {},
    );
  }
  function next() {
    clearTimeout(timer);
    if (names.length < 2 || !seen) return;
    timer = setTimeout(() => {
      at = (at + 1) % names.length;
      put(true);
      next();
    }, 3000);
  }
  whileSeen(phone, (on) => {
    seen = on;
    next();
  });
  tilt(phone, 9, () => !!$("iframe", glass)); // straight while somebody uses the app in it
  return {
    show(list, text) {
      names = list;
      alt = text;
      at = 0;
      put(true);
      next();
    },
    again: () => names.length && put(false),
    glass,
  };
}

/** The groups of features: tabs, a phone and a list. */
function shelf(root) {
  const phone = screen($(".phone", root)),
    tabs = $$('[role="tab"]', root);
  function go(tab, focus) {
    for (const x of tabs) {
      const on = x === tab;
      x.setAttribute("aria-selected", String(on));
      x.tabIndex = on ? 0 : -1;
      $("#" + x.getAttribute("aria-controls")).hidden = !on;
    }
    if (focus) tab.focus();
    tab.scrollIntoView({ block: "nearest", inline: "center", behavior: moving() ? "smooth" : "instant" });
    phone.show(tab.dataset.shots.split(","), t("Bilder aus der App: ", "Pictures from the app: ") + tab.textContent.trim());
  }
  tabs.forEach((x, i) => {
    x.addEventListener("click", () => go(x));
    x.addEventListener("keydown", (e) => {
      const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!by) return;
      e.preventDefault();
      e.stopPropagation();
      go(tabs[(i + by + tabs.length) % tabs.length], true);
    });
  });
  phone.show(tabs[0].dataset.shots.split(","), "");
  onTongue(phone.again);
  onLook(phone.again);
}

/** The real app in the phone of the film. It is a demo with made-up people and keeps nothing on a server. */
function liveApp(film) {
  const root = $("#film"),
    button = $("#live"),
    phone = $("#phone"),
    glass = $(".glass", phone);
  let frame = null,
    wanted = false; // somebody is on the way to it
  const words = () => {
    $("span", button).textContent = frame ? t("Zurück zu den Bildern", "Back to the pictures") : t("Die echte App hier bedienen", "Use the real app right here");
  };
  const size = () => phone.style.setProperty("--px", glass.clientWidth);
  new ResizeObserver(size).observe(glass);
  function open() {
    wanted = false;
    if (frame) return;
    try {
      localStorage.setItem("rondo.lang", tongue());
      localStorage.setItem("rondo.look", look());
    } catch {
      /* a private window: the app picks its language itself */
    }
    size();
    frame = el("iframe");
    frame.title = t("Rondo, die App als Demo", "Rondo, the app as a demo");
    frame.src = "../rondo/index.html?demo&phone=ios";
    frame.addEventListener("load", () => {
      try {
        const s = new frame.contentWindow.CSSStyleSheet(); // a phone shows no bars for scrolling
        s.replaceSync("*{scrollbar-width:none!important}");
        frame.contentDocument.adoptedStyleSheets = [s];
      } catch {
        /* an older browser shows them */
      }
    });
    film.hold(true);
    glass.append(frame);
    words();
  }
  function shut() {
    if (!frame) return;
    frame.remove();
    frame = null;
    film.hold(false);
    words();
  }
  button.addEventListener("click", () => (frame ? shut() : open()));
  phone.addEventListener("click", () => film.now() === "try" && open());
  root.addEventListener("step", (e) => {
    if (e.detail !== "try") shut();
    else if (wanted) open();
  });
  const again = () => {
    words();
    if (!frame) return;
    shut();
    open();
  };
  onTongue(again);
  onLook(again);
  return {
    open() {
      if (film.now() === "try") return open();
      wanted = true;
      travel($("#try"));
    },
  };
}
return { picture, reel, still, shelf, liveApp };
})();
/* ../website/js/reel.js */
const m13 = (() => {
const { FRAMES } = m10;
const { reel, still } = m12;
const { $$, el } = m2;
const { moving } = m3;

const REST = 1500, // the last picture stays a moment before it all begins again
  LATE = 900, // a film that takes longer to arrive is replaced by its picture until it is there
  nap = (ms) => new Promise((r) => setTimeout(r, ms));

/** @param glass  the screen
    @param line   the bar at the top of the page
    @param say    say(n): line n of the text is meant now */
function screen(glass, line, say) {
  const kept = new Map(); // the films that are loaded, by name
  let now = null, // what one sees
    wanted = null, // the film of this step
    turn = 0,
    high = 1,
    bar = null,
    timers = [],
    awake = false, // somebody is looking
    rolling = false, // this step plays
    soon = []; // the names that are needed next

  /** The picture itself has changed, not only the position in the film. */
  const drawn = (v) => (v.requestVideoFrameCallback ? Promise.race([new Promise((r) => v.requestVideoFrameCallback(r)), nap(400)]) : nap(60));
  async function rewind(v) {
    const there = drawn(v);
    v.currentTime = 0;
    await there;
  }
  function get(name) {
    if (kept.has(name)) return kept.get(name);
    const v = el("video");
    v.muted = v.defaultMuted = v.playsInline = v.disablePictureInPicture = v.disableRemotePlayback = true;
    v.preload = "auto";
    v.tabIndex = -1;
    v.setAttribute("aria-hidden", "true"); // the words beside the phone say the same
    v.name = name;
    v.there = new Promise((r) => {
      v.addEventListener("loadeddata", () => r(true), { once: true });
      v.addEventListener("error", () => r(false), { once: true });
    });
    v.addEventListener("playing", () => {
      if (v !== wanted) return v.pause();
      put(v);
      follow(v);
    });
    for (const k of ["pause", "waiting"]) v.addEventListener(k, () => v === wanted && hush());
    v.addEventListener("ended", () => v === wanted && again(v));
    v.src = reel(name);
    kept.set(name, v);
    glass.append(v);
    return v;
  }
  function photo(name) {
    const i = el("img");
    i.alt = "";
    i.decoding = "async";
    i.name = name;
    i.src = still(name);
    return i;
  }
  /** Shows a film or a picture. It comes in over the one before. */
  function put(e) {
    if (now === e) return;
    const first = !now;
    now = e;
    if (!e.isConnected) glass.append(e);
    e.style.zIndex = ++high;
    e.classList.add("on");
    if (first || !moving()) return tidy();
    e.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 420, easing: "ease-out" }).finished.then(tidy, tidy);
  }
  /** Everything below the picture one sees goes, and films that are not needed soon give back their memory. */
  function tidy() {
    if (now.getAnimations().length && now.getAnimations().some((a) => a.playState === "running")) return;
    for (const e of $$("img:not(.sharp), video", glass)) {
      if (e === now) continue;
      e.classList.remove("on");
      if (e.tagName === "IMG") e.remove();
      else {
        e.pause();
        if (e !== wanted && !soon.includes(e.name)) {
          kept.delete(e.name);
          e.removeAttribute("src");
          e.load();
          e.remove();
        }
      }
    }
  }

  /* The line and the words */
  function hush() {
    timers.forEach(clearTimeout);
    timers = [];
    if (bar) bar.pause();
  }
  function follow(v) {
    hush();
    const f = FRAMES[v.name],
      t = v.currentTime * 1000;
    if (bar) bar.cancel();
    bar = line.animate([{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], { duration: f.ms, fill: "forwards" });
    bar.currentTime = t;
    say(f.says.findLast(([ms]) => ms <= t + 40)?.[1] ?? 0);
    for (const [ms, n] of f.says) if (ms > t + 40) timers.push(setTimeout(() => say(n), ms - t));
  }
  function start(v) {
    v.play().catch((e) => {
      // a phone that saves its battery plays nothing by itself
      if (e.name === "NotAllowedError" && v === wanted) put(photo(v.name));
    });
  }
  /** Back to the beginning without a jump: a copy of the last picture fades away over the first one. */
  async function again(v, stay = false) {
    const mine = turn;
    if (!stay) await nap(REST);
    if (mine !== turn) return;
    const c = el("canvas");
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    c.getContext("2d").drawImage(v, 0, 0);
    c.style.zIndex = ++high;
    glass.append(c);
    await rewind(v);
    const gone = c.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 420, easing: "ease-in-out", fill: "forwards" }).finished.then(
      () => c.remove(),
      () => c.remove(),
    );
    if (stay) return;
    await gone;
    await nap(260);
    if (mine === turn && awake) start(v);
  }

  return {
    /** Shows a film. rolls: it plays; otherwise its first picture stands there. next: the names that are needed soon. */
    async show(name, { rolls, delay = 0, next = [] }) {
      const mine = ++turn;
      hush();
      if (bar) bar.cancel();
      bar = null;
      $$("canvas", glass).forEach((c) => c.remove());
      soon = next;
      rolling = rolls;
      if (!moving()) {
        // standing still it shows the moment that says most
        wanted = null;
        if (now?.tagName !== "IMG" || now.name !== name) put(photo(name));
        return;
      }
      const v = (wanted = get(name));
      if (now === v) {
        if (v.currentTime > 0.05) {
          v.pause();
          await again(v, true);
        }
      } else if (v.currentTime > 0.05) {
        v.pause();
        await rewind(v);
      }
      const there = await Promise.race([v.there, nap(LATE)]);
      if (mine !== turn) return;
      put(there ? v : photo(name));
      // The next film is fetched once the move is over, so that nothing gets in its way.
      v.there.then(() => setTimeout(() => mine === turn && next.forEach(get), 1300));
      if (!rolls) return;
      await nap(delay);
      if (mine === turn && awake) start(v);
    },
    wake(on) {
      awake = on;
      if (!wanted) return;
      if (!on) wanted.pause();
      else if (rolling && !wanted.ended) start(wanted);
    },
    /** Nothing is shown any more: the real app is in the phone. */
    clear() {
      turn++;
      hush();
      if (bar) bar.cancel();
      bar = null;
      if (wanted) wanted.pause();
    },
  };
}
return { screen };
})();
/* ../website/js/film.js */
const m14 = (() => {
const { FRAMES } = m10;
const { look, onLook } = m11;
const { screen } = m13;
const { still } = m12;
const { $, $$, onTongue, tongue } = m2;
const { moving, whenMoving, whenStill, whileSeen } = m3;

const PUSH = 30, // so many pixels are meant as a step
  SWIPE = 36,
  PAUSE = 160, // after so long without a turn of the wheel the next one is a new gesture
  AGAIN = 950, // whoever keeps turning goes on in this rhythm
  ARRIVE = 950, // the camera is nearly there, and the film begins
  LEAVE = 460, // as in css/film.css
  low = matchMedia("(max-height: 560px)"),
  narrow = matchMedia("(max-width: 940px)");

function film() {
  const root = $("#film"),
    stage = $("#filmStage"),
    phone = $("#phone"),
    glass = $(".glass", phone),
    sharp = $(".sharp", glass),
    steps = $$(".step", root),
    last = steps.length - 1,
    show = () => document.body.classList.contains("show");
  let at = -1, // the step one is looking at
    from = 0, // where the film begins on the page
    high = 1, // how high a step is
    held = false; // the real app is in the phone

  /* The sign of each step: the coin goes a little further around the ring, and is home at the end */
  steps.forEach((s, i) => s.style.setProperty("--part", i / last));

  const says = (i) => $$(".says:not(.all) li", steps[i]),
    view = screen(glass, $("#line i"), (n) => says(at).forEach((li, k) => li.classList.toggle("on", k === n))),
    rolls = (i) => i > 0 && i < last,
    name = (i) => `${rolls(i) ? steps[i].id : "board"}-${tongue()}-${look()}`;
  function play(delay = 0) {
    steps.forEach((s, k) => s.classList.toggle("playing", k === at && rolls(k) && moving() && !held));
    if (held) return view.clear();
    if (says(at).length) says(at).forEach((li, k) => li.classList.toggle("on", !k));
    view.show(name(at), { rolls: rolls(at), delay, next: [at + 1, at || 2].filter((i) => i > at && i < last).map(name) });
  }

  /* Where things stand */
  const place = (i) => from + i * high,
    end = () => place(last);
  function measure() {
    root.classList.add("sizing"); // a change of size is no move of the camera
    high = steps[0].offsetHeight;
    from = root.getBoundingClientRect().top + scrollY;
    if (low.matches) phone.style.setProperty("--y", "0px");
    else {
      const go = $(".top .go"),
        under = go.offsetTop + go.offsetHeight + (narrow.matches ? 30 : 46);
      phone.style.setProperty("--y", Math.round(Math.min(under, stage.clientHeight * 0.84) - phone.offsetTop) + "px");
    }
    if (!show() && at >= 0 && scrollY < end() - 1 && Math.abs(scrollY - place(at)) > 1) jump(place(at));
    requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove("sizing")));
  }
  const jump = (y) => scrollTo({ top: y, behavior: "instant" });

  /** Another step is the one that counts. */
  function turn(i) {
    if (i === at) return;
    const old = steps[at],
      now = steps[i],
      first = at < 0,
      wide = !first && (at === 0 || i === 0); // the camera has a long way
    if (!first && moving()) {
      old.classList.add("gone");
      setTimeout(() => old.classList.remove("gone"), LEAVE);
    }
    root.style.setProperty("--dir", i > at ? 1 : -1);
    root.style.setProperty("--wait", wide ? "0.5s" : "0.14s");
    now.classList.remove("gone");
    void now.offsetWidth; // the words begin from the side one comes from
    if (old) old.classList.remove("now");
    now.classList.add("now");
    root.classList.toggle("large", i === 0);
    document.body.classList.toggle("begun", i > 0);
    at = i;
    root.dispatchEvent(new CustomEvent("step", { detail: steps[i].id }));
    play(wide && i ? ARRIVE : 380);
  }
  function go(i) {
    i = Math.max(0, Math.min(last, i));
    jump(place(i));
    turn(i);
  }

  /* One gesture, one step */
  let rolled = 0, // the last turn of the wheel
    sum = 0,
    since = 0, // the last step
    locked = false,
    settle = 0,
    before = scrollY,
    pushed = 0; // the last time somebody scrolled by wheel or finger
  const inside = () => scrollY <= end() + 1,
    takes = () => moving() && !show();
  addEventListener("wheel", () => (pushed = performance.now()), { passive: true });
  addEventListener("touchmove", () => (pushed = performance.now()), { passive: true });
  root.addEventListener(
    "wheel",
    (e) => {
      if (e.ctrlKey || !takes() || !inside() || Math.abs(e.deltaX) > Math.abs(e.deltaY) || !e.deltaY) return;
      const by = e.deltaY * (e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? innerHeight : 1),
        now = performance.now();
      if (now - rolled > PAUSE) {
        sum = 0;
        locked = false;
      } else if (locked && now - since > AGAIN && Math.abs(by) >= 60) locked = false; // not the last breath of a trackpad
      rolled = now;
      if (at === last && by > 0 && !locked) return; // the film is over, the page goes on
      e.preventDefault();
      if (locked) return;
      sum += by;
      if (Math.abs(sum) < PUSH) return;
      const to = at + Math.sign(sum);
      sum = 0;
      if (to < 0) return;
      locked = true;
      since = now;
      go(to);
    },
    { passive: false },
  );
  let finger = null;
  root.addEventListener(
    "touchstart",
    (e) => {
      const t = e.touches[0];
      finger = e.touches.length === 1 && takes() ? { x: t.clientX, y: t.clientY, own: null, done: false } : null;
    },
    { passive: true },
  );
  root.addEventListener(
    "touchmove",
    (e) => {
      if (!finger || e.touches.length > 1) return;
      const t = e.touches[0],
        up = finger.y - t.clientY;
      if (finger.own === null) finger.own = inside() && Math.abs(up) >= Math.abs(finger.x - t.clientX) && !(at === last && up > 0) && !(at === 0 && up < 0);
      if (!finger.own) return;
      if (e.cancelable) e.preventDefault();
      if (finger.done || Math.abs(up) < SWIPE) return;
      finger.done = true;
      go(at + Math.sign(up));
    },
    { passive: false },
  );
  document.addEventListener("keydown", (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.defaultPrevented || !takes() || !inside()) return;
    if (e.target.closest?.("input, textarea, [role=slider], [role=tab], .chat")) return;
    if (e.key === " " && e.target.closest?.("button, a, summary")) return;
    const by = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1, " ": e.shiftKey ? -1 : 1 }[e.key];
    if (!by || at + by > last || at + by < 0) return;
    e.preventDefault();
    if (!e.repeat || performance.now() - since > AGAIN) {
      since = performance.now();
      go(at + by);
    }
  });
  /* Everything else that scrolls: the bar at the side, links, the search of the browser, coming back from below */
  addEventListener(
    "scroll",
    () => {
      if (show()) return;
      const y = scrollY,
        was = before;
      before = y;
      if (takes() && was > end() + 1 && y < end() - 1 && was - y < high && performance.now() - pushed < 500) {
        // from below one arrives at the last step, not somewhere between two
        locked = true;
        rolled = since = performance.now();
        before = end();
        jump(end());
        return turn(last);
      }
      const near = Math.max(0, Math.min(last, Math.round((y - from) / high)));
      if (near !== at) turn(near);
      clearTimeout(settle);
      if (y < end() - 1 && Math.abs(y - place(near)) > 1) settle = setTimeout(() => !show() && scrollTo({ top: place(at), behavior: moving() ? "smooth" : "instant" }), 220);
    },
    { passive: true },
  );
  steps.forEach((s, i) => {
    s.addEventListener("enter", () => {
      measure();
      if (i === at) play();
      else turn(i);
    });
    // a link or a button leads here (js/motion.js, travel)
    s.addEventListener("visit", (e) => {
      e.preventDefault();
      go(i);
    });
    s.addEventListener("focusin", () => !show() && i !== at && go(i));
  });

  /** The large phone of the beginning gets a sharper picture. */
  const crisp = () => {
    const src = still(`top-${tongue()}-${look()}`);
    if (sharp.getAttribute("src") !== src) sharp.src = src;
  };
  sharp.addEventListener("load", () => sharp.classList.add("there"));
  sharp.addEventListener("error", () => sharp.classList.remove("there"));

  document.documentElement.classList.add("film-on");
  onTongue(crisp);
  onLook(crisp);
  new ResizeObserver(measure).observe(stage);
  new ResizeObserver(measure).observe($(".top .go"));
  measure();
  turn(Math.max(0, Math.min(last, Math.round((scrollY - from) / high))));
  for (const when of [whenStill, whenMoving]) when(() => at >= 0 && play());
  whileSeen(stage, (on) => view.wake(on), 0.3);
  onTongue(() => at >= 0 && play());
  onLook(() => play());
  new IntersectionObserver((l) => document.body.classList.toggle("filming", l.at(-1).isIntersecting), { threshold: 0.12 }).observe(stage);
  return {
    /** The real app takes over the phone, or gives it back. */
    hold(on) {
      held = on;
      play();
    },
    now: () => steps[at]?.id,
  };
}
return { film };
})();
/* ../website/js/sign.js */
const m15 = (() => {
const { $, el, eur, onTongue, t } = m2;

const HOW = { name: "ECDSA", hash: "SHA-256" };

function sign() {
  const box = $("#sign"),
    tiles = Array.from({ length: 64 }, () => el("i")),
    buttons = { sign: $('[data-do="sign"]', box), cent: $('[data-do="cent"]', box), name: $('[data-do="name"]', box) };
  let keys = null,
    mark = null,
    cents = 10000,
    name = "Lena Hartmann",
    state = "new";
  tiles.forEach((x, i) => x.style.setProperty("--i", i));
  $(".sign-hex", box).append(...tiles);
  const words = () => new TextEncoder().encode(JSON.stringify({ to: name, cents }));

  function show() {
    $(".sign-name", box).textContent = name;
    $(".sign-sum", box).textContent = eur(cents);
    $(".face b", box).textContent = name === "Lena Hartmann" ? "LH" : "??";
    box.dataset.at = state;
    $(".sign-say", box).textContent = {
      new: t("Noch nicht freigegeben.", "Not approved yet."),
      ok: t("Freigegeben. Die Unterschrift passt zu diesem Betrag und dieser Person.", "Approved. The signature fits this amount and this person."),
      no: t("Die Unterschrift passt nicht mehr. Es geht nichts hinaus.", "The signature no longer fits. Nothing goes out."),
      off: t("Dieser Browser kann hier keine Schlüssel erzeugen.", "This browser can't make keys here."),
    }[state];
    const bytes = mark ? new Uint8Array(mark) : null;
    tiles.forEach((x, i) => {
      x.style.backgroundColor = !bytes ? "" : state === "ok" ? `hsl(41 100% ${30 + (bytes[i] / 255) * 40}%)` : `hsl(8 72% ${34 + (bytes[i] / 255) * 34}%)`;
    });
    buttons.cent.disabled = buttons.name.disabled = !mark;
  }
  const check = async () => {
    if (mark) state = (await crypto.subtle.verify(HOW, keys.publicKey, mark, words())) ? "ok" : "no";
    show();
  };
  buttons.sign.addEventListener("click", async () => {
    try {
      keys ||= await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, false, ["sign", "verify"]);
      if (state === "no") {
        cents = 10000;
        name = "Lena Hartmann";
      }
      mark = await crypto.subtle.sign(HOW, keys.privateKey, words());
      await check();
    } catch {
      state = "off";
      show();
    }
  });
  buttons.cent.addEventListener("click", () => {
    cents++;
    check();
  });
  buttons.name.addEventListener("click", () => {
    name = name === "Lena Hartmann" ? t("Jemand anderes", "Somebody else") : "Lena Hartmann";
    check();
  });
  onTongue(show);
}
return { sign };
})();
/* ../website/js/stage.js */
const m16 = (() => {
const { $, $$, onTongue, t, tongue } = m2;
const { moving } = m3;

function stage() {
  const scenes = $$(".scene"),
    bar = $("#stage"),
    body = document.body;
  let at = -1,
    full = false, // this presentation has the whole screen
    turning = null; // the next scene is opening
  const on = () => at >= 0;

  /** The largest size at which the whole scene fits. */
  function fit() {
    if (!on()) return;
    if (scenes[at].classList.contains("step")) return scenes[at].style.setProperty("--zoom", 1); // the film fills every screen by itself
    const s = scenes[at],
      most = innerWidth > 1100 ? Math.min(2.2, innerWidth / 1130) : 1,
      fits = (z) => {
        s.style.setProperty("--zoom", z);
        return s.scrollHeight <= s.clientHeight + 1;
      };
    if (fits(most)) return;
    let low = innerWidth > 700 ? 0.5 : 0.8, // smaller than this can't be read, then it scrolls
      high = most;
    for (let i = 0; i < 7; i++) {
      const z = (low + high) / 2;
      if (fits(z)) low = z;
      else high = z;
    }
    fits(low);
  }
  function go(i) {
    const before = at;
    at = Math.max(0, Math.min(scenes.length - 1, i));
    if (before === at) return;
    const change = () => {
      if (!on()) return;
      scenes.forEach((s, n) => s.classList.toggle("on", n === at));
      scenes[at].scrollTop = 0;
      say();
      fit();
      scenes[at].dispatchEvent(new Event("enter")); // everything in it plays from the start
    };
    // The next scene opens as a circle out of the bar at the bottom.
    if (before < 0 || !moving() || !document.startViewTransition) return change();
    const v = (turning = document.startViewTransition(change));
    for (const k of ["ready", "finished"]) v[k].catch(() => {}); // the next key came before it was over
  }
  const say = () => {
    if (!on()) return;
    const s = scenes[at];
    $("#stageName").textContent = tongue() === "de" ? s.dataset.nameDe || s.dataset.name : s.dataset.name;
    $("#stageAt").textContent = t(`${at + 1} von ${scenes.length}`, `${at + 1} of ${scenes.length}`);
    $('[data-step="-1"]').disabled = at === 0;
    $('[data-step="1"]').disabled = at === scenes.length - 1;
  };
  function start() {
    const mid = innerHeight / 2,
      i = scenes.findIndex((s) => s.getBoundingClientRect().bottom > mid);
    body.classList.add("show");
    bar.hidden = false;
    go(i < 0 ? 0 : i);
    const r = document.documentElement.requestFullscreen;
    if (r) r.call(document.documentElement).then(fit, () => {}); // without it the window is the stage
    $('[data-step="1"]').focus({ preventScroll: true });
  }
  function end() {
    if (!on()) return;
    const s = scenes[at];
    at = -1;
    full = false;
    turning?.skipTransition(); // while it runs, the page takes no clicks
    turning = null;
    body.classList.remove("show");
    bar.hidden = true;
    scenes.forEach((x) => {
      x.classList.remove("on");
      x.style.removeProperty("--zoom");
    });
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    s.scrollIntoView({ behavior: "instant" });
    $("#present").focus({ preventScroll: true });
  }
  $("#present").addEventListener("click", start);
  $("#leave").addEventListener("click", end);
  $$("[data-step]").forEach((b) => b.addEventListener("click", () => go(at + +b.dataset.step)));
  addEventListener("resize", fit);
  const grows = new ResizeObserver(() => on() && scenes[at].scrollHeight > scenes[at].clientHeight + 1 && fit()); // an answer or a number got longer
  scenes.forEach((s) => grows.observe($(".in", s)));
  document.addEventListener("fullscreenchange", () => {
    if (document.fullscreenElement) full = on();
    else if (full) end(); // not when the news comes late, from a presentation before this one
  });
  document.addEventListener("keydown", (e) => {
    if (!on() || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === "Escape") return end();
    const own = e.target.closest?.("input, [role=slider], [role=tab]");
    if (own && /^(Arrow|Home|End)/.test(e.key)) return; // the control is meant
    const by = { ArrowRight: 1, ArrowDown: 1, PageDown: 1, ArrowLeft: -1, ArrowUp: -1, PageUp: -1 }[e.key];
    if (by) go(at + by);
    else if (e.key === "Home") go(0);
    else if (e.key === "End") go(scenes.length - 1);
    else if (e.key === " " && !e.target.closest?.("button, a, summary")) go(at + (e.shiftKey ? -1 : 1));
    else return;
    e.preventDefault();
  });
  onTongue(() => {
    say();
    fit();
  });
}
return { stage };
})();
/* ../website/js/answers.js */
const m17 = (() => {
const a = (id, go, words, de, en, faq = false) => ({ id, go, words, de, en, faq });

const ANSWERS = [
  a("what", "board", "was ist rondo what app does macht funktion erklaer explain about idea idee", ["Was ist Rondo?", "Eine App, mit der sich Menschen, die sich kennen, Geld leihen, und mit der man im Laden jetzt oder später bezahlt. Beide Seiten sehen denselben Betrag, denselben Zins und dieselben Tage. Dazu kommen Lohn, Steuern und Ausgaben, damit man weiß, was man verleihen kann."], ["What is Rondo?", "An app with which people who know each other lend each other money, and with which you pay a shop now or later. Both sides see the same amount, the same rate and the same days. Pay, tax and spending are included, so you know how much you can lend."]),
  a("money", "safety", "geld konto guthaben halten haelt aufbewahr hold holds money balance wallet einlage deposit bank", ["Liegt mein Geld bei Rondo?", "Nein. Bezahlt wird direkt von einer Person zur anderen, mit PayPal oder bar. Rondo schreibt nur auf, was vereinbart ist und was angekommen ist."], ["Does Rondo hold my money?", "No. The money goes straight from one person to the other, with PayPal or in cash. Rondo only writes down what was agreed and what has arrived."], true),
  a("loss", "rules", "nicht zurueck zahlt ausfall risiko verlust verlier default risk lose loss repay doesn pays back guarantee garantie inkasso mahnung", ["Was passiert, wenn jemand nicht zurückzahlt?", "Dafür kann keine App garantieren, und Rondo verspricht es auch nicht. Es gibt einen Vertrag, den beide bestätigt haben, und einen Verlauf mit jeder Zahlung. Damit lässt sich der Kredit beweisen. Kleine Beträge und eigene Grenzen halten einen möglichen Verlust klein."], ["What if somebody doesn't pay back?", "No app can guarantee that, and Rondo doesn't promise it. There is a contract both have confirmed and a history with every payment, so the loan can be proved. Small amounts and personal limits keep a possible loss small."], true),
  a("legal", "rules", "erlaubt legal recht gesetz bafin lizenz licence license erlaubnis kwg regulated regulier law allowed bank", ["Darf man das in Deutschland?", "Unter Bekannten gelegentlich Geld gegen Zinsen zu verleihen ist üblich und braucht nach unserer Lesart keine Erlaubnis. Wer das auf Dauer mit Gewinn tut, braucht eine. Darum begrenzt Rondo die Kredite mit Zinsen auf zwei je Person in 12 Monaten. Auch das liegt nah an der Grenze: Die BaFin sieht ein Geschäft meist ab dem zweiten oder dritten Kredit. Der Markt mit Fremden bleibt aus, bis eine Bank Partner ist. Eine Kanzlei für Bankrecht prüft das vor dem Start."], ["Is this allowed in Germany?", "Lending money to people you know now and then, with interest, is common and as we read the law needs no licence. Doing it for profit on a lasting basis does. That is why Rondo limits loans with interest to two per person in 12 months. Even that is close to the line: BaFin usually sees a business from the second or third loan on. The market with strangers stays off until a bank is our partner. A law firm for banking law checks this before the start."], true),
  a("paypal", "lend", "paypal bezahl zahlung payment warum why wero sepa ueberweis transfer karte", ["Warum PayPal?", "Weil es sehr viele schon haben und weil Rondo so kein Geld anfassen muss. Die App öffnet PayPal mit Betrag und Person. Bar geht auch. Eine schriftliche Antwort von PayPal zu privaten Krediten mit Zinsen steht noch aus."], ["Why PayPal?", "Because very many people already have it, and because this way Rondo never touches the money. The app opens PayPal with the amount and the person filled in. Cash works too. A written answer from PayPal about private loans with interest is still open."], true),
  a("store", "status", "store appstore playstore google apple download herunterlad install installier iphone android wann when launch start verfuegbar available", ["Gibt es die App schon im Store?", "Noch nicht. Es gibt eine Android-App zum Installieren und die Version im Browser, beide als Demo mit erfundenen Personen. Apple nimmt Finanz-Apps nur von einer Firma an, sie muss also zuerst gegründet werden."], ["Is the app in the stores yet?", "Not yet. There is an Android app to install and the version in the browser, both as a demo with made-up people. Apple accepts finance apps only from a company, so that has to be founded first."], true),
  a("country", "status", "land laender country countries international weltweit world europa europe indien india ausland abroad global currency waehrung", ["Funktioniert es auch in anderen Ländern?", "Die App spricht 25 Sprachen. Regeln, Steuern und Währung sind heute für Deutschland gebaut. Jedes weitere Land braucht seine eigenen Regeln. Überweisungen zwischen Ländern, bei denen passende Paare im eigenen Land zahlen, sind eine Idee für später und brauchen Partner mit Lizenz."], ["Does it work in other countries?", "The app speaks 25 languages. Rules, tax and currency are built for Germany today. Every further country needs its own rules. Transfers between countries, where matching pairs each pay at home, are an idea for later and need licensed partners."], true),
  a("data", "safety", "daten datenschutz privat privacy data dsgvo gdpr verkauf sell sold server speicher store stored tracker cookies", ["Was passiert mit den Daten?", "Sie werden nie verkauft, und es gibt keine Werbung und keine Tracker. Lohn, Ausgaben und Steuern bleiben verschlüsselt auf dem Gerät. Kredite müssen beide Seiten sehen, dafür ist ein Server in Frankfurt vorgesehen. Alles lässt sich mitnehmen, und das Konto löscht man in der App."], ["What happens to the data?", "It is never sold, and there are no ads and no trackers. Pay, spending and tax stay on the device, encrypted. Loans have to be seen by both sides, so a server in Frankfurt is planned for them. You can take everything with you and delete the account in the app."], true),
  a("different", "compare", "unterschied anders different difference besser better konkurrenz competition competitor wettbewerb vergleich compare splitwise klarna kreditkarte credit card", ["Was ist anders als bei anderen Apps?", "Apps zum Teilen notieren nur, wer wem etwas schuldet. Kreditkarten kosten etwa 17 %. Marktplätze sind für große Summen und viele Jahre. Rondo verbindet kleine Kredite unter Bekannten, einen bestätigten Vertrag, Zinsen nach Tagen und Rechnungen im Laden. Die Zinsen bekommt der Mensch, der verleiht."], ["How is it different from other apps?", "Apps for splitting expenses only note who owes whom. Credit cards cost about 17%. Marketplaces are for large sums over years. Rondo puts together small loans between people who know each other, a confirmed contract, interest by the day and bills in shops. The interest goes to the person who lends."]),
  a("pros", "compare", "vorteil vorteile pro pros benefit benefits advantage warum why should nutzen strength staerke", ["Was sind die größten Vorteile?", "Wer zu 6 % verleiht, bekommt mehr als bei der Bank. Wer leiht, zahlt deutlich weniger als mit der Karte. Beide haben einen Vertrag, keine Mahngebühren und immer denselben Stand. Und ein kleiner Laden kann Kunden Zeit geben, ohne Kartengerät."], ["What are the biggest advantages?", "At 6%, lenders get more than at the bank and borrowers pay much less than on a card. Both have a contract, no reminder fees and always the same figures. And a small shop can give customers time without a card reader."]),
  a("rate", "gap", "zins zinsen zinssatz interest rate prozent percent hoch high 12 6 effektiv apr cost teuer", ["Wie hoch sind die Zinsen?", "Beide vereinbaren sie selbst, von 0 bis höchstens 12 % im Jahr. Vorgeschlagen sind 6 %. Bei 200 Euro und 90 Tagen sind das 2,96 Euro. Gezählt wird Tag für Tag, nie Zinsen auf Zinsen."], ["How high is the interest?", "The two agree on it themselves, from 0 to 12% a year at most. 6% is suggested. For 200 euros over 90 days that is 2.96 euros. It counts day by day, never interest on interest."]),
  a("shop", "bill", "laden geschaeft shop shopkeeper haendler merchant kasse till rechnung bill invoice spaeter later 30 tage days kunde customer", ["Wie bezahlt man im Laden?", "Das Geschäft tippt den Betrag ein und zeigt einen Code. Die Kundin scannt ihn und zahlt sofort oder innerhalb der freien Tage, üblich sind 30. Danach gilt der gesetzliche Verzugszins. Eine Mahngebühr gibt es nicht."], ["How do you pay in a shop?", "The shop types in the amount and shows a code. The customer scans it and pays at once or within the free days, usually 30. After that the statutory rate for late payment applies. There is no reminder fee."]),
  a("business", "board", "business firma unternehmen company konto account geschaeftskonto beides both hybrid", ["Kann man privat und als Geschäft dabei sein?", "Ja. Mit einer Anmeldung hat man zwei getrennte Konten, jedes mit eigener PayPal-Adresse und eigenem Verlauf. Ein Tipp wechselt zwischen beiden."], ["Can I use it privately and as a business?", "Yes. One sign-in gives you two separate accounts, each with its own PayPal address and history. One tap switches between them."]),
  a("earn", "earn", "verdien geld umsatz revenue make makes money earn earns income geschaeftsmodell business model monet gebuehr fee fees einnahmen profit", ["Wie verdient Rondo Geld?", "Geplant sind 0,9 % einer bezahlten Rechnung, die das Geschäft zahlt, und 10 % der Zinsen, die zahlt, wer verleiht. Dazu kommt ein Monatspreis für größere Geschäfte. In der Startphase kostet alles nichts."], ["How does Rondo make money?", "The plan is 0.9% of a paid bill, paid by the shop, and 10% of the interest, paid by the lender. A monthly price for larger businesses comes on top. During the launch phase everything is free."]),
  a("free", "earn", "kosten kostet kostenlos gratis free cost costs price preis abo subscription", ["Was kostet Rondo?", "Die App ist kostenlos, und in der Startphase gibt es keine Gebühren. Spätere Gebühren stehen vor jedem Vertrag da und gelten nie für bestehende Verträge. Wer leiht, zahlt nie eine Gebühr an Rondo."], ["What does Rondo cost?", "The app is free, and there are no fees during the launch phase. Later fees are shown before every contract and never apply to existing ones. Borrowers never pay Rondo a fee."]),
  a("safe", "safety", "sicher sicherheit safe safety security secure hack face id fingerabdruck fingerprint betrug fraud scam passwort password schutz protect", ["Wie sicher ist die App?", "Jeder Schritt mit Geld braucht Face ID, Fingerabdruck oder den Code des Handys, gebunden an Betrag und Person. Den Rest prüft die Datenbank selbst. Bei Gefahr sperrt ein Tipp das Konto auf allen Geräten. Auf echten Handys wird das als Nächstes erprobt."], ["How safe is the app?", "Every step with money needs Face ID, fingerprint or the phone's code, tied to amount and person. The database checks the rest itself. In danger one tap locks the account on all devices. Trials on real phones come next."]),
  a("lost", "safety", "handy verloren phone lost stolen gestohlen geklaut diebstahl sperren lock block", ["Was ist, wenn das Handy weg ist?", "Sie melden sich auf einem anderen Gerät an und sperren das Konto mit einem Tipp. Danach geht nichts mehr hinaus. Ein neues Handy muss ein altes freigeben, oder es dauert 24 Stunden."], ["What if the phone is lost?", "You sign in on another device and lock the account with one tap. After that nothing goes out. A new phone has to be allowed by an old one, or it takes 24 hours."]),
  a("market", "status", "fremde fremden stranger strangers markt marketplace p2p peer matching anleger", ["Können auch Fremde einander leihen?", "In der Demo ist der Markt schon zu sehen: Eine Anfrage wird automatisch auf mehrere Angebote verteilt. Eingeschaltet wird er erst mit einer Bank als Partner, die auch die Identität prüft."], ["Can strangers lend to each other?", "The demo already shows the market: one request is shared out over several offers automatically. It is switched on only with a bank as partner, which also checks identities."]),
  a("work", "features", "arbeit lohn gehalt steuer steuerklasse steuerklassen minijob midijob werkstudent job jobs salary pay tax wage shift shifts schicht rechner calculator budget ausgaben spending payslip lohnzettel", ["Was hat das mit Lohn und Steuern zu tun?", "Wer mehrere Jobs hat, weiß oft nicht, was am Monatsende übrig bleibt. Rondo rechnet es aus: alle sechs Steuerklassen, Minijob, Zahltage und Ausgaben. Erst daraus wird klar, wie viel man verleihen und wann man zurückzahlen kann."], ["What do pay and tax have to do with it?", "People with several jobs often don't know what is left at the end of the month. Rondo works it out: all six tax classes, minijob, paydays and spending. Only then is it clear how much you can lend and when you can pay back."]),
  a("early", "payback", "frueher vorzeitig early teilzahlung raten parts instalment instalments zurueckzahlen repay plan mindest minimum", ["Kann man früher oder in Teilen zurückzahlen?", "Immer, ohne Kosten. Die Zinsen enden an dem Tag, an dem das Geld ankommt. Der Plan in der App zeigt vorher, wie viele Monate es dauert und was es kostet."], ["Can I pay back early or in parts?", "Always, at no cost. Interest ends on the day the money arrives. The plan in the app shows beforehand how many months it takes and what it costs."]),
  a("status", "status", "stand status fertig ready finished prototyp prototype demo roadmap naechste next plan zeitplan timeline", ["Wie weit ist Rondo?", "Alle Bereiche laufen als Demo, dazu eine Android-App und geprüfte Regeln für den Server. Als Nächstes kommen der eigene Server, echte Handys, die Firma und die Fragen an Kanzlei, BaFin und PayPal."], ["How far along is Rondo?", "Every part runs as a demo, plus an Android app and checked rules for the server. Next come our own server, real phones, the company and the questions to a law firm, BaFin and PayPal."]),
  a("size", "market", "marktgroesse groesse market size potential zahlen numbers milliarden billion bedarf demand studie study quelle source", ["Wie groß ist der Markt?", "Private Haushalte in Deutschland haben 1.938 Milliarden Euro täglich verfügbar bei Banken liegen, zu 0,54 % Zinsen im Schnitt. Auf der anderen Seite stehen 7,0 Milliarden Euro Kartenkredite zu 17,68 % (Bundesbank, Oktober 2026)."], ["How big is the market?", "Private households in Germany keep 1,938 billion euros at banks that they can use any day, at 0.54% on average. On the other side stand 7.0 billion euros of card credit at 17.68% (Bundesbank, October 2026)."]),
  a("invest", "contact", "invest investieren investor investment kapital capital funding finanzier foerder grant beteilig stake summe amount bewertung valuation", ["Wie kann ich investieren?", "Am besten im Gespräch. Diese Seite nennt mit Absicht keine Summe und macht kein Angebot. Schreiben Sie an uttamkrishnan.de@gmail.com."], ["How can I invest?", "Best in a conversation. On purpose this page names no sum and makes no offer. Write to uttamkrishnan.de@gmail.com."]),
  a("team", "contact", "team wer steckt dahinter who behind gruender founder entwickler developer made uttam", ["Wer steckt hinter Rondo?", "Uttam Muthukrishnan, Idee und Entwicklung. Für Recht, Bankpartner und Vertrieb werden Mitstreiter gesucht."], ["Who is behind Rondo?", "Uttam Muthukrishnan, idea and development. People for law, bank partners and sales are wanted."]),
  a("contact", "contact", "kontakt contact mail email schreiben write erreichen reach sprechen talk termin meeting telefon phone call", ["Wie erreiche ich Sie?", "Per E-Mail an uttamkrishnan.de@gmail.com."], ["How can I reach you?", "By email at uttamkrishnan.de@gmail.com."]),
  a("name", "top", "name bedeutet meaning means heisst rondo why called logo muenze coin", ["Was bedeutet der Name?", "Ein Rondo ist ein Musikstück, dessen Hauptmelodie immer wieder zurückkehrt. Hier ist es das Geld: Es geht hinaus und kommt zurück."], ["What does the name mean?", "A rondo is a piece of music whose main tune always comes back. Here it is the money: it goes out and comes home."]),
];

/** What the guided tour says at each stop. */
const TOUR = [
  ["gap", "Hier beginnt die Idee: Zwischen dem Sparzins und der Kreditkarte ist viel Platz. Schieben Sie den Zinssatz.", "The idea starts here: there is a lot of room between savings and a credit card. Move the rate."],
  ["lend", "So läuft ein Kredit ab. Der Film zeigt die echte App.", "This is how a loan goes. The film shows the real app."],
  ["try", "Hier lässt sich die echte App im Telefon bedienen.", "Here you can use the real app in the phone."],
  ["features", "Alle Funktionen, in fünf Gruppen, mit Bildern aus der App.", "All features in five groups, with pictures from the app."],
  ["compare", "Und das ist der Unterschied zu Karte, später zahlen, Marktplatz und Teilen-App.", "And this is the difference to a card, paying later, a marketplace and a splitting app."],
  ["safety", "Probieren Sie es aus: Freigeben und dann einen Cent ändern.", "Try it: approve, then change one cent."],
  ["earn", "So soll Rondo Geld verdienen. Die Regler rechnen mit.", "This is how Rondo is to earn money. The sliders work it out."],
  ["contact", "Das war der Rundgang. Haben Sie Fragen, schreiben Sie gern.", "That was the tour. If you have questions, please write."],
];
return { ANSWERS, TOUR };
})();
/* ../website/js/ask.js */
const m18 = (() => {
const { $, $$, el, icon, onTongue, t, tongue } = m2;
const { moving, travel } = m3;
const { ANSWERS, TOUR } = m17;

const plain = (s) =>
  s
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .normalize("NFD")
    .replace(/[^a-z0-9 ]/g, " ");
const SMALL = new Set("der die das ein eine einen ist sind was wie wer wo kann man ich mir mich sie es und oder mit bei auf zu den dem im in von the a an is are what how who where can i you it and or with at on to of in do does for my me we if das app rondo gibt there wenn fuer".split(" "));
/** How well a question fits an answer: whole words count most, the same beginning counts a little. */
function find(question) {
  const words = plain(question).split(/\s+/).filter((w) => w.length > 1 && !SMALL.has(w));
  let best = null,
    most = 0;
  for (const x of ANSWERS) {
    const keys = plain(x.words).split(/\s+/),
      title = plain(`${x.de[0]} ${x.en[0]}`).split(/\s+/);
    let score = 0;
    for (const w of words) {
      if (keys.includes(w)) score += 3;
      else if (w.length > 3 && keys.some((k) => k.length > 3 && (k.startsWith(w) || w.startsWith(k)))) score += 2;
      if (title.includes(w)) score += 1;
    }
    if (score > most) [best, most] = [x, score];
  }
  return most >= 2 ? best : null;
}
const said = (x) => (tongue() === "de" ? x.de : x.en);

function ask() {
  const log = el("ol", "chat-log"),
    chips = el("div", "chat-chips"),
    box = el("input"),
    title = el("b"),
    note = el("span"),
    shut = el("button", "round", icon("shut")),
    send = el("button", "round", icon("next")),
    form = el("form", "", box, send),
    panel = el("section", "chat", el("header", "", el("div", "", title, note), shut), log, chips, form),
    open = el("button", "chat-fab", icon("chat"), el("span"));
  shut.type = open.type = "button";
  title.id = "chatTitle";
  panel.id = "chat";
  panel.hidden = true;
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-labelledby", "chatTitle");
  log.setAttribute("role", "log");
  log.tabIndex = 0;
  log.setAttribute("aria-labelledby", "chatTitle");
  open.setAttribute("aria-controls", "chat");
  open.setAttribute("aria-expanded", "false");
  box.maxLength = 200;
  box.autocomplete = "off";
  document.body.append(panel, open);

  function say(text, cls = "", ...more) {
    const li = el("li", cls, text, ...more);
    log.append(li);
    if (moving()) li.animate([{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }], { duration: 260, easing: "ease-out" });
    log.scrollTo({ top: cls ? log.scrollHeight : li.offsetTop - log.offsetTop - 14, behavior: moving() ? "smooth" : "instant" });
  }
  const offer = (...list) =>
    chips.replaceChildren(
      ...list.map(([text, run]) => {
        const b = el("button", "", text);
        b.type = "button";
        b.addEventListener("click", run);
        return b;
      }),
    );
  const suggest = (...ids) => ids.map((id) => ANSWERS.find((x) => x.id === id)).map((x) => [said(x)[0], () => reply(x, true)]);
  function show(id) {
    if (innerWidth < 700) close();
    const s = document.getElementById(id);
    travel(s);
  }
  const link = (id) => {
    const a = el("a", "", t("Auf der Seite zeigen", "Show it on the page"));
    a.href = "#" + id;
    a.addEventListener("click", (e) => {
      e.preventDefault();
      show(id);
    });
    return el("div", "", a);
  };
  function reply(x, asked) {
    if (asked) say(said(x)[0], "mine");
    say(said(x)[1], "", link(x.go));
    const others = ["different", "earn", "legal", "loss", "safe", "status", "pros"].filter((id) => id !== x.id),
      from = ANSWERS.indexOf(x) % others.length;
    offer(...suggest(others[from], others[(from + 1) % others.length]), [t("Rundgang", "Tour"), () => walk(0)]);
  }
  function walk(i) {
    const [id, de, en] = TOUR[i];
    say(t(de, en));
    const s = document.getElementById(id);
    travel(s);
    if (i < TOUR.length - 1) offer([t("Weiter", "Next"), () => walk(i + 1)], [t("Rundgang beenden", "End the tour"), hello]);
    else offer(...suggest("different", "earn", "legal"));
  }
  const hello = () => offer([t("Rundgang", "Tour"), () => walk(0)], ...suggest("what", "different", "earn", "loss"));
  function begin() {
    log.replaceChildren();
    say(t("Guten Tag. Fragen Sie etwas zu Rondo, oder ich zeige Ihnen die Seite.", "Hello. Ask something about Rondo, or let me show you around."));
    hello();
  }
  function answer(question) {
    say(question, "mine");
    const p = plain(question).trim();
    if (/^(hallo|hi|hello|hey|guten|moin)\b/.test(p) && p.split(" ").length < 4) return say(t("Guten Tag. Was möchten Sie wissen?", "Hello. What would you like to know?"));
    if (/^(danke|thanks|thank|vielen dank)\b/.test(p)) return say(t("Gern.", "You're welcome."));
    const x = find(question);
    if (x) return reply(x);
    const a = el("a", "", "uttamkrishnan.de@gmail.com");
    a.href = "mailto:uttamkrishnan.de@gmail.com?subject=Rondo";
    say(t("Dazu gibt es hier noch keine geschriebene Antwort. Am besten fragen Sie direkt:", "There is no written answer for that here yet. It's best to ask directly:"), "", el("div", "", a));
    offer(...suggest("what", "different", "status"));
  }
  function start() {
    if (!log.children.length) begin();
    panel.hidden = false;
    open.setAttribute("aria-expanded", "true");
    if (innerWidth > 700) box.focus();
    else shut.focus();
  }
  function close() {
    if (panel.hidden) return;
    const inside = panel.contains(document.activeElement);
    panel.hidden = true;
    open.setAttribute("aria-expanded", "false");
    if (inside) open.focus({ preventScroll: true });
  }
  open.addEventListener("click", () => (panel.hidden ? start() : close()));
  shut.addEventListener("click", close);
  panel.addEventListener("keydown", (e) => e.key === "Escape" && close());
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const q = box.value.trim();
    box.value = "";
    if (q) answer(q);
  });
  $$("[data-ask]").forEach((b) => b.addEventListener("click", start));

  onTongue(() => {
    title.textContent = t("Fragen zu Rondo", "Questions about Rondo");
    note.textContent = t("Geschriebene Antworten, keine KI", "Written answers, no AI");
    $("span", open).textContent = t("Fragen?", "Questions?");
    shut.setAttribute("aria-label", t("Schließen", "Close"));
    send.setAttribute("aria-label", t("Senden", "Send"));
    box.placeholder = t("Ihre Frage", "Your question");
    box.setAttribute("aria-label", t("Ihre Frage", "Your question"));
    if (panel.hidden) log.replaceChildren();
    else begin();
    $("#faq").replaceChildren(
      ...ANSWERS.filter((x) => x.faq).map((x) => el("details", "", el("summary", "", said(x)[0]), el("p", "", said(x)[1]))),
    );
  });
}
return { ask };
})();
/* ../website/js/main.js */
const m19 = (() => {
const { LANGUAGES } = m0;
const { path } = m1;
const { $, $$, el, eur, onTongue, t, tongue } = m2;
const { moving, travel } = m3;
const { bloom, goRound } = m5;
const { act, begin, pies, scenes: play } = m6;
const { intro } = m7;
const { judge } = m8;
const { bill, earn, gap, race } = m9;
const { film } = m14;
const { liveApp, shelf } = m12;
const { sign } = m15;
const { stage } = m16;
const { ask } = m18;

pies($(".facts"));
gap();
bill();
race();
earn();
sign();
judge();
const app = liveApp(film());
shelf($("#shelf"));
$$(".never li").forEach((li, i) => li.style.setProperty("--i", i));
$$("[data-try]").forEach((b) => b.addEventListener("click", () => app.open()));

/* Compare: on a small screen one other at a time */
const versus = $("#versus"),
  others = $(".versus");
others.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  versus.dataset.show = b.value;
  $$("button", others).forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
});

/* The languages of the app, passing by */
onTongue(() => {
  const names = () =>
    LANGUAGES.map((l) => {
      const s = el("span", l.code === tongue() ? "here" : "", l.name);
      s.lang = l.code;
      return s;
    });
  $("#tongues").replaceChildren(...names(), ...names());
});

/* On the left one line for every scene */
const marks = $$(".scene").map((s) => {
  const a = el("a", "", el("span"));
  a.href = "#" + s.id;
  return [s, a];
});
$("#marks").append(...marks.map(([, a]) => a));
onTongue(() => marks.forEach(([s, a]) => (a.firstChild.textContent = tongue() === "de" ? s.dataset.nameDe || s.dataset.name : s.dataset.name)));

/* The bar: the coin goes around once from top to bottom, and the section is marked. Where the scenes stand is measured once, not while scrolling. */
const bar = $("#bar"),
  links = $$("#nav a"),
  scenes = $$(".scene");
let waiting = false,
  places = [], // where each scene begins
  over = 0, // where the film is over
  far = 1; // how far the page can scroll
function follow() {
  waiting = false;
  if (document.body.classList.contains("show")) return;
  const y = scrollY;
  bar.style.setProperty("--part", Math.min(1, Math.max(0, y / far)).toFixed(4));
  bar.classList.toggle("off", y > over);
  const line = y + innerHeight * 0.4,
    at = scenes[places.findLastIndex((p) => p < line)]?.id,
    named = scenes.findLast((s, i) => places[i] < line && links.some((l) => l.hash === "#" + s.id))?.id; // the last scene so far that the bar names
  const mark = (a, on) => (on ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current"));
  links.forEach((l) => mark(l, l.hash === "#" + named));
  marks.forEach(([s, a]) => mark(a, s.id === at));
}
const soon = () => {
  if (!waiting) waiting = !!requestAnimationFrame(follow);
};
function survey() {
  far = Math.max(1, document.documentElement.scrollHeight - innerHeight);
  places = scenes.map((s) => s.getBoundingClientRect().top + scrollY);
  over = $("#film").getBoundingClientRect().bottom + scrollY - innerHeight + 8;
  soon();
}
addEventListener("scroll", soon, { passive: true });
new ResizeObserver(survey).observe(document.body);
addEventListener("resize", survey);
survey();

/* Links inside the page */
document.addEventListener("click", (e) => {
  const a = e.target.closest('a[href^="#"]'),
    to = a && a.hash.length > 1 && $(a.hash);
  if (!to || e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey) return;
  e.preventDefault();
  try {
    history.pushState(null, "", a.hash);
  } catch {
    /* a page without an address of its own */
  }
  travel(to);
  if (e.detail) return;
  to.tabIndex = -1; // who came by key goes on from there by key
  to.focus({ preventScroll: true });
});

/* The menu on small screens */
const menu = $("#menu"),
  nav = $("#nav"),
  fold = (open) => {
    nav.classList.toggle("open", open);
    menu.setAttribute("aria-expanded", String(open));
  };
menu.addEventListener("click", () => fold(!nav.classList.contains("open")));
nav.addEventListener("click", (e) => e.target.closest("a") && fold(false));
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape" || !nav.classList.contains("open")) return;
  fold(false);
  menu.focus();
});
document.addEventListener("click", (e) => !bar.contains(e.target) && fold(false));

/* Contact */
const copy = $("#copy");
copy.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText("uttamkrishnan.de@gmail.com");
    copy.textContent = t("Kopiert", "Copied");
  } catch {
    copy.textContent = t("Bitte von Hand kopieren", "Please copy it by hand");
  }
  setTimeout(() => (copy.textContent = t("Adresse kopieren", "Copy the address")), 2400);
});
/* Two codes to scan. Both lead somewhere once the page has an address others can open: the shop's to the app, the last one to this page. */
const online = location.protocol === "https:" && !/^(localhost|127\.|\[::1\])/.test(location.hostname),
  draw = (svg, text) => {
    const q = path(text);
    svg.setAttribute("viewBox", `0 0 ${q.size} ${q.size}`);
    $("path", svg).setAttribute("d", q.d);
  };
draw($("#scan svg"), online ? new URL("../rondo/", location.href).href : "Rondo");
if (online) {
  const card = $(".scan-card"),
    link = el("a");
  link.href = "../rondo/";
  card.replaceWith(link);
  link.append(card);
  draw($("#qr svg"), location.origin + location.pathname);
  $("#qr").hidden = false;
  $("#home").classList.add("open");
}
onTongue(() => {
  $(".scan-sum").textContent = eur(8000);
  $("#scan figcaption").textContent = online ? t("Scannen oder antippen: Der Code öffnet die App als Demo.", "Scan or tap it: the code opens the app as a demo.") : t("Der Code des Geschäfts", "The shop's code");
});

act($("#ring"), () => bloom());
stage();
ask();
play();
intro().then(() => {
  begin();
  goRound();
});
document.documentElement.dataset.ready = moving() ? "moving" : "still";
})();
