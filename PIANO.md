# UrLife — Piano a blocchi

> Riferimenti: `PROMPT-APP.md` (prompt + regole di lavoro), `DECISIONI.md` (risposte alle domande), `handoff.md` (stato e prossimi passi).
> **Stato:** tutti i blocchi (00–23) completati. Il piano è chiuso; eventuali migliorie vanno concordate (vedi "Idee future").
> Ogni blocco: compila (`npm run build` senza errori), test passano (`npm test`), verificato nel browser, commit "Blocco XX — titolo", push.

## Checklist

- [x] Blocco 00 — Setup progetto
- [x] Blocco 01 — Design tokens, temi base e componenti UI
- [x] Blocco 02 — Layout e navigazione (PC + telefono)
- [x] Blocco 03 — Modello dati Dexie e livello repository
- [x] Blocco 04 — Personale: dipendenze (inserimento)
- [x] Blocco 05 — Personale: statistiche dipendenze
- [x] Blocco 06 — Personale: to-do giornaliero
- [x] Blocco 07 — Money: movimenti
- [x] Blocco 08 — Money: panoramica mensile e box settimanale
- [x] Blocco 09 — Sonno
- [x] Blocco 10 — Obiettivi: struttura, orizzonti e gerarchia
- [x] Blocco 11 — Obiettivi: progresso automatico e obiettivi Money
- [x] Blocco 12 — Check-in: flusso domande, streak e promemoria in app
- [x] Blocco 13 — Check-in: grafici e heatmap
- [x] Blocco 14 — Calendario: griglia e viste
- [x] Blocco 15 — Calendario: interazioni, ricorrenze e integrazione to-do
- [x] Blocco 16 — Fitness: scheda e modalità allenamento
- [x] Blocco 17 — Fitness: corsa
- [x] Blocco 18 — Fitness: alimentazione e calorie
- [x] Blocco 19 — Fitness: peso e obiettivi fitness
- [x] Blocco 20 — Home dashboard e inserimento rapido
- [x] Blocco 21 — Impostazioni: aspetto e temi
- [x] Blocco 22 — Impostazioni: gestione dati, categorie e backup
- [x] Blocco 23 — PWA, notifiche, README e deploy

---

## Dettaglio

### Blocco 00 — Setup progetto
- Vite + React + TypeScript, Tailwind, ESLint/Prettier, Vitest.
- Dipendenze: dexie, dexie-react-hooks, recharts, date-fns, @dnd-kit, react-router, vite-plugin-pwa (configurato nel Blocco 23).
- Struttura cartelle `src/features/{home,personale,fitness,money,sonno,obiettivi,checkin,calendario,impostazioni}`, `src/components`, `src/db`, `src/lib`.
- Font Manrope self-hosted.
- **Finito quando:** `npm run dev` mostra una pagina "UrLife", `npm run build` e `npm test` passano.

### Blocco 01 — Design tokens, temi base e componenti UI
- Variabili CSS per tutti i colori (accent, sfondo, superfici, testo, bordi, stati, colori di sezione), palette chiara e scura, collegate a Tailwind; helper per leggere i token da Recharts.
- Componenti condivisi nello stile degli screenshot: Card (piena e "incassata"), Button (pill, tondo con alone), SegmentedControl, ProgressBar, ProgressRing, Modal/BottomSheet, Input, Toast, EmptyState, NumberStepper.
- Pagina interna `/dev/ui` con tutti i componenti.
- **Finito quando:** su `/dev/ui` vedo tutti i componenti in chiaro e scuro, e cambiando una variabile CSS cambia tutto.

### Blocco 02 — Layout e navigazione (PC + telefono)
- Routing per tutte le sezioni (pagine vuote con stato vuoto).
- PC ≥768px: sidebar grafite stile Screen 1, toggle chiaro/scuro/auto, "+" nell'header.
- Telefono <768px: bottom bar a pillola (Home, Personale, Money, Obiettivi, Calendario) + "Altro" (Sonno, Fitness, Check-in, Impostazioni), FAB "+" (sheet vuoto per ora).
- Preferenza tema salvata (localStorage, poi DB).
- **Finito quando:** navigo in tutte le sezioni su PC e su telefono (viewport 390px) e il tema resta dopo il ricaricamento.

