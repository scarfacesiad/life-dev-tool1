# PROMPT PER CLAUDE CODE — "UrLife" (PC + Mobile)

> Nome dell'app: **UrLife**. Screenshot di riferimento in [`docs/riferimenti/`](riferimenti/).

> Allegati a questo prompt (5 screenshot, da usare come riferimento visivo):
> - **Screen 1** → design della Home versione PC
> - **Screen 2** → design della Home versione telefono
> - **Screen 3** → design della sezione Sonno
> - **Screen 4** → design della sezione Obiettivi
> - **Screen 5** → Google Calendar (da replicare per la sezione Calendario)
> - **Extra** → visualizzatore 3D del corpo (riferimento aggiuntivo, non ancora usato nel prompt)
>
> Prima di scrivere codice, analizza ogni screenshot e descrivimi in 5–10 righe cosa ne riprendi (layout, palette, tipografia, raggi dei bordi, ombre, spaziature, componenti). Poi costruisci l'app rispettando quello stile il più fedelmente possibile.

---

## 1. Obiettivo

Costruisci **UrLife**, un'app personale di **life tracking** in italiano, usata da una sola persona (io), su **PC e telefono**. Deve essere veloce, bella, e farmi inserire i dati in pochi secondi. Tutti i testi dell'interfaccia in italiano, valuta in euro (€), formato data italiano (gg/mm/aaaa), settimana che inizia di lunedì, orario 24h.

## 2. Stack tecnico

- **Vite + React + TypeScript**, **Tailwind CSS**.
- **PWA installabile** (manifest + service worker) così la installo sul telefono come un'app vera e funziona offline.
- **Persistenza locale con IndexedDB** (usa Dexie.js). Niente backend per ora, ma struttura il livello dati (un file `db.ts` + hook/repository per ogni entità) in modo che in futuro si possa aggiungere sync (es. Supabase) senza riscrivere le pagine.
- Grafici: **Recharts**.
- Date: **date-fns** con locale `it`.
- Drag & drop per il calendario: implementazione propria o `@dnd-kit`.
- Funzione **Esporta / Importa backup JSON** nelle Impostazioni (fondamentale, i dati sono solo locali).
- Responsive vero: due layout distinti (vedi §3), breakpoint a `md` (768px).

## 3. Layout e navigazione

**PC (≥768px)** — Home ispirata allo **Screen 1**: sidebar laterale con le sezioni, area principale a griglia di card/widget riassuntive.
**Telefono (<768px)** — Home ispirata allo **Screen 2**: card impilate, bottom navigation bar con le sezioni principali (Home, Personale, Money, Obiettivi, Calendario) + menu "Altro" per Sonno, Fitness, Check-in, Impostazioni. Pulsante "+" flottante per inserimento rapido (spesa, entrata, dipendenza, to-do, sonno).

**Home (dashboard)** mostra un riepilogo di oggi:
- To-do di oggi (x/y completati, barra di progresso)
- Contatori dipendenze di oggi con pulsanti +1 rapidi
- Ore dormite stanotte + orari
- Saldo del mese (entrate – uscite) e % del tetto di spesa usato
- Obiettivi a breve termine più urgenti (max 3)
- Prossimi eventi del calendario di oggi
- Stato del check-in di oggi (fatto / da fare) e mini-grafico umore degli ultimi 7 giorni
- Riepilogo fitness di oggi (allenamento, calorie mangiate/target, peso — vedi §5.4)

Sezioni: **Personale, Fitness, Money Making, Sonno, Obiettivi, Check-in giornaliero, Calendario, Impostazioni**.

---

## 4. PERSONALE

Due sotto-sezioni (tab): **Dipendenze** e **To-do**.

