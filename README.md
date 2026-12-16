# MAGAZZINO BPM lab

Gestionale di magazzino leggero per il laboratorio: consultazione rapida delle scorte, prelievo con un clic, catalogazione dei prodotti con la fotocamera dello smartphone, avvisi automatici di scorte basse e storico dei movimenti. Dati condivisi in tempo reale tra tutti i dispositivi.

**Stack:** React + Vite (frontend statico) · Supabase (database Postgres, autenticazione, archivio foto, aggiornamenti in tempo reale) · hosting gratuito su Vercel o Netlify.

---

## Funzionalità

| Sezione | Cosa fa |
|---|---|
| **Magazzino** | Elenco prodotti con foto, codice, marca, posizione e disponibilità. Pulsanti **PRELEVA** / **AGGIUNGI** (una unità per clic, senza conferme) e “Preleva o aggiungi più unità…”. Ricerca istantanea per nome, codice interno, codice catalogo, marca, categoria e posizione. Filtro per categoria e ordinamento per nome, categoria o disponibilità. |
| **Aggiungi prodotto** | Pulsante **Scatta foto** (apre la fotocamera posteriore su smartphone) o **Carica immagine** da computer. Codice interno generato automaticamente (`BPM-00001`, `BPM-00002`, …). Solo il nome è obbligatorio. “Salva e aggiungi altro” per catalogare più prodotti in sequenza. |
| **Scorte basse** | Tutti i prodotti con disponibilità ≤ soglia minima (predefinita: 2). Escono automaticamente dall’elenco quando vengono riforniti sopra soglia. |
| **Movimenti** | Storico di prelievi, carichi, rettifiche e nuovi prodotti con data/ora, quantità precedente e successiva e nome dell’utente. Esportabile in CSV. |
| **Menu “⋯”** | Esportazione Excel (inventario + movimenti), CSV, backup completo JSON; gestione categorie; visualizzazione e ripristino dei prodotti archiviati. |

**Avvisi scorte:** le schede sotto soglia cambiano colore (ambra; rosso se esaurite) e mostrano “SCORTE IN ESAURIMENTO”. Un banner riepilogativo e un contatore sulla sezione *Scorte basse* restano visibili finché la quantità non torna sopra soglia. Una notifica temporanea compare **solo** nel momento in cui un prelievo fa scendere il prodotto sotto soglia: nessun avviso ripetitivo.

**Archiviazione:** “Archivia” nasconde il prodotto dal magazzino senza cancellare lo storico; si può ripristinare in qualsiasi momento.

## Affidabilità e sicurezza

- **Nessuna quantità negativa**: vincolo nel database (`quantity >= 0`) e controllo nella funzione di prelievo.
- **Aggiornamenti simultanei sicuri**: prelievi e carichi passano dalla funzione `adjust_quantity`, che esegue un unico `UPDATE` atomico (`quantity = quantity + delta`). Se due persone prelevano l’ultima scatola nello stesso istante, una sola operazione va a buon fine e l’altra riceve un avviso. Testato con 20 prelievi simultanei su 10 unità: risultato finale 0, 10 movimenti registrati.
- **Rettifiche manuali con controllo di concorrenza**: modificando la quantità dalla scheda “Modifica”, l’operazione viene rifiutata se nel frattempo un altro utente ha cambiato il valore.
- **Storico non manomettibile**: gli utenti non possono scrivere direttamente nella tabella movimenti né modificare la colonna quantità; ogni variazione passa dalle funzioni del database, che registrano il movimento.
- **Row Level Security** attiva su tutte le tabelle: solo utenti autenticati possono leggere e scrivere. I prodotti non si possono cancellare (solo archiviare).
- **Foto** salvate in Supabase Storage (bucket `product-photos`), ridimensionate a 1280 px prima del caricamento (rapide anche su rete mobile). Sono leggibili tramite URL pubblico non indovinabile; caricamento e modifica sono riservati agli utenti autenticati.

---

## Cosa devi creare tu (tutto gratuito)

1. **Account Supabase** — https://supabase.com (accesso anche con GitHub).
2. **Account Vercel** (consigliato) — https://vercel.com, oppure **Netlify** — https://netlify.com. Accedi con lo stesso account GitHub.
3. Il codice è già nel repository GitHub: non serve altro.

Non servono carte di credito né chiavi segrete nel codice: l’app usa solo la chiave **pubblica** di Supabase, protetta dalla Row Level Security.

---

## Installazione passo per passo (circa 15 minuti)

### 1. Crea il progetto Supabase

