# METODO DI LAVORO — prompt da usare con Claude Code

Sono 3 prompt da usare in momenti diversi.

---

## PROMPT 1 — Da incollare all'inizio, SUBITO SOTTO il prompt dell'app

```
REGOLE DI LAVORO (valgono per tutto il progetto, leggile prima di fare qualsiasi cosa)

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
```

---

## PROMPT 2 — Quando il contatore in alto a destra arriva a circa 200k token

Finisci prima il blocco in corso (o aspetta che Claude finisca quello che sta facendo), poi incolla:

```
HANDOFF. Sto per resettare la chat con /clear e la prossima sessione non ricorderà niente di questa conversazione: l'unica memoria sarà il file che scrivi ora.

Crea o aggiorna `handoff.md` nella root del repo con queste sezioni:

1. OBIETTIVO DEL PROGETTO: cos'è l'app, per chi è, stack tecnico, dove sono i file principali (struttura delle cartelle in breve). Indica anche dove si trovano il prompt originale dell'app e `PIANO.md`.
2. COSA ABBIAMO FATTO FINORA: blocchi completati (numero + titolo) e cosa funziona adesso.
3. DECISIONI PRESE: tutte le risposte che ti ho dato alle domande e le scelte di design o tecniche che non sono scritte nel prompt originale.
4. ERRORI E COME SONO STATI RISOLTI: ogni bug o problema incontrato, la causa e la soluzione, così non si ripetono.
5. STATO ATTUALE: c'è qualcosa a metà? Ci sono file modificati ma non finiti o bug ancora aperti?
6. PROSSIMI PASSI: il prossimo blocco da fare (numero, titolo, cosa include) e i 2–3 successivi.
7. COME AVVIARE E TESTARE: comandi per installare, avviare e controllare l'app.

Scrivilo in modo che un altro sviluppatore che non ha mai visto questa chat possa ripartire senza farmi domande. Aggiorna anche `PIANO.md`, fai un commit con messaggio "handoff", poi dimmi "Handoff pronto, puoi fare /clear".
```

---

## PROMPT 3 — Dopo aver scritto /clear

```
Leggi `handoff.md`, `PIANO.md` e il prompt originale dell'app nel repo. Poi controlla lo stato del codice (git log e git status) e verifica che corrisponda a quanto scritto nell'handoff.
Le REGOLE DI LAVORO che trovi nel prompt originale/handoff valgono ancora (un blocco alla volta, commit a fine blocco, quando scrivo HANDOFF aggiorni handoff.md).
Se hai domande, fammele prima di iniziare. Se non ne hai, riparti da solo con il prossimo blocco indicato nei "Prossimi passi".
```

---

## Il ciclo

1. **Inizio:** prompt dell'app + Prompt 1 + i 5 screenshot → rispondi alle domande → approvi il piano.
2. **Lavoro:** Claude esegue i blocchi uno alla volta e tu provi l'app dopo ognuno.
3. **A circa 200k token:** Prompt 2, poi `/clear`, poi Prompt 3.
4. Ripeti il punto 3 ogni volta che arrivi di nuovo a circa 200k, fino a quando tutti i blocchi in `PIANO.md` sono spuntati.

**Consiglio:** salva il prompt dell'app nel repo come `PROMPT-APP.md` (insieme alle REGOLE DI LAVORO del Prompt 1) già all'inizio. Così dopo ogni /clear Claude può rileggerlo, invece di affidarsi solo al riassunto nell'handoff.
