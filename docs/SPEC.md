# UrLife — Specifica (bozza v0.2)

> ⚠️ Documento precedente a [`PROMPT.md`](PROMPT.md). Dove i due differiscono, vale il prompt.

> Documento di lavoro. Si discute e si approva **prima** di scrivere codice.
> Le sezioni segnate con ❓ sono decisioni ancora aperte.
> v0.2: rimossa l'area Gestione soldi (spese, conti, budget, patrimonio).

---

## 1. Visione

Un unico strumento per **registrare e misurare tutte le aree principali della vita**,
pensato per essere aggiornato in pochi secondi dal telefono (in palestra, a tavola,
prima di dormire) e consultato con calma dal computer.

Nasce dalle idee della bozza "Lifebook" (Lovable), ma **riparte da zero**:
nuovo codice, nuovo aspetto, nuova struttura dei dati.

## 2. Principi

1. **Mobile-first, ma ottimo anche su PC.** Ogni inserimento deve stare in 1–3 tocchi.
   Su PC più spazio per grafici, analisi e revisioni.
2. **Inserimento rapidissimo.** Pulsanti rapidi (+250 ml, ultimo pasto, ripeti ultimo
   allenamento), valori predefiniti, niente form lunghi.
3. **Account e sincronizzazione.** Login, dati nel cloud, stessi dati su telefono e PC.
4. **Funziona anche con connessione scarsa** (es. palestra): gli inserimenti si salvano
   e si sincronizzano appena torna la rete. ❓ v1 o v2?
5. **Misurare, non solo registrare.** Ogni area ha poche metriche chiave e un punteggio.
6. **I dati sono tuoi.** Esportazione completa sempre disponibile.

## 3. Aree

Legenda priorità: **v1** = prima versione · **v2** = subito dopo · **v3** = più avanti.

### 3.1 Check-in giornaliero — v1
Il cuore dell'app: una schermata unica, 1–2 minuti al giorno.
- Umore (1–5), energia (1–5), stress (1–5)
- Focus della giornata (1–5) ❓
- Scorciatoie verso: sonno della notte, peso, abitudini del giorno, pagina di journal
- Metriche: costanza del check-in (streak), medie settimanali

### 3.2 Fitness & Salute — v1
**Allenamenti**
- Data, tipo (palestra, corsa, sport…), durata, intensità/RPE, note
- ❓ Dettaglio palestra: esercizi, serie, ripetizioni, carichi? (v1 semplice, v2 dettagliato?)
- Metriche: sessioni/settimana, minuti totali, andamento

**Peso e corpo**
- Pesate, con grafico e media mobile
- ❓ Misure (vita, ecc.) e % grasso → v2

**Alimentazione**
- Calorie (inserimento rapido + "pasti frequenti" salvati), acqua (+250 / +500 ml)
- ❓ Macro (proteine/carboidrati/grassi)? Database alimenti / codice a barre → v3
- Metriche: kcal vs obiettivo, acqua vs obiettivo, giorni nel target

### 3.3 Sonno — v1
- Ora a letto, ora sveglia (→ ore calcolate), qualità (1–5), risvegli, note
- Metriche: media ore, regolarità degli orari, qualità media
- v2: correlazioni (sonno ↔ umore/energia/allenamento)

### 3.4 Money making — v1
- **Fonti di reddito / progetti** (es. lavoro, freelance, business, investimenti)
- Entrate collegate a una fonte
- ❓ Ore lavorate per progetto → calcolo €/ora
- Metriche: entrate mensili per fonte, crescita mese su mese, €/ora per progetto

### 3.5 Journal (include Soul) — v1
Journaling e pratiche spirituali in un'unica area.
- **Pagina del giorno**: testo libero + domande guida opzionali (gratitudine, cosa ho
  imparato, cosa migliorare)
