/* =========================================================
   Anatomia 3ª – Percorso guidato per i compiti a casa
   - identità dello studente, tempo di lavoro attivo
   - test d'ingresso, controlli di fine lezione (sblocco), verifica finale
   - domande aperte, flashcard, schemi muti
   - riepilogo di consegna con codice di controllo
   Tutto è salvato solo nel browser (localStorage).
   ========================================================= */
(function () {
  "use strict";
  const A = window.Anatomia;
  const KEY = "anatomia3-percorso", STU = "anatomia3-studente", DOC = "anatomia3-docente";
  const load = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
  const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* */ } };
  const el = A.el;
  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  /* Elenco completo dei moduli del corso (usato da home e pagina docente) */
  const MODULI = [
    { id: "organizzazione", n: 1, titolo: "Organizzazione del corpo umano", file: "moduli/01-organizzazione.html", pronto: true },
    { id: "tegumentario", n: 2, titolo: "Apparato tegumentario", file: "moduli/02-tegumentario.html", pronto: true },
    { id: "scheletro", n: 3, titolo: "Apparato scheletrico", file: "moduli/03-scheletro.html", pronto: true },
    { id: "muscolare", n: 4, titolo: "Apparato muscolare", file: "moduli/04-muscolare.html", pronto: true },
    { id: "cuore", n: 5, titolo: "Cuore e circolazione", file: "moduli/05-cuore.html", pronto: true },
    { id: "sangue", n: 6, titolo: "Sangue, sistema linfatico e immunitario", file: "moduli/06-sangue.html", pronto: true },
    { id: "respiratorio", n: 7, titolo: "Apparato respiratorio", file: "moduli/07-respiratorio.html", pronto: true },
    { id: "digerente", n: 8, titolo: "Apparato digerente", file: "", pronto: false },
    { id: "urinario", n: 9, titolo: "Apparato urinario", file: "", pronto: false },
    { id: "nervoso", n: 10, titolo: "Sistema nervoso", file: "", pronto: false },
    { id: "sensi", n: 11, titolo: "Organi di senso", file: "", pronto: false },
    { id: "endocrino", n: 12, titolo: "Sistema endocrino", file: "", pronto: false },
    { id: "riproduttore", n: 13, titolo: "Apparato riproduttore", file: "", pronto: false },
  ];

  let cfg = null, mod = null, st = null;
  const allState = () => load(KEY, {});
  const save = () => { const all = allState(); all[mod] = st; store(KEY, all); };
  const docente = () => load(DOC, false) === true;
  const student = () => load(STU, { nome: "", classe: "" });

  const fmtTime = (s) => { const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return h ? `${h} h ${String(m).padStart(2, "0")} min` : `${m} min`; };
  const voto = (score, max) => Math.max(2, Math.round((score / max) * 20) / 2);
  const fmtVoto = (v) => String(v).replace(".", ",");

  /* ---------------- test generico (risposte consegnate tutte insieme) ---------------- */
  function renderTest(container, qs, { submitLabel = "Consegna le risposte", onDone, passMsg } = {}) {
    container.innerHTML = "";
    const blocks = qs.map((item, qi) => {
      const block = el("div", { class: "quiz-q" }, el("p", {}, `${qi + 1}. ${item.q}`));
      const opts = el("div", { class: "quiz-opts" });
      const order = A.shuffle(item.options.map((o, i) => i));
      let chosen = null;
      order.forEach((oi) => {
        const b = el("button", { type: "button", "aria-pressed": "false" }, item.options[oi]);
        b.onclick = () => {
          opts.querySelectorAll("button").forEach((x) => { x.classList.remove("chosen"); x.setAttribute("aria-pressed", "false"); });
          b.classList.add("chosen"); b.setAttribute("aria-pressed", "true"); chosen = oi;
        };
        b.dataset.oi = oi;
        opts.append(b);
      });
      block.append(opts);
      container.append(block);
      return { item, block, opts, get chosen() { return chosen; } };
    });
    const btn = el("button", { class: "btn", type: "button" }, submitLabel);
    const fb = el("div", { class: "feedback", role: "status" });
    btn.onclick = () => {
      const missing = blocks.filter((b) => b.chosen == null).length;
      if (missing && !btn.dataset.confirm) {
        fb.className = "feedback ko";
        fb.textContent = `Hai lasciato ${missing} domand${missing === 1 ? "a" : "e"} senza risposta. Clicca di nuovo per consegnare comunque.`;
        btn.dataset.confirm = "1"; return;
      }
      let score = 0;
      blocks.forEach((b) => {
        const ok = b.chosen === b.item.correct;
        if (ok) score++;
        b.opts.querySelectorAll("button").forEach((x) => {
          x.disabled = true;
          if (+x.dataset.oi === b.item.correct) x.classList.add("right");
          else if (+x.dataset.oi === b.chosen) x.classList.add("wrong");
        });
        if (b.item.explain) b.block.append(el("div", { class: "explain" }, (ok ? "✔ " : "✘ ") + b.item.explain));
      });
      btn.remove();
      fb.className = "feedback";
      container.append(fb);
      onDone && onDone(score, qs.length, fb);
    };
    container.append(el("div", { class: "btn-row" }, btn), fb);
  }

  function pick(filter, n) { return A.shuffle(cfg.bank.filter(filter)).slice(0, n); }

  /* ---------------- step: stato, blocchi, navigazione ---------------- */
  let steps = [];
  function stepDone(sec) {
    const s = sec.dataset.step;
    if (s === "avvio") return !!(st.entry && student().nome.trim());
    if (sec.dataset.lesson) return !!(st.cp && st.cp[sec.dataset.lesson]);
    if (s === "laboratorio") { const pr = A.Progress.read()[mod] || {}; return (cfg.lab || []).every((id) => pr[id]); }
    if (s === "caso") return [...sec.querySelectorAll(".open-q")].every((q) => (st.open[q.dataset.id] || "").trim().length >= 20);
    if (s === "verifica") return (st.final || []).length > 0;
    if (s === "consegna") return !!st.consegnato;
    return false;
  }
  function refresh() {
    const doc = docente();
    let blockedBy = null;
    steps.forEach((sec) => {
      const done = stepDone(sec);
      sec.classList.toggle("locked", !!blockedBy && !doc);
      const msg = sec.querySelector(":scope > .lock-msg");
      if (msg && blockedBy) msg.innerHTML = `🔒 Questa parte si sblocca quando completi: <b>${esc(blockedBy.dataset.title)}</b>.`;
      sec.dataset.done = done ? "1" : "";
      if (sec.hasAttribute("data-gate") && !done && !blockedBy) blockedBy = sec;
    });
    // barra del percorso
    const nav = document.getElementById("percorso-nav");
    if (!nav) return;
    const doneN = steps.filter((s) => s.dataset.done).length;
    const mins = steps.reduce((a, s) => a + (+s.dataset.min || 0), 0);
    nav.querySelector(".pn-steps").innerHTML = steps.map((s) => {
      const icon = s.dataset.done ? "✔" : s.classList.contains("locked") ? "🔒" : "○";
      const cls = s.dataset.done ? "done" : s.classList.contains("locked") ? "lock" : "";
      return `<a class="pn-step ${cls}" href="#${s.id}"><span class="pn-ico">${icon}</span>${esc(s.dataset.title)}<small>${s.dataset.min ? s.dataset.min + "′" : ""}</small></a>`;
    }).join("");
    nav.querySelector(".progress > span").style.width = Math.round((doneN / steps.length) * 100) + "%";
    nav.querySelector(".pn-info").textContent = `${doneN}/${steps.length} tappe completate · tempo stimato ${Math.round(mins / 60 * 10) / 10} h · tempo di lavoro attivo: ${fmtTime(st.time || 0)}`;
    renderConsegna(false);
  }

  /* ---------------- tempo di lavoro attivo ---------------- */
  function startTimer() {
    let lastAct = Date.now();
    ["mousemove", "keydown", "scroll", "touchstart", "click"].forEach((ev) => window.addEventListener(ev, () => (lastAct = Date.now()), { passive: true }));
    setInterval(() => {
      if (document.visibilityState === "visible" && Date.now() - lastAct < 90000) {
        st.time = (st.time || 0) + 5; save();
        const info = document.querySelector("#percorso-nav .pn-info");
        if (info) info.textContent = info.textContent.replace(/tempo di lavoro attivo: .*$/, "tempo di lavoro attivo: " + fmtTime(st.time));
      }
    }, 5000);
  }

  /* ---------------- avvio: studente + test d'ingresso ---------------- */
  function renderAvvio() {
    const box = document.getElementById("studente");
    if (box) {
      const s = student();
      const nome = el("input", { type: "text", id: "stu-nome", value: s.nome, autocomplete: "name", placeholder: "Nome e cognome" });
      const classe = el("input", { type: "text", id: "stu-classe", value: s.classe, placeholder: "es. 3ª B" });
      const upd = () => { store(STU, { nome: nome.value, classe: classe.value }); refresh(); };
      nome.oninput = upd; classe.oninput = upd;
      box.append(el("div", { class: "stu-row" },
        el("label", {}, "Nome e cognome", nome), el("label", {}, "Classe", classe)));
    }
    const et = document.getElementById("entry-test");
    if (!et) return;
    if (st.entry) {
      et.innerHTML = `<p class="score">Test d'ingresso già svolto: ${st.entry.score}/${st.entry.max}. Alla fine del modulo confronta questo risultato con la verifica finale!</p>`;
      return;
    }
    const qs = pick(() => true, 5);
    renderTest(et, qs, {
      submitLabel: "Consegna il test d'ingresso",
      onDone: (score, max, fb) => {
        st.entry = { score, max }; save(); refresh();
        fb.className = "feedback ok";
        fb.textContent = `Hai risposto correttamente a ${score} domande su ${max}. Non preoccuparti del risultato: serve solo a capire da dove parti. Ora inizia la Lezione 1.`;
      },
    });
  }

  /* ---------------- controlli di fine lezione ---------------- */
  function renderCheckpoint(box) {
    const k = box.dataset.lesson;
    box.classList.add("activity");
    const title = el("div", { class: "act-title" }, `Controllo della lezione ${k}`);
    const body = el("div");
    box.innerHTML = ""; box.append(title, body);
    if (st.cp[k]) { body.innerHTML = `<p class="feedback ok">✔ Controllo superato. Puoi passare alla parte successiva.</p>`; return; }
    body.append(el("p", { class: "hint" }, "Rispondi ad almeno 2 domande su 3 per sbloccare la parte successiva."));
    const qbox = el("div"); body.append(qbox);
    renderTest(qbox, pick((q) => String(q.l) === k, 3), {
      submitLabel: "Verifica il controllo",
      onDone: (score, max, fb) => {
        if (score >= 2) {
          st.cp[k] = true; save(); refresh();
          fb.className = "feedback ok"; fb.textContent = `✔ ${score}/${max}: controllo superato! La parte successiva è sbloccata.`;
        } else {
          fb.className = "feedback ko"; fb.textContent = `${score}/${max}: non ancora. Rileggi la lezione e riprova con nuove domande.`;
          fb.after(el("div", { class: "btn-row" }, el("button", { class: "btn ghost", type: "button", onclick: () => renderCheckpoint(box) }, "↺ Riprova con altre domande")));
        }
      },
    });
  }

  /* ---------------- domande aperte ---------------- */
  function renderOpen() {
    document.querySelectorAll(".open-q").forEach((q) => {
      const id = q.dataset.id;
      const ta = el("textarea", { rows: "5", "aria-label": q.textContent.trim().slice(0, 80) });
      ta.value = st.open[id] || "";
      const cnt = el("div", { class: "progress-label" });
      const upd = () => { const n = ta.value.trim().length; cnt.textContent = n < 20 ? `Scrivi almeno qualche frase (${n} caratteri)` : `${n} caratteri · salvato`; };
      ta.oninput = () => { st.open[id] = ta.value; save(); upd(); refresh(); };
      upd();
      q.append(ta, cnt);
    });
  }

  /* ---------------- verifica finale ---------------- */
  function renderFinal() {
    const box = document.getElementById("final-test");
    if (!box) return;
    box.innerHTML = "";
    const n = cfg.finalCount || 15;
    const prev = st.final || [];
    if (prev.length) {
      const best = prev.reduce((a, b) => (b.score / b.max > a.score / a.max ? b : a));
      box.append(el("p", { class: "score" }, `Tentativi svolti: ${prev.length} · primo: ${prev[0].score}/${prev[0].max} (voto ${fmtVoto(voto(prev[0].score, prev[0].max))}) · migliore: ${best.score}/${best.max} (voto ${fmtVoto(voto(best.score, best.max))})`));
    }
    const start = el("button", { class: "btn", type: "button" }, prev.length ? "↺ Nuovo tentativo" : "▶ Inizia la verifica");
    box.append(el("p", {}, `La verifica ha ${n} domande estratte a caso. Rispondi a tutte e poi consegna: vedrai subito le correzioni. Nel riepilogo per l'insegnante compaiono tutti i tentativi.`), el("div", { class: "btn-row" }, start));
    start.onclick = () => {
      box.innerHTML = "";
      const lessons = [...new Set(cfg.bank.map((q) => q.l))];
      let qs = [];
      lessons.forEach((l) => (qs = qs.concat(pick((q) => q.l === l, Math.ceil(n / lessons.length)))));
      qs = A.shuffle(qs).slice(0, n);
      const t = el("div"); box.append(t);
      renderTest(t, qs, {
        submitLabel: "Consegna la verifica",
        onDone: (score, max, fb) => {
          st.final = (st.final || []).concat([{ score, max, date: new Date().toLocaleString("it-IT") }]); save(); refresh();
          const v = voto(score, max);
          fb.className = "feedback " + (v >= 6 ? "ok" : "ko");
          fb.textContent = `Risultato: ${score}/${max} · voto ${fmtVoto(v)}. ` + (v >= 6 ? "Ora vai alla Consegna." : "Ripassa le lezioni e poi fai un nuovo tentativo.");
          fb.after(el("div", { class: "btn-row" }, el("button", { class: "btn ghost", type: "button", onclick: renderFinal }, "Torna al riepilogo dei tentativi")));
        },
      });
    };
  }

  /* ---------------- consegna ---------------- */
  function hashCode(str) {
    let h1 = 5381, h2 = 52711;
    for (let i = 0; i < str.length; i++) { const c = str.charCodeAt(i); h1 = (h1 * 33) ^ c; h2 = (h2 * 33) ^ c; }
    const s = ((h1 >>> 0).toString(36) + (h2 >>> 0).toString(36)).toUpperCase().padEnd(12, "0").slice(0, 12);
    return s.match(/.{4}/g).join("-");
  }
  function summaryText() {
    const s = student(), pr = A.Progress.read()[mod] || {};
    const L = [];
    L.push("RIEPILOGO COMPITO – Anatomia 3ª");
    L.push(`Modulo ${cfg.numero}: ${cfg.titolo}`);
    L.push(`Studente: ${s.nome || "(nome non inserito)"} · Classe: ${s.classe || "-"}`);
    L.push(`Data: ${new Date().toLocaleString("it-IT")}`);
    L.push(`Tempo di lavoro attivo: ${fmtTime(st.time || 0)}`);
    L.push("");
    L.push(`Test d'ingresso: ${st.entry ? st.entry.score + "/" + st.entry.max : "non svolto"}`);
    const lessons = steps.filter((x) => x.dataset.lesson);
    L.push(`Controlli delle lezioni superati: ${lessons.filter((x) => st.cp[x.dataset.lesson]).length}/${lessons.length}`);
    L.push("Attività:");
    Object.entries(cfg.activities || {}).forEach(([id, label]) => {
      const a = pr[id];
      L.push(`  - ${label}: ${a ? a.score + "/" + a.max : "non svolta"}`);
    });
    const f = st.final || [];
    if (f.length) {
      const best = f.reduce((a, b) => (b.score / b.max > a.score / a.max ? b : a));
      L.push(`Verifica finale: primo tentativo ${f[0].score}/${f[0].max} (voto ${fmtVoto(voto(f[0].score, f[0].max))}) · migliore ${best.score}/${best.max} (voto ${fmtVoto(voto(best.score, best.max))}) · tentativi: ${f.length}`);
    } else L.push("Verifica finale: non svolta");
    L.push("");
    L.push("CASO PROFESSIONALE – risposte aperte");
    document.querySelectorAll(".open-q").forEach((q, i) => {
      const qt = (q.querySelector(".oq-text") || q).textContent.trim().replace(/\s+/g, " ");
      L.push(qt);
      L.push(`   → ${(st.open[q.dataset.id] || "(nessuna risposta)").trim().replace(/\n+/g, "\n     ")}`);
    });
    const body = L.join("\n");
    return body + `\n\nCodice di controllo: ${hashCode(body)}`;
  }
  function renderConsegna(full = true) {
    const box = document.getElementById("consegna-box");
    if (!box) return;
    const txt = summaryText();
    if (!full) { const pre = box.querySelector("pre"); if (pre) pre.textContent = txt; return; }
    box.innerHTML = "";
    const pre = el("pre", { class: "riepilogo", id: "riepilogo" }, txt);
    const msg = el("div", { class: "feedback", role: "status" });
    const mark = () => { st.consegnato = true; save(); refresh(); };
    const copy = el("button", { class: "btn", type: "button" }, "📋 Copia il riepilogo");
    copy.onclick = async () => {
      try { await navigator.clipboard.writeText(summaryText()); msg.className = "feedback ok"; msg.textContent = "Copiato! Incollalo nella consegna del compito (Classroom, registro elettronico o email)."; mark(); }
      catch (e) { msg.className = "feedback ko"; msg.textContent = "Copia automatica non disponibile: seleziona il testo del riquadro e copialo a mano."; }
    };
    const print = el("button", { class: "btn ghost", type: "button" }, "🖨 Stampa / salva in PDF");
    print.onclick = () => {
      document.body.classList.add("print-summary");
      try { window.print(); mark(); } catch (e) { /* */ }
      setTimeout(() => document.body.classList.remove("print-summary"), 500);
      msg.className = "feedback"; msg.textContent = "Se non si apre la finestra di stampa, usa \"Copia il riepilogo\" oppure apri il sito dal link della scuola (GitHub Pages).";
    };
    const dl = el("button", { class: "btn ghost", type: "button" }, "⬇ Scarica .txt");
    dl.onclick = () => {
      try {
        const a = el("a", { href: URL.createObjectURL(new Blob([summaryText()], { type: "text/plain" })), download: `riepilogo-modulo${cfg.numero}-${(student().nome || "studente").replace(/\W+/g, "_")}.txt` });
        document.body.append(a); a.click(); a.remove(); mark();
      } catch (e) { msg.className = "feedback ko"; msg.textContent = "Download non disponibile qui: usa \"Copia il riepilogo\"."; }
    };
    box.append(pre, el("div", { class: "btn-row" }, copy, print, dl), msg);
  }

  /* ---------------- flashcard ---------------- */
  function flashcards(container, cards) {
    container = typeof container === "string" ? document.querySelector(container) : container;
    if (!cards) cards = [...document.querySelectorAll(".glossary dt")].map((dt) => ({ term: dt.textContent, def: dt.nextElementSibling.textContent }));
    let deck = A.shuffle(cards), i = 0, known = 0, review = 0;
    const card = el("button", { class: "flash", type: "button", "aria-live": "polite" });
    const info = el("div", { class: "progress-label" });
    const show = (flip = false) => {
      if (i >= deck.length) {
        card.innerHTML = `<span class="flash-front">Fine del mazzo!<br><small>Sapevi ${known} termini, ${review} da ripassare.</small></span>`;
        A.Progress.save(mod, "flashcard", known, deck.length);
        return;
      }
      card.classList.toggle("flipped", flip);
      card.innerHTML = flip ? `<span class="flash-back"><b>${esc(deck[i].term)}</b><br>${esc(deck[i].def)}</span>` : `<span class="flash-front">${esc(deck[i].term)}<br><small>tocca per vedere la definizione</small></span>`;
      info.textContent = `Carta ${i + 1} di ${deck.length} · la sapevo: ${known} · da ripassare: ${review}`;
    };
    card.onclick = () => i < deck.length && show(!card.classList.contains("flipped"));
    const yes = el("button", { class: "btn", type: "button" }, "✔ La sapevo");
    const no = el("button", { class: "btn ghost", type: "button" }, "↻ Da ripassare");
    yes.onclick = () => { if (i < deck.length) { known++; i++; show(); } };
    no.onclick = () => { if (i < deck.length) { review++; deck.push(deck[i]); i++; show(); } };
    const again = el("button", { class: "btn ghost", type: "button", onclick: () => { deck = A.shuffle(cards); i = known = review = 0; show(); } }, "↺ Rimescola");
    container.append(card, info, el("div", { class: "btn-row" }, yes, no, again));
    show();
  }

  /* ---------------- schema muto ---------------- */
  // Copia uno schema SVG, toglie le scritte e aggiunge numeri: lo studente abbina i nomi ai numeri.
  function muteDiagram(container, sourceSel, points, id) {
    container = typeof container === "string" ? document.querySelector(container) : container;
    const src = document.querySelector(sourceSel);
    const clone = src.cloneNode(true);
    clone.removeAttribute("id");
    clone.querySelectorAll("text").forEach((t) => t.remove());
    clone.querySelectorAll("[data-key]").forEach((n) => { n.removeAttribute("data-key"); n.classList.remove("hot", "active"); n.removeAttribute("tabindex"); n.removeAttribute("role"); });
    clone.querySelectorAll("[id]").forEach((n) => { if (n.tagName.toLowerCase() !== "pattern" && n.tagName.toLowerCase() !== "radialgradient" && n.tagName.toLowerCase() !== "lineargradient" && n.tagName.toLowerCase() !== "marker") n.removeAttribute("id"); });
    clone.setAttribute("aria-label", "Schema muto con numeri");
    const NS = "http://www.w3.org/2000/svg";
    points.forEach((p, i) => {
      const g = document.createElementNS(NS, "g");
      if (p.lx != null) { const ln = document.createElementNS(NS, "line"); Object.entries({ x1: p.x, y1: p.y, x2: p.lx, y2: p.ly, stroke: "#1d2433", "stroke-width": 1.5 }).forEach(([k, v]) => ln.setAttribute(k, v)); g.append(ln); }
      const cx = p.lx != null ? p.lx : p.x, cy = p.lx != null ? p.ly : p.y;
      const c = document.createElementNS(NS, "circle"); Object.entries({ cx, cy, r: 11, fill: "#1d2433", stroke: "#fff", "stroke-width": 2 }).forEach(([k, v]) => c.setAttribute(k, v));
      const t = document.createElementNS(NS, "text"); Object.entries({ x: cx, y: cy + 4, "text-anchor": "middle", "font-size": 12, "font-weight": 700, fill: "#fff" }).forEach(([k, v]) => t.setAttribute(k, v));
      t.textContent = i + 1; g.append(c, t); clone.append(g);
    });
    const fig = el("div", { class: "mute-fig" }); fig.append(clone);
    const act = el("div");
    container.append(el("div", { class: "grid-2" }, fig, act));
    A.match(act, points.map((p, i) => ({ term: p.name, def: `Struttura n. ${i + 1}` })), id, { ordered: true, hint: "Trascina ogni nome (o toccalo e poi tocca lo spazio) accanto al numero giusto dello schema." });
  }

  /* ---------------- avvio del percorso ---------------- */
  function init(conf) {
    cfg = conf; mod = conf.id;
    st = Object.assign({ cp: {}, open: {}, final: [], time: 0 }, allState()[mod] || {});
    steps = [...document.querySelectorAll("section[data-step]")];
    steps.forEach((s) => { if (!s.querySelector(":scope > .lock-msg")) s.querySelector(":scope > h2").after(el("div", { class: "lock-msg" })); });
    if (docente()) document.querySelector("main").prepend(el("div", { class: "box-key box-curious" }, el("strong", {}, "Modalità docente attiva."), " Tutte le sezioni sono sbloccate su questo dispositivo. Si disattiva dalla pagina docente."));
    renderAvvio();
    document.querySelectorAll(".checkpoint").forEach(renderCheckpoint);
    renderOpen();
    renderFinal();
    renderConsegna(true);
    document.addEventListener("anatomia:progress", refresh);
    refresh();
    startTimer();
  }

  /* ---------------- home: avanzamento per modulo ---------------- */
  function renderHome() {
    const all = allState(), pr = A.Progress.read();
    document.querySelectorAll("[data-progress]").forEach((box) => {
      const id = box.dataset.progress.split(":")[0];
      const s = all[id];
      const bar = box.querySelector(".progress > span"), lab = box.querySelector(".progress-label");
      if (!s && !pr[id]) { bar.style.width = "0"; lab.textContent = "Non ancora iniziato"; return; }
      const cps = s ? Object.keys(s.cp || {}).length : 0;
      const parts = [s && s.entry ? 1 : 0, cps, s && s.final && s.final.length ? 1 : 0, s && s.consegnato ? 1 : 0].reduce((a, b) => a + b, 0);
      bar.style.width = Math.round((parts / 7) * 100) + "%";
      const f = s && s.final && s.final.length ? ` · verifica: voto ${fmtVoto(voto(s.final[s.final.length - 1].score, s.final[s.final.length - 1].max))}` : "";
      lab.textContent = `${cps}/4 lezioni superate${f}${s && s.time ? " · " + fmtTime(s.time) : ""}`;
    });
  }

  /* Verifica di un riepilogo incollato dal docente: ricalcola il codice di controllo */
  function checkSummary(text) {
    const t = String(text).replace(/\r\n?/g, "\n").trim();
    const m = t.match(/\n*Codice di controllo: ([A-Z0-9-]+)\s*$/);
    if (!m) return null;
    const body = t.slice(0, m.index);
    return hashCode(body) === m[1];
  }

  window.Percorso = { init, renderHome, flashcards, muteDiagram, MODULI, docente, setDocente: (v) => store(DOC, !!v), fmtTime, checkSummary };
})();
