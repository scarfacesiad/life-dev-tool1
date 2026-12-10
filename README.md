# UrLife

App personale di **life tracking** in italiano, per PC e telefono: dipendenze e to-do, soldi, sonno,
fitness (scheda, corsa, alimentazione, peso), obiettivi, check-in serale e un calendario in stile
Google Calendar. È una **PWA**: si installa sul telefono come un'app vera e funziona anche offline.

I dati restano **solo sul tuo dispositivo** (IndexedDB del browser): non c'è nessun server e nessun
account. Per non perderli usa **Impostazioni → Dati → Esporta backup** (UrLife te lo ricorda ogni
settimana).

---

## Avvio in locale

Serve **Node.js 20 o più recente**.

```bash
npm install
```

```bash
npm run dev
```

Apri http://localhost:5173. In sviluppo il service worker è spento (niente offline né cache): per
provare la PWA usa la build di produzione:

```bash
npm run build
```

```bash
npm run preview
```

e apri http://localhost:4173.

Altri comandi:

| Comando | Cosa fa |
|---|---|
| `npm test` | test unitari (Vitest) dei calcoli |
| `npm run lint` | controllo del codice (ESLint) |
| `npm run build` | controllo dei tipi + build di produzione in `dist/` |

La pagina interna `/dev/ui` mostra tutti i componenti grafici.

---

## Installarla sul telefono (PWA)

L'app va prima pubblicata online (vedi [Deploy](#deploy-gratuito-su-vercel)): un telefono non può
installarla da `localhost`.

**Android (Chrome)**
1. Apri l'indirizzo dell'app.
2. Tocca **Installa** nel banner in basso oppure menu ⋮ → **Installa app** / **Aggiungi a schermata
   Home**. Puoi farlo anche da **Impostazioni → Generale → App → Installa UrLife**.

**iPhone / iPad (Safari)**
1. Apri l'indirizzo dell'app **in Safari** (gli altri browser su iOS non installano le PWA).
2. Tocca **Condividi** → **Aggiungi alla schermata Home** → **Aggiungi**.
3. Apri UrLife dall'icona nella schermata Home (solo così le notifiche sono disponibili).

**PC (Chrome / Edge)**: icona di installazione nella barra degli indirizzi, oppure **Impostazioni →
Generale → App → Installa UrLife**.

Dopo la prima apertura l'app funziona **offline**. Quando pubblichi una versione nuova compare il
banner **«È disponibile una nuova versione» → Aggiorna** (l'app non si ricarica da sola, così non
interrompe un allenamento o un check-in a metà). Si può controllare a mano da **Impostazioni →
Generale → App → Cerca aggiornamenti**.

> Attenzione: i dati sono legati al browser e all'indirizzo. L'app installata e la stessa app aperta
> in un'altra scheda/browser **non condividono i dati**. Per passare i dati da un dispositivo
> all'altro: Esporta backup su uno, Importa sull'altro.

---

## Deploy gratuito su Vercel

Il repository contiene già `vercel.json` (build, cartella `dist`, rotte dell'app a pagina singola e
cache corretta per il service worker).