- **Pratiche**: preghiera, meditazione, altro — con minuti e nota
- **Riflessione settimanale**: testo + voto settimana (1–5)
- Metriche: costanza di scrittura, minuti di pratica/settimana

### 3.6 Personale — v1
**Abitudini**
- Abitudini giornaliere o X volte a settimana, con streak e % completamento

**Dipendenze / Detox** (dalla bozza)
- Elenco personalizzabile (es. sigarette, fast food, telefono)
- Giorni "puliti", ricadute con data e nota opzionale, record personale

### 3.7 Obiettivi & Revisioni — v1 (base) / v2 (revisioni)
Sostituisce il to-do: obiettivi misurabili collegati alle aree.
- Obiettivo: titolo, area, valore attuale → target, unità, scadenza
- ❓ Aggiornamento automatico da dati (es. obiettivo peso letto dalle pesate,
  obiettivo entrate letto dal money making) — molto utile, da decidere se v1
- Livelli: annuale → trimestrale → mensile ❓
- v2: revisione settimanale/mensile guidata (punteggi delle aree, cosa è andato bene/male,
  obiettivi della settimana dopo)

### 3.8 Relazioni — v2
- Persone importanti, ultimo contatto, frequenza desiderata
- Promemoria "non senti X da N giorni"
- Momenti passati insieme (chi, cosa, nota)

### 3.9 Crescita — v2
- Libri, corsi, competenze; ore di studio
- Note / cose imparate

## 4. Schermate (prima idea)

**Telefono** — barra in basso con 5 voci:
1. **Oggi** — check-in, abitudini del giorno, scorciatoie di inserimento rapido
2. **Corpo** — allenamenti, peso, alimentazione, sonno
3. **+** — pulsante centrale "aggiungi" (sceglie cosa registrare)
4. **Soldi** — money making (fonti di reddito, entrate, progetti)
5. **Io** — journal, dipendenze, obiettivi, impostazioni

**PC** — barra laterale con tutte le aree + **Dashboard** con il punteggio di ogni area,
grafici e obiettivi.

## 5. Dashboard e punteggi
- Punteggio 0–100 per area, calcolato su pochi indicatori (es. Sonno = ore + regolarità
  + qualità). ❓ Formula da definire insieme.
- Vista settimana / mese / anno.
- v2: insight incrociati ("nelle settimane con >4 allenamenti il tuo umore medio è +0,8").

## 6. Tecnologia (proposta)
- **App web installabile (PWA)**: una sola app per telefono e PC, si aggiunge alla
  schermata home come un'app, niente App Store.
- **Frontend**: Next.js + React + TypeScript + Tailwind.
- **Backend**: Supabase (login, database Postgres, sicurezza per utente).
- **Hosting**: Vercel (o simile).
- ❓ App nativa iOS/Android: non nella v1; eventualmente in futuro.

## 7. Domande aperte
1. Nome dell'app.
2. Stile visivo: chiaro/scuro, minimal, colorato? Qualche app di riferimento che ti piace?
3. Valuta: solo € ?
4. Livello di dettaglio della palestra (esercizi/serie/carichi) e del cibo (macro?).
5. Notifiche/promemoria (check-in serale, acqua, pesata)?
6. Funzionamento offline già nella v1?
7. Obiettivi aggiornati in automatico dai dati già nella v1?
8. Formula dei punteggi per area.

## 8. Cosa riprendiamo dalla bozza "Lifebook"
| Bozza | Destinazione |
|---|---|
| Workout, Peso, Acqua & Calorie | Fitness & Salute |
| Sleep | Sonno (arricchito) |
| Habits, Dipendenze | Personale |
| Soul, Journal settimanale | Journal |
| Goals | Obiettivi & Revisioni |
| Money (entrate) | Money making (nuovo e ampliato) |
| Money (uscite, patrimonio) | **eliminato** (niente gestione soldi) |
| Analisi | Dashboard |
| To-do | **eliminato** |
| Esporta JSON | Impostazioni → esportazione dati |