### Blocco 03 — Modello dati Dexie e livello repository
- `src/db/db.ts` con tutte le tabelle e tipi TS; tutti i record hanno `id` (UUID), `createdAt`, `updatedAt`, `deletedAt` (predisposti per sync futura).
- Repository + hook per entità (`useX`, `xRepo.add/update/remove`).
- Utilità date: "giorno logico" con cambio alle 04:00, settimana da lunedì, formati italiani.
- Seed delle dipendenze di esempio e delle categorie di default al primo avvio.
- Test unitari utilità date.
- **Finito quando:** test passano; in DevTools IndexedDB vedo tabelle e seed.

### Blocco 04 — Personale: dipendenze (inserimento)
- Aggiungi/modifica/archivia/elimina dipendenze (nome, emoji, colore, tipo, limite).
- Conteggio: +1/–1 con timestamp, storico dei timestamp modificabile.
- Tempo: minuti manuali oppure timer start/stop persistente.
- Card gialla ≥80% del limite, rossa oltre.
- **Finito quando:** aggiungo 3 sigarette, ricarico, sono ancora 3; il timer continua dopo il ricaricamento; la card cambia colore col limite.

### Blocco 05 — Personale: statistiche dipendenze
- Grafico a barre 7/30 giorni con linea del limite, media giornaliera, confronto con la settimana precedente (↑/↓ %), streak sotto il limite.
- Spesa del mese in categoria Sigarette sulla card Sigarette (si attiva quando esiste Money).
- **Finito quando:** con dati inseriti a mano (date diverse) i numeri sono corretti; test unitari su streak e confronto.

### Blocco 06 — Personale: to-do giornaliero
- Selettore Oggi/Domani/data; aggiungi, modifica, elimina, spunta, riordina con drag.
- Barra di progresso + animazione coriandoli al 100%.
- Task non completate dei giorni passati: stato storico + "Sposta a domani".
- Task ricorrenti (ogni giorno / giorni specifici) generate all'apertura del giorno.
- Storico: % di giorni al 100% e streak.
- **Finito quando:** creo una task per domani, cambio data, la trovo; una ricorrente appare ogni giorno; il riordino resta dopo il ricaricamento.

### Blocco 07 — Money: movimenti
- Entrate (fonte) e uscite (categoria + descrizione con suggerimenti dalle descrizioni già usate).
- Categorie/fonti di default + crearne di nuove al volo.
- Lista filtrabile per mese, tipo, categoria/fonte; modifica ed eliminazione.
- Movimenti ricorrenti mensili con conferma.
- **Finito quando:** aggiungo una spesa "Monster", la seconda volta mi viene suggerita, la ritrovo dopo il ricaricamento e i filtri funzionano.

### Blocco 08 — Money: panoramica mensile e box settimanale
- Selettore mese, totali, rimanenza.
- Torta principale (rosso uscite / verde rimasti, con avviso se uscite > entrate), donut per categoria, entrate per fonte, barre ultimi 6 mesi.
- Box "Dove sono andati i soldi" (spesa più grande, acquisto più frequente con descrizione normalizzata, categoria top + confronto con la settimana precedente).
- **Finito quando:** i grafici corrispondono ai movimenti inseriti; test unitari sul box settimanale.

### Blocco 09 — Sonno
- Inserimento ora a letto/sveglia (gestisce la mezzanotte; notte = giorno della sveglia), qualità 1–5, note.
- Target in impostazioni di sezione: ora a letto, sveglia, ore.
- Stile Screen 3: KPI grandi, navigazione ‹ settimana ›, tab a pillola.
- Grafici: ore 7/30 giorni con linea obiettivo; barre fluttuanti degli orari.
- Medie, punteggio di regolarità, scostamento dai target, debito di sonno settimanale.
- **Finito quando:** inserisco 23:40→07:10 e vedo 7h 30m sul giorno giusto; test unitari su durata, regolarità, debito.

### Blocco 10 — Obiettivi: struttura, orizzonti e gerarchia
- Entità obiettivo unica (titolo, perché, orizzonte, scadenza, area, tipo di progresso: checklist / numerico / collegato, stato, padre).
- Layout Screen 4: PC 3 colonne + dettaglio laterale; telefono 3 tab + dettaglio.
- Ordinamento per priorità poi scadenza, giorni rimanenti, badge "in ritardo", stati, archivio completati, progresso aggregato dei padri.
- **Finito quando:** creo un obiettivo lungo con due figli, spunto gli step e il padre si aggiorna; l'ordinamento è corretto.

