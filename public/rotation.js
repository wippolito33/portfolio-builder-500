// Sector Rotation: tracks which S&P 500 sectors are gaining or losing ground
// against the index, using the 11 Select Sector SPDR ETFs and SPY.
// Monthly adjusted closes come from /api/history (saved copies, so this page
// costs almost nothing in data requests); today's prices from /api/quotes.

const ROT_SECTORS = [
  ["XLK", "Information Technology", "#2a78d6"],
  ["XLC", "Communication Services", "#eb6834"],
  ["XLY", "Consumer Discretionary", "#1baf7a"],
  ["XLF", "Financials", "#eda100"],
  ["XLV", "Health Care", "#e87ba4"],
  ["XLP", "Consumer Staples", "#008300"],
  ["XLE", "Energy", "#4a3aa7"],
  ["XLI", "Industrials", "#e34948"],
  ["XLB", "Materials", "#13a3c6"],
  ["XLU", "Utilities", "#9a6b00"],
  ["XLRE", "Real Estate", "#b45fb0"],
];
const TREND_MONTHS = 12;   // x-axis of the rotation map
const MOMENTUM_MONTHS = 3; // y-axis of the rotation map
const TAIL = 3;            // month-ends shown behind each dot
const HEAT_MONTHS = 12;

const rot = { endK: null, rsYears: 1, hidden: new Set(), quotes: {} };

function setStatus(kind, text) {
  $("dot").className = "dot " + (kind || "");
  $("statusText").textContent = text;
}

// Return from month a to month b, or null if either price is missing.
function periodRet(s, a, b) {
  if (!s || a < s.first) return null;
  const p0 = priceAt(s, a), p1 = priceAt(s, b);
  return p0 && p1 ? p1 / p0 - 1 : null;
}
// Sector return relative to SPY over the same window: (1+r)/(1+spy) - 1.
function relRet(sym, a, b) {
  const r = periodRet(DATA.series[sym], a, b), m = periodRet(DATA.series[BENCH], a, b);
  return r == null || m == null ? null : (1 + r) / (1 + m) - 1;
}
function quadrant(x, y) {
  if (x == null || y == null) return null;
  if (x >= 0 && y >= 0) return ["Leading", "lead"];
  if (x >= 0) return ["Weakening", "weak"];
  if (y < 0) return ["Lagging", "lag"];
  return ["Improving", "impr"];
}
const monthEndLabel = (k) => new Date(Date.UTC(Math.floor(k / 12), k % 12 + 1, 0)).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

function rows() {
  const e = rot.endK;
  return ROT_SECTORS.map(([sym, name, color]) => {
    const x = relRet(sym, e - TREND_MONTHS, e), y = relRet(sym, e - MOMENTUM_MONTHS, e);
    const tail = [];
    for (let i = TAIL; i >= 1; i--) {
      const k = e - i, tx = relRet(sym, k - TREND_MONTHS, k), ty = relRet(sym, k - MOMENTUM_MONTHS, k);
      if (tx != null && ty != null) tail.push({ x: tx * 100, y: ty * 100 });
    }
    const s = DATA.series[sym];
    const yStart = Math.floor(e / 12) * 12 - 1; // December close of last year
    return {
      sym, name, color, x, y, tail, quad: quadrant(x, y),
      mtd: periodRet(s, e - 1, e), m3: periodRet(s, e - 3, e), m6: periodRet(s, e - 6, e),
      m12: periodRet(s, e - 12, e), ytd: e % 12 === 0 ? periodRet(s, e - 1, e) : periodRet(s, yStart, e),
      rel3: y, quote: rot.quotes[sym],
    };
  });
}

function renderHero(list) {
  const ranked = list.filter((r) => r.rel3 != null).sort((a, b) => b.rel3 - a.rel3);
  const lead = list.filter((r) => r.quad && r.quad[1] === "lead").map((r) => r.name);
  const impr = list.filter((r) => r.quad && r.quad[1] === "impr").map((r) => r.name);
  const and = (a) => a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a.at(-1);
  $("headline").textContent = ranked.length ? `${ranked[0].name} is leading the last three months` : "Where the market is rotating";
  const bits = [];
  if (lead.length) bits.push(`Leading on both 12- and 3-month views: ${and(lead)}.`);
  if (impr.length) bits.push(`Catching up after a weak year: ${and(impr)}.`);
  $("heroSub").textContent = `As of the latest close, measured against the S&P 500 (SPY). ${bits.join(" ")}`;
  const li = (r) => `<li>${esc(r.name)} <span class="tick">${r.sym}</span><span class="v ${cls(r.rel3)}">${pct(r.rel3)}</span></li>`;
  $("topList").innerHTML = ranked.slice(0, 3).map(li).join("");
  $("bottomList").innerHTML = ranked.slice(-3).reverse().map(li).join("");
  $("leaders").hidden = false;
}

