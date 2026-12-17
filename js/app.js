/* ==========================================================================
   NovaPulse · app.js
   View rendering, routing, global search and every interactive control.
   ========================================================================== */

(function () {
  const $ = (id) => document.getElementById(id);
  const VIEWS = ["radar", "voice", "shelf"];
  const PER_CMT = 20;
  const PER_PROD = 12;
  const PER_REV = 8;

  /* =======================================================================
     Utilities
     ======================================================================= */
  function stars(rating) {
    if (!rating) return "—";
    const full = Math.min(5, Math.floor(rating + 0.1));
    return "★".repeat(full) + "☆".repeat(Math.max(0, 5 - full));
  }

  function priorityBadge(p) {
    return '<span class="badge ' + p.toLowerCase() + '">' + p + "</span>";
  }

  function themeChips(c) {
    if (!c.themes || !c.themes.length)
      return '<span style="color:var(--muted-2)" title="No theme tag in the original data and no keyword match">—</span>';
    return c.themes
      .map(function (t) {
        const m = NP.themeMeta(t);
        return (
          '<span class="chip ' + (m.type === "pain" ? "pain" : "need") +
          (c.themeSource === "rule" ? " rule" : "") + '" title="' + NP.esc(m.zh) +
          (c.themeSource === "rule" ? " · 关键词规则补充" : " · 原始命中主题") + '">' +
          NP.esc(m.en) + "</span>"
        );
      })
      .join("");
  }

  function sentCell(s) {
    return '<span class="sent ' + s + '"></span>' + NP.sentLabel(s);
  }

  function pager(el, total, page, per, onGo) {
    const pages = Math.max(1, Math.ceil(total / per));
    const cur = Math.min(page, pages);
    if (!total) {
      el.innerHTML = '<span>0 results</span>';
      return;
    }
    let html = "<span>Showing " + ((cur - 1) * per + 1) + "–" + Math.min(cur * per, total) +
      " of " + NP.fmt(total) + "</span><div class=\"pages\">";
    html += '<button class="pg" data-p="' + (cur - 1) + '"' + (cur === 1 ? " disabled" : "") + ">‹</button>";
    const win = [];
    for (let i = 1; i <= pages; i++) {
      if (i === 1 || i === pages || Math.abs(i - cur) <= 1) win.push(i);
      else if (win[win.length - 1] !== "…") win.push("…");
    }
    win.forEach(function (p) {
      if (p === "…") html += '<span class="pg" style="border:0;background:transparent">…</span>';
      else html += '<button class="pg' + (p === cur ? " on" : "") + '" data-p="' + p + '">' + p + "</button>";
    });
    html += '<button class="pg" data-p="' + (cur + 1) + '"' + (cur === pages ? " disabled" : "") + ">›</button></div>";
    el.innerHTML = html;
    el.querySelectorAll("button.pg").forEach(function (b) {
      b.addEventListener("click", function () {
        const p = parseInt(b.getAttribute("data-p"), 10);
        if (p >= 1 && p <= pages && p !== cur) onGo(p);
      });
    });
  }

  /* =======================================================================
     Routing
     ======================================================================= */
  function setView(v, silent) {
    if (VIEWS.indexOf(v) === -1) v = "radar";
    NP.state.view = v;
    document.querySelectorAll(".view").forEach(function (s) {
      s.classList.toggle("active", s.id === "view-" + v);
    });
    document.querySelectorAll(".nav-item").forEach(function (n) {
      n.classList.toggle("active", n.getAttribute("data-view") === v);
    });
    if (!silent && location.hash !== "#" + v) history.replaceState(null, "", "#" + v);
    render(v);
    window.scrollTo({ top: 0, behavior: "smooth" });
    setTimeout(NP.charts.resizeAll, 60);
  }

  function render(v) {
    if (v === "radar") renderRadar();
    if (v === "voice") renderVoice();
    if (v === "shelf") renderShelf();
  }

  /* =======================================================================
     Drawer
     ======================================================================= */
  function openDrawer(title, zh, html) {
    $("dTitle").textContent = title;
    $("dZh").textContent = zh || "";
    $("drawerBody").innerHTML = html;
    $("drawer").classList.add("open");
    $("drawerMask").classList.add("open");
    $("drawerBody").scrollTop = 0;
  }
  function closeDrawer() {
    $("drawer").classList.remove("open");
    $("drawerMask").classList.remove("open");
  }

  function openOpp(id) {
    const o = (NP.data.opportunities || []).find((x) => x.id === id);
    if (!o) return;
    const ev = (o.evidence || [])
      .map(function (e) {
        return (
          '<div class="ev-row"><div class="lbl">' + NP.esc(e.label) + '</div><div class="val">' +
          NP.esc(e.value) + '</div><div class="src">' + NP.esc(e.source) + "</div></div>"
        );
      })
      .join("");
    const li = (arr) => "<ul>" + arr.map((x) => "<li>" + NP.esc(x) + "</li>").join("") + "</ul>";
    const html =
      '<div class="d-block" style="display:flex;gap:8px;flex-wrap:wrap;margin-top:0;padding-top:0;border:0">' +
        priorityBadge(o.priority) +
        '<span class="badge soft">' + (o.category === "TV" ? "Television" : "Air Conditioner") + "</span>" +
        '<span class="badge soft">' + (o.evidence || []).length + " evidence items</span>" +
      "</div>" +
      '<div class="d-block"><h5>1 · Opportunity background</h5><p>' + NP.esc(o.background) + "</p></div>" +
      '<div class="d-block"><h5>2 · User needs</h5>' + li(o.userNeeds) + "</div>" +
      '<div class="d-block"><h5>3 · User pain points</h5>' + li(o.painPoints) + "</div>" +
      '<div class="d-block"><h5>4 · Current competitor supply</h5><p>' + NP.esc(o.supply) + "</p></div>" +
      '<div class="d-block"><h5>5 · Product development recommendation</h5>' + li(o.recommendation) + "</div>" +
      '<div class="d-block"><h5>6 · Why this priority</h5><div class="d-basis">' + NP.esc(o.priorityBasis) + "</div></div>" +
      '<div class="d-block"><h5>7 · Data sources &amp; evidence</h5>' + ev + "</div>" +
      '<div class="d-block"><h5>8 · Report sources</h5><div style="margin-top:2px">' +
        (o.sources || []).map((s) => '<span class="chip">' + NP.esc(s) + "</span>").join("") + "</div></div>" +
      '<div class="d-block" style="display:flex;gap:8px;flex-wrap:wrap">' +
        '<button class="btn primary" data-act="voice" data-id="' + o.id + '">Explore related user comments</button>' +
        '<button class="btn" data-act="shelf" data-id="' + o.id + '">View related products</button>' +
      "</div>";
    openDrawer(o.name, o.nameZh, html);

    $("drawerBody").querySelectorAll("button[data-act]").forEach(function (b) {
      b.addEventListener("click", function () {
        const act = b.getAttribute("data-act");
        const parsed = {
          cat: o.filters && o.filters.category,
          brand: null,
          size: (o.filters && o.filters.size) || null,
          hp: (o.filters && o.filters.hp) || null,
          themes: (o.filters && o.filters.themes) || [],
          keyword: "",
        };
        closeDrawer();
        if (act === "voice") {
          NP.filters.applyToVoice(parsed);
          setView("voice");
          renderVoice();
          const el = document.getElementById("cmtSection");
          if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
        } else {
          NP.filters.applyToShelf(parsed);
          setView("shelf");
          renderShelf();
        }
      });
    });
  }

  /* =======================================================================
     MODULE 1 — Opportunity Radar
     ======================================================================= */
  function renderRadar() {
    const yt = NP.data.ytSummary;
    const jm = NP.data.jmSummary;
    const opps = NP.data.opportunities || [];
    const pri = (p) => opps.filter((o) => o.priority === p).length;

    $("radarKpi").innerHTML = [
      kpi("Categories covered", "2", "Television · Air Conditioner"),
      kpi("YouTube comments", NP.fmt(yt.totals.comments),
        "Local <span class='up'>" + NP.fmt(yt.totals.local) + "</span> · Global " + NP.fmt(yt.totals.reference)),
      kpi("Jumia products", NP.fmt(jm.totals.products),
        "366 raw listings → 197 selected → 168 deduped"),
      kpi("Product opportunities", String(opps.length),
        "High " + pri("High") + " · Medium " + pri("Medium") + " · Low " + pri("Low")),
    ].join("");

    /* ---------- category cards ---------- */
    const tvThemes = yt.themes.TV.official;
    const acThemes = yt.themes["Air conditioner"].official;
    const tvTop = (keys) => keys.map((k) => NP.themeLabel(k) + " " + tvThemes[k]).join(" · ");
    const acTop = (keys) => keys.map((k) => NP.themeLabel(k) + " " + acThemes[k]).join(" · ");

    const tvCard =
      '<div class="card cat-card">' +
        '<div class="cat-top"><div class="cat-icon">📺</div><div>' +
          '<div class="cat-title">Television</div>' +
          '<div class="cat-meta">' + NP.fmt(yt.local.TV) + " local comments · " + jm.totals.tv + " Jumia products</div>" +
        "</div></div>" +
        '<div class="cat-body">' +
          row("User needs", "Smart system &amp; local streaming first (" + tvThemes.smart_features + "), then size (" + tvThemes.size_preference + ") and picture quality (" + tvThemes.picture_quality + ")") +
          row("Pain points", "Fake goods / warranty trust (" + tvThemes.warranty_trust + "), faults (" + tvThemes.negative_issue + "), showroom price gaps up to 40%") +
          row("Competitor supply", "Hisense covers 32–65\", 43\" is the deepest shelf (23 SKUs, median ₦365k); Smart + Netflix/YouTube + Warranty bundled in titles") +
          row("Core judgement", "<b>43\" drives volume, 55\" captures upgrade.</b> Open OS + authenticity proof are the defensible differences.") +
          row("Recommended", "43\" smart hero · 55\" upgrade · 50\" price bridge · 32\" low-price defence") +
        "</div>" +
        '<div class="cat-foot">' +
          '<button class="btn primary" data-cat="TV">View ' + opps.filter((o) => o.category === "TV").length + " opportunities</button>" +
          '<button class="btn" data-goto="voice" data-cat="TV">User voice</button>' +
          '<button class="btn" data-goto="shelf" data-cat="TV">Shelf</button>' +
        "</div>" +
      "</div>";

    const acCard =
      '<div class="card cat-card">' +
        '<div class="cat-top"><div class="cat-icon ac">❄</div><div>' +
          '<div class="cat-title">Air Conditioner</div>' +
          '<div class="cat-meta">' + NP.fmt(yt.local.AC) + " local comments · " + jm.totals.ac + " Jumia products</div>" +
        "</div></div>" +
        '<div class="cat-body">' +
          row("User needs", "Low voltage &amp; generator fit (" + acThemes.low_voltage_generator + "), cooling (" + acThemes.cooling_performance + "), commercial use (" + acThemes.commercial_use + "), power cost (" + acThemes.power_consumption + ")") +
          row("Pain points", "Surge draw trips inverters · PCB failure is expensive · kits not included · 2.0HP evidence is thin") +
          row("Competitor supply", "1.5HP is the validated tier (23 SKUs, 870 ratings, median ₦496k); 2.0HP has 18 SKUs but only 4 ratings") +
          row("Core judgement", "<b>1.5HP is the home main axis.</b> 2.0HP should move to small commercial / large space — flagged as insufficient evidence.") +
          row("Recommended", "1.5HP low-voltage inverter · 2.0HP commercial bundle · installation kit included") +
        "</div>" +
        '<div class="cat-foot">' +
          '<button class="btn primary" data-cat="Air conditioner">View ' + opps.filter((o) => o.category === "Air conditioner").length + " opportunities</button>" +
          '<button class="btn" data-goto="voice" data-cat="Air conditioner">User voice</button>' +
          '<button class="btn" data-goto="shelf" data-cat="Air conditioner">Shelf</button>' +
        "</div>" +
      "</div>";

    $("catCards").innerHTML = tvCard + acCard;
    $("catCards").querySelectorAll("button[data-cat]").forEach(function (b) {
      b.addEventListener("click", function () {
        NP.state.opp.cat = b.getAttribute("data-cat");
        document.querySelectorAll("#oppCatSeg button").forEach(function (x) {
          x.classList.toggle("on", x.getAttribute("data-cat") === NP.state.opp.cat);
        });
        renderOppGrid();
        document.querySelector("#view-radar .section:nth-of-type(3)").scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });
    $("catCards").querySelectorAll("button[data-goto]").forEach(function (b) {
      b.addEventListener("click", function () {
        const target = b.getAttribute("data-goto");
        const cat = b.getAttribute("data-cat");
        if (target === "voice") {
          NP.filters.applyToVoice({ cat: cat, themes: [], keyword: "" });
          setView("voice");
        } else {
          NP.filters.applyToShelf({ cat: cat, themes: [], keyword: "" });
          setView("shelf");
        }
      });
    });

    /* ---------- ladders ---------- */
    NP.charts.ladder("tvLadderChart", jm.sizes, { barColor: NP.COLORS.teal });
    NP.charts.ladder("acLadderChart", jm.hps, { barColor: NP.COLORS.navy2 });

    const s = (label) => jm.sizes.find((r) => r.label === label);
    $("tvLadderNotes").innerHTML =
      '<ul style="margin:0;padding-left:16px;font-size:12.3px;color:var(--ink-2);line-height:1.75">' +
      "<li><b>43 inch = volume engine.</b> " + s("43 inch").products + " SKUs, ratings " + s("43 inch").ratings +
        ", comments " + s("43 inch").comments + " — the strongest shelf and interaction signal of all sizes.</li>" +
      "<li><b>55 inch = upgrade priority.</b> ratings " + s("55 inch").ratings + " / comments " + s("55 inch").comments +
        ", far above 50\" (" + s("50 inch").ratings + "/" + s("50 inch").comments + ") and 65\" (" + s("65 inch").ratings + "/" + s("65 inch").comments + ").</li>" +
      "<li><b>50 inch = price bridge</b> only if supply price stays clearly below 55\" (now ₦" + NP.fmt(s("50 inch").medianPrice) + " vs ₦" + NP.fmt(s("55 inch").medianPrice) + ").</li>" +
      "<li><b>32 inch = defence SKU.</b> " + s("32 inch").products + " SKUs, ratings " + s("32 inch").ratings + " — lowest of all, keep for offline entry price only.</li>" +
      "</ul>" +
      '<div class="src-line">Source: Jumia Products (deduplicated) · report: Jumia 分析报告 2.2</div>';

    const h = (label) => jm.hps.find((r) => r.label === label);
    $("acLadderNotes").innerHTML =
      '<ul style="margin:0;padding-left:16px;font-size:12.3px;color:var(--ink-2);line-height:1.75">' +
      "<li><b>1.5HP = validated sweet spot.</b> " + h("1.5HP").products + " SKUs, ratings " + h("1.5HP").ratings +
        ", comments " + h("1.5HP").comments + " (" + h("1.5HP").inverter + " inverter) — the only tier with real user validation.</li>" +
      "<li><b>2.0HP = supply without validation.</b> " + h("2.0HP").products + " SKUs at median ₦" + NP.fmt(h("2.0HP").medianPrice) +
        ", but only " + h("2.0HP").ratings + " ratings / " + h("2.0HP").comments + " comments → treat as small commercial bet, evidence insufficient.</li>" +
      "<li><b>1.0HP</b> stays the entry tier (" + h("1.0HP").products + " SKUs, ratings " + h("1.0HP").ratings + "); <b>3.0HP</b> is engineering/image only (" + h("3.0HP").products + " SKUs, 0 ratings).</li>" +
      "<li><b>Demand side:</b> low voltage &amp; generator (" + acThemes.low_voltage_generator + ") ties with cooling (" + acThemes.cooling_performance + ") as the top local AC theme.</li>" +
      "</ul>" +
      '<div class="src-line">Source: Jumia Products · YouTube Comments (local main sample) · report: Jumia 分析报告 3.1</div>';

    renderOppGrid();
  }

  function row(k, v) {
    return '<div class="cat-row"><div class="k">' + k + '</div><div class="v">' + v + "</div></div>";
  }

  function compact(n) {
    if (n === null || n === undefined) return "N/A";
    if (n >= 1e6) return "₦" + (n / 1e6).toFixed(2) + "M";
    if (n >= 1e3) return "₦" + Math.round(n / 1e3) + "k";
    return NP.naira(n);
  }

  function kpi(label, value, sub, accent) {
    return (
      '<div class="kpi' + (accent ? " accent" : "") + '">' +
      '<div class="kpi-label">' + label + "</div>" +
      '<div class="kpi-value">' + value + "</div>" +
      (sub ? '<div class="kpi-sub">' + sub + "</div>" : "") +
      "</div>"
    );
  }

  function renderOppGrid() {
    const st = NP.state.opp;
    const list = (NP.data.opportunities || []).filter(function (o) {
      if (st.cat !== "all" && o.category !== st.cat) return false;
      if (st.pri !== "all" && o.priority !== st.pri) return false;
      return true;
    });
    $("oppCountHint").textContent = list.length + " of " + (NP.data.opportunities || []).length + " opportunities";
    if (!list.length) {
      $("oppGrid").innerHTML = '<div class="empty"><div class="big">◌</div>No opportunity matches this filter.</div>';
      return;
    }
    $("oppGrid").innerHTML = list
      .map(function (o) {
        return (
          '<div class="opp-card" data-id="' + o.id + '">' +
            '<div class="top">' +
              '<span class="cat-tag">' + (o.category === "TV" ? "Television" : "Air Conditioner") + "</span>" +
              priorityBadge(o.priority) +
            "</div>" +
            "<h4>" + NP.esc(o.name) + "</h4>" +
            '<div class="zh">' + NP.esc(o.nameZh) + "</div>" +
            '<div class="desc">' + NP.esc(o.background.length > 118 ? o.background.slice(0, 118) + "…" : o.background) + "</div>" +
            '<div class="foot"><span>' + (o.evidence || []).length + " evidence items</span><span>View detail →</span></div>" +
          "</div>"
        );
      })
      .join("");
    $("oppGrid").querySelectorAll(".opp-card").forEach(function (c) {
      c.addEventListener("click", function () {
        openOpp(c.getAttribute("data-id"));
      });
    });
  }

  /* =======================================================================
     MODULE 2 — User Voice
     ======================================================================= */
  function tierRows() {
    return NP.state.voice.tier === "local" ? NP.data.local || [] : NP.referenceRows();
  }

  function renderVoice() {
    const yt = NP.data.ytSummary;
    const st = NP.state.voice;
    const refMode = st.tier === "reference";

    $("voiceBanner").innerHTML = refMode
      ? '<div class="banner"><b>Global reference sample</b> — 15,197 comments from other markets (299 videos sampled, 243 with captured comments). Shown for comparison only; it is <b>never</b> mixed into Nigeria local statistics.</div>'
      : '<div class="banner" style="background:var(--teal-soft);border-color:#cfeae5;color:#0b6b60"><b>Nigeria main sample</b> — 2,194 comments / replies from 68 videos, the only basis for local demand conclusions.</div>';

    const rows = tierRows();
    const tv = rows.filter((c) => c.category === "TV").length;
    const ac = rows.filter((c) => c.category === "Air conditioner").length;
    const brands = NP.uniq(rows.map((c) => c.brand)).filter((b) => b !== "unknown");
    const vids = NP.uniq(rows.map((c) => c.videoId)).length;

    $("voiceKpi").innerHTML = [
      kpi("Total comments", NP.fmt(yt.totals.comments), "all tiers · 311 videos"),
      kpi("Local valid comments", NP.fmt(yt.totals.local), "Nigeria main sample", true),
      kpi("TV comments", NP.fmt(tv), refMode ? "reference sample" : "main sample"),
      kpi("AC comments", NP.fmt(ac), refMode ? "reference sample" : "main sample"),
      kpi("Brands involved", String(brands.length), brands.join(" · ")),
      kpi("Videos involved", NP.fmt(vids), "with captured comments · " + (refMode ? "reference" : "local")),
    ].join("");

    /* theme chart */
    const cat = st.themeCat;
    $("themeChartHint").textContent = refMode ? "Global reference sample" : "Nigeria main sample · original theme tags";
    $("themeNote").innerHTML =
      "<span><b>Reading note.</b> Counts use the original “命中主题” labels (one comment can carry several themes), so they sum above the comment total. " +
      "Comments without labels get keyword-rule tags for search only and are excluded from this ranking" +
      (refMode ? ". Reference counts are computed with the same rule." : ".") + "</span>";

    updateVoiceCharts();

    renderQuotes();
    buildVoiceSelects();
    renderCommentTable();
  }

  function updateVoiceCharts() {
    const yt = NP.data.ytSummary;
    const st = NP.state.voice;
    const cat = st.themeCat;
    const refMode = st.tier === "reference";

    const src = refMode ? yt.themes[cat].globalOfficial : yt.themes[cat].official;
    const total = cat === "TV"
      ? (refMode ? yt.reference.TV : yt.local.TV)
      : (refMode ? yt.reference.AC : yt.local.AC);
    const list = yt.themeOrder[cat]
      .map((k) => ({
        key: k,
        label: NP.themeMeta(k).en,
        zh: NP.themeMeta(k).zh,
        value: src[k] || 0,
        share: NP.pct(src[k] || 0, total),
      }))
      .filter((r) => r.value > 0)
      .sort((a, b) => b.value - a.value);
    const highlight = st.need !== "all" ? st.need : st.pain !== "all" ? st.pain : null;
    NP.charts.themeRanking("themeChart", list, highlight);

    /* 情感与品牌分布跟随当前筛选（不含情感筛选本身），保证三档始终可比 */
    const filtered = NP.filters.comments(true);
    const sen = { pos: 0, neu: 0, neg: 0 };
    const brandCnt = {};
    filtered.forEach(function (c) {
      sen[c.sentiment] = (sen[c.sentiment] || 0) + 1;
      brandCnt[c.brand] = (brandCnt[c.brand] || 0) + 1;
    });
    NP.charts.donut("sentChart", [
      { name: "Positive", value: sen.pos, color: NP.COLORS.green },
      { name: "Neutral", value: sen.neu, color: NP.COLORS.gray },
      { name: "Negative", value: sen.neg, color: NP.COLORS.red },
    ], "comments in view");

    const bKeys = Object.keys(brandCnt).sort((a, b) => brandCnt[b] - brandCnt[a]);
    NP.charts.bar("brandChart", bKeys, bKeys.map((b) => brandCnt[b]), { color: NP.COLORS.navy2 });
  }

  function renderQuotes() {
    const local = NP.data.local || [];
    const picks = [
      { cat: "TV", theme: "warranty_trust" },
      { cat: "TV", theme: "smart_features" },
      { cat: "TV", theme: "price_value" },
      { cat: "Air conditioner", theme: "low_voltage_generator" },
      { cat: "Air conditioner", theme: "cooling_performance" },
      { cat: "Air conditioner", theme: "commercial_use" },
    ];
    const used = {};
    const html = picks
      .map(function (p) {
        const cand = local
          .filter((c) => c.category === p.cat && c.themes.indexOf(p.theme) !== -1 &&
            c.text.length > 70 && c.text.length < 420 && c.zh && !used[c.id])
          .sort((a, b) => b.likes - a.likes)[0];
        if (!cand) return "";
        used[cand.id] = 1;
        const m = NP.themeMeta(p.theme);
        return (
          '<div class="quote">' +
            '<div class="q-en">' + NP.esc(cand.text) + "</div>" +
            '<div class="q-zh">' + NP.esc(cand.zh) + "</div>" +
            '<div class="q-meta">' +
              '<span class="chip ' + (m.type === "pain" ? "pain" : "need") + '">' + NP.esc(m.en) + "</span>" +
              '<span class="brand">' + NP.esc(cand.brand) + "</span>" +
              "<span>· " + (cand.category === "TV" ? "TV" : "AC") + "</span>" +
              "<span>· " + cand.likes + " likes</span>" +
              '<a class="vid-link" href="' + NP.esc(cand.videoUrl) + '" target="_blank" rel="noopener">Watch ↗</a>' +
            "</div>" +
          "</div>"
        );
      })
      .join("");
    $("quoteGrid").innerHTML = html || '<div class="empty">No quotes available.</div>';
  }

  /* 把 "1.5HP inverter" / "1.5HP split" 归一成 "1.5HP"，过滤时按前缀匹配 */
  function normalizeSpecs(pool) {
    const map = {};
    pool.forEach(function (sp) {
      const m = String(sp).match(/^(\d(?:\.\d)?)\s*HP/i);
      if (m) {
        const v = m[1] + "HP";
        map[v] = { value: v, label: v + " (all variants)" };
      } else if (/inch/i.test(sp)) {
        map[sp] = { value: sp, label: sp };
      } else {
        map[sp] = { value: sp, label: sp.charAt(0).toUpperCase() + sp.slice(1) };
      }
    });
    return Object.keys(map)
      .sort(function (a, b) {
        const na = parseFloat(a), nb = parseFloat(b);
        if (!isNaN(na) && !isNaN(nb)) return na - nb;
        return a.localeCompare(b);
      })
      .map((k) => map[k]);
  }

  function buildVoiceSelects() {
    const st = NP.state.voice;
    const rows = tierRows();
    const cats = NP.uniq(rows.map((c) => c.category));
    NP.filters.fillSelect($("fCat"), cats.map((c) => ({ value: c, label: c === "TV" ? "TV" : "Air conditioner" })),
      st.cat, "All categories");
    const brands = NP.uniq(rows.map((c) => c.brand)).sort();
    if (st.brand !== "all" && brands.indexOf(st.brand) === -1) st.brand = "all";
    NP.filters.fillSelect($("fBrand"), brands, st.brand, "All brands");

    const specPool = rows
      .filter((c) => st.cat === "all" || c.category === st.cat)
      .map((c) => c.spec)
      .filter((s) => s && s !== "unknown");
    const specOpts = normalizeSpecs(specPool);
    if (st.spec !== "all" && !specOpts.some((o) => o.value === st.spec)) st.spec = "all";
    NP.filters.fillSelect($("fSpec"), specOpts, st.spec, "All specs");

    const meta = NP.data.ytSummary.themeMeta;
    const order = NP.data.ytSummary.themeOrder;
    const themeKeys = [];
    (st.cat === "all" ? ["TV", "Air conditioner"] : [st.cat]).forEach(function (c) {
      order[c].forEach(function (k) {
        if (themeKeys.indexOf(k) === -1) themeKeys.push(k);
      });
    });
    const needs = themeKeys.filter((k) => meta[k].type !== "pain");
    const pains = themeKeys.filter((k) => meta[k].type === "pain");
    NP.filters.fillSelect($("fNeed"), needs.map((k) => ({ value: k, label: meta[k].en + " · " + meta[k].zh })),
      st.need, "All user needs");
    NP.filters.fillSelect($("fPain"), pains.map((k) => ({ value: k, label: meta[k].en + " · " + meta[k].zh })),
      st.pain, "All pain points");
    NP.filters.fillSelect($("fSent"), [
      { value: "pos", label: "Positive" },
      { value: "neg", label: "Negative" },
      { value: "neu", label: "Neutral" },
    ], st.sent, "All sentiments");
    $("fSort").value = st.sort;
  }

  function renderCommentTable() {
    const st = NP.state.voice;
    const rows = NP.filters.comments();
    const pages = Math.max(1, Math.ceil(rows.length / PER_CMT));
    if (st.page > pages) st.page = pages;
    const slice = rows.slice((st.page - 1) * PER_CMT, st.page * PER_CMT);

    $("cmtHint").textContent = NP.fmt(rows.length) + " comments match · " +
      (st.tier === "local" ? "Nigeria main sample" : "global reference sample");

    if (!slice.length) {
      $("cmtBody").innerHTML = '<tr><td colspan="8"><div class="empty"><div class="big">◌</div>' +
        "No comment matches the current filters. Try clearing the keyword or switching category.</div></td></tr>";
    } else {
      $("cmtBody").innerHTML = slice
        .map(function (c) {
          const zh = c.zh
            ? '<div class="cmt-zh">' + NP.esc(c.zh) + "</div>"
            : '<div class="cmt-zh none">— ' + (st.tier === "local" ? "no translation" : "reference sample not translated") + "</div>";
          return (
            "<tr>" +
              "<td>" + (c.category === "TV" ? "TV" : "AC") + "</td>" +
              "<td>" + NP.esc(c.brand === "unknown" ? "N/A" : c.brand) + "</td>" +
              "<td>" + NP.esc(c.spec === "unknown" ? "N/A" : c.spec) + "</td>" +
              '<td class="txt"><div class="cmt-en">' + NP.esc(c.text) + "</div>" + zh + "</td>" +
              "<td>" + sentCell(c.sentiment) + "</td>" +
              "<td>" + themeChips(c) + "</td>" +
              '<td class="num likes-cell">' + NP.fmt(c.likes) + "</td>" +
              '<td><a class="vid-link" href="' + NP.esc(c.videoUrl) + '" target="_blank" rel="noopener" title="' +
                NP.esc(c.videoTitle) + '">' + NP.esc((c.videoTitle || "YouTube").slice(0, 34)) +
                ((c.videoTitle || "").length > 34 ? "…" : "") + " ↗</a></td>" +
            "</tr>"
          );
        })
        .join("");
    }
    pager($("cmtPager"), rows.length, st.page, PER_CMT, function (p) {
      st.page = p;
      renderCommentTable();
    });
  }

  /* =======================================================================
     MODULE 3 — Competitor Shelf
     ======================================================================= */
  function renderShelf() {
    const jm = NP.data.jmSummary;
    const st = NP.state.shelf;
    const t = jm.totals;

    $("shelfKpi").innerHTML = [
      kpi("Products", NP.fmt(t.products), "366 raw → 197 selected → 168 deduped"),
      kpi("Brands", String(t.brands), "Hisense · Haier / Thermocool"),
      kpi("TV products", NP.fmt(t.tv), "median " + NP.naira(jm.tv.medianPrice)),
      kpi("AC products", NP.fmt(t.ac), "median " + NP.naira(jm.ac.medianPrice)),
      kpi("Price range", compact(jm.all.minPrice) + " – " + compact(jm.all.maxPrice),
        "median " + NP.naira(jm.all.medianPrice) + " · " + t.productsAnalysed + " analysed"),
      kpi("Avg rating", (jm.all.avgRating || 0).toFixed(2), NP.fmt(jm.all.ratings) + " verified ratings"),
    ].join("");

    /* brand table */
    const brandRows = jm.brands || [];
    $("brandTable").innerHTML =
      "<thead><tr><th>Brand</th><th class='num'>Products</th><th class='num'>TV</th><th class='num'>AC</th>" +
      "<th class='num'>Median price</th><th>Price range</th><th class='num'>Avg rating</th><th class='num'>Ratings</th>" +
      "<th class='num'>Comments</th><th>Spec coverage</th></tr></thead><tbody>" +
      brandRows
        .map(function (b) {
          const cov = [];
          if (b.sizes.length)
            cov.push(b.sizes.length + " sizes · " + b.sizes[0] + "–" + b.sizes[b.sizes.length - 1] + " inch");
          if (b.hps.length)
            cov.push(b.hps.length + " capacities · " + b.hps[0].toFixed(1) + "–" + b.hps[b.hps.length - 1].toFixed(1) + "HP");
          return (
            "<tr><td><b>" + NP.esc(b.label) + "</b></td>" +
            '<td class="num">' + b.products + "</td>" +
            '<td class="num">' + b.tv + "</td>" +
            '<td class="num">' + b.ac + "</td>" +
            '<td class="num">' + NP.naira(b.medianPrice) + "</td>" +
            "<td>" + NP.naira(b.minPrice) + " – " + NP.naira(b.maxPrice) + "</td>" +
            '<td class="num">' + (b.avgRating || "N/A") + "</td>" +
            '<td class="num">' + NP.fmt(b.ratings) + "</td>" +
            '<td class="num">' + NP.fmt(b.comments) + "</td>" +
            "<td style='font-size:11.5px'>" + (cov.join(" · ") || "N/A") + "</td></tr>"
          );
        })
        .join("") + "</tbody>";

    NP.charts.priceBars("brandPriceChart", brandRows);

    const rd = jm.ratingDist || {};
    NP.charts.bar("ratingChart", ["5★", "4★", "3★", "2★", "1★"],
      ["5", "4", "3", "2", "1"].map((k) => rd[k] || 0), { color: NP.COLORS.teal });

    /* spec tables */
    const specHead = "<thead><tr><th>Spec</th><th class='num'>Products</th><th class='num'>Median price</th>" +
      "<th class='num'>Ratings</th><th class='num'>Comments</th><th>Representative model</th></tr></thead><tbody>";
    $("sizeTable").innerHTML = specHead +
      jm.sizes
        .map(function (r) {
          return (
            "<tr><td><b>" + r.label + "</b></td>" +
            '<td class="num">' + r.products + "</td>" +
            '<td class="num">' + NP.naira(r.medianPrice) + "</td>" +
            '<td class="num">' + NP.fmt(r.ratings) + "</td>" +
            '<td class="num">' + NP.fmt(r.comments) + "</td>" +
            '<td style="font-size:11.5px">' + NP.esc(r.topModel) + "</td></tr>"
          );
        })
        .join("") + "</tbody>";

    $("hpTable").innerHTML = "<thead><tr><th>Spec</th><th class='num'>Products</th><th class='num'>Inverter</th>" +
      "<th class='num'>Median price</th><th class='num'>Ratings</th><th class='num'>Comments</th><th>Representative model</th></tr></thead><tbody>" +
      jm.hps
        .map(function (r) {
          return (
            "<tr><td><b>" + r.label + "</b></td>" +
            '<td class="num">' + r.products + "</td>" +
            '<td class="num">' + r.inverter + "</td>" +
            '<td class="num">' + NP.naira(r.medianPrice) + "</td>" +
            '<td class="num">' + NP.fmt(r.ratings) + "</td>" +
            '<td class="num">' + NP.fmt(r.comments) + "</td>" +
            '<td style="font-size:11.5px">' + NP.esc(r.topModel) + "</td></tr>"
          );
        })
        .join("") + "</tbody>";

    NP.charts.ladder("sizeChart", jm.sizes, { barColor: NP.COLORS.teal });
    NP.charts.ladder("hpChart", jm.hps, { barColor: NP.COLORS.navy2 });

    $("specNote").innerHTML =
      "<span><b>Metric definitions.</b> Products = deduplicated listings in the Products sheet. Ratings = Jumia verified rating count (sales proxy, not official sales volume). " +
      "Comments = text reviews shown on the product page — a different metric from ratings. " +
      "Aggregates exclude " + t.excluded + " listings without a usable title or pure installation kits (" + t.productsAnalysed + " analysed). " +
      "Report basis: 43\" 24 SKUs / 384 ratings / 123 comments; 1.5P 23 / 870 / 254; 2.0P 18 / 4 / 2.</span>";

    buildShelfSelects();
    renderProducts();
    renderReviews();
  }

  function buildShelfSelects() {
    const st = NP.state.shelf;
    const prods = NP.data.products || [];
    NP.filters.fillSelect($("pCat"), [
      { value: "TV", label: "Television" },
      { value: "Air conditioner", label: "Air conditioner" },
    ], st.cat, "All categories");
    NP.filters.fillSelect($("pBrand"), [
      { value: "Hisense", label: "Hisense" },
      { value: "Haier", label: "Haier / Haier Thermocool" },
    ], st.brand, "All brands");

    const specs = [];
    (st.cat === "TV" || st.cat === "all" ? [32, 40, 43, 50, 55, 58, 65] : []).forEach(function (s) {
      if (prods.some((p) => p.category === "TV" && p.size === s)) specs.push({ value: s + " inch", label: s + " inch" });
    });
    (st.cat === "Air conditioner" || st.cat === "all" ? [1, 1.5, 2, 3] : []).forEach(function (h) {
      if (prods.some((p) => p.category === "Air conditioner" && p.hp === h))
        specs.push({ value: h.toFixed(1) + "HP", label: h.toFixed(1) + "HP" });
    });
    NP.filters.fillSelect($("pSpec"), specs, st.spec, "All specs");
    $("pSort").value = st.sort;

    NP.filters.fillSelect($("rCat"), [
      { value: "TV", label: "Television" },
      { value: "Air conditioner", label: "Air conditioner" },
    ], st.rCat, "All categories");
    NP.filters.fillSelect($("rBrand"), [
      { value: "Hisense", label: "Hisense" },
      { value: "Haier", label: "Haier / Haier Thermocool" },
    ], st.rBrand, "All brands");
    NP.filters.fillSelect($("rRating"), [5, 4, 3, 2, 1].map((r) => ({ value: String(r), label: r + " star" })),
      st.rRating, "All ratings");
  }

  function renderProducts() {
    const st = NP.state.shelf;
    const rows = NP.filters.products();
    const pages = Math.max(1, Math.ceil(rows.length / PER_PROD));
    if (st.page > pages) st.page = pages;
    const slice = rows.slice((st.page - 1) * PER_PROD, st.page * PER_PROD);
    $("prodHint").textContent = NP.fmt(rows.length) + " products · click a card to open Jumia";

    if (!slice.length) {
      $("prodGrid").innerHTML = '<div class="empty" style="grid-column:1/-1"><div class="big">◌</div>No product matches the current filters.</div>';
      pager($("prodPager"), 0, 1, PER_PROD, function () {});
      return;
    }

    $("prodGrid").innerHTML = slice
      .map(function (p, i) {
        const specBits = [];
        if (p.size) specBits.push(p.size + " inch");
        if (p.hp) specBits.push(p.hp.toFixed(1) + "HP");
        if (p.inverter) specBits.push("Inverter");
        if (p.resolution) specBits.push(p.resolution);
        if (p.smart) specBits.push("Smart TV");
        const qBadge = p.quality === "accessory" ? '<span class="badge medium" style="position:absolute;top:8px;right:8px">Kit</span>'
          : p.quality === "placeholder" ? '<span class="badge low" style="position:absolute;top:8px;right:8px">Incomplete</span>' : "";
        return (
          '<div class="prod" data-url="' + NP.esc(p.url) + '">' +
            '<div class="prod-img">' +
              (p.discount ? '<span class="prod-disc">-' + p.discount + "%</span>" : "") +
              qBadge +
              '<img src="' + NP.esc(p.image) + '" alt="' + NP.esc(p.name) + '" loading="lazy" ' +
                "onerror=\"this.style.display='none';this.parentNode.querySelector('.ph').style.display='grid'\"/>" +
              '<div class="ph" style="display:none">Image unavailable</div>' +
            "</div>" +
            '<div class="prod-body">' +
              '<div class="prod-brand">' + NP.esc(p.displayBrand || p.brand) + "</div>" +
              '<div class="prod-name">' + NP.esc(p.name) + "</div>" +
              '<div class="prod-spec">' + (specBits.join(" · ") || "Spec N/A") + (p.model ? " · " + NP.esc(p.model) : "") + "</div>" +
              '<div class="prod-price"><span class="now">' + NP.naira(p.price) + "</span>" +
                (p.oldPrice ? '<span class="was">' + NP.naira(p.oldPrice) + "</span>" : "") + "</div>" +
              '<div class="prod-foot">' +
                "<span><span class='stars'>" + stars(p.rating) + "</span> " + (p.rating || "N/A") +
                  " · " + NP.fmt(p.ratings) + " ratings</span>" +
                '<a class="prod-link" href="' + NP.esc(p.url) + '" target="_blank" rel="noopener">Jumia ↗</a>' +
              "</div>" +
            "</div>" +
          "</div>"
        );
      })
      .join("");

    $("prodGrid").querySelectorAll(".prod").forEach(function (card) {
      card.addEventListener("click", function (e) {
        if (e.target.closest("a")) return;
        window.open(card.getAttribute("data-url"), "_blank", "noopener");
      });
    });

    pager($("prodPager"), rows.length, st.page, PER_PROD, function (p) {
      st.page = p;
      renderProducts();
    });
  }

  function renderReviews() {
    const st = NP.state.shelf;
    const rows = NP.filters.reviews().sort((a, b) => String(b.date).localeCompare(String(a.date)));
    const pages = Math.max(1, Math.ceil(rows.length / PER_REV));
    if (st.rPage > pages) st.rPage = pages;
    const slice = rows.slice((st.rPage - 1) * PER_REV, st.rPage * PER_REV);
    const jm = NP.data.jmSummary;
    $("revHint").textContent = NP.fmt(rows.length) + " unique reviews of " + NP.fmt(jm.totals.reviewsRaw) +
      " collected (" + (jm.totals.reviewsRaw - jm.totals.reviews) + " duplicate scrape rows removed)";

    $("revList").innerHTML = slice.length
      ? slice
          .map(function (r) {
            return (
              '<div class="rev">' +
                '<div class="rev-top">' +
                  '<span class="stars">' + stars(r.rating) + "</span>" +
                  '<span class="rt">' + NP.esc(r.title || "(no title)") + "</span>" +
                  (r.verified ? '<span class="badge soft">Verified</span>' : "") +
                  '<span class="rd">' + NP.esc(r.date || "N/A") + "</span>" +
                "</div>" +
                '<div class="rev-txt">' + NP.esc(r.text || "—") + "</div>" +
                '<div class="rev-prod">' + NP.esc(r.brand) + " · " + NP.esc(r.product) + " · " +
                  '<a class="vid-link" href="' + NP.esc(r.url) + '" target="_blank" rel="noopener">product page ↗</a></div>' +
              "</div>"
            );
          })
          .join("")
      : '<div class="empty"><div class="big">◌</div>No review matches the current filters.</div>';

    pager($("revPager"), rows.length, st.rPage, PER_REV, function (p) {
      st.rPage = p;
      renderReviews();
    });
  }

  /* =======================================================================
     Global search
     ======================================================================= */
  const searchInput = $("globalSearch");
  const searchPanel = $("searchPanel");

  function closePanel() {
    searchPanel.classList.remove("open");
  }

  function renderSearch(raw) {
    const q = raw.trim();
    if (q.length < 2) {
      closePanel();
      return;
    }
    const res = NP.filters.searchAll(q);
    const p = res.parsed;
    let html = "";

    if (res.unsupportedOnly) {
      html =
        '<div class="sp-empty"><b>No data for “' + NP.esc(p.unsupported) + '”.</b><br/>' +
        "NovaPulse V1.0 covers Television and Air Conditioner only — Powerbank appears in collection keywords but has no valid product data, and refrigerators are not collected at all.</div>";
      searchPanel.innerHTML = html;
      searchPanel.classList.add("open");
      return;
    }

    const chips = [];
    if (p.cat) chips.push(p.cat === "TV" ? "Television" : "Air Conditioner");
    if (p.brand) chips.push(p.brand);
    if (p.size) chips.push(p.size + " inch");
    if (p.hp) chips.push(p.hp.toFixed(1) + "HP");
    p.themes.forEach((t) => chips.push(NP.themeLabel(t)));

    html += '<div class="sp-head"><span>Interpreted as</span><span class="count">' +
      (chips.length ? chips.join(" · ") : "free keyword") + "</span></div>";

    if (res.opportunities.length) {
      html += '<div class="sp-group"><div class="sp-head"><span>Opportunities</span><span class="count">' +
        res.opportunities.length + "</span></div>" +
        res.opportunities.slice(0, 3).map(function (o) {
          return '<div class="sp-item" data-opp="' + o.id + '"><div><div class="t">' + NP.esc(o.name) +
            "</div><div class=\"s\">" + o.priority + " · " + NP.esc(o.nameZh) + "</div></div></div>";
        }).join("") + "</div>";
    }

    if (res.productCount) {
      html += '<div class="sp-group"><div class="sp-head"><span>Products</span><span class="count">' +
        res.productCount + "</span></div>" +
        res.products.map(function (pr) {
          return '<div class="sp-item" data-prod="1"><div><div class="t">' + NP.esc(pr.name.slice(0, 78)) +
            "</div><div class=\"s\">" + NP.esc(pr.displayBrand) + " · " + NP.naira(pr.price) + " · " +
            NP.fmt(pr.ratings) + " ratings</div></div></div>";
        }).join("") + "</div>";
    }

    if (res.commentCount) {
      html += '<div class="sp-group"><div class="sp-head"><span>Comments (local sample)</span><span class="count">' +
        NP.fmt(res.commentCount) + "</span></div>" +
        res.comments.map(function (c) {
          return '<div class="sp-item" data-cmt="1"><div><div class="t">' + NP.esc(c.text.slice(0, 90)) +
            "</div><div class=\"s\">" + NP.esc(c.brand) + " · " + (c.category === "TV" ? "TV" : "AC") +
            " · " + c.likes + " likes</div></div></div>";
        }).join("") + "</div>";
    }

    if (!res.opportunities.length && !res.productCount && !res.commentCount) {
      html += '<div class="sp-empty">No match in the collected data. Try “TV 43 inch”, “AC low voltage”, “2.0HP commercial”, “TV Smart Features”.</div>';
    }

    html += '<div class="sp-all" data-all="1">Show all ' +
      (res.commentCount ? NP.fmt(res.commentCount) + " comments" : "results") + " →</div>";
    searchPanel.innerHTML = html;
    searchPanel.classList.add("open");

    searchPanel.querySelectorAll("[data-opp]").forEach(function (el) {
      el.addEventListener("click", function () {
        closePanel();
        openOpp(el.getAttribute("data-opp"));
      });
    });
    searchPanel.querySelectorAll("[data-prod]").forEach(function (el) {
      el.addEventListener("click", function () {
        NP.filters.applyToShelf(res.parsed);
        closePanel();
        setView("shelf");
        renderShelf();
      });
    });
    searchPanel.querySelectorAll("[data-cmt]").forEach(function (el) {
      el.addEventListener("click", function () {
        NP.filters.applyToVoice(res.parsed);
        closePanel();
        setView("voice");
        renderVoice();
      });
    });
    const all = searchPanel.querySelector("[data-all]");
    if (all)
      all.addEventListener("click", function () {
        NP.filters.applyToVoice(res.parsed);
        closePanel();
        setView("voice");
        renderVoice();
      });
  }

  /* =======================================================================
     Events
     ======================================================================= */
  function bindEvents() {
    document.querySelectorAll(".nav-item").forEach(function (n) {
      n.addEventListener("click", function (e) {
        e.preventDefault();
        setView(n.getAttribute("data-view"));
      });
    });
    window.addEventListener("hashchange", function () {
      setView((location.hash || "#radar").replace("#", ""), true);
    });

    $("drawerClose").addEventListener("click", closeDrawer);
    $("drawerMask").addEventListener("click", closeDrawer);
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        closeDrawer();
        closePanel();
      }
      if (e.key === "/" && document.activeElement !== searchInput) {
        e.preventDefault();
        searchInput.focus();
      }
    });

    /* search */
    searchInput.addEventListener("input", NP.debounce(function () {
      renderSearch(searchInput.value);
    }, 160));
    searchInput.addEventListener("focus", function () {
      if (searchInput.value.trim().length >= 2) renderSearch(searchInput.value);
    });
    searchInput.addEventListener("keydown", function (e) {
      if (e.key === "Enter") {
        const q = searchInput.value.trim();
        if (q.length < 2) return;
        const res = NP.filters.searchAll(q);
        if (res.unsupportedOnly) {
          renderSearch(q);
          return;
        }
        if (res.parsed.size || res.parsed.hp) {
          NP.filters.applyToShelf(res.parsed);
          NP.filters.applyToVoice(res.parsed);
          closePanel();
          setView("shelf");
          renderShelf();
        } else {
          NP.filters.applyToVoice(res.parsed);
          closePanel();
          setView("voice");
          renderVoice();
        }
      }
    });
    document.addEventListener("click", function (e) {
      if (!e.target.closest(".search-wrap")) closePanel();
    });

    /* radar opportunity filters */
    $("oppCatSeg").querySelectorAll("button").forEach(function (b) {
      b.addEventListener("click", function () {
        $("oppCatSeg").querySelectorAll("button").forEach((x) => x.classList.remove("on"));
        b.classList.add("on");
        NP.state.opp.cat = b.getAttribute("data-cat");
        renderOppGrid();
      });
    });
    $("oppPriSeg").querySelectorAll("button").forEach(function (b) {
      b.addEventListener("click", function () {
        $("oppPriSeg").querySelectorAll("button").forEach((x) => x.classList.remove("on"));
        b.classList.add("on");
        NP.state.opp.pri = b.getAttribute("data-pri");
        renderOppGrid();
      });
    });

    /* voice */
    $("tierSeg").querySelectorAll("button").forEach(function (b) {
      b.addEventListener("click", async function () {
        const tier = b.getAttribute("data-tier");
        if (tier === NP.state.voice.tier) return;
        $("tierSeg").querySelectorAll("button").forEach((x) => x.classList.remove("on"));
        b.classList.add("on");
        NP.state.voice.tier = tier;
        Object.assign(NP.state.voice, {
          cat: "all", brand: "all", spec: "all", need: "all", pain: "all", sent: "all", kw: "", page: 1,
        });
        $("fKw").value = "";
        if (tier === "reference" && !NP.data.reference) {
          $("cmtBody").innerHTML = '<tr><td colspan="8"><div class="loading"><span class="spinner"></span>Loading 15,197 reference comments…</div></td></tr>';
          try {
            await NP.loadReference();
          } catch (err) {
            $("cmtBody").innerHTML = '<tr><td colspan="8"><div class="empty">Failed to load reference sample: ' + NP.esc(err.message) + "</div></td></tr>";
            return;
          }
        }
        renderVoice();
      });
    });
    $("themeCatSeg").querySelectorAll("button").forEach(function (b) {
      b.addEventListener("click", function () {
        $("themeCatSeg").querySelectorAll("button").forEach((x) => x.classList.remove("on"));
        b.classList.add("on");
        NP.state.voice.themeCat = b.getAttribute("data-cat");
        renderVoice();
      });
    });

    const v = NP.state.voice;
    $("fCat").addEventListener("change", function (e) {
      v.cat = e.target.value; v.spec = "all"; v.page = 1;
      if (v.cat !== "all") {
        v.themeCat = v.cat;
        $("themeCatSeg").querySelectorAll("button").forEach(function (x) {
          x.classList.toggle("on", x.getAttribute("data-cat") === v.themeCat);
        });
      }
      buildVoiceSelects(); renderCommentTable(); updateVoiceCharts();
    });
    const applyCmt = function () { renderCommentTable(); updateVoiceCharts(); };
    $("fBrand").addEventListener("change", function (e) { v.brand = e.target.value; v.page = 1; applyCmt(); });
    $("fSpec").addEventListener("change", function (e) { v.spec = e.target.value; v.page = 1; applyCmt(); });
    $("fNeed").addEventListener("change", function (e) { v.need = e.target.value; v.page = 1; applyCmt(); });
    $("fPain").addEventListener("change", function (e) { v.pain = e.target.value; v.page = 1; applyCmt(); });
    $("fSent").addEventListener("change", function (e) { v.sent = e.target.value; v.page = 1; applyCmt(); });
    $("fSort").addEventListener("change", function (e) { v.sort = e.target.value; v.page = 1; renderCommentTable(); });
    $("fKw").addEventListener("input", NP.debounce(function (e) { v.kw = e.target.value; v.page = 1; applyCmt(); }, 200));
    $("fReset").addEventListener("click", function () {
      Object.assign(v, { cat: "all", brand: "all", spec: "all", need: "all", pain: "all", sent: "all", kw: "", sort: "likes", page: 1 });
      $("fKw").value = "";
      buildVoiceSelects();
      renderCommentTable();
      updateVoiceCharts();
    });

    /* shelf */
    const s = NP.state.shelf;
    $("pCat").addEventListener("change", function (e) {
      s.cat = e.target.value; s.spec = "all"; s.page = 1;
      buildShelfSelects(); renderProducts();
    });
    $("pBrand").addEventListener("change", function (e) { s.brand = e.target.value; s.page = 1; renderProducts(); });
    $("pSpec").addEventListener("change", function (e) { s.spec = e.target.value; s.page = 1; renderProducts(); });
    $("pSort").addEventListener("change", function (e) { s.sort = e.target.value; s.page = 1; renderProducts(); });
    $("pKw").addEventListener("input", NP.debounce(function (e) { s.kw = e.target.value; s.page = 1; renderProducts(); }, 200));
    $("pReset").addEventListener("click", function () {
      Object.assign(s, { cat: "all", brand: "all", spec: "all", kw: "", sort: "ratings", page: 1 });
      $("pKw").value = "";
      buildShelfSelects();
      renderProducts();
    });

    $("rCat").addEventListener("change", function (e) { s.rCat = e.target.value; s.rPage = 1; renderReviews(); });
    $("rBrand").addEventListener("change", function (e) { s.rBrand = e.target.value; s.rPage = 1; renderReviews(); });
    $("rRating").addEventListener("change", function (e) { s.rRating = e.target.value; s.rPage = 1; renderReviews(); });
    $("rKw").addEventListener("input", NP.debounce(function (e) { s.rKw = e.target.value; s.rPage = 1; renderReviews(); }, 200));
    $("rReset").addEventListener("click", function () {
      Object.assign(s, { rCat: "all", rBrand: "all", rRating: "all", rKw: "", rPage: 1 });
      $("rKw").value = "";
      buildShelfSelects();
      renderReviews();
    });
  }

  /* =======================================================================
     Boot
     ======================================================================= */
  function fatal(err) {
    document.querySelector(".content").innerHTML =
      '<div class="card pad" style="max-width:720px;margin:40px auto">' +
        '<h2 style="margin:0 0 8px;color:#0b2545">Data could not be loaded</h2>' +
        '<p style="color:#6b7c93;font-size:13px;line-height:1.7">' +
        "NovaPulse loads JSON files with <code>fetch()</code>, which browsers block on <code>file://</code>. " +
        "Start a local server in the project folder:</p>" +
        '<pre style="background:#f4f6fa;border:1px solid #e4e9f0;border-radius:8px;padding:12px;font-size:12.5px;overflow:auto">cd novapulse\npython3 -m http.server 8080\n# open http://localhost:8080</pre>' +
        '<p style="color:#93a1b3;font-size:12px">Technical detail: ' + NP.esc(err && err.message ? err.message : String(err)) + "</p>" +
      "</div>";
  }

  async function init() {
    try {
      await NP.boot();
    } catch (err) {
      fatal(err);
      return;
    }
    bindEvents();
    const v = (location.hash || "#radar").replace("#", "");
    setView(VIEWS.indexOf(v) === -1 ? "radar" : v, true);
  }

  document.addEventListener("DOMContentLoaded", init);
})();
