# Buffy per Siri

Sito web in italiano per usare Buffy (la skill Alexa personale di Matthias) da iPhone con Siri, senza aprire l'app di Alexa.

**Sito:** https://matthiasdantone-3ds.github.io/buffy-per-siri/

## Cosa c'è

- `index.html`, `styles.css`, `app.js`: sito statico, nessuna build, nessuna dipendenza. Funziona su GitHub Pages.
- `worker/ask-worker.js`: Cloudflare Worker pronto (indipendente). Espone `POST /ask` con corpo `{"text":"frase"}` e risponde `{"reply":"testo"}`.
- Pagina **Prova**: scrivi o detti una frase, vedi la risposta, la ascolti. Senza Worker usa un motore di prova locale.
- Pagina **Comando Siri**: copia il testo del Comando Rapido e l'indirizzo del Worker.
- Pagina **Guida iPhone**: passi uno per uno.
- Pagina **Come funziona**: perché AVS non è usato e cosa è realistico.

## Come funziona davvero

1. Siri prende la frase con «Detta testo».
2. La manda con `POST` a `https://<worker>/ask`.
3. Il Worker risponde con `{"reply": "..."}`.
4. Siri legge il campo `reply` ad alta voce.

La voce è quella di Siri. Alexa Voice Service richiede un prodotto/dispositivo registrato, Login with Amazon e audio del microfono, e non è un'API pubblica testo→voce di Alexa. La skill Buffy non può essere chiamata da fuori. Per questo il Worker ha l'endpoint `/ask` separato.

## Passi per Matthias

1. **Worker**: nel dashboard Cloudflare apri `BuffyBridge` → Modifica codice. Aggiungi la funzione `handleAsk` (la trovi nella scheda Guida iPhone) e chiamala quando il percorso è `/ask`. In alternativa crea un Worker nuovo e incolla tutto `worker/ask-worker.js`.
2. **Sito**: scheda Prova → attiva «Usa il mio Worker Cloudflare» → incolla l'indirizzo → prova una frase. Il pallino diventa verde.
3. **Comandi Rapidi**: crea il comando con le 4 azioni e aggiungilo a Siri con la frase «Chiedi a Buffy».

## Pubblicare una modifica

Il sito è nella radice del branch `main`. GitHub Pages serve direttamente questi file.

## Licenza

Uso personale di Matthias.