### Blocco 11 — Obiettivi: progresso automatico e obiettivi Money
- Motore di "fonti dati" per obiettivi collegati (Money entrate/uscite del mese, Sonno ore medie; Fitness aggiunto nei Blocchi 16–19).
- Obiettivo entrate mensili e tetto uscite: creati/modificati da Money e da Obiettivi (stessa entità), rinnovo mensile con storico, barra gialla 80% / rossa 100%, toast + badge.
- Banner di conferma completamento per obiettivi collegati al 100%.
- **Finito quando:** imposto un tetto di 100 €, aggiungo spese per 120 €, vedo barra rossa, toast e badge sia in Money sia in Obiettivi.

### Blocco 12 — Check-in: flusso domande, streak e promemoria in app
- Domande configurabili nel DB (le 5 di default), una per schermata, risposte a un tap.
- Domanda 4 mostra il riepilogo dipendenze di oggi; domande 1–3 obbligatorie.
- Riepilogo finale + streak; check-in in ritardo fino alle 12:00 del giorno dopo.
- Fallback: modal dopo l'orario del check-in (una volta per apertura) + banner in Home.
- **Finito quando:** completo un check-in, la streak sale, dopo le 21:00 senza check-in compare il modal.

### Blocco 13 — Check-in: grafici e heatmap
- Grafico a linee normalizzato 1–10 (giornata, energia, lavoro + domande numeriche personalizzate), linee attivabili.
- Viste Settimana/Mese/3 mesi con frecce; tap su un punto → risposte complete.
- Heatmap mensile, medie, giorno della settimana migliore/peggiore.
- **Finito quando:** con più check-in in giorni diversi grafico e heatmap sono corretti.

### Blocco 14 — Calendario: griglia e viste
- Clone di Google Calendar: header (Oggi, ‹ ›, titolo, selettore vista), sidebar PC con mini-calendario e categorie con checkbox.
- Viste Giorno, 3 giorni (default telefono), Settimana (default PC), Mese, Programma.
- Griglia 00–24 a slot di 15 min, linea rossa dell'ora attuale, scroll automatico.
- Eventi sovrapposti affiancati; dettaglio/modifica evento (titolo, data, orari, tutto il giorno, categoria, descrizione).
- **Finito quando:** creo un evento dal form, lo vedo in tutte le viste; due eventi sovrapposti sono affiancati.

### Blocco 15 — Calendario: interazioni, ricorrenze e integrazione to-do
- Click & drag per creare, click singolo → popover rapido; drag per spostare, ridimensionare dal bordo; long-press su touch.
- Ricorrenze RRULE (giornaliera, settimanale, giorni specifici, mensile) con eccezioni e "solo questo / questo e successivi / tutti".
- To-do → blocco nel calendario (pulsante "Pianifica" + trascinamento su PC).
- **Finito quando:** creo un evento trascinando, lo sposto e ridimensiono; una ricorrente settimanale appare ogni settimana; una to-do diventa un blocco.

### Blocco 16 — Fitness: scheda e modalità allenamento
- Stile Screen 2 (card impilate, 2–3 colonne su PC), tab Scheda/Corsa/Alimentazione/Peso.
- Scheda attiva con giorni assegnati ai giorni della settimana; esercizi (serie, rip/range, kg, recupero, note) con drag.
- Card "Allenamento di oggi" + modalità allenamento (serie spuntabili, valori precompilati, timer di recupero con suono/vibrazione).
- Storico sessioni, progressione carichi con record, allenamenti/settimana, heatmap del mese, "Aggiungi al calendario".
- **Finito quando:** completo una sessione, la vedo nello storico e nel grafico del carico; la sessione successiva è precompilata.

### Blocco 17 — Fitness: corsa
- Inserimento rapido (data, km con virgola, durata, note), passo medio.
- Classifica per distanza (🥇🥈🥉) e per passo, filtri sempre/anno/mese.
- Grafico km Settimana/Mese/Anno con frecce e dettaglio al tap; statistiche e streak di settimane.
- **Finito quando:** inserisco 3 corse, classifica e grafici sono corretti; test unitari su passo e aggregazioni.

