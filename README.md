# 🧸 Cozy Diary

Un **diario virtuale cozy e personalizzabile**, fatto per Andre: scegli il tuo
personaggio, i colori si adattano a lui, scrivi le tue pagine con umore e
canzone ascoltata, e un promemoria ti ricorda di scrivere ogni giorno.

È un sito statico (HTML + CSS + JavaScript, niente da installare): funziona
benissimo su **GitHub Pages** e anche aprendo `index.html` sul computer.

## ✨ Cosa sa fare

### 🎨 Personaggio personalizzabile (due modi)
1. **Carica un'immagine** — viene mostrata in stile cozy, dentro una cornice
   morbida, e i **colori del diario vengono estratti automaticamente**
   dall'immagine (con canvas, nel browser). Usa solo immagini tue o che hai
   il permesso di usare: l'immagine resta nel tuo browser e non viene
   caricata da nessuna parte.
2. **Descrivi il personaggio** — scrivi com'è fatto (es. *"capelli castani,
   fiocco azzurro, felpa celeste, cuffie, stella gialla"*) e viene creato un
   **avatar illustrato originale in SVG** in base alle tue parole. Nessuna
   immagine protetta da copyright: il personaggio è disegnato dal codice.
   Parole riconosciute: capelli castani/biondi/neri/rossi/rosa/azzurri/viola,
   fiocco, cuffie, stella, gatto, orso, coniglio, occhiali, corona,
   felpa azzurra/rosa/verde/viola/gialla/rossa, guance rosa.

### 🌈 Colori
- **Automatici** dal personaggio (dall'immagine caricata o dall'avatar generato)
- **Manuali**: colore principale, colore morbido, sfondo e accento
- Pulsante per tornare all'azzurro pastello iniziale

### 📖 Pagine di diario
- Data, titolo, testo, **umore** (felice, tranquillo, innamorato, triste,
  stanco, natalizio) e **canzone ascoltata**
- Modifica, elimina e cerca tra le pagine
- Salvate in **localStorage**: restano nel tuo browser, nessuno le vede

### ⏰ Promemoria per scrivere
- Ora + messaggio personalizzato, ogni giorno
- **Notifica del browser** se dai il permesso (funziona mentre la pagina è
  aperta); altrimenti un avviso dentro la pagina
- Attiva/disattiva ed elimina ogni promemoria

### 📊 Statistiche
- Pagine scritte, giorni di fila, parole totali, umore più frequente
- Canzoni più ascoltate
- **Esporta/importa** un backup JSON delle tue pagine

## 🚀 Come pubblicarlo su GitHub Pages

1. Crea una nuova repository su GitHub (es. `cozy-diary`).
2. Carica questi file nella repository: `index.html`, `style.css`, `app.js`,
   `README.md`.
3. Vai in **Settings → Pages**, scegli **Deploy from a branch**, branch
   `main`, cartella `/ (root)`, e salva.
4. Dopo circa un minuto il diario sarà online a un indirizzo tipo
   `https://TUO-USERNAME.github.io/cozy-diary/`.

Per provarlo senza pubblicare: apri `index.html` con il browser, oppure
avvia un piccolo server locale, ad esempio `python3 -m http.server`.

## 📁 Struttura

| File | Cosa contiene |
|---|---|
| `index.html` | La pagina: diario, personaggio, promemoria, statistiche |
| `style.css` | Stile cozy azzurro/pastello, responsive, colori via variabili CSS |
| `app.js` | Tutta la logica: pagine, colori, avatar SVG, promemoria, statistiche |
| `README.md` | Questo file |

## 🤖 Prossimo passo: collegare un'AI

Al momento il personaggio "descritto a parole" è un avatar SVG originale
generato dal codice in base alle parole chiave, e i colori sono estratti
dall'immagine con canvas. Per avere una **vera AI** che disegna il
personaggio dalla descrizione (o trasforma una foto in stile cozy) serve un
servizio di generazione immagini, e quel servizio richiede una **chiave API
personale dell'utente**.

Regole importanti:

- **Mai mettere una chiave API nel codice di questa repository.** Se la repo
  è pubblica su GitHub Pages, chiunque potrebbe leggerla e usarla a tue spese.
- La chiave deve essere **tua personale**, creata da te sul sito del servizio
  AI che scegli, e va tenuta segreta.
- Il modo sicuro per usarla in un sito statico è farla inserire all'utente
  in un campo della pagina e salvarla solo nel suo browser (localStorage),
  oppure usare un piccolo server/proxy che custodisce la chiave e inoltra le
  richieste.
- Prima di collegare un servizio, controlla i suoi costi e le sue regole
  sull'uso delle immagini (niente personaggi o foto protette da copyright
  senza permesso).

Quando vorrai fare questo passo, si potrà aggiungere una sezione
"Collega la tua AI" dove incolli la tua chiave personale (salvata solo nel
tuo browser) e il pulsante "Genera personaggio" userà quella.

## 🔒 Privacy

- Nessun dato lascia il browser: pagine, personaggio, colori e promemoria
  sono salvati in localStorage sul tuo dispositivo.
- Nessuna chiave API è presente in questo codice.
- Se cambi browser o dispositivo, usa **Esporta JSON** per portare con te le
  tue pagine.

---

Fatto con 🧸 per Andre.
