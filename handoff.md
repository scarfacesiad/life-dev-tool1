# UrLife — Handoff

> Ultimo aggiornamento: handoff dopo il **Blocco 15**, branch `claude/affectionate-ramanujan-y7uvdx`.
> Chi riparte: leggi questo file, poi `PIANO.md`, `DECISIONI.md` e `PROMPT-APP.md`.

---

## 1. Obiettivo del progetto

**UrLife** è un'app personale di life tracking, in italiano, per una sola persona, su PC e telefono. Valuta €, date gg/mm/aaaa, settimana da lunedì, orario 24h. Sezioni: Home, Personale (dipendenze + to-do), Fitness, Money, Sonno, Obiettivi, Check-in, Calendario (clone di Google Calendar), Impostazioni.

**Stack:** Vite 8 + React 19 + TypeScript 6, Tailwind CSS 4 (config CSS-first in `src/index.css`), Dexie 4 (IndexedDB, solo locale, niente backend), Recharts 3, date-fns 4 (locale `it`), @dnd-kit (core, sortable, modifiers, utilities), lucide-react (icone), font Manrope self-hosted (`@fontsource-variable/manrope`), Vitest + jsdom + fake-indexeddb per i test. `vite-plugin-pwa` è installato ma **non ancora configurato** (Blocco 23).

**Documenti:**
- `PROMPT-APP.md`: prompt originale dell'app + REGOLE DI LAVORO (un blocco alla volta, commit "Blocco XX — titolo", report di 3–5 righe, fermarsi e chiedere se cambia il piano).
- `DECISIONI.md`: le risposte 1–61 alle domande della Fase 1 (valgono sopra il prompt dove specificano).
- `PIANO.md`: i 24 blocchi (00–23) con checklist e criterio di "finito".
- `docs/METODO-LAVORO.md`: i 3 prompt del metodo (incluso il formato di questo handoff).
- `docs/riferimenti/`: screenshot di riferimento (Screen 5, Google Calendar, **non presente**).
- `docs/SPEC.md`: bozza vecchia, **superata**: ignorarla.

**Struttura cartelle:**
```
src/
  main.tsx            applica il tema prima del render, monta <App/>
  App.tsx             provider (Theme, Toast, Router, QuickAdd) + rotte; mappa PAGES per sezione
  index.css           Tailwind + @theme inline che collega --color-* alle variabili runtime --ul-*
  app/                shell: AppShell (sidebar PC, bottom nav + "Altro" mobile, FAB "+"),
                      sections.ts (elenco sezioni/icone/colori), PageHeader, QuickAdd (foglio "+"),
                      ThemeToggle, SettingsSync (applica dayEndHour), SectionPlaceholder;
                      AppShell mostra un pallino rosso su Money e Obiettivi se un tetto è superato
  theme/              tokens.ts (DEFAULT_PALETTES chiaro/scuro, tokenVar, applyPalette),
                      themeSettings.ts (load/save localStorage "urlife.theme", applyTheme),
                      ThemeProvider.tsx (useTheme: mode light/dark/auto)
  components/ui/      Card, CardHeader, Stat, Button, IconButton, QuickAction, SegmentedControl,
                      ProgressBar, ProgressRing, Badge, EmptyState, NumberStepper, Field (TextField,
                      TextArea, Select, Switch), Overlay (Sheet, ConfirmDialog), Toast (useToast),
                      ColorPicker, Menu (⋮), TimeInput (24h), DayNavigator, DateField (Oggi/Ieri/data),
                      MonthNavigator (‹ mese ›) — esportati da index.ts
  components/charts/  chartProps.ts (axisProps, gridProps, barCursor), TooltipBox.tsx
  db/                 types.ts (tutti i tipi), db.ts (Dexie, 25 tabelle, seed su 'populate'),
                      seed.ts (dati di default), repo.ts (createRepo + `repos.*`), settings.ts
                      (SettingsMap tipizzata, getSetting/setSetting/useSetting; `alerts.capOver` =
                      tetti già notificati), hooks.ts (useLive, useLiveMaybe),
                      ids.ts (newId, nowIso)
  lib/                dates.ts (giorno logico, formattazione IT), money.ts (centesimi, parse/format €),
                      numbers.ts (parseDecimal accetta "1.500" = 1500, + test), time.ts (normalizeTime "930"→"09:30"), status.ts (limitTone 80%),
                      confetti.ts, useToday.ts, useNow.ts, useMediaQuery.ts, swatches.ts, cn.ts
  features/personale/ PersonalePage (tab ?tab=todo), dipendenze/*, todo/*
  features/money/     MoneyPage (tab Panoramica / ?tab=movimenti, mese condiviso), OverviewTab (grafici),
                      WeeklyBox ("Dove sono andati i soldi", riusabile in Home), MovimentiTab (lista+filtri),
                      MoneyGoals (card "Obiettivi del mese": entrate + tetto, foglio per impostarli),
                      TransactionForm, CategoryPicker, Recurring (banner + gestione), api.ts, stats.ts (+ test)
  features/sonno/     SonnoPage (card scura stile Screen 3, grafici, regolarità, debito, lista notti),
                      NightForm (+ TargetsSheet), api.ts, stats.ts (+ test)
  features/obiettivi/ ObiettiviPage (3 colonne PC / 3 tab telefono, Attivi/Archivio, filtro area, dettaglio
                      con ?id=), GoalCard, GoalDetail (pannello laterale PC / schermo intero telefono),
                      GoalForm (Checklist / Numerico / Collegato), api.ts (useGoals già "idratato" coi
                      valori delle fonti, storico mesi, avvisi tetto), linked.ts (motore fonti dati,
                      + test), GoalsSync (sempre montato in App: chiude i mesi e mostra il toast del
                      tetto), format.ts, stats.ts (+ test)
  features/checkin/   CheckinPage (panoramica: stato di oggi, serie + record, settimana, ritardo di ieri,
                      ultimi 30 gg, foglio risposte; con ?day= apre il flusso), CheckinFlow (una domanda
                      per schermata, salvataggio automatico, riepilogo), AnswerInput, AddictionSummary,
                      CheckinReminder (modal una volta per apertura, montato in App) + CheckinBanner,
                      useReminder.ts, api.ts, logic.ts (+ test), CheckinCharts (Andamento + Medie,
                      heatmap Calendario), AnswersSheet, stats.ts (normalizzazione, periodi, medie,
                      heatmap, + test)
  features/home/      HomePage provvisoria (titolo + CheckinBanner + "in costruzione")
  features/calendario/ CalendarioPage (header Oggi ‹ › titolo + vista, sidebar PC ≥1024px con Crea,
                      MiniMonth, "I miei calendari" e TodoDock; su telefono/tablet titolo → mini calendario,
                      icona Calendari, "+"; vista e data nell'URL ?v=&d=; gestisce popover, form, dialog
                      dell'ambito e toast con Annulla), TimeGridView (Giorno/3 giorni/Settimana + crea/sposta/
                      ridimensiona con puntatore e long-press, drop delle to-do), MonthView, AgendaView
                      (Programma, 30 gg), EventSheets (EventDetail, EventForm con "Ripeti", ScopeDialog,
                      DateInput, CategoryChips), QuickEvent (popover rapido PC / foglio telefono), TodoDock
                      (to-do di oggi da trascinare), recurrence.ts (RRULE: parse/format, espansione, + test),
                      layout.ts (viste, occorrenze, impaginazione sovrapposti, anteprime, + test), api.ts
                      (salvataggi, applyEdit/deleteOccurrence/moveOccurrence per ambito, scheduleTodo, + test),
                      events.ts (draft, testo "quando", opzioni Ripeti), colors.ts
  features/personale/todo/PlanSheet.tsx  foglio "Pianifica nel calendario" (giorno, ora, durata, categoria)
  features/{fitness,impostazioni}/  vuote (.gitkeep)
  dev/UiShowcase.tsx  pagina interna /dev/ui con tutti i componenti
```