### 4.1 Dipendenze
- Posso **aggiungere, modificare, archiviare ed eliminare** dipendenze liberamente.
- Ogni dipendenza ha: nome, icona/emoji, colore, **tipo di misura**:
  - **Conteggio** (es. sigarette, canne) → pulsanti `+1` / `–1`, ogni `+1` salva un timestamp.
  - **Tempo** (es. scrolling sul telefono, PlayStation) → inserimento minuti/ore manuale **oppure** timer start/stop.
- **Limite giornaliero opzionale** per ogni dipendenza (es. max 5 sigarette): la card diventa gialla vicino al limite e rossa se superato.
- Dipendenze di esempio precaricate (eliminabili): Sigarette (conteggio), Canne (conteggio), Scrolling telefono (tempo), PlayStation (tempo).
- Per ogni dipendenza: grafico a barre ultimi 7 / 30 giorni, media giornaliera, confronto con la settimana precedente (↑/↓ in %), giorni consecutivi sotto il limite (streak).

### 4.2 To-do giornaliero
- Lista legata a un **giorno specifico**. Posso aggiungere task **la sera prima** (per domani) o **il giorno stesso**. Selettore "Oggi / Domani / data".
- Aggiungi, modifica, elimina, riordina (drag), spunta.
- **Obiettivo: tutte spuntate entro sera.** Barra di progresso; quando sono tutte fatte, animazione di conferma.
- I task non completati a fine giornata restano registrati come non completati nello storico e mi viene offerto il pulsante "Sposta a domani".
- Opzione task ricorrenti (ogni giorno / giorni specifici della settimana) per le cose basic.
- Storico: % di giorni con to-do completate al 100% (streak).

---

## 5. FITNESS — design ispirato allo **Screen 2** (stile della Home telefono)

Anche su PC questa sezione deve avere lo stesso linguaggio visivo dello Screen 2 (card impilate, stessi colori, raggi, tipografia); su PC le card si dispongono su 2–3 colonne. Quattro tab: **Scheda**, **Corsa**, **Alimentazione**, **Peso & Obiettivi**.

### 5.1 Scheda di allenamento
- Posso creare la **mia scheda**: uno o più giorni di allenamento (es. "Giorno A – Push", "Giorno B – Pull", "Giorno C – Gambe") assegnabili ai giorni della settimana.
- Ogni giorno contiene esercizi con: nome, serie, ripetizioni (o range, es. 8–10), carico (kg), recupero (secondi), note/tecnica. Aggiungi, modifica, elimina, riordina (drag).
- Card "**Allenamento di oggi**" in alto (in base al giorno della settimana) con pulsante "Inizia allenamento".
- **Modalità allenamento**: per ogni esercizio spunto le serie fatte e inserisco i kg e le ripetizioni reali; timer di recupero automatico dopo ogni serie. Alla fine salva la sessione nello storico.
- Storico sessioni, **progressione dei carichi** per esercizio (grafico kg nel tempo, record personale evidenziato), contatore allenamenti a settimana e heatmap del mese.
- Opzione: aggiungere la sessione come blocco nel Calendario (§10).

### 5.1b Corsa
- Inserimento rapido di una corsa: **data**, **km percorsi** (con decimali, es. 5,3), durata (opzionale), note. L'app calcola il **passo medio** (min/km) quando c'è la durata. Più corse nello stesso giorno si sommano nel totale del giorno.
- **Classifica delle corse**: lista ordinata dalla corsa più lunga alla più corta, con posizione (🥇🥈🥉 per le prime tre), km, **data in cui l'ho fatta**, durata e passo. Filtri: di sempre / quest'anno / questo mese. Seconda classifica opzionale per passo più veloce.
- **Grafico dei km corsi** con selettore di zoom **Settimana / Mese / Anno**:
  - Settimana → barre per ogni giorno (lun–dom);
  - Mese → barre per ogni giorno o per settimana del mese;
  - Anno → barre per ogni mese.
  - Frecce ‹ › per spostarsi nei periodi precedenti, tocco/hover su una barra per vedere il dettaglio.