// Draws faint quadrant shading and labels behind the scatter.
const quadPlugin = {
  id: "quads",
  beforeDatasetsDraw(chart) {
    const { ctx, chartArea: a, scales: { x, y } } = chart;
    const x0 = Math.min(Math.max(x.getPixelForValue(0), a.left), a.right);
    const y0 = Math.min(Math.max(y.getPixelForValue(0), a.top), a.bottom);
    const fill = [["rgba(18,128,92,.06)", x0, a.top, a.right - x0, y0 - a.top, "Leading", "right", "top"],
      ["rgba(183,121,31,.07)", x0, y0, a.right - x0, a.bottom - y0, "Weakening", "right", "bottom"],
      ["rgba(194,54,43,.05)", a.left, y0, x0 - a.left, a.bottom - y0, "Lagging", "left", "bottom"],
      ["rgba(62,124,177,.07)", a.left, a.top, x0 - a.left, y0 - a.top, "Improving", "left", "top"]];
    ctx.save();
    for (const [c, l, t, w, h, label, ha, va] of fill) {
      ctx.fillStyle = c; ctx.fillRect(l, t, w, h);
      ctx.fillStyle = "#8A96A3"; ctx.font = "600 12px Instrument Sans, sans-serif";
      ctx.textAlign = ha; ctx.textBaseline = va;
      ctx.fillText(label.toUpperCase(), ha === "right" ? a.right - 8 : a.left + 8, va === "top" ? a.top + 8 : a.bottom - 8);
    }
    ctx.strokeStyle = "#B8C4CF"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x0, a.top); ctx.lineTo(x0, a.bottom); ctx.moveTo(a.left, y0); ctx.lineTo(a.right, y0); ctx.stroke();
    ctx.restore();
  },
  afterDatasetsDraw(chart) {
    const { ctx } = chart;
    ctx.save();
    ctx.font = "600 11px Instrument Sans, sans-serif"; ctx.textBaseline = "middle"; ctx.textAlign = "left";
    chart.data.datasets.forEach((ds, i) => {
      if (!ds.isHead) return;
      const pt = chart.getDatasetMeta(i).data[0];
      if (!pt) return;
      ctx.fillStyle = "#102A43"; ctx.fillText(ds.sym, pt.x + 9, pt.y);
    });
    ctx.restore();
  },
};

function renderMap(list) {
  const datasets = [];
  for (const r of list) {
    if (r.x == null || r.y == null) continue;
    const head = { x: r.x * 100, y: r.y * 100 };
    datasets.push({ label: r.name, sym: r.sym, data: [...r.tail, head], showLine: true, borderColor: r.color + "88", backgroundColor: r.color + "88", borderWidth: 1.5, pointRadius: [...r.tail.map(() => 2.5), 0], tension: 0.3 });
    datasets.push({ label: r.name, sym: r.sym, isHead: true, data: [head], backgroundColor: r.color, borderColor: "#FFFFFF", borderWidth: 1.5, pointRadius: 7, pointHoverRadius: 9 });
  }
  const all = datasets.flatMap((d) => d.data);
  const lim = (k) => Math.ceil(Math.max(5, ...all.map((p) => Math.abs(p[k]))) * 1.15);
  const lx = lim("x"), ly = lim("y");
  if (CHARTS.map) CHARTS.map.destroy();
  CHARTS.map = new Chart($("map"), {
    type: "scatter", data: { datasets }, plugins: [quadPlugin],
    options: {
      responsive: true, maintainAspectRatio: false, animation: false,
      plugins: {
        legend: { display: false },
        tooltip: { filter: (i) => i.dataset.isHead, callbacks: { label: (c) => `${c.dataset.label} (${c.dataset.sym}): 12 mo ${pct(c.parsed.x / 100)}, 3 mo ${pct(c.parsed.y / 100)} vs S&P 500` } },
      },
      scales: {
        x: { min: -lx, max: lx, title: { display: true, text: "12-month return vs S&P 500 (trend)", color: "#52606D", font: { family: "Instrument Sans" } }, grid: { color: "#EEF1F4" }, ticks: { color: "#52606D", callback: (v) => (v > 0 ? "+" : "") + v + "%" } },
        y: { min: -ly, max: ly, title: { display: true, text: "3-month return vs S&P 500 (momentum)", color: "#52606D", font: { family: "Instrument Sans" } }, grid: { color: "#EEF1F4" }, ticks: { color: "#52606D", callback: (v) => (v > 0 ? "+" : "") + v + "%" } },
      },
    },
  });
  $("mapNote").textContent = `Dots: latest close. Tails: ${monthEndLabel(rot.endK - TAIL)} to ${monthEndLabel(rot.endK - 1)}.`;
  $("mapSection").hidden = false;
}

