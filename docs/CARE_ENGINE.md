# Motore di cura — Manuale, Verdant e AI

Ultimo aggiornamento: 7 dicembre 2026 · versione 1.2.0

Il “motore di cura” comprende **due livelli indipendenti**:

1. **Piano della singola pianta** (`carePlanMode`): **Manuale**, **Intelligente / Verdant** oppure **AI**. Decide come nascono e come si aggiornano gli intervalli di annaffiatura e concimazione.
2. **Motore operativo globale** (`care_engine_mode`, opzione dell’add-on): **Solo osservazione (shadow)** oppure **Operativo**. Decide se una raccomandazione basata sui sensori può spostare una scadenza.

Non sono la stessa cosa. Una pianta Manuale può ricevere un rinvio automatico dal motore operativo quando questo è attivo; una pianta Verdant non lo riceve se il motore è in shadow.

## Confronto rapido

| | **Manuale** | **Verdant (Intelligente)** | **AI** |
|---|---|---|---|
| Intervalli | quelli impostati dall’utente (concime ≥ 2 cicli d’acqua) | calcolati dal pianificatore | proposti dal provider |
| Meteo e stagione | no | sì, ricalcolo giornaliero | come contesto della proposta |
| Apprendimento dalle cure | no | sì, passo adattivo 1–4 giorni secondo esperienza | no, decide il modello |
| Località predefinita | non necessaria | obbligatoria | non necessaria |
| Quando cambia | solo se si modificano gli intervalli | creazione, ricalcolo, spostamento, refresh giornaliero, annaffiatura completata | analisi giornaliera o manuale, poi applicazione della proposta |
| Controllo | totale | automatico ma prudente | proposta con anteprima |
| Rinvii manuali | sì | sì | sì |
| Motore operativo | sì, se attivo | sì, se attivo | sì, se attivo |

---

## Manuale

- Gli intervalli sono **esattamente** quelli impostati: `wateringInterval` e `fertilizingInterval` vengono usati dal calendario senza meteo, stagione o apprendimento.
- Unica correzione automatica: la concimazione non può essere più ravvicinata di **due cicli d’acqua** (`fertilizingInterval ≥ 2 × wateringInterval`). Un valore manuale troppo basso viene alzato al salvataggio; lo stesso vincolo vale per i piani Verdant e per le proposte AI.
- Il **Ritmo delle cure** (Molto frequente → Molto diradata) non è un’auto-regolazione: quando si cambia voce l’editor riscala subito gli intervalli correnti normalizzandoli sul moltiplicatore precedente (Molto frequente ×0,7, Frequente ×0,85, Normale ×1, Diradata ×1,15, Molto diradata ×1,3). È una scorciatoia dell’utente, non un ricalcolo del motore.
- Il motivo mostrato è “Intervallo manuale scelto da te”.
- Un **rinvio** sposta solo quella scadenza e non modifica l’intervallo.
- In modalità operativa, anche una pianta Manuale può ricevere il **rinvio automatico per terreno umido**. Se si vuole un controllo completamente manuale, il motore operativo va lasciato in shadow nella configurazione dell’add-on.

## Verdant (Intelligente)

### Come nasce il piano

Alla creazione, al passaggio a Verdant o al ricalcolo:

1. viene richiesta la **località predefinita** (latitudine e longitudine);
2. vengono letti da Open-Meteo temperatura media dei prossimi 7 giorni, umidità relativa e pioggia prevista;
3. il pianificatore parte da specie, famiglia e, se presente, scheda botanica salvata;
4. applica la **Posizione reale** (Pieno sole, Balcone riparato, Ombra, Mezza ombra · balcone, Patio, Pianerottolo, Interno luminoso, Interno poco luminoso);
5. corregge per temperatura, umidità e pioggia (solo per posizioni esterne);
6. applica la **stagione** in base al mese e all’emisfero (latitudine);
7. applica le soglie di sicurezza, soprattutto per succulente e piante ad alta riserva idrica;
8. allinea la concimazione a un multiplo dell’annaffiatura.

Fattori principali:

| Fattore | Effetto |
|---|---|
| Posizione | da ×0,75 (Pieno sole) a ×1,55 (Ombra per succulente) |
| Temperatura ≥ 30 °C | ×0,80 |
| Temperatura ≥ 25 °C | ×0,90 |
| Temperatura < 12 °C | ×1,25 |
| Umidità < 40% | ×0,95 |
| Umidità > 75% | ×1,10 |
| Pioggia > 15 mm, solo all’aperto | ×1,15 |
| Crescita attiva | ×0,95 |
| Riposo vegetativo | ×1,20 e concimazione diradata |
| Transizione | ×1,00 |

