# Anatomia 3ª – Corso interattivo

Sito didattico per una classe **3ª di Istituto Professionale** (indirizzo *Servizi per la sanità e l'assistenza sociale*) che copre l'intero
programma di anatomia in **13 moduli**. Ogni modulo è un **compito per casa di circa 3 ore**, con un percorso guidato:

avvio e test d'ingresso → 4 lezioni con controllo finale → laboratorio → caso professionale → verifica finale → riepilogo da consegnare.

Disponibili ora (fasi 1 e 2): **1 · Organizzazione del corpo umano**, **2 · Apparato tegumentario**, **3 · Apparato scheletrico**,
**4 · Apparato muscolare**, **5 · Cuore e circolazione**, **6 · Sangue, sistema linfatico e immunitario**, **7 · Apparato respiratorio**.
In preparazione (fase 3): 8 Digerente, 9 Urinario, 10 Nervoso, 11 Organi di senso, 12 Endocrino, 13 Riproduttore.

I moduli contengono testi, schemi SVG cliccabili e muti, grafici interattivi (con tabella dei dati), animazioni, simulazioni
(polso, sfigmomanometro, termoregolazione, osmosi, regola del 9, scala di Braden, sarcomero, trasfusioni, meccanica respiratoria) e attività (quiz, abbinamenti, classificazioni, ordinamenti, flashcard).
Progressi, risposte e tempo di lavoro restano salvati nel browser (localStorage).

- La **pagina docente** (`docente.html`) spiega come assegnare e valutare i moduli, verifica il codice di controllo dei riepiloghi,
  attiva la modalità docente (tutto sbloccato) e contiene le tracce di risposta dei casi.
- La programmazione didattica è in [`docs/programmazione-didattica.md`](docs/programmazione-didattica.md).

## Come usarlo

Nessuna installazione: è un sito statico senza dipendenze esterne.

- **Offline**: aprire `index.html` con un browser.
- **In rete**: pubblicarlo con GitHub Pages (*Settings → Pages → Deploy from branch*) o su qualsiasi hosting statico.

## Struttura

```
index.html                    Home, elenco dei 13 moduli e programma
docente.html                  Pagina docente
moduli/01-organizzazione.html Modulo 1
moduli/02-tegumentario.html   Modulo 2
moduli/03-scheletro.html      Modulo 3
moduli/04-muscolare.html      Modulo 4
moduli/05-cuore.html          Modulo 5
moduli/06-sangue.html         Modulo 6
moduli/07-respiratorio.html   Modulo 7
moduli/02-scheletro.html, 03-cuore.html   Reindirizzamenti dai vecchi indirizzi
css/style.css                 Stile comune
js/common.js                  Quiz, attività, mappe cliccabili e grafici (window.Anatomia)
js/percorso.js                Percorso guidato: sblocchi, test, verifica, tempo, riepilogo (window.Percorso)
docs/                         Programmazione didattica
```

## Aggiungere un modulo

1. Copiare una pagina di `moduli/` e cambiare `data-module` e la classe del tema nel `<body>`.
2. Mantenere le sezioni `section[data-step]` (avvio, `lezione-1..4` con `data-lesson`, laboratorio, caso, verifica, consegna)
   e i contenitori `#entry-test`, `.checkpoint[data-lesson]`, `.open-q[data-id]`, `#final-test`, `#consegna-box`.
3. Scrivere l'archivio di domande (circa 40, ognuna con `l: 1..4` per la lezione) e chiamare
   `Percorso.init({ id, numero, titolo, bank, lab, activities })`.
4. Segnare il modulo come `pronto: true` (con il nome del file) nell'elenco `MODULI` di `js/percorso.js`.
