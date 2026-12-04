# Home a 3 potenziata + motion — progetto

Data: 2026-12-03 · Direzione scelta da Joshua: **A** · Stato: da approvare

## Perché
Chi arriva sulla home di jayl.store resta ~6 secondi (Umami, ottobre: 148 visitatori, 4 schede viste); le ads vanno alle schede. In quei 6 secondi il primo schermo deve dire **cos'è, quanto costa, perché fidarsi, dove toccare**. Oggi dice NEW, tre nomi e «20 shipped»: bello, ma muto su fiducia, scelta Front/Back e scadenza. Obiettivo Natale: le prime 20–50 vendite.

## Obiettivi
- Primo schermo (mobile e desktop) con 4 leve: proposta in una riga, prezzo finale, prova sociale (★ 4.9), scadenza vera dei pezzi nuovi.
- Un'azione chiara per pezzo: «Choose yours» → scheda.
- Mostrare la scelta Front/Back (il nostro punto forte) già in home.
- Motion semplice ma da sito di livello: logo JAYL animato, testi cinetici in oro, ingressi a cascata, micro-interazioni sul carrello.

## Non-obiettivi
- Rifare il carosello curvo del telefono (è la firma: resta).
- Toccare la home di Zack (zacktheduck.com), le schede prodotto, la cassa.
- Nuove librerie: basta framer-motion, già nel progetto.

## Anti-obiettivi (sarebbe un fallimento anche se funziona)
- Home più lenta: niente che ritardi il primo fotogramma dei video o pesi sul telefono.
- Rumore: più di una frase nuova, badge ovunque, testi che coprono le maglie.
- Fuori palette: solo nero #111, panna #F5F0E8, bianco, grigi, oro #C4A35A (≤10%). Mai la parola «drop» ai clienti (si dice «new»). Mai «merch».
- Movimento che ignora «riduci movimento» del sistema.

## Approcci considerati
| | Cosa | Pro | Contro |
|---|---|---|---|
| **A · scelto** | Home a 3 attuale + strato di persuasione + motion | Tiene ciò che funziona, rischio basso, si fa per pezzi | Meno «effetto wow» di una home nuova |
| B | Una maglia alla volta, stile Storie IG | Fortissima su mobile | Perde il «tre insieme», rifà il carosello |
| C | Galleria d'arte al buio, scroll orizzontale | La più di brand | Meno diretta, pesante su mobile |

## Come sarà

### Desktop (primo schermo)
```
            N E W                      ← resta (NewMark)
   Wearable art · printed for you      ← riga nuova, piccola, panna 60%
 ┌────────┐ ┌────────┐ ┌────────┐
 │ video  │ │ video  │ │ video  │      ← ingresso a cascata, tilt ≤4° al mouse
 │        │ │        │ │        │
 │ [F][B] │ │ [F][B] │ │ [F][B] │      ← al passaggio: fronte piccolo / retro grande
 │SUDOWOOD│ │CHANSEY │ │FARFETCH│
 │Choose →│ │Choose →│ │Choose →│      ← compare al passaggio, oro
 └────────┘ └────────┘ └────────┘
        20€ shipped
   ★ 4.9 Etsy · ends in 4d 11h        ← riga fiducia + scadenza (endsAt del drop corrente)
```
Sotto, invariati: recensioni a rotazione, iscrizione, archivio, Artist's.

### Mobile (primo schermo, sempre uno schermo esatto)
```
        N E W
 Wearable art · printed for you
  ╭──────────────────╮
  │  carosello curvo │   ← invariato
  │     CHANSEY      │
  │ tap · front/back │   ← suggerimento piccolo sotto il nome
  ╰──────────────────╯
        20€ shipped
  ★ 4.9 · ends in 4d 11h
```
**Mia proposta:** l'iscrizione esce dal primo schermo del telefono e scende subito sotto (resta a un pollice di scroll), per far posto alla riga fiducia/scadenza.

### Motion (tutto il sito, framer-motion)
1. **Logo JAYL** (`JaylMark`): si disegna nella barra alla prima visita della sessione (~1,2 s), poi fermo; al passaggio del mouse un piccolo ripasso.
2. **Riga cinetica** sotto NEW: parole che salgono da sfocate a nitide, stessa famiglia di NewMark.
3. **Schede home**: ingresso a cascata (opacità + 16 px), tilt 3D leggero al mouse solo desktop.
4. **Front/Back in scheda home**: due miniature (fronte liscio + disegno piccolo, retro liscio + disegno grande) dalla stessa libreria mockup della scheda prodotto.
5. **Scadenza**: «ends in 4d 11h» che scorre in oro tenue; sparisce se il drop non è in corso.
6. **Carrello**: «Add» → «Added ✓» con un piccolo volo della miniatura verso l'icona del carrello, che rimbalza.
7. **Cambio pagina**: dissolvenza breve (≤200 ms) senza rompere il ritorno allo scroll.
8. **Archivio**: parallasse leggera sulle foto.
Con «riduci movimento»: tutto fermo, contenuti subito visibili.

## Testi (mia proposta, da correggere)
- Riga sotto NEW: **«Wearable art · printed for you»** (alternativa: «Art you wear.»). «Art finds a way.» resta la chiusura del brand, non la apertura.
- Bottone per pezzo: **«Choose yours»**.
- Fiducia: **«★ 4.9 Etsy · ends in 4d 11h»**; fuori drop: **«★ 4.9 Etsy · free worldwide shipping»**.

## Decisioni prese
- Direzione A (Joshua).
- Nessuna libreria nuova; framer-motion 11 già installato (mia scelta).
- Rating e scadenza letti dai dati esistenti (`EtsyRating`, `drop.current.endsAt`), mai numeri scritti a mano (mia scelta).

- Il 4.9 viene da `RATING` in `src/components/EtsyRating.jsx`: va esportato e riusato, non copiato (mia scelta).
- Miniature Front/Back in home: colore d'apertura del drop (`drop.current.defaults`), altrimenti il primo colore mostrato; maglia con un lato solo → una miniatura (mia scelta).
- Scadenza: giorni e ore, aggiornata ogni minuto, non ogni secondo (mia scelta: meno ansia, meno render).

## Lasciato a chi costruisce
- Tempi e curve esatti delle animazioni (entro: ingresso ≤600 ms, nessun loop infinito tranne la scadenza).
- Come misurare: evento Umami «home-choose» sul bottone, per confrontare prima/dopo.

## Verifica
- Lighthouse mobile prima/dopo: LCP non peggiora oltre 100 ms.
- Prova su 375×812 e desktop 1440: primo schermo senza scroll, nessun testo sopra le maglie.
- «Riduci movimento» attivo: niente animazioni.
- Lint senza errori nuovi, test di build verdi, /verify-live dopo il push.