function renderTable(list) {
  const e = rot.endK;
  const sorted = list.slice().sort((a, b) => (b.rel3 ?? -9) - (a.rel3 ?? -9));
  const th = (t, title) => `<th class="num" title="${title}">${t}</th>`;
  let html = `<thead><tr><th>#</th><th>Sector</th><th class="num">Price</th><th class="num">Today</th>
    ${th("MTD", "Month to date, since " + monthEndLabel(e - 1))}${th("3 mo", "Since " + monthEndLabel(e - 3))}${th("6 mo", "Since " + monthEndLabel(e - 6))}${th("12 mo", "Since " + monthEndLabel(e - 12))}${th("YTD", "Since last year's December close")}
    ${th("3 mo vs S&amp;P", "3-month return relative to SPY")}<th>Phase</th></tr></thead><tbody>`;
  sorted.forEach((r, i) => {
    const q = r.quote || {};
    html += `<tr><td>${i + 1}</td>
      <td><span class="tick">${r.sym}</span><span class="name">${esc(r.name)}</span></td>
      <td class="num">${q.price != null ? usd(q.price, 2) : "—"}</td>
      <td class="num ${cls(q.changePct)}">${q.changePct != null ? pct(q.changePct / 100, 2) : "—"}</td>
      <td class="num ${cls(r.mtd)}">${pct(r.mtd)}</td><td class="num ${cls(r.m3)}">${pct(r.m3)}</td>
      <td class="num ${cls(r.m6)}">${pct(r.m6)}</td><td class="num ${cls(r.m12)}">${pct(r.m12)}</td>
      <td class="num ${cls(r.ytd)}">${pct(r.ytd)}</td>
      <td class="num ${cls(r.rel3)}"><b>${pct(r.rel3)}</b></td>
      <td>${r.quad ? `<span class="tag ${r.quad[1]}">${r.quad[0]}</span>` : "—"}</td></tr>`;
  });
  const b = DATA.series[BENCH], bq = rot.quotes[BENCH] || {};
  const br = (n) => periodRet(b, e - n, e);
  const yStart = Math.floor(e / 12) * 12 - 1;
  html += `<tr class="sector-start"><td></td><td><span class="tick">SPY</span><span class="name">S&amp;P 500 benchmark</span></td>
    <td class="num">${bq.price != null ? usd(bq.price, 2) : "—"}</td><td class="num ${cls(bq.changePct)}">${bq.changePct != null ? pct(bq.changePct / 100, 2) : "—"}</td>
    <td class="num">${pct(br(1))}</td><td class="num">${pct(br(3))}</td><td class="num">${pct(br(6))}</td><td class="num">${pct(br(12))}</td>
    <td class="num">${pct(e % 12 === 0 ? br(1) : periodRet(b, yStart, e))}</td><td class="num">—</td><td></td></tr></tbody>`;
  $("scoreTable").innerHTML = html;
  $("tableNote").textContent = "Ranked by 3-month return vs the S&P 500. MTD = month to date. Dividends reinvested. Hover a column for its start date.";
  $("tableSection").hidden = false;
}

function heatColor(v) {
  if (v == null) return "transparent";
  const a = Math.min(Math.abs(v) / 0.05, 1) * 0.55 + 0.05;
  return v >= 0 ? `rgba(18,128,92,${a.toFixed(2)})` : `rgba(194,54,43,${a.toFixed(2)})`;
}
function renderHeat(list) {
  const e = rot.endK, ks = [];
  for (let k = e - HEAT_MONTHS + 1; k <= e; k++) ks.push(k);
  const short = (k) => new Date(Date.UTC(Math.floor(k / 12), k % 12, 1)).toLocaleDateString("en-US", { month: "short", year: "2-digit", timeZone: "UTC" }) + (k === e ? "*" : "");
  let html = `<thead><tr><th>Sector</th>${ks.map((k) => `<th class="c">${short(k)}</th>`).join("")}</tr></thead><tbody>`;
  for (const r of list) {
    html += `<tr><td><span class="tick">${r.sym}</span><span class="name">${esc(r.name)}</span></td>`;
    for (const k of ks) {
      const v = relRet(r.sym, k - 1, k);
      const strong = v != null && Math.abs(v) > 0.035;
      html += `<td class="c" style="background:${heatColor(v)};color:${strong ? "#FFFFFF" : "#102A43"}">${v == null ? "—" : (v > 0 ? "+" : "") + (v * 100).toFixed(1)}</td>`;
    }
    html += "</tr>";
  }
  html += `</tbody>`;
  $("heatTable").innerHTML = html + `<caption style="caption-side:bottom;text-align:left;padding:8px 14px;font-size:.8125rem;color:#52606D">Percentage points. * Month to date.</caption>`;
  $("heatSection").hidden = false;
}

