# UrLife — Piano a blocchi

> Riferimenti: `PROMPT-APP.md` (prompt + regole di lavoro), `DECISIONI.md` (risposte alle domande), `handoff.md` (stato e prossimi passi).
> **Stato:** piano originale (00–23) completato. Estensione **account e sincronizzazione** (Blocchi 24–27) completata, compreso il Blocco 27 facoltativo (Web Push).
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
- [x] Blocco 24 — Account e database online
- [x] Blocco 25 — Sincronizzazione
- [x] Blocco 26 — Primo collegamento e stato
- [x] (Facoltativo) Blocco 27 — Web Push affidabile (anche iPhone)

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

## Estensione: account e sincronizzazione PC ↔ telefono (Blocchi 24–27)

Approvata dall'utente ("procedi") con le risposte consigliate di `handoff.md` §6: Supabase creato dal Marketplace di Vercel (regione Europa), accesso con email + password, al primo collegamento il PC carica tutto e il telefono unisce, si sincronizzano anche tema e impostazioni, dati sul server solo col proprio account. L'app resta **offline-first**: IndexedDB è la fonte locale, le pagine non cambiano.

### Blocco 24 — Account e database online
- `supabase/schema.sql`: **una tabella generica `records`** (`user_id`, `tbl`, `id`, `data` jsonb, `updated_at`, `deleted`, `synced_at`) invece di 25 tabelle tipizzate: aggiungere tabelle all'app non richiede di toccare il database. Row Level Security (ognuno solo le proprie righe), trigger "vince il più recente" (un aggiornamento con `updated_at` più vecchio viene ignorato) e `synced_at` deciso dal server, tabella aggiunta a Supabase Realtime. Rieseguibile.
- Chiavi pubbliche da `VITE_SUPABASE_*` o dalle `NEXT_PUBLIC_SUPABASE_*` create da Vercel (`envPrefix`); senza chiavi l'app resta solo locale e la libreria Supabase non viene scaricata.
- Impostazioni → **Account**: accedi / crea account (con conferma email), password dimenticata (link → nuova password), "Esci" (solo da questo dispositivo, anche offline; i dati locali restano). Card "Dove sono i tuoi dati".
- README: passi per creare il database da Vercel, script SQL, URL di redirect, redeploy, `.env.local`.
- **Finito quando:** con un Supabase (simulato nei test) creo l'account, accedo, ricarico e resto dentro, esco; senza chiavi la scheda spiega cosa fare; build e test ok.

### Blocco 25 — Sincronizzazione
- Motore `src/sync/engine.ts`: un giro = scarica le righe con `synced_at` ≥ ultimo download − 60 s (a pagine da 500), poi invia i record con `updatedAt` > ultimo invio − 5 s (indice `updatedAt`, Dexie v2) + i tombstones come righe `deleted`. Vince il più recente per record; i record appena scaricati o inviati non si rimandano (niente ping-pong). Indici unici (`checkins.day`, `sleepEntries.day`): resta il più recente, l'altro diventa un'eliminazione.
- **Timbro automatico** (`src/db/stamp.ts`, hook Dexie): ogni scrittura dell'app riceve `updatedAt = adesso` (anche gli "Annulla" che rimettono una copia vecchia); le scritture della sync e dei dati iniziali sono "raw" e tengono le loro date. Per `settings` anche l'ora di ogni campo (`fields`) → unione campo per campo (`mergeSettings.ts`).
- **Id fissi** per dati iniziali (`seed-…`, con `updatedAt` 2000-01-01 così ogni modifica vince), istanze delle to-do ricorrenti (`<ricorrenza>:<giorno>`) e mesi chiusi degli obiettivi (`<obiettivo>:<mese>`): niente doppioni tra dispositivi.
- Tema sincronizzato (riga `theme/theme`, data di modifica in localStorage `urlife.theme.updatedAt`).
- Gestore `src/sync/manager.ts`: parte all'accesso, 1,5 s dopo ogni modifica, al ritorno online, in primo piano e ogni minuto; nuovi tentativi da 15 s a 5 min. Punto della sync in localStorage `urlife.sync` (per account: con un altro account si riparte da zero e si unisce).
- Con l'account attivo "Importa backup" e "Cancella tutto" valgono ovunque (record con l'ora attuale + eliminazioni per quelli spariti).
- Scheda Account: stato (Sincronizzato / In attesa / Sincronizzo… / Offline / Errore), ultima sincronizzazione, "Sincronizza ora". Trigger SQL: ignora anche gli aggiornamenti con la stessa data.
- **Finito quando:** due browser con lo stesso account vedono gli stessi dati dopo una sincronizzazione, anche dopo modifiche fatte offline. ✔ verificato con due browser e un Supabase simulato; 15 test sul motore (conflitti, eliminazioni, "Annulla", offline, check-in doppi, impostazioni, tema, cambio account).