- Statistiche: km totali del periodo, numero di corse, media km per corsa, corsa più lunga, confronto con il periodo precedente (↑/↓ %), streak di settimane con almeno una corsa.
- Si possono creare obiettivi di corsa (es. "20 km questa settimana", "correre 10 km di fila") che seguono le stesse regole degli obiettivi fitness (§5.3).

### 5.2 Alimentazione e calorie
- **Calcolo del fabbisogno calorico**: inserisco età, sesso, altezza, peso attuale, livello di attività e peso obiettivo con data. L'app calcola:
  - metabolismo basale (formula Mifflin-St Jeor) e TDEE (fabbisogno giornaliero);
  - **calorie target giornaliere per dimagrire** con un deficit moderato e sostenibile (di default ~ -400/-500 kcal, perdita circa 0,5 kg/settimana, configurabile);
  - suggerimento proteine giornaliere (g) per mantenere la massa muscolare.
  - Mostra chiaramente come è stato fatto il calcolo e permetti di sovrascrivere manualmente il target. Non proporre mai un target sotto il metabolismo basale né un ritmo di perdita superiore a ~1% del peso a settimana: in quel caso mostra un avviso e suggerisci una data obiettivo più realistica.
  - Il target si aggiorna automaticamente quando aggiorno il peso.
- **Diario di oggi**: aggiungo cosa ho mangiato, diviso per pasti (Colazione, Pranzo, Cena, Spuntini). Ogni alimento: nome, quantità (g o porzioni), kcal, e opzionali proteine/carboidrati/grassi.
  - **Alimenti salvati/preferiti**: tutto quello che inserisco viene memorizzato per riaggiungerlo con un tap (con kcal per 100 g o per porzione, ricalcolate in base alla quantità).
  - Possibilità di salvare **pasti ricorrenti** (es. "Colazione solita") e copiare i pasti di ieri.
- **Card riepilogo del giorno** (stile anello di progresso come nelle app fitness): kcal mangiate / kcal target, kcal rimanenti; anello **verde** se sono entro il target, **giallo** vicino al limite, **rosso** se l'ho superato, con messaggio chiaro ("Sei entro il tuo obiettivo: -320 kcal" / "Hai superato il target di 180 kcal"). Barre per proteine/carbo/grassi.
- Storico: grafico kcal giornaliere ultimi 7/30 giorni con linea del target, giorni entro il target nella settimana, media settimanale e deficit totale stimato della settimana.

### 5.3 Peso & Obiettivi fitness
- **Peso corporeo**: inserimento (idealmente al mattino).
- **Grafico del peso** sempre visibile in cima alla tab: grafico a linee con **asse X = tempo** e **asse Y = peso (kg)**.
  - Selettore di zoom **Giorni / Settimane / Mesi** (+ "Tutto"): in vista Giorni ogni punto è una pesata; in Settimane e Mesi ogni punto è la media del periodo. Frecce ‹ › e, su PC, anche zoom con pinch/rotella.
  - Linea orizzontale tratteggiata del **peso obiettivo**, linea della media mobile a 7 giorni.
  - Il tratto della linea è **verde dove il peso scende** e **rosso dove sale**; tocco/hover su un punto mostra data, peso e differenza rispetto al punto precedente (es. "-0,4 kg").
  - Sotto il grafico: variazione nel periodo visualizzato, variazione settimanale media, kg persi dall'inizio, kg mancanti all'obiettivo e data stimata di arrivo in base al trend.
- **Obiettivi fitness divisi in Breve / Medio / Lungo termine** (stessi orizzonti e priorità della sezione Obiettivi §8), ad esempio:
  - breve: "-0,5 kg questa settimana", "allenarmi 4 volte questa settimana", "stare nelle calorie 6 giorni su 7";
  - medio: "arrivare a X kg entro 3 mesi", "panca a X kg";
  - lungo: "peso obiettivo finale", "composizione corporea a 1 anno".
