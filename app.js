/* Buffy per Siri — logica del sito (nessuna dipendenza) */
(function () {
  "use strict";

  const DEFAULT_WORKER = "https://buffybridge.dantonmatthias.workers.dev";
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  const S = {
    workerUrl: DEFAULT_WORKER,
    useWorker: false,
    autoSpeak: true,
  };

  /* ---------- memoria ---------- */
  function loadSettings() {
    try {
      const raw = localStorage.getItem("buffy-siri");
      if (!raw) return;
      const v = JSON.parse(raw);
      if (typeof v.workerUrl === "string" && v.workerUrl) S.workerUrl = v.workerUrl;
      S.useWorker = !!v.useWorker;
      S.autoSpeak = v.autoSpeak !== false;
    } catch (_) {}
  }
  function saveSettings() {
    try {
      localStorage.setItem("buffy-siri", JSON.stringify(S));
    } catch (_) {}
  }

  /* ---------- motore di prova locale ---------- */
  function ora() {
    return new Date().toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" });
  }
  function data() {
    return new Date().toLocaleDateString("it-IT", {
      weekday: "long", day: "numeric", month: "long", year: "numeric",
    });
  }
  function calcola(t) {
    const m = t.match(/(-?\d+(?:[.,]\d+)?)\s*(più|\+|meno|-|per|\*|x|diviso|fratto|\/)\s*(-?\d+(?:[.,]\d+)?)/);
    if (!m) return null;
    const a = parseFloat(m[1].replace(",", "."));
    const b = parseFloat(m[3].replace(",", "."));
    const op = m[2];
    let r;
    if (op === "più" || op === "+") r = a + b;
    else if (op === "meno" || op === "-") r = a - b;
    else if (op === "per" || op === "*" || op === "x") r = a * b;
    else {
      if (b === 0) return "Non posso dividere per zero.";
      r = a / b;
    }
    r = Math.round(r * 10000) / 10000;
    return "Fa " + String(r).replace(".", ",") + ".";
  }

  function localAnswer(text) {
    const t = text.toLowerCase().trim();
    if (!t) return "Non ho sentito niente. Prova a scrivere una frase.";
    if (/^(ciao|ehi|buongiorno|buonasera|salve|hey)\b/.test(t))
      return "Ciao Matthias! Sono Buffy, in modalità prova. Chiedimi l'ora, un conto o una barzelletta.";
    if (/(come stai|come va)/.test(t))
      return "Sto bene, grazie. Sono pronto a rispondere. Tu come stai?";
    if (/(chi sei|come ti chiami|presentati)/.test(t))
      return "Sono Buffy, la tua assistente personale. In questo momento rispondo con il motore di prova del sito.";
    if (/(che ore|che ora|che ore sono|dimmi l'ora)/.test(t))
      return "Sono le " + ora() + ".";
    if (/(che giorno|che data|quanti ne abbiamo|data di oggi)/.test(t))
      return "Oggi è " + data() + ".";
    if (/meteo|tempo|piove|piover|temperatura/.test(t))
      return "Il meteo non è collegato. Posso dirti l'ora, fare un conto o raccontare una barzelletta.";
    if (/barzelletta|battuta|fammi ridere/.test(t))
      return "Che cosa dice un informatico quando esce di casa? «Vado a fare un giro in rete».";
    if (/grazie/.test(t)) return "Prego! Chiamami quando vuoi.";
    if (/^(spegni|accendi|apri|chiudi)\b|luce|lampada/.test(t))
      return "Comandi per la casa non collegati. In questa versione posso rispondere a voce. Se vuoi, colleghiamo la tua skill Buffy qui.";
    if (/aiuto|cosa sai fare|comandi/.test(t))
      return "So dire l'ora, la data, fare conti semplici, raccontare una barzelletta e rispondere a saluti.";
    const c = calcola(t);
    if (c) return c;
    return "Ho capito: «" + text.trim() + "». In modalità prova non ho internet. Con il Worker collegato e il Comando Rapido, questa risposta la senti a voce.";
  }

  /* ---------- Worker ---------- */
  async function workerAnswer(text) {
    const base = S.workerUrl.trim().replace(/\/+$/, "");
    if (!base) throw new Error("Indirizzo Worker mancante");
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 8000);
    try {
      const res = await fetch(base + "/ask", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text: text }),
        signal: ctrl.signal,
      });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const data = await res.json();
      if (!data || typeof data.reply !== "string" || !data.reply.trim()) throw new Error("Risposta non valida");
      return data.reply.trim();
    } finally {
      clearTimeout(timer);
    }
  }

  async function answer(text) {
    if (S.useWorker) {
      try {
        const reply = await workerAnswer(text);
        setStatus(true);
        return { reply: reply, source: "worker" };
      } catch (err) {
        setStatus(false);
        return { reply: localAnswer(text), source: "demo", note: "Worker non raggiungibile: risposta di prova" };
      }
    }
    setStatus(false);
    return { reply: localAnswer(text), source: "demo" };
  }

  /* ---------- stato ---------- */
  function setStatus(live) {
    const el = $("#status");
    if (!el) return;
    if (live) {
      el.textContent = "Worker collegato";
      el.className = "pill pill-live";
    } else {
      el.textContent = "Modalità prova";
      el.className = "pill pill-demo";
    }
  }

  /* ---------- chat ---------- */
  const chat = () => $("#chat");

  function addMsg(role, text) {
    const box = document.createElement("div");
    box.className = "msg " + role;
    if (role === "user") {
      const p = document.createElement("p");
      p.textContent = text;
      box.appendChild(p);
    } else {
      const who = document.createElement("span");
      who.className = "who";
      who.textContent = "Buffy";
      const p = document.createElement("p");
      p.textContent = text;
      box.appendChild(who);
      box.appendChild(p);
    }
    chat().appendChild(box);
    chat().scrollTop = chat().scrollHeight;
    return box;
  }

  function addBot(text, source, note) {
    const box = addMsg("bot", text);
    const p = $("p", box);
    const meta = document.createElement("div");
    meta.className = "meta";
    const tag = document.createElement("span");
    tag.className = "tag";
    tag.textContent = source === "worker" ? "dal tuo Worker" : (note || "risposta di prova");
    meta.appendChild(tag);
    const play = document.createElement("button");
    play.type = "button";
    play.textContent = "▸ Ascolta";
    play.addEventListener("click", () => speak(p.textContent));
    meta.appendChild(play);
    box.appendChild(meta);
    chat().scrollTop = chat().scrollHeight;
  }

  /* ---------- voce ---------- */
  let itVoice = null;
  function pickVoice() {
    if (!("speechSynthesis" in window)) return;
    const voices = window.speechSynthesis.getVoices() || [];
    if (!voices.length) return;
    itVoice =
      voices.find((v) => /^it[-_]IT/i.test(v.lang) && /premium|enhanced|siri|alice|elsa|luca/i.test(v.name)) ||
      voices.find((v) => /^it/i.test(v.lang)) ||
      null;
  }
  if ("speechSynthesis" in window) {
    pickVoice();
    window.speechSynthesis.onvoiceschanged = pickVoice;
  }
  function speak(text) {
    if (!("speechSynthesis" in window)) {
      toast("Lettura vocale non disponibile in questo browser");
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = "it-IT";
      u.rate = 1.02;
      if (itVoice) u.voice = itVoice;
      window.speechSynthesis.speak(u);
    } catch (_) {
      toast("Non riesco a leggere ad alta voce");
    }
  }

  /* ---------- invio ---------- */
  let busy = false;
  async function ask(text) {
    const clean = (text || "").trim();
    if (!clean || busy) return;
    busy = true;
    $("#send").disabled = true;
    addMsg("user", clean);
    $("#phrase").value = "";
    autoGrow();

    const typing = addMsg("bot", "…");
    typing.classList.add("typing");

    const t0 = Date.now();
    let out;
    try {
      out = await answer(clean);
    } catch (e) {
      out = { reply: localAnswer(clean), source: "demo", note: "Errore: risposta di prova" };
    }
    const wait = Math.max(0, 260 - (Date.now() - t0));
    setTimeout(() => {
      typing.remove();
      addBot(out.reply, out.source, out.note);
      if (S.autoSpeak) speak(out.reply);
      busy = false;
      $("#send").disabled = false;
    }, wait);
  }

  /* ---------- microfono ---------- */
  let rec = null;
  let listening = false;
  function setupMic() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const btn = $("#mic");
    if (!SR) {
      btn.addEventListener("click", () => toast("Dettatura non supportata qui. Usa la tastiera del microfono."));
      return;
    }
    btn.addEventListener("click", () => {
      if (listening && rec) {
        try { rec.stop(); } catch (_) {}
        return;
      }
      rec = new SR();
      rec.lang = "it-IT";
      rec.interimResults = true;
      rec.continuous = false;
      rec.maxAlternatives = 1;
      const phrase = $("#phrase");
      let base = phrase.value;

      rec.onstart = () => {
        listening = true;
        btn.classList.add("is-listening");
        phrase.placeholder = "Ti ascolto…";
      };
      rec.onresult = (ev) => {
        let text = "";
        for (let i = ev.resultIndex; i < ev.results.length; i++) {
          text += ev.results[i][0].transcript;
        }
        phrase.value = (base ? base + " " : "") + text;
        autoGrow();
      };
      rec.onerror = (ev) => {
        if (ev.error === "not-allowed" || ev.error === "service-not-allowed") {
          toast("Permetti il microfono a Safari nelle Impostazioni");
        } else if (ev.error !== "aborted" && ev.error !== "no-speech") {
          toast("Non ho sentito bene, riprova");
        }
      };
      rec.onend = () => {
        listening = false;
        btn.classList.remove("is-listening");
        phrase.placeholder = "Es. che ore sono…";
        const v = phrase.value.trim();
        if (v) ask(v);
      };
      try { rec.start(); } catch (_) { toast("Microfono occupato, riprova"); }
    });
  }

  /* ---------- copia ---------- */
  function toast(msg) {
    let el = $(".toast");
    if (!el) {
      el = document.createElement("div");
      el.className = "toast";
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add("is-on");
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.remove("is-on"), 1900);
  }

  async function copy(text, okMsg) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        ta.remove();
      }
      toast(okMsg || "Copiato");
    } catch (_) {
      toast("Seleziona il testo e copialo a mano");
    }
  }

  /* ---------- testi dinamici ---------- */
  function workerBase() {
    return (S.workerUrl || DEFAULT_WORKER).trim().replace(/\/+$/, "");
  }

  function shortcutRecipe() {
    const url = workerBase() + "/ask";
    return (
      "COMANDO RAPIDO — «Chiedi a Buffy»\n" +
      "1. Detta testo\n" +
      "     Testo: Testo dettato\n" +
      "2. Ottieni contenuto di URL\n" +
      "     URL: " + url + "\n" +
      "     Metodo: POST\n" +
      "     Corpo: JSON\n" +
      "     Campo: text = Testo dettato\n" +
      "3. Ottieni valore dal dizionario\n" +
      "     Chiave: reply\n" +
      "4. Parla testo\n" +
      "     Testo: Valore dal dizionario\n" +
      "5. Aggiungi a Siri: «Chiedi a Buffy»"
    );
  }

  const WORKER_SNIPPET =
    "// Aggiungi questa funzione al tuo Worker BuffyBridge\n" +
    "// e chiamala all'inizio del gestore fetch:\n\n" +
    "async function handleAsk(request) {\n" +
    "  const cors = {\n" +
    "    'access-control-allow-origin': '*',\n" +
    "    'access-control-allow-methods': 'POST, GET, OPTIONS',\n" +
    "    'access-control-allow-headers': 'content-type'\n" +
    "  };\n" +
    "  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });\n" +
    "  const text = request.method === 'POST'\n" +
    "    ? ((await request.json().catch(() => ({}))).text || '')\n" +
    "    : (new URL(request.url).searchParams.get('text') || '');\n" +
    "  return new Response(JSON.stringify({\n" +
    "    reply: 'Ho ricevuto: ' + text,\n" +
    "    source: 'buffybridge'\n" +
    "  }), { headers: { ...cors, 'content-type': 'application/json; charset=utf-8' } });\n" +
    "}\n\n" +
    "// Nel tuo fetch, prima del resto:\n" +
    "// if (new URL(request.url).pathname === '/ask') return handleAsk(request);";

  function refreshTexts() {
    const recipe = $("#shortcutRecipe");
    if (recipe) recipe.textContent = shortcutRecipe();
    const snip = $("#workerSnippet");
    if (snip) snip.textContent = WORKER_SNIPPET;
  }

  /* ---------- UI ---------- */
  function autoGrow() {
    const ta = $("#phrase");
    ta.style.height = "auto";
    ta.style.height = Math.min(ta.scrollHeight, 140) + "px";
  }

  function switchTab(name) {
    $$(".tab").forEach((b) => {
      const on = b.dataset.tab === name;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-selected", on ? "true" : "false");
    });
    $$(".panel").forEach((p) => p.classList.toggle("is-active", p.id === "tab-" + name));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function init() {
    loadSettings();

    $$(".tab").forEach((b) => b.addEventListener("click", () => switchTab(b.dataset.tab)));

    const useW = $("#useWorker");
    const wUrl = $("#workerUrl");
    const autoS = $("#autoSpeak");
    useW.checked = S.useWorker;
    wUrl.value = S.workerUrl;
    autoS.checked = S.autoSpeak;

    useW.addEventListener("change", () => {
      S.useWorker = useW.checked;
      saveSettings();
      if (!S.useWorker) setStatus(false);
      toast(S.useWorker ? "Il sito userà il tuo Worker" : "Modalità prova attiva");
    });
    wUrl.addEventListener("input", () => {
      const v = wUrl.value.trim();
      S.workerUrl = v || DEFAULT_WORKER;
      saveSettings();
      refreshTexts();
    });
    autoS.addEventListener("change", () => {
      S.autoSpeak = autoS.checked;
      saveSettings();
    });

    const phrase = $("#phrase");
    $("#composer").addEventListener("submit", (ev) => {
      ev.preventDefault();
      ask(phrase.value);
    });
    phrase.addEventListener("input", autoGrow);
    phrase.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" && !ev.shiftKey) {
        ev.preventDefault();
        ask(phrase.value);
      }
    });

    $$(".chip").forEach((c) =>
      c.addEventListener("click", () => {
        phrase.value = c.textContent;
        autoGrow();
        ask(c.textContent);
      })
    );

    $("#clearChat").addEventListener("click", () => {
      chat().innerHTML = "";
      addMsg("bot", "Chat pulita. Scrivimi una frase nuova.");
    });

    $("#copyShortcut").addEventListener("click", () => copy(shortcutRecipe(), "Comando Rapido copiato"));
    $("#copyUrl").addEventListener("click", () => copy(workerBase() + "/ask", "Indirizzo copiato"));
    $("#copySnippet").addEventListener("click", () => copy(WORKER_SNIPPET, "Codice copiato"));

    refreshTexts();
    setupMic();
    autoGrow();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