## 2. Cosa abbiamo fatto finora

- [x] **00 Setup progetto**: Vite/React/TS/Tailwind, ESLint, Prettier, Vitest, struttura cartelle.
- [x] **01 Design tokens e componenti UI**: tutti i colori sono variabili CSS `--ul-*`, palette chiara (Screen 1–2) e scura (blu notte Screen 3); componenti base; `/dev/ui`.
- [x] **02 Layout e navigazione**: sidebar grafite su PC (≥768px) con toggle tema a icone; su telefono bottom bar a pillola (Home, Personale, Money, Obiettivi, Calendario) + "Altro" (Fitness, Sonno, Check-in, Impostazioni, Aspetto); "+" in alto a destra su PC, flottante su mobile. Il foglio "+" ha 7 voci che per ora mostrano solo un toast "in arrivo" (diventano form nel Blocco 20).
- [x] **03 Modello dati**: 25 tabelle Dexie, repository generico con tombstones, impostazioni tipizzate, seed (4 dipendenze di esempio, categorie entrate/uscite, 5 categorie calendario, 5 domande check-in), giorno logico con fine giornata alle 04:00.
- [x] **04 Dipendenze (inserimento)**: CRUD, emoji, colore, tipo conteggio/tempo, limite; +1/–1; timer persistente (salva `timerStartedAt`); "+min" con scelte rapide; storico per giorno con orari modificabili e aggiunta manuale; archivio; card gialla dall'80% e rossa oltre il limite.
- [x] **05 Statistiche dipendenze**: grafico a barre 7/30 giorni con linea del limite, media, ultimi 7 gg vs 7 precedenti (↑/↓ %), streak sotto il limite (o a zero se non c'è limite), record; footer "Questo mese: X € spesi in sigarette" (legge le transazioni della categoria collegata; appare quando ci saranno spese).
- [x] **06 To-do**: DayNavigator (Oggi/Domani/data/frecce), aggiungi, modifica inline, elimina, riordino con dnd-kit (maniglia; touch con delay 150ms), spunta, card di progresso, coriandoli + vibrazione al 100%, non completate in rosso nei giorni passati, "Sposta a domani/oggi" (singola o tutte), banner "Ieri sono rimaste N to-do", ricorrenti (ogni giorno / giorni specifici), streak al 100% e % ultimi 30 giorni.
- [x] **07 Money: movimenti**: pagina Money con selettore mese, riepilogo (rimanenza, entrate, uscite), lista raggruppata per giorno con saldo del giorno, filtri tipo e categoria/fonte con totale filtrato; form entrata/uscita (importo, descrizione con suggerimenti a chip dalle descrizioni già usate, categoria/fonte a chip con creazione al volo, data Oggi/Ieri/altra, "Ripeti ogni mese"); modifica toccando la riga, eliminazione con "Annulla" nel toast; ricorrenti mensili con banner "Registra / Salta" e gestione (modifica, pausa, elimina).
- [x] **08 Money: panoramica**: tab Panoramica (default) e Movimenti con mese condiviso; box settimanale "Dove sono andati i soldi" (spesa più grande, acquisto più frequente ≥2 volte, categoria top con % vs settimana prima, frecce per le settimane passate); torta principale (cerchio = entrate, rosso uscite, verde rimasti, rimanenza al centro, avviso e torta tutta rossa se uscite > entrate); donut uscite per categoria (prime 6 + "Altre categorie") con legenda e %; entrate per fonte a barre orizzontali; barre entrate/uscite ultimi 6 mesi. Il banner delle ricorrenti è a livello di pagina (visibile in entrambi i tab).
- [x] **09 Sonno**: inserimento notte (giorno della sveglia con Oggi/Ieri/data, orari a letto/sveglia 24h con i target come segnaposto, anteprima ore dormite, qualità 1–5, note; una sola notte per giorno, controllo 30 min–16 h); obiettivi (letto, sveglia, ore) modificabili dall'icona in alto; card scura stile Screen 3 con ‹ settimana › o 30 giorni, KPI grandi (sonno medio, a letto medio, sveglia media) e tab "Ore dormite" (barre indaco, più chiare sotto l'obiettivo, linea dell'obiettivo) / "Orari" (barre fluttuanti letto→sveglia, linee tratteggiate dei target); card Regolarità 0–100 con spiegazione, scostamento medio dai target, debito di sonno della settimana; lista notti del periodo con modifica/eliminazione (Annulla).
- [x] **10 Obiettivi: struttura**: form (titolo, perché, orizzonte Breve/Medio/Lungo, scadenza con scorciatoie per orizzonte + data, area a chip, progresso checklist o numerico con partenza/attuale/target/unità, obiettivo padre); PC 3 colonne con intestazione (priorità Alta/Media/Strategica) + pannello di dettaglio laterale; telefono 3 tab + dettaglio a schermo intero (il "back" lo chiude); card con area, countdown, badge "In ritardo", padre, barra e x/y; dettaglio con card scura (anello %, x/y, scadenza), step spuntabili/aggiungibili, aggiornamento del valore numerico, sotto-obiettivi con "Aggiungi", banner "100%: completare?" con coriandoli; menu Modifica / Completa / Abbandona / Riattiva / Elimina (con Annulla); vista Archivio (completati con data, abbandonati); filtro per area.
- [x] **11 Obiettivi: progresso automatico e obiettivi Money**: tipo "Collegato" nel form con fonti Entrate del mese, Tetto uscite del mese, Ore di sonno medie (7/30 gg); valore calcolato al volo dai dati; obiettivi entrate e tetto creabili/modificabili sia da Money (card "Obiettivi del mese" in Panoramica, anche per i mesi passati dallo storico) sia da Obiettivi, una sola istanza attiva per tipo; rinnovo mensile con "Storico mesi" (raggiunto/mancato) nel dettaglio; tetto con barra verde → gialla 80% → rossa 100%, avviso nel dettaglio, badge "Tetto superato" sulle card, toast al superamento (una volta per mese) e pallino rosso su Money e Obiettivi nella navigazione; banner "completare?" al 100% per i collegati non mensili, messaggio "obiettivo del mese raggiunto" per le entrate.

- [x] **12 Check-in: flusso, streak e promemoria**: pagina Check-in con card scura "Check-in di oggi" (da fare / a metà / fatto alle hh:mm, Modifica, Rivedi), card Serie (giorni di fila, record, ultimi 7 giorni con spunte), card "Il check-in di ieri non è stato fatto" fino alle 12:00, lista "Ultimi check-in" (30 gg) con foglio delle risposte; flusso una domanda per schermata (barra a segmenti, indietro, chiudi): scala 1–5 a emoji, 1–10 a pulsanti, Sì/In parte/No, Sì/No, testo; passaggio automatico dopo il tap (se la domanda non ha campi extra), "Salta" per le facoltative, campo extra facoltativo, riepilogo dipendenze del giorno sotto la domanda 4; riepilogo finale con streak e coriandoli; modal "Check-in di oggi/ieri non ancora fatto" una volta per apertura + banner in Home.
- [x] **13 Check-in: grafici e heatmap**: card "Andamento" con linee 1–10 per le domande numeriche (giornata, energia, lavoro, limiti e future personalizzate), chip-legenda con la media che accendono/spengono le linee (salvato in `inChart`), viste Settimana/Mese/3 mesi con frecce, tooltip con le risposte originali, tap su un giorno → foglio risposte; card "Medie del periodo" (barre per domanda, check-in su giorni, giorno della settimana migliore/peggiore); card "Calendario" heatmap mensile colorata col punteggio della giornata (tap → risposte); "Ultimi check-in" mostra 7 voci + "Mostra tutti"
- [x] **15 Calendario: interazioni, ricorrenze e to-do**: trascinando su uno spazio vuoto si crea un evento (snap 15 min), clic singolo = 1 h; si apre un popover rapido accanto alla colonna (titolo, orario, categoria, "Altre opzioni" → form completo) con l'anteprima del blocco nella griglia; trascinamento degli eventi per spostarli (anche tra giorni, con auto-scroll ai bordi) e ridimensionamento dal bordo inferiore; su touch tap = apri/crea, long-press (450 ms, vibrazione) = crea/sposta, lo swipe scorre; toast "Evento spostato alle hh:mm" / "Ora finisce alle hh:mm" con Annulla. Ripetizioni nel form ("Ripeti": non si ripete, ogni giorno, ogni settimana il X, giorni feriali, ogni mese il giorno N, giorni specifici con chip L–D); dettaglio con "Ogni settimana il martedì"; modifica/trascinamento/eliminazione di una ricorrente chiede "Questo evento / Questo e i successivi / Tutti" (se cambia la regola, "Questo evento" non c'è); tutte le operazioni si annullano dal toast. To-do: voce "Pianifica" nel menu ⋮ (foglio con giorno, ora, durata 15m–2h, categoria; toast con "Apri"), la to-do mostra l'orario del blocco, voci "Vedi nel calendario" / "Togli dal calendario"; su PC la sidebar del calendario elenca le to-do di oggi non pianificate, trascinabili nella griglia (blocco da 1 h); il blocco di una to-do fatta è barrato con ✓ e il dettaglio dell'evento ha la spunta della to-do.
- [x] **14 Calendario: griglia e viste**: viste Giorno, 3 giorni (default telefono), Settimana (default PC), Mese, Programma; header stile Google (Oggi, ‹ ›, "Dicembre 2026", selettore vista); sidebar PC con "Crea", mini calendario (oggi in blu, settimana evidenziata) e categorie con checkbox colorate (salvate in `visible`); griglia 00–24 da 48 px/ora, linea rossa dell'ora attuale con pallino, scroll automatico a un'ora e mezza prima di adesso (o alle 07:00); riga "tutto il giorno"; eventi sovrapposti affiancati (si allargano a destra se c'è spazio); eventi notturni divisi tra i due giorni; clic su uno spazio vuoto → nuovo evento in quello slot da 15 min (1 h); dettaglio evento (modifica, elimina con Annulla) e form (titolo, data con nome del giorno, orari 24h, "termina il giorno dopo", tutto il giorno con più giorni, categoria a chip, descrizione).

**Funziona adesso:** navigazione completa, tema chiaro/scuro/auto persistente; sezioni **Personale**, **Money**, **Sonno**, **Obiettivi** (con obiettivi collegati a Money e Sonno) e **Check-in** complete, **Calendario** completo (viste, trascinamenti, ricorrenze, to-do → blocco). Home (solo banner check-in), Fitness e Impostazioni mostrano ancora "Sezione in costruzione". **Test:** 88 verdi (19 file). Build e lint puliti. La card "Sigarette" in Personale ora mostra davvero i € del mese, perché esistono le spese.

## 3. Decisioni prese

Tutte le risposte 1–61 sono in **`DECISIONI.md`**. Le più importanti: nome UrLife; tema chiaro di default; accent arancio-corallo; Manrope; **giornata che finisce alle 04:00**; giallo all'80%; niente avatar 3D, chatbot, acqua, PIN o pisolini; tetto spese **globale**; calendario con RRULE ed eccezioni; deploy Vercel; codice in inglese, UI e commit in italiano.

**Scelte tecniche e di design prese durante lo sviluppo (non nel prompt):**
- **Colori:** le variabili runtime si chiamano `--ul-<token>` e le imposta `applyPalette()` su `<html>`. Tailwind le espone come `bg-surface`, `text-muted` (= token `text-muted`), `bg-accent`, `text-on-strong`, `bg-sonno`… In SVG/Recharts si usa `tokenVar('accent')` (→ `var(--ul-accent)`, funziona come `fill`). I colori scelti dall'utente per categorie e dipendenze sono hex salvati nel record (non dipendono dalla modalità).
- **Tema:** salvato in localStorage `urlife.theme` (`{mode, palettes:{light:{},dark:{}}}`), non in IndexedDB, così si applica prima del primo render. Nel Blocco 22 va incluso nel backup JSON.
- **Dark mode:** classe `.dark` su `<html>` (`@custom-variant dark`).
- **Importi in centesimi interi.** `formatEuro` usa `useGrouping: 'always'` → "1.500,00 €" (il default it-IT scrive "1500"). Per questo `lib` in tsconfig è ES2023.
- **Orari:** si usa **sempre `TimeInput`** (testo hh:mm 24h) e mai `<input type="time">`, che mostra AM/PM sui dispositivi non italiani. Per un orario di un giorno logico si usa `dayTimeToDate(day, 'HH:mm')`: gli orari prima delle 04:00 cadono nella data successiva.
- **Giorno logico:** `logicalDay(date)` sottrae `dayEndHour` ore. `setDayEndHour` è globale e viene sincronizzato dalle impostazioni da `SettingsSync`. Nei componenti si usa `useToday()` (si aggiorna da solo).
- **Eliminazioni:** `repos.X.remove(id)` cancella e scrive in `tombstones` (per la sync futura). Tutte le scritture passano dai repository (`updatedAt` automatico).
- **Dipendenze:** `AddictionEvent.amount` = 1 per i conteggi, minuti per il tempo. Il timer salva l'evento sul giorno logico dell'**inizio**. Il confronto settimanale è a **7 giorni mobili** (ultimi 7 vs 7 precedenti). La media conta solo i giorni da quando la dipendenza è tracciata (createdAt o primo evento). Senza limite, la streak conta i giorni a zero.
- **To-do:** `status` = open | done | moved. "Sposta" porta a `max(giorno+1, oggi)`. Le "spostate" non contano nel progresso né nello storico. Le ricorrenti hanno `skipDays` (un'istanza eliminata non viene rigenerata) e vengono generate solo per oggi e i giorni futuri (`ensureRecurringForDay`). Quando si elimina una ricorrenza, le istanze passate restano e vengono scollegate. La streak al 100% conta oggi solo se è già completo.
- **Money:** i suggerimenti raggruppano per `descriptionKey` (mostrano l'ultima grafia usata e "×N"); scegliendo un suggerimento si imposta anche la categoria usata l'ultima volta, se non l'ho già scelta a mano. Le ricorrenti si chiedono solo per il **mese corrente** (i mesi saltati non si recuperano), dal giorno `min(dayOfMonth, fine mese)`; "Registra" crea il movimento in quel giorno, "Salta" segna il mese come gestito. Creando un movimento con "Ripeti ogni mese", il mese di quel movimento è già gestito. Eliminare una ricorrente scollega i movimenti (restano). Eliminare un movimento si annulla dal toast (`restoreTransaction` rimette il record e toglie il tombstone).
- **Money, grafici:** il rosso/verde della torta principale e delle barre 6 mesi usa i token `danger`/`success` (richiesta esplicita del prompt); le categorie usano il colore salvato nella categoria. Il box settimanale conta solo le uscite; "acquisto più frequente" richiede almeno 2 acquisti (a parità vince il totale più alto); il confronto della categoria top è con la stessa categoria nella settimana prima (`change` null se prima era 0).
- **Sonno:** gli orari si confrontano sull'asse "sera" (minuti dalle 18:00, `toEvening`/`fromEvening`), così le medie a cavallo della mezzanotte sono giuste (23:30 e 00:30 → 00:00). Il letto è il giorno prima se il suo orario è ≥ di quello della sveglia. Regolarità = 100·(1 − SD media/90 min), SD di letto e sveglia sulle notti degli ultimi 7 giorni (fino a oggi o alla fine del periodo mostrato), servono ≥2 notti. Debito = somma di (obiettivo − dormito) sulle sole notti registrate della settimana lun–dom dell'ultimo giorno mostrato (le notti mancanti non contano). Scostamento dai target con segno (+ = più tardi). Il form, se mancano gli orari, usa i target.
- **Obiettivi:** colori orizzonte = token `accent` (breve), `warning` (medio), `sonno` (lungo, blu/viola); area Lavoro usa il token `calendario`, Altro `text-muted`. Ordinamento: orizzonte, poi scadenza più vicina (senza scadenza in fondo), poi `order` (= timestamp di creazione); niente drag. Gerarchia: il padre deve avere un orizzonte **strettamente più lungo** (lungo → medio/breve, medio → breve), quindi niente cicli; il form scollega un padre diventato non valido e blocca il cambio di orizzonte se un figlio non sarebbe più "più corto". Progresso: un obiettivo con figli (non abbandonati) = media semplice dei figli, ricorsiva (i propri step allora non contano, è scritto nel dettaglio); figli completati = 100%; un obiettivo completato = 100%. Numerico: `(attuale − partenza) / (target − partenza)` limitato 0..1, funziona anche in discesa (peso). "In ritardo" = attivo con scadenza < oggi. Il completamento è sempre manuale (banner al 100%). Eliminare un obiettivo scollega i figli (Annulla li ricollega). Il dettaglio è nell'URL (`?id=`) così il tasto indietro del telefono lo chiude. - **Obiettivi collegati (Blocco 11):** il valore delle fonti **non si salva**: `useGoals()` legge goals + movimenti del mese + notti degli ultimi 30 gg e riempie `currentValue` (startValue 0) con `hydrateGoals` (linked.ts). Unità: € per Money (target in euro, non centesimi), ore per Sonno. Le fonti Money hanno `recurrence: 'monthly'` (impostato da `saveGoal`), area Money, orizzonte medio; un solo obiettivo attivo per fonte Money (`activeLinked`, il form blocca i duplicati). **Tetto:** `limitTone(value, cap, false)` → giallo ≥80%, rosso ≥100%; "superato" = strettamente oltre (`capExceeded`). Nel calcolo del progresso (padri) un tetto vale 100% se rispettato e 0% se superato; la barra/anello mostrano invece l'uso del tetto. I mensili non hanno il banner "completare?". **Storico:** `closeMonthlyPeriods(today)` (idempotente, da GoalsSync) scrive in `goalPeriods` i mesi dal mese di creazione al mese scorso con il target in vigore; la card Money dei mesi passati usa il target dello storico. **Toast:** `newlyExceededCaps` confronta con `settings.alerts.capOver` (id → mese), le chiamate sono in fila; se si torna sotto il tetto la voce si toglie e un nuovo superamento rinotifica. GoalsSync usa `useGoalsMaybe` per non lavorare sullo stato "in caricamento" (altrimenti azzererebbe le notifiche). Le fonti Fitness (`GoalLink` già tipizzato) vanno aggiunte a `LINKED_SOURCES`/`SOURCE_META`/`linkedValue`/`loadLinkedData` nei Blocchi 16–19.
- **Check-in (Blocco 12):** un record per giorno logico in `db.checkins`; le risposte si salvano **automaticamente** (debounce 400 ms + alla chiusura), anche a metà; `completedAt` si imposta quando tutte le domande attive `required` hanno risposta (`isComplete`) e resta quello della prima volta; riprendendo un check-in a metà si riparte dalla prima domanda senza risposta. Valori: scale5 1–5, slider10 1–10, yesPartialNo 2/1/0 (Sì/In parte/No), yesno 1/0, text stringa; `extraText` per il campo aggiuntivo. **Ritardo:** il giorno D si può fare/modificare fino alle 12:00 del giorno D+1 (`canCheckin`, `lateDeadline`); i giorni più vecchi sono solo da rivedere. **Promemoria** (`reminderDay`): oggi se è passato `settings.checkin.time` e non è fatto, altrimenti ieri se è ancora entro le 12:00; il modal (`CheckinReminder`) si apre una volta per apertura dell'app (stato React, non persistito) e non sulle pagine /checkin e /dev; il banner (`CheckinBanner`) resta finché non è fatto. **Streak:** giorni consecutivi con check-in completato; se oggi non è ancora fatto si conta da ieri. Il flusso si apre con `/checkin?day=AAAA-MM-GG` (il tasto indietro lo chiude); un `day` non più modificabile mostra la panoramica.
- **Check-in, grafici (Blocco 13):** punteggio 1–10 con `normalize`: scale5 `1 + (v−1)·9/4`, slider10 com'è, Sì/In parte/No → 10/5,5/1, Sì/No → 10/1. Nelle statistiche entrano solo i check-in **completati**. Colori delle linee: variabili `--ul-series-1..5` in `index.css` (chiaro/scuro, validate con lo script dataviz: in chiaro arancio e verde acqua hanno contrasto < 3:1 col bianco, compensato da legenda con nomi e tooltip), assegnate per **posizione** tra le domande numeriche (max 5), non per visibilità. Linee `linear` (la `monotone` scendeva sotto 1), `connectNulls`, puntini tranne in 3 mesi. Settimana = lun–dom; Mese = mese di calendario; 3 mesi = il mese dell'ancora + i 2 precedenti. Migliore/peggiore = media per giorno della settimana della domanda "giornata", servono ≥2 giorni della settimana diversi e medie diverse. Heatmap: `color-mix` del colore check-in col `surface-muted` (18% → 100%).
- **Calendario (Blocco 14):** usa la **data di calendario reale** (`calendarToday`), non il giorno logico. Eventi salvati con `start`/`end` ISO UTC (`toISOString`, si confrontano come stringhe); "tutto il giorno" = mezzanotte locale del primo giorno → mezzanotte dopo l'ultimo. Nel form, se la fine ≤ inizio l'evento finisce il giorno dopo; cambiando l'inizio la fine si sposta mantenendo la durata. Query: `start < fine periodo` e `end > inizio` (le serie con `rrule` si caricano sempre ma `occurrencesInRange` per ora le **ignora**: espansione nel Blocco 15). Impaginazione (`layoutColumns`): gruppi di eventi che si sovrappongono, ogni evento nella prima colonna libera, larghezza 1/colonne, si allarga a destra se libero; durata visiva minima 15 min. In Mese e Programma gli eventi con orario compaiono solo nel giorno di inizio (`listedOn`), i "tutto il giorno" in tutti i giorni. Colori: categoria (hex di Google), senza categoria `#039BE5`, linea ora `#EA4335`, oggi = token `calendario`; testo nero/bianco con `textOn` (luminanza). Le categorie nascoste filtrano gli eventi (quelli senza categoria si vedono sempre). Sul telefono nell'header c'è un "+" per l'evento oltre al "+" globale.
- **Calendario, interazioni (Blocco 15):** implementazione propria con Pointer Events (niente dnd-kit sulla griglia). Una "sessione" per gesto in `TimeGridView` con ascoltatori su `window`; mouse: crea/ridimensiona partono subito, lo spostamento dopo 4 px; touch: long-press 450 ms (se il dito si muove > 8 px prima è uno scroll e il gesto si annulla), durante il trascinamento un `touchmove` non passivo blocca lo scroll. Spostamento = delta del puntatore arrotondato a 15 min (giorni × 1440 + minuti), ridimensionamento con fine minima inizio+15. Durante il gesto l'occorrenza è ridisegnata nella nuova posizione a tutta larghezza; dopo il rilascio resta lì (`pending`) finché il salvataggio finisce + 250 ms, così non "salta" indietro. I blocchi sono `div role="button"` (Invio/Spazio aprono il dettaglio). Le anteprime (evento nuovo, to-do trascinata) sono `ghostOccurrence` aggiunte all'elenco e impaginate come gli altri. Il popover rapido è nella pagina (`quick`), il suo blocco è passato alla griglia come `ghosts`. Il trascinamento delle to-do usa il drag & drop HTML5 nativo (tipo `application/x-urlife-todo`), solo PC.
- **Ricorrenze (Blocco 15):** sottoinsieme RFC 5545 senza librerie: `FREQ=DAILY|WEEKLY(BYDAY)|MONTHLY(BYMONTHDAY)` + `UNTIL` (UTC `yyyymmddThhmmssZ`), intervallo sempre 1. Il form salva sempre `BYDAY`/`BYMONTHDAY` espliciti. Espansione giorno per giorno solo dentro il periodo mostrato (partendo qualche giorno prima per gli eventi lunghi), orario locale costante (corretto col cambio dell'ora legale, testato in Europe/Rome), mensile sul 31 salta i mesi più corti. `Occurrence.key` = `id@inizioISO`. **Eccezioni:** evento a parte con `seriesId` + `originalStart` e, in più, l'inizio originale aggiunto agli `exdates` della serie (così la serie non lo ridisegna anche se l'eccezione è spostata fuori dal periodo). **Ambiti:** "questo" = crea eccezione (o aggiorna l'eccezione); "successivi" = UNTIL della vecchia serie a un secondo prima dell'occorrenza + nuova serie da lì (eccezioni successive eliminate); "tutti" = la serie si sposta dello stesso numero di giorni e prende l'orario nuovo, i giorni di BYDAY scorrono (`shiftRule`), le esclusioni si spostano, le eccezioni vengono eliminate (come Google). Su un'eccezione "successivi/tutti" agiscono sulla serie all'`originalStart`. Se la serie è al primo evento, "successivi" = "tutti". Annulla: si salva serie + eccezioni prima dell'operazione e si rimettono, togliendo i record creati e i tombstone.
- **To-do → blocco (Blocco 15):** `scheduleTodo` crea un evento con `todoId` e scrive `Todo.eventId`; il collegamento che conta è `events.todoId` (le liste cercano gli eventi con `where('todoId').anyOf(...)`), quindi eliminare l'evento basta a "spianificare" e l'Annulla lo ricollega. "Pianifica" compare solo per to-do aperte di oggi/futuro. Eliminare o spostare una to-do non tocca il blocco. Ora di default: l'ora piena successiva se il giorno è oggi, altrimenti 09:00; categoria = `settings.calendar.defaultCategoryId` (nel seed è Lavoro).
- **Grafici** (seguendo la skill dataviz): barre sottili con raggio 4 in alto, griglia orizzontale discreta, tooltip `TooltipBox`, linea del limite tratteggiata ed etichettata (le barre non vengono colorate per stato), `animationDuration` breve.
- **Lint:** la regola react-refresh vuole che i file `.tsx` esportino solo componenti (le utilità vanno in `.ts`). La regola react-hooks del compilatore vieta `setState` dentro `useEffect` e l'accesso a oggetti che contengono ref durante il render (per `useSortable` destrutturare subito).

## 4. Errori e come sono stati risolti

| Problema | Causa | Soluzione |
|---|---|---|
| Ciclo di variabili CSS | `@theme inline { --color-bg: var(--color-bg) }` | Variabili runtime rinominate `--ul-*` |
| Card che uscivano dallo schermo su mobile | Elementi grid/flex con `min-width:auto` | `min-w-0` su `Card`, `flex-wrap` in `CardHeader` |
| "Auto" tagliato nella sidebar | Toggle tema troppo largo | Prop `compact` (solo icone) |
| Voce attiva bottom bar invisibile in dark | `bg-surface` simile a `surface-strong` | Voce attiva `bg-on-strong text-surface-strong` |
| `formatEuro(123450)` = "1234,50 €" | Regola CLDR it-IT (niente separatore a 4 cifre) | `useGrouping: 'always'` + lib ES2023 |
| Errori TS nel repository generico | `EntityTable<T,'id'>` con T generico | Parametro tipizzato `Table<T, ID, any>` |
| Orari "09:56 PM" | `<input type="time">` segue la lingua del sistema | Componente `TimeInput` 24h |
| Testo dei pulsanti a capo nelle card | — | `whitespace-nowrap` in `Button`; testi più corti ("Avvia", "+min") |
| Lint: setState in useEffect (`TimeInput`) | Regola react-hooks | Pattern "stato derivato dalle props" (`prevValue`) |
| Lint: refs during render (`TodoItem`) | Oggetto `useSortable` usato intero | Destrutturare il risultato |
| Barre del grafico "invisibili" negli screenshot | Screenshot preso durante l'animazione | Nessun bug; animazione accorciata a 350ms |
| Riepilogo Money su telefono: i tre importi si sovrapponevano | 3 colonne di `Stat` text-2xl in 390px | Rimanenza su tutta la riga (text-4xl), entrate/uscite sotto in 2 colonne |
| Frecce della settimana quasi invisibili sulla card scura | `IconButton variant="ghost"` usa `text-text` (scuro) e la classe aggiunta non lo sovrascrive in modo affidabile | Sulle card `strong` usare `variant="strong"` + `bg-white/10` |
| Titolo del box settimanale che andava a capo male su telefono | Titolo e totale sulla stessa riga flex | Titolo `basis-full sm:basis-auto`, totale e frecce sulla riga sotto |
| Fetta "Altre" confusa con la categoria "Altro" | Nome troppo simile | Fetta di raggruppamento chiamata "Altre categorie" |
| Barre "sotto l'obiettivo" del sonno quasi invisibili | Indaco al 50% di trasparenza su fondo scuro | Tinta più chiara: `color-mix(in srgb, var(--ul-sonno) 45%, white)` |
| Lint: variabile `_lc` non usata nella destrutturazione | La regola no-unused-vars non ignora i prefissi `_` | Costruire l'oggetto esplicitamente |
| Lint react-refresh: costante esportata da un `.tsx` (`QUALITY_LABELS`) | Regola "solo componenti nei .tsx" | Costante spostata in `sonno/stats.ts` |
| Script Playwright: "strict mode violation" | Lo stesso testo (es. "Aggiungi spesa", "Cibo") compare nella pagina e nel dialog | Cercare dentro `p.getByRole('dialog')` |
| `npx prettier --check src` segnala molti file vecchi | Prettier non era mai stato applicato a tutto il repo | Formattare **solo i file toccati** (`npx prettier --write src/features/<sezione>`), per non sporcare i diff |
| Script Playwright: dati scritti a mano in IndexedDB non comparivano | `useLiveQuery` di Dexie vede solo le scritture fatte con Dexie | Dopo `page.evaluate` sull'IndexedDB grezzo fare `page.reload()` |
| Due pulsanti arancioni sfalsati in alto a destra (Obiettivi, PC) | Azione nel `PageHeader` accanto al "+" globale | Azione principale nella riga dei filtri (`ml-auto`), come in Sonno |
| `parseDecimal("1.500")` = 1,5 (e i target ≥1000 riaperti nel form diventavano 1,5) | `formatNumber` scrive il punto delle migliaia, `parseDecimal` lo leggeva come decimale | `parseDecimal` toglie i punti se c'è la virgola o se il formato è `1.234` |
| Toast del tetto che sarebbe ricomparso a ogni apertura | Al primo render `useGoals` restituisce `[]` e il controllo azzerava `capOver` | `useGoalsMaybe` (undefined mentre carica) in GoalsSync |
| `saveMoneyGoal` di tipo `Goal \| void` (errore TS nei test) | `return repos.goals.update(...)` restituisce void | Ramo di aggiornamento che restituisce `{...existing, targetValue}` |
| Script Playwright: SegmentedControl non trovato come bottone | Usa `role="tab"` | `getByRole('tab', { name })`; nel form spesa va scelta anche la categoria |
| `git commit --amend` + force push negato dall'ambiente | Policy: niente riscrittura della storia | Fare sempre commit di correzione normali, **mai amend/force push** |
| TS2783 "'value' is specified more than once" (CheckinFlow) | `{ value: null, ...all[id], ...patch }` con `all[id]` sempre definito nel tipo | `{ ...(all[id] ?? { value: null }), ...patch }` |
| Auto-avanzamento del check-in che salvava risposte vecchie | Il `setTimeout` usava `answers` della closure prima del tap | Salvataggio automatico separato (effetto con debounce 400 ms + salvataggio alla chiusura); il timer cambia solo lo step |
| Card "Il check-in di ieri…" schiacciata su telefono | Icona, testo e pulsante sulla stessa riga flex-wrap | Colonna su telefono (`flex-col sm:flex-row`), pulsante sotto; card spostata in cima |
| Script Playwright: il modal del check-in copriva la pagina ("intercepts pointer events") | Con DB nuovo prima delle 12:00 (o dopo le 21:00) il promemoria si apre davvero | Negli script cliccare "Più tardi" se presente (`.catch(() => {})`) |
| Screenshot di prova finiti nel commit (Blocchi 12 e 13) | Script Playwright lanciati con cwd = repo | Script e screenshot nella scratchpad; `/*.png` in `.gitignore`; commit di rimozione (niente amend) |
| Colori delle linee del check-in bocciati dal validatore dataviz | Petrolio/blu troppo vicini, viola scuro fuori banda in dark | Palette `--ul-series-1..5` in `index.css` validata in chiaro e scuro |
| Linea del grafico check-in che scendeva sotto 1 | Interpolazione `monotone` che "sfora" | `type="linear"` |
| Intestazione della heatmap a capo male su telefono | `MonthNavigator` nell'`action` di `CardHeader` | Navigatore su una riga propria sotto il titolo |
| Lint "Existing memoization could not be preserved" (CalendarioPage) | `useMemo` con dipendenze che il React Compiler non può garantire | Calcolo diretto senza `useMemo` (memoizza già il compilatore) |
| Evento notturno ripetuto il giorno dopo in Mese/Programma | Filtro "tocca il giorno" anche per gli eventi con orario | `listedOn`: con orario solo nel giorno di inizio |
| Tap su touch: il foglio si apriva e si richiudeva subito | Dopo il `pointerup` il browser genera un `mousedown` "di compatibilità" che cade sullo sfondo del foglio appena aperto (che chiude con `onMouseDown`) | `preventDefault()` sul `pointerdown` touch (sopprime gli eventi mouse di compatibilità, lo scroll resta) |
| Popover rapido che copriva il blocco appena creato | Posizionato accanto al puntatore | Ancorato alla colonna del giorno (`Anchor` left/right/y): a destra se c'è spazio, altrimenti a sinistra |
| Toast "Evento spostato" anche quando si ridimensiona | Messaggio unico | Se l'inizio non cambia: "Ora finisce alle hh:mm" |
| Script Playwright: il dialog dell'ambito "non compare" | Il promemoria del check-in si riapre a ogni `page.goto` | Helper `go(url)` che dopo ogni navigazione clicca "Più tardi" |
| Playwright `uncheck()` fallisce sulle categorie del calendario | Checkbox controllata che cambia solo dopo la scrittura in Dexie (asincrona) | Nei test usare `click()` e poi controllare `isChecked()` dopo un attimo |

## 5. Stato attuale

- Working tree **pulito**, tutto committato e pushato (ultimo blocco: 15). Nessun file a metà.
- Nessun bug aperto noto.
- Il bundle JS supera 500 kB (avviso di Vite, non un errore): da valutare il code-splitting per sezione nel Blocco 23.
- Cose rimandate di proposito, da fare nei blocchi già previsti:
  - le 7 voci del foglio "+" sono placeholder (→ Blocco 20); la Home è provvisoria (titolo + banner check-in) (→ Blocco 20, che deve mostrare anche gli eventi di oggi);
  - calendario, limiti voluti: niente trascinamento degli eventi "tutto il giorno" né da/verso la riga "tutto il giorno"; su touch niente maniglia di ridimensionamento (dopo il long-press si sposta soltanto, la durata si cambia nel form); il popover rapido si chiude cliccando fuori ma non crea subito un altro evento; niente "fine ripetizione" nel form (UNTIL nasce solo da "questo e successivi" e si conserva); con "successivi/tutti" le modifiche alle singole ripetizioni si perdono; il TodoDock mostra solo le to-do di oggi;
  - Home: gli eventi di oggi (con le ricorrenze espanse: usare `useEventsInRange` + `occurrencesInRange`) → Blocco 20;
  - l'orario del check-in, le domande del check-in (aggiungi/togli/riordina/tipo), `dayEndHour` e il nome del saluto sono in DB ma non ancora modificabili da UI (→ Blocco 22);
  - notifiche locali del check-in (Notification API + service worker) → Blocco 23; oggi c'è solo il fallback in app (modal + banner);
  - la cartella `dev-dist` è ignorata da git (servirà per la PWA).

## 6. Prossimi passi

**Prossimo: Blocco 16 — Fitness: scheda e modalità allenamento** (vedi `PIANO.md`, decisioni 20–25 in `DECISIONI.md`)
- Pagina Fitness in stile Screen 2 (card impilate anche su PC, 2–3 colonne) con tab Scheda / Corsa / Alimentazione / Peso (le ultime tre restano segnaposto fino ai Blocchi 17–19); `features/fitness/` oggi è vuota.
- Tabelle già pronte: `workoutPlans` (una sola `active`, le vecchie archiviate), `workoutDays` (`weekdays`, `order`), `exercises` (serie, `repsMin`/`repsMax`, `weightKg`, `restSec`, note, `order`), `workoutSessions` (`sets: SessionSet[]`, `startedAt`/`endedAt`, `eventId`). Riordino esercizi con dnd-kit come le to-do (maniglia, touch con delay).
- Card "Allenamento di oggi" in base al giorno della settimana + pulsante per scegliere un altro giorno della scheda; modalità allenamento: serie spuntabili con kg/ripetizioni precompilati dall'ultima sessione dello stesso esercizio, timer di recupero basato su timestamp (suono + vibrazione a fine timer).
- Storico sessioni, grafico del carico per esercizio con record, allenamenti a settimana, heatmap del mese; "Aggiungi al calendario" = `createEvent` con `workoutSessionId` (campo già nel tipo; l'opzione "sempre" è `settings.calendar.addWorkoutsAutomatically`, UI nel Blocco 22).
- Le fonti Fitness per gli obiettivi collegati arrivano nel Blocco 19.
- Finito quando: completo una sessione, la vedo nello storico e nel grafico del carico; la sessione successiva è precompilata.

**Poi:**
- **Blocco 17 — Fitness: corsa**.

## 7. Come avviare e testare

```bash
npm install          # dipendenze
npm run dev          # http://localhost:5173  (pagina componenti: /dev/ui)
npm run build        # tsc -b + build di produzione (deve passare senza errori)
npm test             # Vitest (88 test)
npm run lint         # ESLint (deve risultare pulito)
```

**Verifica nel browser (ambiente cloud):** ogni `chromium.launch()` parte con un profilo vuoto, quindi con il DB appena creato dal seed. Chromium e Playwright sono preinstallati (`require('playwright')`). Si avvia `npx vite --port 5173` in background e si usano piccoli script Playwright nella scratchpad (viewport 1280×800 per PC, 390×844 per telefono). Per dati di prova si scrive direttamente in IndexedDB `urlife` con `page.evaluate`. Dopo ogni `page.goto` chiudere il promemoria del check-in ("Più tardi"). Trascinamenti col mouse: `page.mouse.down/move({steps})/up` sulle coordinate di `[data-day=…]` (48 px/ora; impostare prima `scrollTop` del contenitore `.overflow-y-auto.select-none`); drag HTML5 delle to-do: `locator.dragTo(colonna, { targetPosition })`; touch/long-press: contesto `devices['Pixel 7']` + CDP `Input.dispatchTouchEvent` (touchStart, attesa 600 ms, touchMove, touchEnd). Per testare i fusi orari: `TZ=Europe/Rome npx vitest run`. Il database si chiama `urlife`; per ripartire da zero si cancella da DevTools → Application → IndexedDB (al prossimo avvio rifà il seed).

**Alla fine di ogni blocco:** `npm run build` + `npm test` + `npm run lint` puliti → verifica nel browser → spuntare il blocco in `PIANO.md` → commit `Blocco XX — titolo` → `git push`.