- Tipi di obiettivo fitness: peso, calorie (giorni entro target), allenamenti a settimana, carico su un esercizio, altro numerico/checklist. Il progresso si calcola **automaticamente** dai dati di Peso, Alimentazione e Scheda.
- **Questi obiettivi sono la stessa entità dati della sezione Obiettivi** (area = Fitness): si vedono e si modificano sia qui sia in Obiettivi, sempre sincronizzati, mai duplicati. In Obiettivi hanno un badge "Fitness"; in questa tab sono filtrati solo quelli con area Fitness, divisi nei tre orizzonti.

### 5.4 In Home
Card fitness: allenamento di oggi (fatto / da fare), km corsi questa settimana, anello calorie di oggi (mangiate / target), ultimo peso e kg mancanti all'obiettivo.

---

## 6. SONNO — design ispirato allo **Screen 3**

- Ogni notte inserisco: **ora in cui sono andato a dormire**, **ora di sveglia** → l'app calcola automaticamente le **ore dormite** (gestendo correttamente il passaggio della mezzanotte). Campo opzionale qualità 1–5 e note.
- Impostazioni: **orario target di andare a letto** e **orario target di sveglia**, ore di sonno target (es. 8h).
- Visualizzazioni:
  - Grafico ore dormite ultimi 7 / 30 giorni con linea dell'obiettivo.
  - Grafico degli orari (barre verticali che vanno dall'ora di addormentamento all'ora di sveglia) per vedere a colpo d'occhio la **regolarità**.
  - Media ore dormite, media orario a letto, media orario sveglia.
  - **Punteggio di regolarità** (quanto variano gli orari tra i giorni) e scostamento medio dagli orari target.
  - Debito di sonno settimanale.

---

## 7. MONEY MAKING

### 7.1 Movimenti
- **Entrata**: importo, data, **fonte** (categorie gestibili: Salone Vincente, Bonifico, Contanti, Altro + posso crearne di nuove), descrizione.
- **Uscita**: importo, data, **categoria** (gestibili: Cibo, Benzina/Auto, Sigarette, Uscite/Svago, Abbigliamento, Abbonamenti, Casa, Altro + nuove), **descrizione di cosa ho comprato** (campo testo con suggerimenti automatici dalle descrizioni già usate, così "Monster" o "Pacchetto sigarette" restano uguali e si possono raggruppare).
- Lista movimenti filtrabile per mese, tipo, categoria/fonte; modifica ed eliminazione.

### 7.2 Panoramica mensile
- Selettore mese.
- Totale entrate, totale uscite, **rimanenza** (entrate – uscite).
- **Grafico a torta principale**: il totale = soldi entrati nel mese; spicchio **ROSSO = uscite**, spicchio **VERDE = soldi rimasti**. (Se le uscite superano le entrate, mostralo chiaramente con un avviso.)
- Secondo grafico a torta/donut: uscite suddivise per categoria.
- Grafico entrate per fonte (da dove arrivano i soldi).
- Andamento ultimi 6 mesi (barre entrate vs uscite).

### 7.3 Obiettivi economici (visibili ANCHE nella sezione Obiettivi)
- **Obiettivo di entrate** mensile (es. 1.500 €) → barra di progresso.
- **Tetto massimo di uscite** mensile (es. 600 €) → barra che diventa gialla all'80% e rossa al 100%, con notifica in app al superamento.
- Questi obiettivi devono essere sincronizzati con la sezione Obiettivi (stessa entità dati, non duplicati), categorizzati come obiettivi a medio termine o del mese corrente.

### 7.4 Messaggio settimanale "Dove sono andati i soldi"
Ogni settimana (lun–dom), in alto nella sezione Money e in Home, mostra un box con:
- **Spesa singola più grande** della settimana: "La spesa più grande di questa settimana: **[descrizione]** – **X €** ([categoria], [giorno])".
- **Acquisto più frequente**: "Hai comprato **[descrizione]** **N volte** questa settimana, per un totale di **X €**" (raggruppando per descrizione normalizzata: minuscole, senza spazi doppi).
- Categoria su cui hai speso di più + confronto con la settimana precedente.

