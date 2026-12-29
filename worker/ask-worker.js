// BuffyAsk — Cloudflare Worker per "Buffy per Siri"
// Endpoint: POST /ask  con corpo JSON { "text": "la tua frase" }
// Risposta: JSON { "reply": "testo della risposta", "source": "buffyask" }
// CORS aperto: il sito su GitHub Pages e il Comando Rapido possono chiamarlo.

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "POST, GET, OPTIONS",
  "access-control-allow-headers": "content-type",
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", ...CORS },
  });
}

function oraItaliana() {
  return new Date().toLocaleTimeString("it-IT", {
    timeZone: "Europe/Rome",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function dataItaliana() {
  return new Date().toLocaleDateString("it-IT", {
    timeZone: "Europe/Rome",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

// Conti semplici: "quanto fa 12 per 8", "5 + 3", "20 diviso 4"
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

function rispondi(text) {
  const t = text.toLowerCase().trim();

  if (!t) return "Non ho sentito niente. Prova a scrivere una frase.";

  if (/^(ciao|ehi|buongiorno|buonasera|salve|hey)\b/.test(t)) {
    return "Ciao Matthias! Sono Buffy. Chiedimi l'ora, un conto o una barzelletta.";
  }
  if (/(come stai|come va)/.test(t)) {
    return "Sto bene, grazie. Sono pronto a rispondere. Tu come stai?";
  }
  if (/(chi sei|come ti chiami|presentati)/.test(t)) {
    return "Sono Buffy, la tua assistente personale. Rispondo alle tue frasi dal Worker Cloudflare.";
  }
  if (/(che ore|che ora|che ore sono|dimmi l'ora)/.test(t)) {
    return "Sono le " + oraItaliana() + ".";
  }
  if (/(che giorno|che data|quanti ne abbiamo|data di oggi)/.test(t)) {
    return "Oggi è " + dataItaliana() + ".";
  }
  if (/meteo|tempo|piove|piover|temperatura/.test(t)) {
    return "Il meteo non è collegato. Posso dirti l'ora, fare un conto o raccontare una barzelletta.";
  }
  if (/barzelletta|battuta|fammi ridere/.test(t)) {
    return "Che cosa dice un informatico quando esce di casa? «Vado a fare un giro in rete».";
  }
  if (/grazie/.test(t)) return "Prego! Chiamami quando vuoi.";
  if (/^(spegni|accendi|apri|chiudi)\b|luce|lampada/.test(t)) {
    return "Comando per la casa non collegato: in questa versione posso solo rispondere a voce. Se vuoi, colleghiamo la tua skill Buffy qui.";
  }
  if (/aiuto|cosa sai fare|comandi/.test(t)) {
    return "So dire l'ora, la data, fare conti semplici, raccontare una barzelletta e rispondere a saluti.";
  }

  const conto = calcola(t);
  if (conto) return conto;

  return "Ho ricevuto: «" + text.trim() + "». Questa è la risposta del Worker BuffyAsk. Ora collega qui la tua logica per rispondere meglio.";
}

export default {
  async fetch(request) {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS });
    }

    if (url.pathname === "/ask" && request.method === "POST") {
      let text = "";
      try {
        const ct = request.headers.get("content-type") || "";
        if (ct.includes("application/json")) {
          const body = await request.json();
          text = typeof body.text === "string" ? body.text : "";
        } else {
          const body = await request.text();
          text = body;
        }
      } catch {
        return json({ error: "Corpo non valido. Manda JSON: {\"text\":\"ciao\"}" }, 400);
      }
      return json({ reply: rispondi(text), source: "buffyask" });
    }

    if (url.pathname === "/ask" && request.method === "GET") {
      const q = url.searchParams.get("text") || "";
      return json({ reply: rispondi(q), source: "buffyask" });
    }

    if (url.pathname === "/" || url.pathname === "") {
      return new Response(
        "BuffyAsk attivo. POST /ask con JSON {\"text\":\"la tua frase\"}.",
        { status: 200, headers: { "content-type": "text/plain; charset=utf-8", ...CORS } }
      );
    }

    return json({ error: "Percorso non trovato. Usa POST /ask." }, 404);
  },
};
