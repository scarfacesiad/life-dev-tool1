# UrLife — Decisioni prese (Fase 1, domande e risposte)

> Integra `PROMPT-APP.md`. Dove c'è una decisione qui, vale questa. `docs/SPEC.md` è superato: vale il prompt.

## Generale / design
1. Nome dell'app: **UrLife**.
2. Fonte di verità: `PROMPT-APP.md` (+ questo file). `docs/SPEC.md` ignorato.
3. Default **modalità chiara**. Sonno e Obiettivi in chiaro usano una card "hero" scura come accento; in modalità scura tutta l'app usa la palette blu notte dello Screen 3.
4. Accent principale arancio-corallo (Screen 1). Colori di sezione (Sonno indaco, Obiettivi blu petrolio, Money verde, …) usati solo in icone e grafici.
5. Font: **Manrope**, self-hosted (funziona offline).
6. Home: titolo grande di saluto in italiano, variabile per ora del giorno ("Buongiorno", "Buon pomeriggio", "Buonasera"). Nome opzionale impostabile in Impostazioni (vuoto di default).
7. Screen 5 (Google Calendar) non disponibile: replica da conoscenza di Google Calendar; eventuali ritocchi se arriva lo screenshot.
8. Visualizzatore 3D del corpo: **non si fa**.
9. Nessun chatbot. La colonna destra della Home PC ospita "Dove sono andati i soldi" + check-in.

## Home
10. Ordine card su telefono (fisso): Check-in (se da fare) → To-do → Dipendenze → Fitness → Sonno → Money → Obiettivi → Eventi.
11. "+" flottante → bottom sheet: Spesa, Entrata, Dipendenza, To-do, Sonno, Pasto, Peso.
12. Su PC il "+" è nell'header in alto a destra.