---

## 8. OBIETTIVI — design ispirato allo **Screen 4**

Tre micro-sezioni (tab o colonne):

| Orizzonte | Durata | Priorità |
|---|---|---|
| **Breve termine** | da 1 giorno a ~1 settimana | **Alta** (rosso/arancio) |
| **Medio termine** | da 1 mese a 6 mesi | **Media** (giallo) |
| **Lungo termine** | da 9 mesi / 1 anno fino a 5–10 anni | **Strategica** (blu/viola) — non bassa priorità, ma richiede tempo |

Ogni obiettivo ha: titolo, descrizione/perché, orizzonte, data di scadenza, area (Personale, Fitness, Money, Sonno, Lavoro, Altro), **tipo di progresso**:
- **Checklist di sotto-step** (milestone) → progresso = step completati,
- **Numerico** (valore attuale / valore target, es. 80 kg, 1.500 €),
- **Collegato automaticamente** a dati dell'app (es. obiettivo entrate mensili → letto da Money; peso → letto da Fitness; ore di sonno medie → letto da Sonno).

Funzionalità:
- Ordinamento: prima per priorità dell'orizzonte, poi per scadenza più vicina.
- Giorni rimanenti alla scadenza, badge "in ritardo".
- Un obiettivo a lungo termine può avere obiettivi a medio/breve termine collegati sotto di sé (gerarchia: lungo → medio → breve) e mostrare il progresso aggregato.
- Stati: attivo, completato (archivio dei completati con data), abbandonato.
- Gli obiettivi di entrate e tetto uscite della sezione Money compaiono qui automaticamente.

---

## 9. CHECK-IN GIORNALIERO — domande ispirate a I Am Sober

### 9.1 Notifica
- Ogni giorno alle **21:00** (orario modificabile nelle Impostazioni) mi arriva una **notifica** "È ora del tuo check-in 🌙".
- Implementazione: notifiche PWA (Notification API + service worker). Sii trasparente sui limiti: le notifiche programmate in locale su web non sono garantite quando l'app è chiusa (soprattutto su iOS, dove servono PWA installata + Web Push con un server). Quindi:
  1. Implementa la notifica locale dove possibile;
  2. **Fallback obbligatorio**: se apro l'app dopo l'orario del check-in e non l'ho ancora fatto, si apre subito un banner/modal "Check-in di oggi non ancora fatto";
  3. Lascia la struttura pronta per aggiungere Web Push in futuro e dimmi nel README cosa servirebbe.

### 9.2 Le domande (5, veloci, stile I Am Sober: una domanda per schermata, risposte con un tap)
1. **Com'è andata la giornata?** → scala 1–5 con emoji (😞 🙁 😐 🙂 😄)
2. **Livello di energia oggi?** → slider 1–10
3. **Come è andata a livello lavorativo?** → scala 1–5 + campo opzionale "risultato principale di oggi"
4. **Hai rispettato i tuoi limiti oggi?** → Sì / In parte / No (con riepilogo automatico delle dipendenze di oggi mostrato sotto) + campo opzionale "cosa ha scatenato la voglia?" (trigger)
5. **Una cosa per cui sei grato o di cui sei fiero oggi** → testo breve (opzionale)

Le domande devono essere **configurabili** nelle Impostazioni (aggiungere, togliere, riordinare, scegliere il tipo di risposta: scala 1–5, slider 1–10, sì/no, testo) — tenendo queste 5 come default. Le domande 1–3 sono obbligatorie per contare il check-in come fatto.
Fine check-in: schermata di riepilogo + **streak** di giorni consecutivi con check-in fatto.