L’annaffiatura viene limitata tra 2 e 35 giorni (12–60 per le succulente, con minimo dipendente dalla posizione); la concimazione è sempre un multiplo dell’intervallo d’acqua, con almeno due cicli.

### Apprendimento dalle cure

Dopo almeno **3 annaffiature completate** e **2 intervalli**:

- si considerano le ultime 7 giornate con annaffiature completate; più registrazioni nello stesso giorno non simulano cicli di asciugatura aggiuntivi;
- si calcola la mediana dei giorni tra un’annaffiatura e la successiva;
- il valore viene contenuto entro ±30% rispetto alla base Verdant;
- l’intervallo corrente si muove verso quel valore con un passo di **1 giorno**;
- con rinvii onorati in almeno **2 cicli distinti** (con almeno un giorno di rinvio) il passo può aumentare, fino al massimo del profilo: è un indizio di asciugatura più lenta, non una misura dell’umidità;
- con almeno **2 annaffiature anticipate**, anche senza rinvii precedenti, il passo può aumentare nella direzione opposta: la frequenza cresce (intervallo più breve), sempre senza superare il target. Vale anche per rinvii seguiti da annaffiature anticipate. Segnali in direzioni opposte impediscono l’accelerazione;
- le nuove annaffiature conservano `wateringDueDate`, la scadenza prima dell’intervento: i cambi di piano successivi non alterano quel confronto. Per eventi storici senza scadenza, gli intervalli brevi sono indicati separatamente come **stime**. Una modifica alla data/tipo/stato dell’evento invalida il vecchio confronto;
- i **ritardi senza rinvio** non aumentano il passo: restano evidenza debole e il passo resta 1;
- il valore resta entro ±30% e non supera il target;
- la confidenza cresce con il numero di intervalli osservati.

### Profilo di esperienza

In **Impostazioni → Esperienza del coltivatore** si sceglie il livello globale:

| Livello | Passo massimo |
|---|---:|
| Principiante | 1 giorno |
| Intermedio | 2 giorni |
| Esperto | 3 giorni |
| Professionista | 4 giorni |

Il profilo è un **guardrail contro gli errori umani**, non una prova della correttezza di ogni intervento. I segnali ripetuti permettono passi più ampi entro il massimo del profilo; ritardi senza rinvio e segnali contraddittori non accelerano l’apprendimento. Più rinvii nello stesso ciclo non valgono come più conferme indipendenti. Le soglie minime della specie prevalgono sempre; il limite di riferimento dell’apprendimento Verdant resta ±30% (con arrotondamento ai giorni interi), separato dai limiti di sicurezza AI.

L’apprendimento si applica:

- quando si registra un’annaffiatura completata, se la pianta è in Verdant e il piano non è stato bloccato da una modifica manuale o da una revisione AI;
- durante il refresh giornaliero.

Non si applica alla **concimazione**: viene solo riallineata all’intervallo d’acqua. I rinvii non contano come annaffiature completate: il calcolo degli intervalli usa solo le cure completate, mentre rinvii onorati e coerenti possono aumentare il passo di apprendimento.

### Quando si ricalcola

| Momento | Comportamento |
|---|---|
| Creazione o passaggio a Verdant | Calcolo immediato con località e meteo |
| “Ricalcola piano” | Anteprima, poi applicazione |
| Spostamento della pianta | Ricalcolo immediato con l’ultimo clima salvato |
| Una volta al giorno | Primo ciclo dello scheduler dopo la mezzanotte locale, al massimo una volta per pianta al giorno |
| Annaffiatura completata | Aggiornamento immediato dell’apprendimento |

Il refresh automatico del **piano** Verdant avviene solo se la pianta è in **Verdant** o **AI**, ha già un piano e il piano ha il **meteo attivo**. Se nell’editor Verdant si disattiva “Usa il meteo”, il piano non viene più ricalcolato da solo. L’analisi AI, invece, scarica il meteo corrente e legge i sensori a ogni interrogazione: non dipende da `weatherEnabled` né dal piano salvato.

Se gli intervalli vengono modificati a mano, il piano passa a `Modifica manuale`: il refresh continua ad aggiornare stagione e clima, ma **non tocca più i numeri scelti**. Una revisione AI su un piano Verdant viene conservata finché la motivazione ha evidenza; per le piante in modalità AI il refresh conserva comunque gli intervalli AI.

### Cosa non usa

Il pianificatore usa **Posizione reale**, non il campo **Esposizione** (Luce bassa/indiretta/intensa/sole diretto). L’esposizione serve solo come ripiego per la soglia minima delle succulente. Due piante con la stessa posizione e esposizione diversa ottengono quindi lo stesso piano.

## AI