1. Su https://supabase.com/dashboard clicca **New project**.
2. Nome: `magazzino-bpm-lab`. Imposta una password del database (conservala). Regione: **Central EU (Frankfurt)**.
3. Attendi un paio di minuti che il progetto sia pronto.

### 2. Crea il database

1. Nel menu a sinistra apri **SQL Editor** → **New query**.
2. Copia tutto il contenuto del file [`supabase/schema.sql`](supabase/schema.sql), incollalo e premi **Run**.
3. Deve comparire “Success. No rows returned”. Lo script crea tabelle, funzioni, permessi, archivio foto, sincronizzazione in tempo reale e le categorie predefinite. Può essere rieseguito senza perdere dati.

### 3. Copia le chiavi del progetto

In **Project Settings → API Keys** (o **Data API**) copia:
- **Project URL** (es. `https://abcdefgh.supabase.co`)
- **Publishable key** (`sb_publishable_…`) oppure, nei progetti meno recenti, la chiave **anon public**.

> Non usare mai la chiave `service_role` / `secret` nell’app.

### 4. Pubblica online con Vercel

1. Su https://vercel.com clicca **Add New… → Project** e importa il repository `magazzino-bpm-lab` da GitHub.
2. Framework: **Vite** (rilevato automaticamente).
3. In **Environment Variables** aggiungi:
   - `VITE_SUPABASE_URL` = Project URL
   - `VITE_SUPABASE_ANON_KEY` = Publishable / anon key
4. Clicca **Deploy**. Dopo circa un minuto ottieni l’indirizzo dell’app, ad esempio `https://magazzino-bpm-lab.vercel.app`.

*In alternativa, con Netlify:* **Add new site → Import from Git**, build command `npm run build`, publish directory `dist`, stesse due variabili d’ambiente.

### 5. Configura l’accesso degli utenti

In Supabase, **Authentication → URL Configuration**:
- **Site URL**: l’indirizzo ottenuto da Vercel (es. `https://magazzino-bpm-lab.vercel.app`).
- **Redirect URLs**: aggiungi lo stesso indirizzo.

Poi:
1. Apri l’app, clicca **Registrati**, inserisci nome, email e password. Conferma dall’email ricevuta.
2. Fai registrare allo stesso modo i colleghi del laboratorio (il nome comparirà nello storico movimenti).
3. **Consigliato:** quando tutti sono registrati, disattiva le nuove registrazioni in **Authentication → Sign In / Providers → “Allow new users to sign up”**. I nuovi colleghi potranno essere invitati da **Authentication → Users → Invite user**.

> L’invio di email di Supabase gratuito è limitato a poche email all’ora: per molti utenti in una volta, puoi creare gli utenti da **Authentication → Users → Add user** (spuntando “Auto confirm”).

### 6. Usala da smartphone

Apri l’indirizzo nel browser del telefono e scegli **Aggiungi a schermata Home**: l’app si apre a schermo intero come un’app nativa.

---

## Backup ed esportazione

- **Excel**: menu “⋯” → *Excel (.xlsx)* — due fogli, Inventario e Movimenti.
- **CSV**: inventario (menu “⋯”) e movimenti filtrati (sezione Movimenti). Separatore `;`, si apre direttamente in Excel.
- **Backup completo JSON**: menu “⋯” → *Backup completo* — prodotti, categorie e tutti i movimenti. Consigliato una volta al mese.
- Il database Supabase può anche essere esportato da **Database → Backups** (piani a pagamento: backup giornalieri automatici).

> **Nota sul piano gratuito Supabase:** i progetti inattivi per 7 giorni consecutivi vengono messi in pausa (si riattivano dalla dashboard, senza perdita di dati). Con l’uso quotidiano del laboratorio non succede.

---

## Sviluppo locale

```bash
npm install
cp .env.example .env     # inserisci URL e chiave del progetto Supabase
npm run dev              # http://localhost:5173
npm run build            # build di produzione in dist/
```

### Struttura

```
supabase/schema.sql          schema database, funzioni atomiche, RLS, storage, realtime
src/App.jsx                  layout, navigazione, azioni principali
src/pages/                   Magazzino, Scorte basse, Movimenti
src/components/              scheda prodotto, modulo inserimento/modifica, dettaglio, dialoghi
src/lib/useStore.js          stato condiviso + sincronizzazione in tempo reale
src/lib/api.js               accesso a Supabase
src/lib/export.js            esportazione CSV / Excel / JSON
src/lib/image.js             compressione foto lato browser
```