### 9.3 Grafico andamento
- Grafico a linee con **asse X = giorni**, **asse Y = punteggio** (scala normalizzata 1–10). Linee separate e attivabili/disattivabili per: giornata, energia, lavoro.
- Vista **Settimana** (default, lun–dom), **Mese**, **3 mesi**, con frecce per navigare avanti/indietro nel tempo.
- Tocco/hover su un punto → mostra le risposte complete di quel giorno.
- Vista calendario mensile a "heatmap" con il colore del giorno in base al punteggio della giornata.
- Medie del periodo e giorno della settimana migliore/peggiore.

---

## 10. CALENDARIO — replica di Google Calendar (Screen 5)

Questa sezione serve per il **timeboxing**. Deve essere una **copia il più fedele possibile di Google Calendar** nello Screen 5 (layout, colori, griglia oraria, tipografia, interazioni).

- Viste: **Giorno, Settimana (default), Mese**, + vista "Programma/Agenda". Su telefono default = vista Giorno o 3 giorni.
- Header con "Oggi", frecce ‹ ›, titolo mese/anno, selettore vista. Su PC mini-calendario mensile nella sidebar a sinistra + lista dei miei calendari/categorie con checkbox per mostrarli/nasconderli.
- Griglia oraria 00:00–24:00 a slot di 15 minuti, **linea rossa dell'ora attuale**, scroll automatico all'ora attuale.
- **Creare un evento cliccando e trascinando** sulla griglia (come Google Calendar); click singolo = evento da 30/60 min con popover rapido (titolo, orario, categoria).
- **Spostare** gli eventi con drag & drop, **ridimensionarli** trascinando il bordo inferiore.
- Dettaglio evento: titolo, data, inizio/fine, tutto il giorno, colore/categoria (es. Lavoro, Palestra, Studio, Personale, Riposo), descrizione, ripetizione (giornaliera, settimanale, giorni specifici, mensile).
- Eventi sovrapposti affiancati come in Google Calendar.
- Su telefono: touch con long-press per creare/spostare.
- Integrazioni interne: possibilità di trasformare una to-do del giorno in un blocco di tempo nel calendario (trascinandola o con pulsante "Pianifica"), e mostrare in Home gli eventi di oggi.
- (Facoltativo/futuro: importazione da Google Calendar — non ora, ma tieni il modello dati compatibile con iCal/RFC 5545.)

---

## 11. Impostazioni
- Orario notifica check-in, domande del check-in, orari target del sonno.
- Gestione categorie entrate/uscite, categorie calendario, dipendenze.
- **Aspetto e personalizzazione** (sezione dedicata "Aspetto"):
  - **Modalità Chiara / Scura / Automatica** (segue il sistema), cambiabile in qualsiasi momento, anche con un toggle rapido sempre visibile (sidebar su PC, header o menu "Altro" su telefono). Default: quella degli screenshot.
  - **Colori completamente personalizzabili** con color picker: colore principale (accent), sfondo, superfici/card, testo, bordi, e colori di stato (successo/verde, attenzione/giallo, errore/rosso).
  - **Colore per ogni sezione** (Personale, Fitness, Money, Sonno, Obiettivi, Check-in, Calendario) e per ogni categoria (categorie di spesa/entrata, categorie del calendario, dipendenze, orizzonti degli obiettivi): usato in icone, grafici ed eventi.
  - Ogni modalità (chiara e scura) ha la sua palette, salvata separatamente.
  - **Temi predefiniti** (es. quello degli screenshot, più 3–4 alternative) + possibilità di salvare i miei temi personalizzati, esportarli/importarli e **ripristinare i colori di default**.
  - Anteprima in tempo reale mentre cambio i colori; avviso se una combinazione testo/sfondo ha contrasto troppo basso.
  - Implementazione: tutti i colori dell'interfaccia e dei grafici devono passare da **variabili CSS** (design tokens) collegate a Tailwind e Recharts — nessun colore scritto a mano nei componenti — così ogni modifica si applica ovunque istantaneamente. Le preferenze vengono salvate e incluse nel backup JSON.
