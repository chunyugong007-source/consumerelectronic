/* ==========================================================================
   NovaPulse · filters.js
   Global search parser + real (working) filter pipelines for every module.
   ========================================================================== */

window.NP = window.NP || {};
NP.filters = {};

/* --------------------------------------------------------- query parsing */
const CAT_WORDS = [
  { re: /\b(air ?condition(er|ers|ing)?|aircon|a\/c|ac|split|inverter ac)\b/i, cat: "Air conditioner" },
  { re: /\b(tv|tvs|television|televisions|smart tv)\b/i, cat: "TV" },
];
const UNSUPPORTED = /\b(refrigerator|fridge|freezer|power ?bank|washing machine|microwave|fan)\b/i;
const BRAND_WORDS = [
  { re: /haier\s*thermocool|thermocool/i, brand: "Haier Thermocool" },
  { re: /haier/i, brand: "Haier" },
  { re: /hisense/i, brand: "Hisense" },
  { re: /itel/i, brand: "itel" },
];

const THEME_WORDS = [
  { re: /smart features?|smart tv|smart|netflix|youtube|android|google tv|vidaa|wifi|wi-?fi|streaming|app store/i, t: "smart_features" },
  { re: /low voltage|voltage|generator|gen\b|kva|stabilizer|stabiliser|solar|surge|power supply/i, t: "low_voltage_generator" },
  { re: /commercial|shop|office|business|store|restaurant|church/i, t: "commercial_use" },
  { re: /energy saving|energy|power consumption|electricity|watt|kwh|consumption|bill/i, t: "power_consumption" },
  { re: /price|cheap|expensive|cost|value for money|budget|affordable/i, t: "price_value" },
  { re: /warranty|fake|original|authentic|genuine|clone|trust/i, t: "warranty_trust" },
  { re: /picture|image quality|4k|uhd|hdr|display|panel|resolution|oled|qled/i, t: "picture_quality" },
  { re: /install|installation|kit|copper|pipe|mount|bracket|gas|vacuum/i, t: "installation_kit" },
  { re: /cooling|cool|cold|freeze|chill/i, t: "cooling_performance" },
  { re: /noise|noisy|loud|quiet|silent/i, t: "noise" },
  { re: /size|inch|bigger|large screen|screen size/i, t: "size_preference" },
  { re: /delivery|shipping|dispatch|logistics/i, t: "delivery_installation" },
  { re: /durab|durable|repair|last long|pcb|board/i, t: "durability_warranty" },
  { re: /room|space|sqm|square met|living room|bedroom/i, t: "room_size_fit" },
  { re: /sound|audio|speaker|bass/i, t: "sound_quality" },
  { re: /pain|pain point|complaint|problem|issue|fault|defect/i, t: "negative_issue" },
];