**Dal sito (consigliato)**
1. Vai su [vercel.com](https://vercel.com) e accedi con GitHub (piano Hobby, gratuito).
2. **Add New… → Project** → scegli questo repository → **Deploy**. Vercel riconosce Vite da solo;
   per l'app in locale non servono variabili d'ambiente (per account e sincronizzazione vedi
   la sezione successiva).
3. Ogni push sul branch principale pubblica una versione nuova; gli altri branch ottengono un
   indirizzo di anteprima.

**Da terminale**

```bash
npx vercel
```

```bash
npx vercel --prod
```

**Netlify** (alternativa): build `npm run build`, cartella `dist`. Il file `public/_redirects` fa già
funzionare le rotte (es. `/money`). Ricordati di non mettere in cache `sw.js` se aggiungi header
personalizzati.

L'HTTPS è obbligatorio per service worker e notifiche: Vercel e Netlify lo danno già.

---

## Notifiche del check-in: cosa funziona e cosa no

Si attivano da **Impostazioni → Check-in → Notifica sul dispositivo** (con il pulsante «Invia una
prova»). Alle 21:00 (orario modificabile), se il check-in di oggi non è fatto, arriva «È ora del tuo
check-in 🌙»; toccandola si apre il check-in. Una sola notifica al giorno, e non oltre 3 ore
dopo l'orario.

UrLife non ha un server, quindi le notifiche sono **programmate dal dispositivo stesso**. Il web non
permette a una pagina di programmare una notifica per un'ora precisa ad app chiusa, per cui:

| Situazione | Arriva? |
|---|---|
| App aperta, anche in un'altra scheda o in background (PC, Android) | ✅ sì, all'orario |
| Android, app **installata** e chiusa | 🟡 spesso: Chrome sveglia l'app ogni tanto (*Periodic Background Sync*), ma decide lui quando (di solito una volta ogni qualche ora, in base a quanto la usi). Può arrivare in ritardo o saltare |
| PC, browser chiuso | ❌ no |
| iPhone/iPad, app installata ma chiusa | ❌ no (iOS non supporta il controllo periodico) |
| iPhone/iPad da Safari senza installarla | ❌ no (le notifiche web su iOS esistono solo per le app aggiunte alla Home, da iOS 16.4) |

**Il promemoria in app c'è sempre**: se apri UrLife dopo l'orario e il check-in non è fatto, si apre
subito il riquadro «Check-in di oggi non ancora fatto» (e un banner resta in Home). Il check-in di
ieri si può recuperare fino alle 12:00.

### Cosa servirebbe per notifiche affidabili (Web Push)

Per ricevere la notifica **ad app chiusa su tutti i dispositivi, iPhone compreso** serve che sia un
server a mandarla (Web Push). Il codice è già predisposto:

- `src/sw/sw.ts` gestisce l'evento `push` (mostra `{title, body, url}` ricevuti) e il tocco sulla
  notifica;
- `subscribeToPush(vapidPublicKey)` in `src/features/checkin/notifications.ts` iscrive il
  dispositivo e restituisce l'iscrizione da salvare sul server.

Mancano:

1. **Chiavi VAPID**: `npx web-push generate-vapid-keys` (la pubblica va nell'app, es. variabile
   `VITE_VAPID_PUBLIC_KEY`; la privata solo sul server).
2. **Un piccolo backend** che salvi l'iscrizione del dispositivo e l'orario del check-in, ad esempio
   una funzione serverless su Vercel + un database gratuito (Supabase, Upstash Redis o Vercel KV).
3. **Un job programmato** (Vercel Cron, ogni 15 minuti) che all'orario invii il push con la libreria
   `web-push`. Per non disturbare a check-in fatto, il server dovrebbe sapere se è stato fatto
   (serve una sincronizzazione minima, oppure si accetta che arrivi sempre).
4. Su iPhone: iOS 16.4 o più recente e app installata nella schermata Home.

---

## Account e sincronizzazione (Supabase)

Facoltativo: serve per usare **gli stessi dati su PC e telefono**. Senza, UrLife funziona solo in
locale come prima. I dati restano sempre anche sul dispositivo (l'app funziona offline); il database
online è [Supabase](https://supabase.com) (piano gratuito), protetto da regole per cui ogni account
legge e scrive solo le proprie righe.

**Come funziona la sincronizzazione**
- Si accede con lo stesso account su PC e telefono (Impostazioni → Account). Da lì in poi i dati si
  allineano da soli: poco dopo ogni modifica, all'apertura dell'app e al ritorno online. C'è anche
  **Sincronizza ora**.
- **In tempo reale**: con l'app aperta su PC e telefono, quello che cambi su uno compare sull'altro
  in un paio di secondi, senza ricaricare (Supabase Realtime; lo script SQL aggiunge già la tabella
  a Realtime). Se Realtime non è raggiungibile l'app controlla comunque ogni minuto.
- **Stato della sincronizzazione**: in basso nella barra laterale su PC e nel foglio **Altro** su
  telefono (Sincronizzato / In attesa / Sincronizzo… / Offline / Errore); un tocco apre
  Impostazioni → Account. Un pallino rosso segnala un errore o una scelta da fare.
- Offline l'app funziona come sempre: le modifiche restano in coda e partono al ritorno della
  connessione.
- Se lo stesso dato viene cambiato su due dispositivi, **vince la modifica più recente**. Le
  impostazioni si uniscono campo per campo (es. il nome cambiato sul PC e l'orario del check-in
  cambiato sul telefono restano entrambi). Sincronizzati anche tema e colori.
- Al primo accesso i dati del dispositivo si uniscono a quelli online (le categorie, le domande e
  le dipendenze di esempio hanno lo stesso codice su ogni dispositivo, quindi non si duplicano): un
  messaggio lo conferma. In pratica: accedi prima sul dispositivo con più dati (es. il PC), poi
  sull'altro.
- **Cambio di account sullo stesso dispositivo**: se sul dispositivo ci sono i dati di un altro
  account, prima di sincronizzare UrLife chiede se **unirli** al nuovo account o **cancellarli** da
  questo dispositivo (restano nell'altro account). Finché non scegli, non si sincronizza niente.
- Con l'account attivo, **Importa backup** e **Cancella tutti i dati** valgono per tutti i
  dispositivi.
- Le eliminazioni già sincronizzate e più vecchie di 90 giorni si tolgono dal dispositivo (sul
  server restano, così anche un dispositivo rimasto spento a lungo le riceve).

**1. Crea il database dal progetto Vercel**
1. Su Vercel apri il progetto di UrLife → **Storage** (o **Integrations → Marketplace**) →
   **Supabase** → **Create**. Piano **Free**, regione **Frankfurt (eu-central-1)**.
2. Collegalo al progetto per tutti gli ambienti (Production, Preview, Development). Vercel aggiunge
   da solo le variabili `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY`: UrLife le legge
   così come sono (vedi `src/sync/config.ts`), non serve rinominarle.

**2. Crea la tabella**
1. Da Vercel → Storage → il database → **Open in Supabase**.
2. **SQL Editor → New query**, incolla tutto il file [`supabase/schema.sql`](supabase/schema.sql) e
   premi **Run**. Si può rieseguire senza perdere dati.

**3. Indirizzi per le email (conferma account e nuova password)**
- In Supabase → **Authentication → URL Configuration**:
  - **Site URL**: l'indirizzo dell'app, es. `https://urlife.vercel.app`;
  - **Redirect URLs**: aggiungi `https://urlife.vercel.app/**` (e `http://localhost:5173/**` se la
    provi in locale).
- La conferma dell'email è attiva di default (consigliato). Le email di Supabase gratuite sono
  poche all'ora: se una non arriva, aspetta qualche minuto.

**4. Pubblica di nuovo** — le variabili valgono solo per le build nuove: Vercel → **Deployments** →
⋯ sull'ultima → **Redeploy**.

**5. Crea il tuo account** — nell'app: **Impostazioni → Account → Crea account**, conferma l'email,
poi **Accedi** sia sul PC sia sul telefono con la stessa email e password.
Consigliato, dopo: Supabase → **Authentication → Sign In / Providers** → disattiva **Allow new users
to sign up**, così nessun altro può creare account sul tuo database.

**In locale** — crea `.env.local` (è già ignorato da git):

```bash
VITE_SUPABASE_URL=https://xxxxxxxx.supabase.co
VITE_SUPABASE_ANON_KEY=la-anon-key-pubblica
```

Le chiavi `anon`/`publishable` sono pubbliche per progetto (finiscono nel codice dell'app): la
sicurezza la danno le regole RLS dello script. **Non** usare mai la `service_role` key nell'app.

---

## Dati, backup e privacy

- Database locale `urlife` (IndexedDB, Dexie). Il tema scelto è in `localStorage`.
- **Esporta backup**: file JSON con tutti i dati e le preferenze. **Importa** sostituisce tutto (con
  anteprima e conferma). **Cancella tutti i dati** chiede una doppia conferma.
- Svuotare i dati del sito dal browser, o disinstallare l'app, **cancella tutto**: tieni un backup
  recente.
- Ogni record ha `updatedAt` (messo in automatico a ogni scrittura, `src/db/stamp.ts`) e le
  eliminazioni lasciano una traccia (`tombstones`): è la base della sincronizzazione con Supabase
  (vedi sopra). Con l'account, la sessione è salvata in
  `localStorage` (`urlife.auth`); la password non viene mai salvata dall'app.

---

## Tecnologie e struttura

Vite + React + TypeScript, Tailwind CSS 4, Dexie (IndexedDB), Recharts, date-fns (locale `it`),
@dnd-kit, vite-plugin-pwa (service worker con Workbox), Supabase (account, facoltativo), Vitest.

```
src/
  app/          layout (sidebar PC, barra in basso telefono), "+" rapido, PWA (install, aggiornamenti)
  components/   componenti grafici condivisi
  db/           tabelle, tipi, impostazioni, repository
  features/     una cartella per sezione: home, personale, money, sonno, obiettivi,
                checkin, calendario, fitness, impostazioni
  lib/          date (giornata che finisce alle 04:00), soldi, numeri, utilità
  sw/           service worker (offline, notifiche, Web Push)
  sync/         account Supabase (accesso) e sincronizzazione (motore, unione impostazioni, gestore)
  theme/        colori (variabili CSS), temi, contrasto
supabase/
  schema.sql    tabella del database online + regole di sicurezza (da incollare in Supabase)
```

Documenti del progetto: [`PROMPT-APP.md`](PROMPT-APP.md) (requisiti), [`DECISIONI.md`](DECISIONI.md)
(scelte prese), [`PIANO.md`](PIANO.md) (piano a blocchi), [`handoff.md`](handoff.md) (stato tecnico
dettagliato). Gli screenshot di riferimento sono in [`docs/riferimenti/`](docs/riferimenti/).