- L’analisi giornaliera considera **solo le piante in modalità AI**.
- Parte una volta al giorno all’orario `ai_update_time` (predefinito **03:00**) se un provider è configurato, oppure su richiesta con “Analizza ora”.
- Il provider riceve: parametri della pianta, intervallo corrente e programmato, **frequenza reale** di annaffiatura (`realWatering`), esperienza del coltivatore e preferenza di frequenza, **temperature e umidità del luogo lette dal sensore** associato alla pianta o alla stanza, umidità del substrato, luce ed EC, **meteo esterno aggiornato**, stagione e data, salute, crescita, trattamenti, note, proposta AI precedente e clima salvato come storico.
- L’analisi scarica ogni giorno il meteo corrente e legge i sensori HA; non dipende dal flag `weatherEnabled` del piano né dalla data di calcolo del piano. Se una fonte manca, l’analisi parte comunque e valorizza `missingInputs`.
- `realWatering` è calcolato fresco dalla cronologia: ultima annaffiatura, giorni trascorsi, gap completati, mediana e media, prossima scadenza, rinvii onorati/pending/anticipati, annaffiature anticipate e ritardi. Non usa il vecchio `careLearning`, che in modalità AI non viene più aggiornato né mostrato come motivo dell’azione.
- `environment.sensor` contiene le letture del luogo con `entityID`, valore, unità, `measuredAt` e `ageMinutes`; `environment.outdoor` contiene il meteo esterno con `fetchedAt`, temperatura/umidità correnti, min/max e pioggia. `savedPlanClimate` resta etichettato come storico e non va presentato come meteo attuale.
- Sono incluse solo le letture dei sensori associati alla pianta o alla sua stanza; le misure degli ultimi 24 ore sono riassunte in `environment.sensor.last24h`. Se un sensore è associato ma non restituisce valori, l’entità compare in `missingInputs`.
- `careTiming` riassume, per acqua e concime, gli intervalli osservati, i rinvii intenzionali con data, nuova data e nota, e i ritardi senza rinvio. Ogni rinvio include l’eventuale completamento successivo e l’intervallo dalla cura precedente; `recentCare` conserva stato e destinazione dei rinvii invece di farli sembrare cure eseguite. Il prompt richiede di esplicitare nella motivazione il peso dei rinvii onorati, anche quando non cambia la frequenza.
- `careTiming.water` include inoltre le annaffiature anticipate rispetto alla scadenza registrata, gli anticipi solo stimati per lo storico e il dettaglio di date, scadenze, note e giorni di anticipo. Il modello deve valutare rinvii come possibili segnali di asciugatura lenta e anticipi ripetuti come possibili segnali di asciugatura rapida, non come letture del substrato. Esperienza e coerenza dei cicli regolano la prudenza; l’esperienza da sola non giustifica variazioni.
- Le proposte sono validate:
  - devono dichiarare sufficiente evidenza e una motivazione concreta;
  - l’annaffiatura resta entro la **soglia di sicurezza della specie** e i limiti fisici (2–35 giorni, fino a 60 per l’alta riserva idrica). Non c’è più il tetto percentuale ±15/25/35/50% legato all’esperienza: l’esperienza è un dato di contesto, non un vincolo automatico;
  - se il valore AI viene corretto per sicurezza, la motivazione mostra valore richiesto, accettato e limite della specie/fisico;
  - la concimazione viene allineata a un multiplo dell’annaffiatura, con almeno due cicli;
  - una proposta uguale agli intervalli correnti viene scartata.
- Con `auto_apply_ai` disattivato (comportamento predefinito), le proposte **aspettano l’approvazione** in “Piano AI”. Applicandole, gli intervalli e il piano vengono aggiornati con revisione AI e una voce in cronologia.
- Il pannello **Piano AI** mostra, sotto ogni proposta, i dati inviati per quella pianta: temperatura e umidità del sensore con l’entità usata, meteo corrente con l’ora di lettura e l’elenco dei dati mancanti (`missingInputs`).
- Per le piante in modalità AI il refresh giornaliero **conserva** gli intervalli AI. Una revisione AI su un piano Verdant viene conservata finché la motivazione ha evidenza; senza evidenza il piano può tornare alla base Verdant/apprendimento.
- In modalità AI il confronto `careLearning` resta visibile solo come **informativo/non applicato**, separato dalla reason AI; non viene usato come motivo dell’annaffiatura.

L’assistente AI della scheda pianta è separato: risponde a una domanda e non ricalcola il piano.

## Motore operativo (shadow / operativo)

È indipendente dalle tre modalità e si configura **solo** con l’opzione `care_engine_mode` dell’add-on:

- **shadow**: calcola i consigli e li mostra, ma non modifica le scadenze;
- **operativo**: può **solo rinviare** l’annaffiatura, mai anticiparla e mai registrare una cura.

Il rinvio automatico scatta dopo una misura manuale o un campionamento dei sensori quando:

- la misura di umidità del terreno è fresca (massimo 12 ore) e affidabile (≥ 65%);
- il terreno è ancora umido oltre la soglia;
- la confidenza della raccomandazione è sufficiente (≥ 35% per umidità ≥ 70%, ≥ 55% negli altri casi);
- il nuovo orario è almeno 12 ore dopo la scadenza corrente;
- non è già stato applicato un rinvio nello stesso ciclo.

Il rinvio è limitato a **14 giorni**, viene scritto in `nextWateringOverride` e lascia una voce “Aggiornamento piano” nel diario. La nuova data è stimata dal tempo di asciugatura previsto, con 6 ore di margine quando la stima è disponibile; altrimenti è almeno due giorni dopo. Con la stessa lettura non viene applicato due volte. Il rinvio manuale di una cura completata azzera l’override.

Il motore operativo **non controlla** la modalità del piano: se è attivo, può rinviare anche una pianta Manuale.

## Rinvii e ritardi: non sono la stessa cosa

- **Rinvio**: un evento con stato `postponed` e una data `postponedUntil`. Sposta solo quella scadenza, non conta come cura completata e non entra nel calcolo degli intervalli; se è onorato e coerente può aumentare il passo di apprendimento.
- **Ritardo**: un’annaffiatura completata dopo la scadenza senza un rinvio registrato. È una cura completata a tutti gli effetti e contribuisce agli intervalli osservati; non viene trattato come un rinvio.
- Un rinvio viene considerato solo se è più recente dell’ultima annaffiatura completata.
- Quando si completa un’annaffiatura con la concimazione in scadenza, l’app può registrare anche la concimazione. Se non viene inclusa, la concimazione viene rinviata alla prossima annaffiatura.

## Tempi di ricalcolo e parametri

| Cosa | Quando |
|---|---|
| Piano Verdant | Creazione/passaggio, “Ricalcola piano”, spostamento, refresh giornaliero, annaffiatura completata |
| Refresh Verdant giornaliero | Primo ciclo dopo la mezzanotte locale; massimo una volta al giorno per pianta; solo con meteo attivo |
| Analisi AI | Ogni giorno dopo `ai_update_time` (03:00) se un provider è configurato, oppure “Analizza ora” |
| Motore operativo | Dopo un campionamento sensori con nuove misure o una misura manuale |
| Calendario e salute | Calcolati in lettura; non riscrivono il piano |

Parametri dell’add-on:

| Parametro | Default | Effetto |
|---|---|---|
| `timezone` | `Europe/Rome` | Mezzanotte, orario AI, calendario |
| `poll_interval_minutes` | 15 | Frequenza dello scheduler: sensori, refresh Verdant, controllo orario AI |
| `ai_update_time` | `03:00` | Ora minima dell’analisi AI giornaliera |
| `care_engine_mode` | `active` | Shadow o operativo; unica fonte, la web UI è in sola lettura |
| `auto_apply_ai` | `false` | Applica automaticamente le proposte AI |

La **località predefinita** non è un’opzione dell’add-on: si imposta in **Impostazioni → Località predefinita** e viene salvata nel database dell’app.

## Limiti attuali

- L’apprendimento usa un passo adattivo limitato dal profilo scelto; il profilo non cambia le soglie di sicurezza né il limite ±30%.
- L’analisi AI riceve località, frequenza reale, rinvii, ritardi, sensori e meteo aggiornato; le proposte attendono approvazione, salvo `auto_apply_ai`.
- Il pianificatore usa la Posizione reale, non il campo Esposizione.
- La modalità Manuale non è stagionale e non usa il meteo.
- Il motore operativo richiede sensori configurati e la modalità operativa; senza misure fresche non fa nulla.
- Non ci sono notifiche push: le proposte AI e i rinvii compaiono nell’app; se l’add-on è collegato a Home Assistant, una notifica persistente segnala il numero di proposte disponibili.

## Riferimenti nel codice

- `backend/adaptive.py`: pianificatore, fattori, apprendimento, refresh giornaliero.
- `backend/domain.py`: intervalli, rinvii, `schedule`, `learning`, `stable_water`.
- `backend/care.py`: registrazione delle cure, rinvii, concimazione abbinata.
- `backend/care_operational.py`: rinvio automatico su terreno umido.
- `backend/care_engine.py`: raccomandazioni e fattori dei sensori.
- `backend/ai.py` e `backend/ai_support.py`: analisi giornaliera, proposte e assistente.
- `backend/settings.py`: opzioni dell’add-on.