function renderRS() {
  const e = rot.endK, start = e - rot.rsYears * 12;
  const labels = [];
  for (let k = start; k <= e; k++) labels.push(keyLabel(k));
  const b = DATA.series[BENCH];
  const datasets = ROT_SECTORS.map(([sym, name, color]) => {
    const s = DATA.series[sym];
    const base = s && s.first <= start ? priceAt(s, start) / priceAt(b, start) : null;
    const data = labels.map((_, i) => base == null ? null : (priceAt(s, start + i) / priceAt(b, start + i)) / base * 100);
    return { label: `${name} (${sym})`, data, borderColor: color, backgroundColor: color, borderWidth: 2, pointRadius: 0, pointHoverRadius: 4, tension: 0.15, hidden: rot.hidden.has(sym) };
  });
  if (CHARTS.rs) CHARTS.rs.destroy();
  CHARTS.rs = new Chart($("rs"), {
    type: "line", data: { labels, datasets },
    options: {
      responsive: true, maintainAspectRatio: false, animation: false,
      interaction: { mode: "nearest", intersect: false },
      plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => `${c.dataset.label}: ${c.parsed.y.toFixed(1)}` } } },
      scales: {
        x: { grid: { display: false }, ticks: { maxTicksLimit: 7, color: "#52606D", font: { family: "Instrument Sans" } } },
        y: { grid: { color: "#E6EBF0" }, border: { display: false }, ticks: { color: "#52606D", font: { family: "Instrument Sans" } } },
      },
    },
  });
  $("rsLegend").innerHTML = ROT_SECTORS.map(([sym, name, color]) =>
    `<button type="button" data-sym="${sym}" aria-pressed="${!rot.hidden.has(sym)}"><span class="sw" style="background:${color}"></span>${esc(name)}</button>`).join("");
  $("rsLegend").querySelectorAll("button").forEach((btn) => btn.addEventListener("click", () => {
    const s = btn.dataset.sym;
    rot.hidden.has(s) ? rot.hidden.delete(s) : rot.hidden.add(s);
    renderRS();
  }));
  $("rsSection").hidden = false;
}

function renderAll() {
  const list = rows();
  renderHero(list);
  renderMap(list);
  renderTable(list);
  renderHeat(list);
  renderRS();
}

async function loadQuotes() {
  try {
    const syms = ROT_SECTORS.map(([s]) => s).concat(BENCH);
    const r = await fetch("/api/quotes?symbols=" + syms.join(","));
    const d = await r.json();
    if (r.ok && d.quotes) rot.quotes = d.quotes;
  } catch { /* prices are optional; the page works from saved history */ }
}

async function start() {
  const syms = ROT_SECTORS.map(([s]) => s).concat(BENCH);
  setStatus("warn", "Loading price history…");
  const quotes = loadQuotes();
  await loadAll(syms,
    (done, total) => setStatus("warn", `Loaded price history for ${done} of ${total}`),
    (sec, done, total) => setStatus("warn", `Loaded ${done} of ${total}. The free data plans allow only so many requests a minute; continuing in ${sec}s`));
  await quotes;
  if (!DATA.series[BENCH]) {
    setStatus("warn", "Couldn't load SPY price history");
    $("heroSub").textContent = "Price history couldn't be loaded yet. Reload the page in a few minutes.";
    return;
  }
  rot.endK = DATA.series[BENCH].last;
  const none = syms.filter((s) => !DATA.series[s]);
  if (none.length) setStatus("warn", `Missing price history for ${none.join(", ")}; reload later to retry`);
  else setStatus("live", `End-of-day prices through ${keyLabel(rot.endK)}`);
  renderAll();
}

$("rsSeg").querySelectorAll("button").forEach((b) => b.addEventListener("click", () => {
  rot.rsYears = Number(b.dataset.y);
  $("rsSeg").querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
  if (rot.endK) renderRS();
}));
start();