- Esporta / importa backup JSON, cancella tutti i dati (con doppia conferma).

## 12. Requisiti di qualità
- Inserimento di un dato (spesa, +1 dipendenza, to-do) in **massimo 2 tap** dalla Home.
- Stati vuoti curati (messaggio + pulsante per iniziare) in ogni sezione.
- Accessibilità di base: contrasto, focus visibile, target touch ≥ 44px.
- Nessun dato di esempio finto nei grafici dopo il primo utilizzo: le dipendenze di esempio sono l'unica eccezione e si possono eliminare.
- Codice organizzato per feature: `src/features/{home,personale,fitness,money,sonno,obiettivi,checkin,calendario,impostazioni}`, componenti UI condivisi in `src/components`, modello dati tipizzato in `src/db`.

## 13. Modalità di lavoro
1. Analizza gli screenshot e riassumimi lo stile (vedi inizio).
2. Proponimi il **modello dati** (tabelle Dexie + tipi TS) e la struttura cartelle; poi procedi senza aspettare se non ci sono dubbi bloccanti.
3. Costruisci in quest'ordine, verificando che compili e funzioni dopo ogni step: layout + navigazione (PC e mobile) → Personale → Money → Sonno → Obiettivi → Check-in → Calendario → Fitness → Home dashboard → Impostazioni/backup → PWA/notifiche.
4. Alla fine scrivi un **README** in italiano con: come avviarla in locale, come installarla sul telefono come PWA, come fare il deploy gratuito (es. Vercel/Netlify), limiti delle notifiche e cosa servirebbe per le notifiche push affidabili.


---

# REGOLE DI LAVORO


FASE 1 — DOMANDE (prima di scrivere codice)
Non iniziare a scrivere codice. Prima fammi tutte le domande che ti servono per costruire l'app esattamente come la voglio: design, funzionalità, dati, casi limite, priorità, cose ambigue o mancanti nel prompt. Fammene tante, meglio troppe che troppo poche.
- Raggruppale per sezione dell'app (Home, Personale, Fitness, Money, Sonno, Obiettivi, Check-in, Calendario, Impostazioni, tecnica).
- Numerale, così posso rispondere tipo "3: sì, 4: no".
- Per ogni domanda proponi la tua risposta consigliata, così se sono d'accordo scrivo solo "ok".
- Se dopo le mie risposte hai altre domande, fammele. Passa alla fase 2 solo quando non hai più dubbi importanti.

FASE 2 — PIANO A BLOCCHI
Dividi tutto il lavoro in 12–24 blocchi piccoli (più il progetto è complesso, più blocchi). Ogni blocco deve:
- avere un numero e un titolo (es. "Blocco 05 — Money: inserimento entrate e uscite");
- essere completabile e testabile da solo;
- avere una lista di cosa fa e il criterio per dire "finito" (es. "compila senza errori, posso aggiungere una spesa e la vedo nella lista dopo aver ricaricato la pagina").
Salva il piano nel repo in `PIANO.md` con una checklist [ ] / [x]. Mostrami il piano e aspetta il mio ok prima di iniziare.

FASE 3 — ESECUZIONE
- Lavora un blocco alla volta, in ordine.
- Alla fine di ogni blocco: verifica che compili e funzioni, spunta il blocco in `PIANO.md`, fai un commit git con messaggio "Blocco XX — titolo", e scrivimi in 3–5 righe cosa hai fatto e cosa devo provare io.
- Se trovi un problema o una decisione che cambia il piano, fermati e chiedimi.

HANDOFF
Quando ti scrivo "HANDOFF", crea o aggiorna il file `handoff.md` nella root del repo (spiegato sotto) e poi fermati.

Formato di handoff.md: vedi `docs/METODO-LAVORO.md` (Prompt 2).
