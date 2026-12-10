# Anatomia 3ª – Corso interattivo

Sito didattico per una classe **3ª di Istituto Professionale** con i primi tre moduli del corso di anatomia:

1. **Organizzazione del corpo umano** – livelli di organizzazione, cellula, tessuti, piani e direzioni, composizione del corpo
2. **Apparato scheletrico** – funzioni, osso lungo, classificazione, scheletro assile/appendicolare, articolazioni, massa ossea
3. **Cuore e circolazione** – anatomia del cuore, doppia circolazione, ciclo cardiaco ed ECG, vasi, frequenza e pressione, prevenzione

Ogni modulo contiene **testi**, **immagini SVG cliccabili**, **grafici interattivi** (con tabella dei dati), **animazioni** e **attività**
(quiz, abbinamento, classificazione, ordinamento, misura del polso). I progressi vengono salvati nel browser (localStorage).

La programmazione didattica completa è in [`docs/programmazione-didattica.md`](docs/programmazione-didattica.md).

## Come usarlo

Nessuna installazione: è un sito statico senza dipendenze esterne.

- **Offline**: aprire `index.html` con un browser.
- **In rete**: pubblicarlo con GitHub Pages (*Settings → Pages → Deploy from branch*) o su qualsiasi hosting statico.

## Struttura

```
index.html                    Home e programma del corso
moduli/01-organizzazione.html Modulo 1
moduli/02-scheletro.html      Modulo 2
moduli/03-cuore.html          Modulo 3
css/style.css                 Stile comune
js/common.js                  Motore di quiz, attività, mappe cliccabili e grafici
docs/                         Programmazione didattica
```

## Aggiungere un modulo

Copiare una pagina in `moduli/`, cambiare `data-module` nel `<body>` e usare le funzioni di `js/common.js`:
`Anatomia.quiz`, `match`, `sort`, `order`, `infoMap`, `barChart`, `lineChart`, `stackChart`.
Aggiornare poi la scheda nella home (`data-progress="modN:numero_attività"`).
