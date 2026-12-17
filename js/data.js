/* ==========================================================================
   NovaPulse · data.js
   Data loading + shared state + formatting helpers.
   All numbers come from data/*.json, which are generated from the original
   Excel files by tools/build_data.py. Nothing is hard-coded here.
   ========================================================================== */

window.NP = window.NP || {};

NP.DATA_FILES = {
  local: "data/youtube_comments_local.json",
  reference: "data/youtube_comments_reference.json",
  ytSummary: "data/youtube_summary.json",
  products: "data/jumia_products.json",
  reviews: "data/jumia_reviews.json",
  jmSummary: "data/jumia_summary.json",
  opportunities: "data/opportunities.json",
};

NP.data = {
  local: null,
  reference: null,
  ytSummary: null,
  products: null,
  reviews: null,
  jmSummary: null,
  opportunities: null,
};

NP.state = {
  view: "radar",
  opp: { cat: "all", pri: "all" },
  voice: {
    tier: "local",
    themeCat: "TV",
    themeMode: "official",
    cat: "all",
    brand: "all",
    spec: "all",
    need: "all",
    pain: "all",
    sent: "all",
    kw: "",
    sort: "likes",
    page: 1,
  },
  shelf: {
    cat: "all",
    brand: "all",
    spec: "all",
    kw: "",
    sort: "ratings",
    page: 1,
    rCat: "all",
    rBrand: "all",
    rRating: "all",
    rKw: "",
    rPage: 1,
  },
};

/* --------------------------------------------------------------- helpers */
NP.fmt = function (n) {
  if (n === null || n === undefined || Number.isNaN(n)) return "N/A";
  return Number(n).toLocaleString("en-US");
};

NP.naira = function (n) {
  if (n === null || n === undefined || Number.isNaN(n)) return "N/A";
  return "₦" + Number(n).toLocaleString("en-US");
};

NP.pct = function (n, d) {
  if (!d) return "0%";
  return ((n / d) * 100).toFixed(1) + "%";
};

NP.esc = function (s) {
  return String(s === null || s === undefined ? "" : s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
};

NP.debounce = function (fn, ms) {
  let t;
  return function (...args) {
    clearTimeout(t);
    t = setTimeout(() => fn.apply(this, args), ms);
  };
};

NP.themeMeta = function (key) {
  const m = NP.data.ytSummary && NP.data.ytSummary.themeMeta;
  return (m && m[key]) || { en: key, zh: "", type: "need" };
};

NP.themeLabel = function (key) {
  const m = NP.themeMeta(key);
  return m.en;
};

NP.sentLabel = function (s) {
  return { pos: "Positive", neg: "Negative", neu: "Neutral" }[s] || "Neutral";
};

NP.uniq = function (arr) {
  return Array.from(new Set(arr));
};

/* --------------------------------------------------------------- loading */
NP.loadJSON = function (url) {
  return fetch(url, { cache: "no-cache" }).then(function (r) {
    if (!r.ok) throw new Error(url + " → HTTP " + r.status);
    return r.json();
  });
};

NP.boot = async function () {
  const d = NP.data;
  const f = NP.DATA_FILES;
  const [ytSummary, products, reviews, jmSummary, opportunities] = await Promise.all([
    NP.loadJSON(f.ytSummary),
    NP.loadJSON(f.products),
    NP.loadJSON(f.reviews),
    NP.loadJSON(f.jmSummary),
    NP.loadJSON(f.opportunities),
  ]);
  d.ytSummary = ytSummary;
  d.products = products;
  d.reviews = reviews;
  d.jmSummary = jmSummary;
  d.opportunities = opportunities;
  d.local = await NP.loadJSON(f.local);
};

NP.loadReference = async function () {
  if (NP.data.reference) return NP.data.reference;
  NP.data.reference = await NP.loadJSON(NP.DATA_FILES.reference);
  return NP.data.reference;
};

/* 参考样本记录缺少 id，用下标补一个稳定的前端键 */
NP.referenceRows = function () {
  const rows = NP.data.reference || [];
  rows.forEach(function (r, i) {
    if (!r._i) r._i = "r" + i;
  });
  return rows;
};