## Personale
13. **La giornata finisce alle 04:00** (configurabile): una sigaretta all'01:30 conta per il giorno prima. Vale per dipendenze, to-do, check-in, alimentazione.
14. Card dipendenza gialla dall'80% del limite, rossa oltre il 100%.
15. Timer delle dipendenze a tempo persistente anche ad app chiusa (si salva l'ora di inizio).
16. "–1" cancella l'ultimo timestamp; c'è anche uno storico dei timestamp modificabile.
17. "Sposta a domani": crea una copia per domani; l'originale resta "non completata – spostata".
18. Task ricorrenti generate automaticamente all'apertura del giorno; modificarne una istanza vale solo per quel giorno.
19. 100% to-do: coriandoli leggeri + vibrazione su telefono.

## Fitness
20. Una sola scheda attiva; le vecchie in archivio.
21. L'allenamento di oggi segue il giorno della settimana; pulsante per scegliere un altro giorno della scheda.
22. Modalità allenamento precompila kg e ripetizioni dell'ultima sessione dello stesso esercizio.
23. Timer recupero con suono/vibrazione a fine timer; continua (per quanto possibile su web) a schermo bloccato, basato su timestamp.
24. Corse e allenamenti in palestra hanno contatori settimanali separati.
25. Classifica corse = corse singole; il totale del giorno solo nei grafici.
26. Nessun database alimenti esterno: solo alimenti inseriti dall'utente.
27. Livelli di attività: 5 standard (1,2 / 1,375 / 1,55 / 1,725 / 1,9).
28. Niente tracciamento acqua.
29. Più pesate nello stesso giorno: vale l'ultima del giorno.
30. Linea del peso verde dove scende, rossa dove sale (gradiente per segmento).

## Sonno
31. Barre singole indaco (ore dormite) con tonalità diverse sotto/sopra l'obiettivo; grafico orari a barre fluttuanti letto→sveglia. Niente stadi del sonno.
32. Una notte appartiene al giorno della sveglia.
33. Niente pisolini: una sola voce per notte.
34. Regolarità 0–100 basata sulla deviazione standard (minuti) di orari letto/sveglia degli ultimi 7 giorni; spiegazione visibile nell'app.

## Money
35. Niente conti / contanti vs carta.
36. Tetto uscite **globale** (non per categoria).
37. Superamento tetto: toast in app + badge rosso sulla sezione Money.
38. Card dipendenza Sigarette mostra (in sola lettura) i € spesi nel mese nella categoria Sigarette.
39. Movimenti ricorrenti mensili semplici, registrati solo dopo conferma.

## Obiettivi
40. PC: 3 colonne (Breve/Medio/Lungo) + pannello di dettaglio laterale (struttura Screen 4). Telefono: 3 tab + dettaglio a schermo intero.
41. Progresso aggregato di un obiettivo padre = media semplice dei figli.
42. Obiettivi Money mensili si rinnovano ogni mese, con storico mesi raggiunti/mancati.
43. Obiettivo collegato al 100% → banner che chiede conferma del completamento.
44. Niente punti/XP; dallo Screen 4 si riprendono countdown e conteggio x/y.

## Check-in
45. Fallback: modal una volta per apertura dell'app, poi banner in Home.
46. Check-in in ritardo possibile fino alle 12:00 del giorno dopo.
47. Normalizzazione 1–5 → 1–10 lineare (1→1, 5→10).
48. Domande personalizzate numeriche compaiono nel grafico (attivabili).

## Calendario
49. Struttura e colori eventi di Google Calendar; font Manrope; linea dell'ora attuale rossa.
50. Telefono: vista di default 3 giorni.
51. Ricorrenze con RRULE + eccezioni; modifica "solo questo / questo e successivi / tutti".
52. Sessioni fitness → calendario con pulsante "Aggiungi al calendario" + opzione in Impostazioni per farlo sempre.
53. Categorie default: Lavoro, Palestra, Studio, Personale, Riposo, con colori stile Google (Pomodoro, Salvia, Lavanda, Banana, Grafite).

## Impostazioni
54. Temi predefiniti: UrLife (screenshot), Notte, Petrolio, Monocromo, Salvia.
55. Promemoria settimanale "Esporta backup".
56. Nessun PIN/blocco app in v1.

## Tecnica
57. Deploy: Vercel.
58. Test unitari con Vitest per i calcoli critici + verifica in browser (Playwright) a fine blocco.
59. Codice (variabili/tipi) in inglese; UI e commit in italiano.
60. Prompt salvato in `PROMPT-APP.md` (con le regole di lavoro); `docs/` invariato.
61. Branch di lavoro `claude/affectionate-ramanujan-y7uvdx`, un commit per blocco, push a fine blocco.

## Account e sincronizzazione (dopo il Blocco 23, risposte consigliate accettate con "procedi")
62. Database online: Supabase creato dal Marketplace di Vercel, piano gratuito, regione Europa (Frankfurt).
63. Accesso con email + password (con conferma email); niente link magico (su iPhone si aprirebbe in Safari e non nella PWA).
64. L'utente crea progetto Vercel + Supabase e incolla `supabase/schema.sql`; le chiavi pubbliche arrivano dalle variabili d'ambiente di Vercel.
65. Primo collegamento con dati su entrambi i dispositivi: il PC carica tutto, il telefono unisce.
66. Si sincronizzano anche tema e impostazioni.
67. Ok che i dati stiano su Supabase (Europa), leggibili solo col proprio account; l'app resta offline-first e funziona anche senza account.

## Notifiche ad app chiusa (Blocco 27, facoltativo, avviato con "procedi" con le scelte consigliate)
68. Web Push con Supabase: Edge Function `checkin-push` + pg_cron ogni 5 minuti (niente Vercel Cron: sul piano gratuito gira una volta al giorno).
69. Nessuna chiave da creare a mano: le chiavi VAPID le genera la funzione e restano nel database.
70. Il dispositivo si iscrive da solo con account collegato + notifica del check-in accesa; si cancella spegnendo la notifica o con "Esci". Nessun interruttore separato.
71. Il server non manda il push se il check-in di oggi è già fatto (lo legge dai dati sincronizzati) e usa il fuso orario del dispositivo; una notifica al giorno per dispositivo; la notifica locale resta come riserva.