NP.filters.parseQuery = function (raw) {
  const q = (raw || "").trim();
  const out = { raw: q, cat: null, brand: null, size: null, hp: null, themes: [], unsupported: null };
  if (!q) return out;

  const uns = q.match(UNSUPPORTED);
  if (uns) out.unsupported = uns[0];

  CAT_WORDS.forEach(function (c) {
    if (!out.cat && c.re.test(q)) out.cat = c.cat;
  });
  BRAND_WORDS.forEach(function (b) {
    if (!out.brand && b.re.test(q)) out.brand = b.brand;
  });

  const sm = q.match(/(\d{2})\s*(?:inch|inches|in\b|"|”|'')/i);
  if (sm) out.size = parseInt(sm[1], 10);
  const hm = q.match(/(\d(?:\.\d)?)\s*(?:hp|p\b|horsepower)/i);
  if (hm) out.hp = parseFloat(hm[1]);

  THEME_WORDS.forEach(function (t) {
    if (t.re.test(q) && out.themes.indexOf(t.t) === -1) out.themes.push(t.t);
  });
  // 尺寸/匹数已经结构化识别时，不再重复叠加 size_preference 主题
  if (out.size || out.hp) out.themes = out.themes.filter((t) => t !== "size_preference");

  // 去掉已被结构化识别的词，剩下的当作自由关键词
  let rest = q
    .replace(UNSUPPORTED, " ")
    .replace(/\b(nigeria|nigerian|local|market)\b/gi, " ")
    .replace(/\b(tv|tvs|television|air ?condition(er|ers|ing)?|aircon|a\/c|ac)\b/gi, " ")
    .replace(/\d{2}\s*(inch|inches|in\b|"|”)/gi, " ")
    .replace(/\d(\.\d)?\s*(hp|horsepower)/gi, " ")
    .replace(/\b(hisense|haier|itel|thermocool)\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  // 已被主题规则识别的短语不再作为自由关键词，避免过度收窄结果
  THEME_WORDS.forEach(function (t) {
    if (out.themes.indexOf(t.t) !== -1) {
      try { rest = rest.replace(new RegExp(t.re.source, "gi"), " "); } catch (e) { /* noop */ }
    }
  });
  out.keyword = rest.replace(/\s+/g, " ").trim();
  return out;
};

/* ------------------------------------------------------------ match tests */
NP.filters.matchComment = function (c, p) {
  if (p.cat && c.category !== p.cat) return false;
  if (p.brand && c.brand !== p.brand) return false;
  if (p.size && String(c.spec).indexOf(p.size + " inch") === -1) return false;
  if (p.hp) {
    const hpStr = p.hp === Math.floor(p.hp) ? p.hp.toFixed(1) : String(p.hp);
    if (String(c.spec).toLowerCase().indexOf(hpStr.toLowerCase()) === -1 &&
        String(c.spec).toLowerCase().indexOf(p.hp + "hp") === -1) return false;
  }
  if (p.themes && p.themes.length) {
    const has = p.themes.some((t) => c.themes.indexOf(t) !== -1);
    if (!has) return false;
  }
  if (p.keyword) {
    const hay = (c.text + " " + (c.zh || "")).toLowerCase();
    if (hay.indexOf(p.keyword.toLowerCase()) === -1) return false;
  }
  return true;
};

NP.filters.matchProduct = function (pr, p) {
  if (p.cat && pr.category !== p.cat) return false;
  if (p.brand && pr.brand !== p.brand) return false;
  if (p.size && pr.size !== p.size) return false;
  if (p.hp && pr.hp !== p.hp) return false;
  if (p.themes && p.themes.length) {
    const hay = (pr.name + " " + pr.keyFeatures + " " + (pr.model || "")).toLowerCase();
    const ok = p.themes.some(function (t) {
      const map = {
        smart_features: /smart|netflix|youtube|android/,
        low_voltage_generator: /low voltage|inverter|stabil/,
        commercial_use: /commercial|standing|floor/,
        power_consumption: /energy|saving/,
        price_value: /price|deal|offer/,
        warranty_trust: /warranty|original|genuine/,
        picture_quality: /4k|uhd|hdr|fhd|qled/,
        installation_kit: /kit|installation/,
        cooling_performance: /cool|btu|capacity/,
        noise: /quiet|noise/,
        size_preference: /inch/,
      };
      return map[t] ? map[t].test(hay) : false;
    });
    if (!ok) return false;
  }
  if (p.keyword) {
    const hay = (pr.name + " " + (pr.model || "") + " " + pr.keyFeatures).toLowerCase();
    if (hay.indexOf(p.keyword.toLowerCase()) === -1) return false;
  }
  return true;
};

/* ------------------------------------------------------- search everything */
NP.filters.searchAll = function (raw) {
  const p = NP.filters.parseQuery(raw);
  const res = { parsed: p, opportunities: [], products: [], comments: [], commentCount: 0 };

  if (p.unsupported) {
    res.unsupportedOnly = !p.cat;
  }

  const q = (raw || "").toLowerCase().trim();
  const loose = function (hay) {
    return !q || q.split(/\s+/).some((w) => w.length > 2 && hay.indexOf(w) !== -1) || hay.indexOf(q) !== -1;
  };

  res.opportunities = (NP.data.opportunities || []).filter(function (o) {
    if (p.cat && o.category !== p.cat) return false;
    if (p.size && (!o.filters || o.filters.size !== p.size)) return false;
    if (p.hp && (!o.filters || o.filters.hp !== p.hp)) return false;
    if (p.brand && !(o.supply || "").toLowerCase().includes(p.brand.toLowerCase())) return false;
    const hay = [o.name, o.nameZh, o.background, o.priorityBasis, (o.userNeeds || []).join(" "),
      (o.painPoints || []).join(" "), (o.recommendation || []).join(" ")].join(" ").toLowerCase();
    if (p.themes.length) {
      const f = o.filters || {};
      const hit = p.themes.some((t) => (f.themes || []).indexOf(t) !== -1);
      if (!hit && !p.themes.some((t) => hay.indexOf(NP.themeLabel(t).toLowerCase()) !== -1)) return false;
    }
    return p.cat || p.themes.length || p.size || p.hp || p.brand ? true : loose(hay);
  });

  res.products = (NP.data.products || []).filter((pr) => NP.filters.matchProduct(pr, p));
  if (!p.cat && !p.brand && !p.size && !p.hp && !p.themes.length && p.keyword) {
    res.products = (NP.data.products || []).filter((pr) =>
      (pr.name + " " + (pr.model || "")).toLowerCase().indexOf(p.keyword.toLowerCase()) !== -1
    );
  }

  const pool = NP.data.local || [];
  const matched = pool.filter((c) => NP.filters.matchComment(c, p));
  res.commentCount = matched.length;
  res.comments = matched.sort((a, b) => b.likes - a.likes).slice(0, 4);
  res.products = res.products.sort((a, b) => (b.ratings || 0) - (a.ratings || 0));
  res.productCount = res.products.length;
  res.products = res.products.slice(0, 3);
  return res;
};

/* --------------------------------------------------------- apply to views */
NP.filters.applyToVoice = function (parsed) {
  const v = NP.state.voice;
  v.tier = "local";
  v.cat = parsed.cat || "all";
  v.brand = parsed.brand || "all";
  v.spec = "all";
  v.need = "all";
  v.pain = "all";
  v.sent = "all";
  v.sort = "likes";
  v.page = 1;
  v.kw = parsed.keyword || "";
  if (parsed.size) v.spec = parsed.size + " inch";
  if (parsed.hp) v.spec = (parsed.hp === 1 ? "1.0" : parsed.hp.toFixed(1)) + "HP";
  (parsed.themes || []).forEach(function (t) {
    const meta = NP.themeMeta(t);
    if (meta.type === "pain" && v.pain === "all") v.pain = t;
    else if (meta.type !== "pain" && v.need === "all") v.need = t;
  });
  if (parsed.cat) v.themeCat = parsed.cat;
};

NP.filters.applyToShelf = function (parsed) {
  const s = NP.state.shelf;
  s.cat = parsed.cat || "all";
  s.brand = parsed.brand || "all";
  s.spec = "all";
  s.kw = parsed.keyword || "";
  s.page = 1;
  if (parsed.size) s.spec = parsed.size + " inch";
  if (parsed.hp) s.spec = (parsed.hp === 1 ? "1.0" : parsed.hp.toFixed(1)) + "HP";
};

/* ---------------------------------------------------------- comment filter */
/* "1.5HP" 需要匹配 "1.5HP"、"1.5HP inverter"、"1.5HP split" 等原始写法 */
function specMatch(rawSpec, wanted) {
  const s = String(rawSpec || "");
  if (wanted.indexOf("inch") !== -1) return s === wanted;
  const n = parseFloat(wanted);
  if (isNaN(n)) return s === wanted;
  const esc = n === 1 ? "(?:1|1\\.0)" : n.toFixed(1).replace(".", "\\.");
  return new RegExp("^" + esc + "\\s*HP", "i").test(s);
}

NP.filters.comments = function (skipSentiment) {
  const v = NP.state.voice;
  let rows = v.tier === "local" ? NP.data.local : NP.referenceRows();
  if (!rows) return [];
  const kw = v.kw.trim().toLowerCase();
  return rows.filter(function (c) {
    if (v.cat !== "all" && c.category !== v.cat) return false;
    if (v.brand !== "all" && c.brand !== v.brand) return false;
    if (v.spec !== "all" && !specMatch(c.spec, v.spec)) return false;
    if (!skipSentiment && v.sent !== "all" && c.sentiment !== v.sent) return false;
    if (v.need !== "all" && c.themes.indexOf(v.need) === -1) return false;
    if (v.pain !== "all" && c.themes.indexOf(v.pain) === -1) return false;
    if (kw) {
      const hay = (c.text + " " + (c.zh || "")).toLowerCase();
      if (hay.indexOf(kw) === -1) return false;
    }
    return true;
  }).sort(function (a, b) {
    if (v.sort === "recent") return String(b.posted || "").localeCompare(String(a.posted || ""));
    return b.likes - a.likes;
  });
};

/* ---------------------------------------------------------- product filter */
NP.filters.products = function () {
  const s = NP.state.shelf;
  const kw = s.kw.trim().toLowerCase();
  let rows = (NP.data.products || []).filter(function (p) {
    if (s.cat !== "all" && p.category !== s.cat) return false;
    if (s.brand !== "all" && p.brand !== s.brand) return false;
    if (s.spec !== "all") {
      if (s.spec.indexOf("inch") !== -1 && String(p.size) + " inch" !== s.spec) return false;
      if (s.spec.indexOf("HP") !== -1) {
        const hp = parseFloat(s.spec);
        if (p.hp !== hp) return false;
      }
    }
    if (kw && (p.name + " " + (p.model || "")).toLowerCase().indexOf(kw) === -1) return false;
    return true;
  });
  rows.sort(function (a, b) {
    switch (s.sort) {
      case "price-asc": return (a.price || 0) - (b.price || 0);
      case "price-desc": return (b.price || 0) - (a.price || 0);
      case "rating": return (b.rating || 0) - (a.rating || 0);
      default: return (b.ratings || 0) - (a.ratings || 0);
    }
  });
  return rows;
};

/* ----------------------------------------------------------- review filter */
NP.filters.reviews = function () {
  const s = NP.state.shelf;
  const kw = s.rKw.trim().toLowerCase();
  return (NP.data.reviews || []).filter(function (r) {
    if (s.rCat !== "all" && r.category !== s.rCat) return false;
    if (s.rBrand !== "all" && r.brand !== s.rBrand) return false;
    if (s.rRating !== "all" && String(r.rating) !== s.rRating) return false;
    if (kw && (r.text + " " + r.title).toLowerCase().indexOf(kw) === -1) return false;
    return true;
  });
};

/* ---------------------------------------------------------- select helpers */
NP.filters.fillSelect = function (el, options, current, allLabel) {
  if (!el) return;
  const html = ['<option value="all">' + (allLabel || "All") + "</option>"]
    .concat(options.map(function (o) {
      const val = typeof o === "string" ? o : o.value;
      const label = typeof o === "string" ? o : o.label;
      return '<option value="' + NP.esc(val) + '"' + (String(current) === String(val) ? " selected" : "") + ">" + NP.esc(label) + "</option>";
    }))
    .join("");
  el.innerHTML = html;
};