### Blocco 18 — Fitness: alimentazione e calorie
- Profilo (età, sesso, altezza, attività, peso obiettivo + data) → BMR Mifflin-St Jeor, TDEE, target con deficit configurabile, proteine; spiegazione del calcolo, override manuale, avvisi (mai sotto BMR, max ~1%/settimana, data suggerita).
- Diario per pasto; alimenti salvati (kcal per 100 g o porzione); pasti ricorrenti; copia pasti di ieri.
- Anello kcal verde/giallo/rosso con messaggio, barre macro; storico 7/30 con linea target, giorni entro target, deficit settimanale.
- **Finito quando:** i calcoli coincidono con un calcolo a mano (test unitari); aggiungo un alimento salvato con un tap.

### Blocco 19 — Fitness: peso e obiettivi fitness
- Inserimento peso; grafico in cima con zoom Giorni/Settimane/Mesi/Tutto, frecce, rotella/pinch su PC, linea obiettivo tratteggiata, media mobile 7 gg, tratto verde/rosso, tooltip con differenza.
- Statistiche sotto il grafico + data stimata di arrivo; il target kcal si aggiorna col nuovo peso.
- Obiettivi fitness (stessa entità degli Obiettivi, area Fitness) divisi per orizzonte; fonti dati automatiche: peso, giorni entro calorie, allenamenti/settimana, carico esercizio, km di corsa.
- **Finito quando:** un obiettivo "arrivare a X kg" creato qui compare in Obiettivi con badge Fitness e si aggiorna inserendo il peso.

### Blocco 20 — Home dashboard e inserimento rapido
- Home PC (Screen 1) e telefono (Screen 2), saluto per ora del giorno; card: to-do, dipendenze con +1, sonno, saldo mese + % tetto, 3 obiettivi urgenti, eventi di oggi, check-in + umore 7 giorni, fitness, box soldi settimanale.
- Sheet "+" con Spesa, Entrata, Dipendenza, To-do, Sonno, Pasto, Peso (max 2 tap).
- Stati vuoti curati.
- **Finito quando:** da Home aggiungo una spesa e un +1 in ≤2 tap e i dati sono coerenti con le sezioni.

### Blocco 21 — Impostazioni: aspetto e temi
- Chiaro/Scuro/Auto; color picker per tutti i token, separati per modalità; colori per sezione e per categoria.
- Temi predefiniti (UrLife, Notte, Petrolio, Monocromo, Salvia), temi personalizzati salvabili, export/import, ripristino default.
- Anteprima live, avviso di contrasto basso (WCAG).
- **Finito quando:** cambio l'accent e cambia ovunque (anche grafici), lo salvo come tema e resta dopo il ricaricamento.

### Blocco 22 — Impostazioni: gestione dati, categorie e backup
- Orario check-in, editor domande (aggiungi/togli/riordina/tipo), target sonno, ora di fine giornata, nome nel saluto.
- Gestione categorie (entrate, uscite, calendario), dipendenze, opzione "sessioni sempre nel calendario".
- Esporta/importa backup JSON (tutti i dati + preferenze, con validazione), cancella tutto con doppia conferma, promemoria settimanale di backup.
- **Finito quando:** esporto, cancello tutto, importo e ritrovo tutti i dati.

### Blocco 23 — PWA, notifiche, README e deploy
- Manifest, icone, service worker (offline), installabilità.
- Notifica locale del check-in dove supportata (Notification API + SW) + fallback già fatto; struttura pronta per Web Push.
- Controllo finale accessibilità (focus, contrasto, target ≥44px).
- README in italiano: avvio locale, installazione come PWA, deploy gratuito su Vercel, limiti delle notifiche e cosa serve per Web Push.
- **Finito quando:** Lighthouse segna l'app come installabile, funziona offline dopo il primo caricamento, build di produzione ok.

## Proposta in attesa di ok (dopo il Blocco 23)

Account e sincronizzazione PC ↔ telefono con Supabase creato dal Marketplace di Vercel. **Non approvata**: prima servono le risposte alle domande in `handoff.md` §6.

- [ ] Blocco 24 — Account e database online (Supabase, tabelle con RLS, accesso email + password, "Esci")
- [ ] Blocco 25 — Sincronizzazione (push/pull per `updatedAt`, tombstones, coda offline, test sui conflitti)
- [ ] Blocco 26 — Primo collegamento e stato (unione dei dati dei due dispositivi, indicatore di sync, Realtime, README)
- [ ] (Facoltativo) Blocco 27 — Web Push affidabile (anche iPhone)

## Idee future (fuori dal piano)
- Sync con Supabase.
- Web Push affidabile (server).
- Import da Google Calendar.
- Tetto spese per categoria.
