/* =========================================================
   Anatomia 3ª – motore comune per attività e grafici
   Nessuna dipendenza esterna: funziona anche offline.
   ========================================================= */
(function () {
  "use strict";

  const STORE_KEY = "anatomia3-progress";

  /* ---------- utilità ---------- */
  const $ = (sel, root = document) => root.querySelector(sel);
  const el = (tag, attrs = {}, ...children) => {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === "class") node.className = v;
      else if (k === "html") node.innerHTML = v;
      else if (k.startsWith("on")) node.addEventListener(k.slice(2), v);
      else node.setAttribute(k, v);
    }
    children.flat().forEach((c) => node.append(c instanceof Node ? c : document.createTextNode(c)));
    return node;
  };
  const shuffle = (arr) => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const SVGNS = "http://www.w3.org/2000/svg";
  const svgEl = (tag, attrs = {}) => {
    const n = document.createElementNS(SVGNS, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    return n;
  };

  /* ---------- progressi (localStorage) ---------- */
  const Progress = {
    read() {
      let d;
      try { d = JSON.parse(localStorage.getItem(STORE_KEY)) || {}; } catch (e) { d = {}; }
      // migrazione dalla prima versione (mod1/mod2/mod3)
      const old = { mod1: "organizzazione", mod2: "scheletro", mod3: "cuore" };
      let changed = false;
      for (const [o, n] of Object.entries(old)) if (d[o]) { d[n] = Object.assign({}, d[o], d[n] || {}); delete d[o]; changed = true; }
      if (changed) try { localStorage.setItem(STORE_KEY, JSON.stringify(d)); } catch (e) { /* */ }
      return d;
    },
    save(moduleId, activityId, score, max) {
      const data = Progress.read();
      data[moduleId] = data[moduleId] || {};
      const prev = data[moduleId][activityId];
      if (!prev || score / max >= prev.score / prev.max) data[moduleId][activityId] = { score, max };
      try { localStorage.setItem(STORE_KEY, JSON.stringify(data)); } catch (e) { /* modalità privata */ }
      document.dispatchEvent(new CustomEvent("anatomia:progress", { detail: { moduleId, activityId } }));
    },
    summary(moduleId, totalActivities) {
      const mod = Progress.read()[moduleId] || {};
      const done = Object.values(mod);
      const pct = done.reduce((s, a) => s + a.score / a.max, 0) / totalActivities;
      return { done: done.length, pct: Math.round(Math.min(1, pct) * 100) };
    },
    reset() { try { localStorage.removeItem(STORE_KEY); localStorage.removeItem("anatomia3-percorso"); } catch (e) { /* */ } },
  };

  const moduleId = () => document.body.dataset.module || "home";

  function feedback(container, ok, text) {
    let fb = container.querySelector(":scope > .feedback");
    if (!fb) { fb = el("div", { class: "feedback", role: "status" }); container.append(fb); }
    fb.className = "feedback " + (ok ? "ok" : "ko");
    fb.textContent = text;
  }

  /* =========================================================
     QUIZ a scelta multipla
     questions: [{ q, options: [..], correct: index, explain }]
     ========================================================= */
  function quiz(container, questions, id = "quiz") {
    container = typeof container === "string" ? $(container) : container;
    let answered = 0, right = 0;
    const scoreBox = el("div", { class: "score", style: "display:none" });

    questions.forEach((item, qi) => {
      const block = el("div", { class: "quiz-q" }, el("p", {}, `${qi + 1}. ${item.q}`));
      const opts = el("div", { class: "quiz-opts" });
      const order = shuffle(item.options.map((o, i) => i));
      order.forEach((oi) => {
        const b = el("button", { type: "button" }, item.options[oi]);
        b.addEventListener("click", () => {
          opts.querySelectorAll("button").forEach((x) => (x.disabled = true));
          const ok = oi === item.correct;
          b.classList.add(ok ? "right" : "wrong");
          if (!ok) opts.querySelectorAll("button")[order.indexOf(item.correct)].classList.add("right");
          if (item.explain) block.append(el("div", { class: "explain" }, (ok ? "✔ Esatto! " : "✘ Non proprio. ") + item.explain));
          answered++; if (ok) right++;
          if (answered === questions.length) {
            scoreBox.style.display = "block";
            const pct = Math.round((right / questions.length) * 100);
            scoreBox.textContent = `Punteggio: ${right} / ${questions.length} (${pct}%) – ` +
              (pct >= 80 ? "ottimo lavoro!" : pct >= 60 ? "sufficiente, ripassa i punti sbagliati." : "rileggi la lezione e riprova.");
            Progress.save(moduleId(), id, right, questions.length);
          }
        });
        opts.append(b);
      });
      block.append(opts);
      container.append(block);
    });
    container.append(scoreBox);
    container.append(el("div", { class: "btn-row" },
      el("button", { class: "btn ghost", type: "button", onclick: () => { container.innerHTML = ""; quiz(container, questions, id); } }, "↺ Ricomincia")));
  }

  /* =========================================================
     Selezione di un "chip" (comune a abbinamento e classificazione)
     Funziona sia con trascinamento (mouse) sia con tocco/clic.
     ========================================================= */
  function makeChip(text, key) {
    const c = el("span", { class: "chip", draggable: "true", tabindex: "0", "data-key": key }, text);
    c.addEventListener("dragstart", (e) => { e.dataTransfer.setData("text/plain", key); c.classList.add("selected"); window.__dragChip = c; });
    c.addEventListener("dragend", () => c.classList.remove("selected"));
    const select = (e) => {
      e.stopPropagation();
      const was = c.classList.contains("selected");
      document.querySelectorAll(".chip.selected").forEach((x) => x.classList.remove("selected"));
      if (!was) { c.classList.add("selected"); window.__dragChip = c; } else window.__dragChip = null;
    };
    c.addEventListener("click", select);
    c.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); select(e); } });
    return c;
  }
  function makeDropZone(zone, onDrop) {
    zone.addEventListener("dragover", (e) => { e.preventDefault(); zone.classList.add("over"); });
    zone.addEventListener("dragleave", () => zone.classList.remove("over"));
    zone.addEventListener("drop", (e) => {
      e.preventDefault(); zone.classList.remove("over");
      if (window.__dragChip) onDrop(window.__dragChip);
      window.__dragChip = null;
    });
    zone.addEventListener("click", () => {
      const c = document.querySelector(".chip.selected");
      if (c) { c.classList.remove("selected"); onDrop(c); window.__dragChip = null; }
    });
  }

  /* =========================================================
     ABBINAMENTO: trascina il termine accanto alla definizione
     pairs: [{ term, def }]
     ========================================================= */
  function match(container, pairs, id = "match", opt = {}) {
    container = typeof container === "string" ? $(container) : container;
    container.innerHTML = "";
    const pool = el("div", { class: "chips", "aria-label": "Termini da abbinare" });
    shuffle(pairs).forEach((p, i) => pool.append(makeChip(p.term, p.term)));
    makeDropZone(pool, (c) => pool.append(c));
    const list = el("div", { class: "drop-list" });
    (opt.ordered ? pairs : shuffle(pairs)).forEach((p) => {
      const slot = el("div", { class: "slot", "data-answer": p.term, title: "Trascina o tocca qui" });
      makeDropZone(slot, (c) => {
        const old = slot.querySelector(".chip");
        if (old && old !== c) pool.append(old);
        slot.append(c);
      });
      list.append(el("div", { class: "drop" }, el("div", {}, p.def), slot));
    });
    const check = el("button", { class: "btn", type: "button" }, "Verifica");
    check.addEventListener("click", () => {
      let ok = 0;
      list.querySelectorAll(".slot").forEach((s) => {
        const c = s.querySelector(".chip");
        if (!c) return;
        const good = c.dataset.key === s.dataset.answer;
        c.classList.toggle("right", good); c.classList.toggle("wrong", !good);
        if (good) ok++;
      });
      Progress.save(moduleId(), id, ok, pairs.length);
      feedback(container, ok === pairs.length, ok === pairs.length ? `Perfetto: ${ok}/${pairs.length} abbinamenti corretti!` : `${ok}/${pairs.length} corretti. Sposta i termini in rosso e riprova.`);
    });
    const reset = el("button", { class: "btn ghost", type: "button", onclick: () => match(container, pairs, id, opt) }, "↺ Ricomincia");
    container.append(el("p", { class: "hint" }, opt.hint || "Trascina ogni termine (o toccalo e poi tocca lo spazio vuoto) accanto alla descrizione giusta."), pool, list, el("div", { class: "btn-row" }, check, reset));
  }

  /* =========================================================
     CLASSIFICAZIONE: metti ogni elemento nella categoria giusta
     items: [{ text, cat }], cats: [nome, ...]
     ========================================================= */
  function sort(container, items, cats, id = "sort") {
    container = typeof container === "string" ? $(container) : container;
    container.innerHTML = "";
    const pool = el("div", { class: "chips" });
    shuffle(items).forEach((it) => pool.append(makeChip(it.text, it.cat)));
    makeDropZone(pool, (c) => pool.append(c));
    const bins = el("div", { class: "bins", style: `grid-template-columns:repeat(${Math.min(cats.length, 4)},1fr)` });
    cats.forEach((cat) => {
      const holder = el("div", { class: "chips" });
      const bin = el("div", { class: "bin", "data-cat": cat }, el("h5", {}, cat), holder);
      makeDropZone(bin, (c) => holder.append(c));
      bins.append(bin);
    });
    const check = el("button", { class: "btn", type: "button" }, "Verifica");
    check.addEventListener("click", () => {
      let ok = 0;
      bins.querySelectorAll(".bin").forEach((b) => b.querySelectorAll(".chip").forEach((c) => {
        const good = c.dataset.key === b.dataset.cat;
        c.classList.toggle("right", good); c.classList.toggle("wrong", !good);
        if (good) ok++;
      }));
      Progress.save(moduleId(), id, ok, items.length);
      const left = pool.querySelectorAll(".chip").length;
      feedback(container, ok === items.length, ok === items.length ? "Classificazione perfetta!" : `${ok}/${items.length} corretti${left ? `, ${left} ancora da collocare` : ""}.`);
    });
    const reset = el("button", { class: "btn ghost", type: "button", onclick: () => sort(container, items, cats, id) }, "↺ Ricomincia");
    container.append(el("p", { class: "hint" }, "Trascina (o tocca e poi tocca il riquadro) ogni elemento nella categoria corretta."), pool, bins, el("div", { class: "btn-row" }, check, reset));
    if (window.matchMedia("(max-width: 760px)").matches) bins.style.gridTemplateColumns = "1fr";
  }

  /* =========================================================
     ORDINAMENTO: rimetti in sequenza corretta
     steps: [testo nell'ordine corretto]
     ========================================================= */
  function order(container, steps, id = "order") {
    container = typeof container === "string" ? $(container) : container;
    container.innerHTML = "";
    let current = shuffle(steps.map((s, i) => i));
    if (current.every((v, i) => v === i)) current.reverse();
    const ul = el("ol", { class: "order-list" });
    const render = () => {
      ul.innerHTML = "";
      current.forEach((si, pos) => {
        const up = el("button", { type: "button", "aria-label": "Sposta su" }, "▲");
        const down = el("button", { type: "button", "aria-label": "Sposta giù" }, "▼");
        up.disabled = pos === 0; down.disabled = pos === current.length - 1;
        up.onclick = () => { [current[pos - 1], current[pos]] = [current[pos], current[pos - 1]]; render(); };
        down.onclick = () => { [current[pos + 1], current[pos]] = [current[pos], current[pos + 1]]; render(); };
        ul.append(el("li", {}, el("span", { class: "pos" }, pos + 1 + "."), el("span", { class: "txt" }, steps[si]), up, down));
      });
    };
    render();
    const check = el("button", { class: "btn", type: "button" }, "Verifica");
    check.onclick = () => {
      let ok = 0;
      ul.querySelectorAll("li").forEach((li, pos) => {
        const good = current[pos] === pos;
        li.classList.toggle("right", good); li.classList.toggle("wrong", !good);
        if (good) ok++;
      });
      Progress.save(moduleId(), id, ok, steps.length);
      feedback(container, ok === steps.length, ok === steps.length ? "Sequenza corretta!" : `${ok}/${steps.length} nella posizione giusta. Riprova!`);
    };
    const reset = el("button", { class: "btn ghost", type: "button", onclick: () => order(container, steps, id) }, "↺ Mescola di nuovo");
    container.append(el("p", { class: "hint" }, "Usa le frecce ▲▼ per mettere i passaggi nell'ordine corretto."), ul, el("div", { class: "btn-row" }, check, reset));
  }

  /* =========================================================
     MAPPA CLICCABILE: elementi SVG con data-key → pannello info
     info: { key: { title, text } }
     ========================================================= */
  function infoMap(svgRoot, panel, info) {
    svgRoot = typeof svgRoot === "string" ? $(svgRoot) : svgRoot;
    panel = typeof panel === "string" ? $(panel) : panel;
    const seen = new Set();
    const total = Object.keys(info).length;
    svgRoot.querySelectorAll("[data-key]").forEach((node) => {
      node.classList.add("hot");
      node.setAttribute("tabindex", "0");
      node.setAttribute("role", "button");
      const d = info[node.dataset.key];
      if (d) node.setAttribute("aria-label", d.title);
      const show = () => {
        if (!d) return;
        svgRoot.querySelectorAll(".hot.active").forEach((x) => x.classList.remove("active"));
        svgRoot.querySelectorAll(`[data-key="${node.dataset.key}"]`).forEach((x) => x.classList.add("active"));
        seen.add(node.dataset.key);
        panel.innerHTML = `<h4>${d.title}</h4><div>${d.text}</div><p class="progress-label">Esplorati: ${seen.size} / ${total}</p>`;
        if (seen.size === total) Progress.save(moduleId(), "map-" + (svgRoot.id || "x"), 1, 1);
      };
      node.addEventListener("click", show);
      node.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); show(); } });
    });
  }

  /* =========================================================
     GRAFICI SVG (barre verticali/orizzontali, linea, barra 100%)
     Colori dalla palette categoriale validata (variabili CSS).
     ========================================================= */
  function tooltipFor(chart) {
    let tip = chart.querySelector(".tooltip");
    if (!tip) { tip = el("div", { class: "tooltip", role: "tooltip" }); chart.append(tip); }
    return {
      show(html, x, y) { tip.innerHTML = html; tip.style.left = x + "px"; tip.style.top = y + "px"; tip.classList.add("show"); },
      hide() { tip.classList.remove("show"); },
    };
  }
  function dataTable(chart, head, rows) {
    const t = el("table", {}, el("tr", {}, head.map((h) => el("th", {}, h))), rows.map((r) => el("tr", {}, r.map((c) => el("td", {}, String(c))))));
    chart.append(el("details", { class: "data-table" }, el("summary", {}, "Mostra i dati in tabella"), t));
  }
  function niceMax(v) {
    const p = Math.pow(10, Math.floor(Math.log10(v)));
    const n = v / p;
    return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
  }
  // Barra arrotondata solo all'estremità dei dati (4px), ancorata alla base.
  function barPath(x, y, w, h, r = 4) {
    r = Math.min(r, w / 2, h);
    return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
  }
  function hBarPath(x, y, w, h, r = 4) {
    r = Math.min(r, h / 2, w);
    return `M${x},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h - r}Q${x + w},${y + h} ${x + w - r},${y + h}H${x}Z`;
  }

  /* data: [{ label, value, low?, high? }]  – low/high per intervalli */
  function barChart(container, data, opt = {}) {
    container = typeof container === "string" ? $(container) : container;
    container.classList.add("chart");
    const W = opt.width || 560, H = opt.height || 280, m = { t: 20, r: 10, b: 46, l: 40 };
    const iw = W - m.l - m.r, ih = H - m.t - m.b;
    const max = opt.max || niceMax(Math.max(...data.map((d) => d.high ?? d.value)));
    const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": opt.title || "Grafico a barre" });
    const g = svgEl("g", { transform: `translate(${m.l},${m.t})` });
    svg.append(g);
    const ticks = 4;
    const grid = svgEl("g", { class: "grid axis" });
    for (let i = 0; i <= ticks; i++) {
      const v = (max / ticks) * i, y = ih - (v / max) * ih;
      grid.append(svgEl("line", { x1: 0, x2: iw, y1: y, y2: y }));
      const t = svgEl("text", { x: -6, y: y + 4, "text-anchor": "end" }); t.textContent = +v.toFixed(1); grid.append(t);
    }
    g.append(grid);
    const band = iw / data.length, bw = Math.min(46, band * 0.6);
    const tip = tooltipFor(container);
    data.forEach((d, i) => {
      const x = i * band + (band - bw) / 2;
      const isRange = d.low != null;
      const top = isRange ? d.high : d.value, bottom = isRange ? d.low : 0;
      const y = ih - (top / max) * ih, h = ((top - bottom) / max) * ih;
      const fill = `var(${d.color || "--series-1"})`;
      // intervallo (min–max): barra fluttuante arrotondata; valore singolo: barra ancorata alla base
      const shape = isRange
        ? svgEl("rect", { x, y, width: bw, height: Math.max(h, 2), rx: 4, fill })
        : svgEl("path", { d: barPath(x, y, bw, h), fill });
      g.append(shape);
      const val = svgEl("text", { class: "val", x: x + bw / 2, y: y - 5, "text-anchor": "middle" });
      val.textContent = isRange ? `${d.low}–${d.high}` : d.value;
      g.append(val);
      const lab = svgEl("text", { class: "lbl", x: i * band + band / 2, y: ih + 16, "text-anchor": "middle" });
      lab.textContent = d.label; g.append(lab);
      if (d.sub) { const s = svgEl("text", { class: "lbl", x: i * band + band / 2, y: ih + 30, "text-anchor": "middle" }); s.textContent = d.sub; g.append(s); }
      // area di hover più ampia della barra
      const hit = svgEl("rect", { x: i * band, y: 0, width: band, height: ih, fill: "transparent" });
      hit.addEventListener("mousemove", (e) => {
        const r = container.getBoundingClientRect();
        tip.show(`<b>${d.label}${d.sub ? " " + d.sub : ""}</b><br>${val.textContent} ${opt.unit || ""}`, e.clientX - r.left, e.clientY - r.top);
      });
      hit.addEventListener("mouseleave", tip.hide);
      g.append(hit);
    });
    g.append(svgEl("line", { class: "baseline", x1: 0, x2: iw, y1: ih, y2: ih }));
    if (opt.yLabel) { const t = svgEl("text", { class: "lbl", x: -m.l + 2, y: -8 }); t.textContent = opt.yLabel; g.append(t); }
    container.append(svg);
    dataTable(container, [opt.xName || "Categoria", opt.unit ? `Valore (${opt.unit})` : "Valore"],
      data.map((d) => [d.label + (d.sub ? " " + d.sub : ""), d.low != null ? `${d.low}–${d.high}` : d.value]));
  }

  /* series: [{ x, y }] – linea singola con crosshair */
  function lineChart(container, points, opt = {}) {
    container = typeof container === "string" ? $(container) : container;
    container.classList.add("chart");
    const W = opt.width || 560, H = opt.height || 280, m = { t: 22, r: 16, b: 40, l: 44 };
    const iw = W - m.l - m.r, ih = H - m.t - m.b;
    const xmin = points[0].x, xmax = points[points.length - 1].x;
    const ymax = opt.max || niceMax(Math.max(...points.map((p) => p.y)));
    const X = (v) => ((v - xmin) / (xmax - xmin)) * iw, Y = (v) => ih - (v / ymax) * ih;
    const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": opt.title || "Grafico a linea" });
    const g = svgEl("g", { transform: `translate(${m.l},${m.t})` }); svg.append(g);
    const grid = svgEl("g", { class: "grid axis" });
    for (let i = 0; i <= 4; i++) {
      const v = (ymax / 4) * i;
      grid.append(svgEl("line", { x1: 0, x2: iw, y1: Y(v), y2: Y(v) }));
      const t = svgEl("text", { x: -6, y: Y(v) + 4, "text-anchor": "end" }); t.textContent = +v.toFixed(1); grid.append(t);
    }
    (opt.xTicks || points.map((p) => p.x)).forEach((v) => {
      const t = svgEl("text", { x: X(v), y: ih + 16, "text-anchor": "middle" }); t.textContent = v; grid.append(t);
    });
    g.append(grid);
    (opt.bands || []).forEach((b) => {
      g.append(svgEl("rect", { x: X(b.from), y: 0, width: X(b.to) - X(b.from), height: ih, fill: "#f1f4f9" }));
      const t = svgEl("text", { class: "lbl", x: (X(b.from) + X(b.to)) / 2, y: 12, "text-anchor": "middle" }); t.textContent = b.label; g.append(t);
    });
    const dStr = points.map((p, i) => `${i ? "L" : "M"}${X(p.x)},${Y(p.y)}`).join("");
    g.append(svgEl("path", { d: dStr, fill: "none", stroke: "var(--series-1)", "stroke-width": 2, "stroke-linejoin": "round" }));
    g.append(svgEl("line", { class: "baseline", x1: 0, x2: iw, y1: ih, y2: ih }));
    (opt.annotate || []).forEach((a) => {
      const p = points.find((q) => q.x === a.x);
      g.append(svgEl("circle", { cx: X(p.x), cy: Y(p.y), r: 4.5, fill: "var(--series-1)", stroke: "#fff", "stroke-width": 2 }));
      const t = svgEl("text", { class: "val", x: X(p.x), y: Y(p.y) - 10, "text-anchor": "middle" }); t.textContent = a.text; g.append(t);
    });
    if (opt.xLabel) { const t = svgEl("text", { class: "lbl", x: iw, y: ih + 32, "text-anchor": "end" }); t.textContent = opt.xLabel; g.append(t); }
    if (opt.yLabel) { const t = svgEl("text", { class: "lbl", x: -m.l + 2, y: -9 }); t.textContent = opt.yLabel; g.append(t); }
    // crosshair
    const cross = svgEl("line", { y1: 0, y2: ih, stroke: "#8a94a6", "stroke-dasharray": "3 3", visibility: "hidden" });
    const dot = svgEl("circle", { r: 4.5, fill: "var(--series-1)", stroke: "#fff", "stroke-width": 2, visibility: "hidden" });
    g.append(cross, dot);
    const tip = tooltipFor(container);
    const hit = svgEl("rect", { x: 0, y: 0, width: iw, height: ih, fill: "transparent" });
    hit.addEventListener("mousemove", (e) => {
      const r = svg.getBoundingClientRect();
      const sx = ((e.clientX - r.left) / r.width) * W - m.l;
      const xv = xmin + (sx / iw) * (xmax - xmin);
      const p = points.reduce((a, b) => (Math.abs(b.x - xv) < Math.abs(a.x - xv) ? b : a));
      cross.setAttribute("x1", X(p.x)); cross.setAttribute("x2", X(p.x)); cross.setAttribute("visibility", "visible");
      dot.setAttribute("cx", X(p.x)); dot.setAttribute("cy", Y(p.y)); dot.setAttribute("visibility", "visible");
      const cr = container.getBoundingClientRect();
      tip.show(`<b>${opt.xName || "x"}: ${p.x}</b><br>${opt.yName || "y"}: ${p.y}${opt.unit ? " " + opt.unit : ""}`,
        ((X(p.x) + m.l) / W) * r.width + (r.left - cr.left), ((Y(p.y) + m.t) / H) * r.height + (r.top - cr.top));
    });
    hit.addEventListener("mouseleave", () => { tip.hide(); cross.setAttribute("visibility", "hidden"); dot.setAttribute("visibility", "hidden"); });
    g.append(hit);
    container.append(svg);
    dataTable(container, [opt.xName || "x", opt.yName || "y"], points.map((p) => [p.x, p.y]));
  }

  /* parts: [{ label, value, color }] – barra orizzontale al 100% con etichette */
  function stackChart(container, parts, opt = {}) {
    container = typeof container === "string" ? $(container) : container;
    container.classList.add("chart");
    const W = 560, H = 70, total = parts.reduce((s, p) => s + p.value, 0);
    const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": opt.title || "Composizione" });
    const tip = tooltipFor(container);
    let x = 0;
    parts.forEach((p, i) => {
      const w = (p.value / total) * W;
      const gap = i < parts.length - 1 ? 2 : 0; // 2px di separazione tra segmenti
      const r = i === parts.length - 1 ? hBarPath(x, 10, w - gap, 34) : null;
      const shape = r ? svgEl("path", { d: r, fill: `var(${p.color})` }) : svgEl("rect", { x, y: 10, width: Math.max(w - gap, 1), height: 34, fill: `var(${p.color})` });
      shape.addEventListener("mousemove", (e) => { const cr = container.getBoundingClientRect(); tip.show(`<b>${p.label}</b><br>${p.value}%`, e.clientX - cr.left, e.clientY - cr.top); });
      shape.addEventListener("mouseleave", tip.hide);
      svg.append(shape);
      if (w > 38) {
        const t = svgEl("text", { class: "val", x: x + w / 2, y: 62, "text-anchor": "middle" }); t.textContent = p.value + "%"; svg.append(t);
      }
      x += w;
    });
    container.append(svg);
    container.append(el("div", { class: "legend" }, parts.map((p) => el("span", {}, el("i", { style: `background:var(${p.color})` }), `${p.label} (${p.value}%)`))));
    dataTable(container, ["Componente", "% del peso corporeo"], parts.map((p) => [p.label, p.value]));
  }

  /* ---------- progressi nella home ---------- */
  function renderHomeProgress() {
    if (window.Percorso) return window.Percorso.renderHome();
    document.querySelectorAll("[data-progress]").forEach((box) => {
      const [mod, total] = box.dataset.progress.split(":");
      const s = Progress.summary(mod, +total);
      box.querySelector(".progress > span").style.width = s.pct + "%";
      box.querySelector(".progress-label").textContent = `${s.done}/${total} attività svolte · ${s.pct}% di risposte corrette`;
    });
  }

  window.Anatomia = { quiz, match, sort, order, infoMap, barChart, lineChart, stackChart, Progress, renderHomeProgress, el, shuffle };
})();