### Blocco 26 — Primo collegamento e stato
- Primo accesso su un dispositivo con dati: unione (il PC carica tutto, il telefono unisce); cambio di account sullo stesso dispositivo gestito con una domanda.
- Indicatore "Sincronizzato / In attesa / Offline" (sidebar e Impostazioni → Account), "Sincronizza ora".
- Aggiornamento quasi in tempo reale tra dispositivi aperti (Supabase Realtime); README aggiornato.
- **Finito quando:** apro l'app su PC e telefono, modifico su uno e l'altro si aggiorna da solo. ✔ verificato con due browser, Supabase (REST + Realtime) simulato: la to-do del PC compare sul telefono in ~2,3 s senza ricaricare, tema idem; domanda al cambio di account ("Unisci" / "Cancella da qui", "Decidi dopo"), messaggio al primo collegamento, indicatore in sidebar e in "Altro".

### (Facoltativo) Blocco 27 — Web Push affidabile
- Notifica del check-in anche ad app chiusa su iPhone e PC, con un server (Supabase Edge Function + cron).
- `supabase/push.sql` (rieseguibile, dopo `schema.sql`): tabella `push_subscriptions` (endpoint, chiavi, fuso orario, `last_sent_day`; RLS: ognuno vede/cancella le proprie), iscrizione con `urlife_push_register` (security definer: lo stesso browser passa al nuovo account), `push_config` (segreto del cron, chiavi VAPID, indirizzo della funzione; nessun accesso dall'app), `urlife_push_targets()` (solo service role: dispositivi con notifica attiva + impostazioni + check-in fatti degli ultimi 3 giorni, letti da `records`), `urlife_push_tick()` chiamata da **pg_cron ogni 5 minuti** → `pg_net` chiama la funzione solo se è installata e c'è almeno un iscritto.
- `supabase/functions/checkin-push/index.ts`: **un file senza dipendenze** da incollare nel pannello di Supabase. Web Push fatto con WebCrypto (cifratura aes128gcm RFC 8291 + firma VAPID RFC 8292), chiavi VAPID **generate dalla funzione** alla prima chiamata (niente da configurare); GET = chiave pubblica, `run` (con segreto del cron) = promemoria nel fuso del dispositivo con la stessa logica di `notifyLogic.ts`, `test` (utente collegato) = prova; 404/410 → iscrizione cancellata.
- App: `push.ts` + `PushNotifier` iscrivono da soli il dispositivo con account + notifica accesa + permesso (e la cancellano spegnendo la notifica o con "Esci"); stato e "Invia una prova dal server" in Impostazioni → Check-in; il SW segna il giorno come notificato quando arriva il push (niente doppioni con la notifica locale). README: passi di installazione.
- **Finito quando:** con la funzione e il database (simulati) il dispositivo si iscrive, la prova arriva, all'orario arriva il push cifrato una volta sola e non arriva a check-in fatto. ✔ verificato: vettore di prova dell'RFC 8291, funzione eseguita in **Deno** con Supabase e servizio push simulati (push decifrato, firma VAPID valida, un invio al giorno), SQL su PGlite (permessi, cambio account, cron), browser (iscrizione con fuso, prova, push nel SW con CDP, spegni/esci cancellano, funzione mancante → messaggio + Riprova). Non provato con un Supabase e un servizio push veri.

## Idee future (fuori dal piano)
- Import da Google Calendar.
- Tetto spese per categoria.
