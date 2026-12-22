# Norvegia2026
Organizzazione del viaggio in Norvegia e fiordi (luglio 2027).

Il sito è statico, senza passaggi di build, pubblicabile con GitHub Pages (branch `main`, cartella radice).

| File | Contenuto |
|---|---|
| `index.html`, `mappe.js` | Opzioni di viaggio, itinerari, mappe e stima dei costi |
| `spese.html`, `spese.js` | Registro delle spese reali e confronto con la stima |
| `spese-calcoli.js` | Stime, conversione NOK/EUR, riepilogo e validazione dei dati |
| `style.css` | Stile comune |
| `test/` | Test dei calcoli |

## Spese reali
- Prima si sceglie l'opzione (A o C), poi si inseriscono le spese in NOK o in EUR. Il cambio è modificabile e vale per tutte le spese in corone.
- I dati restano nel `localStorage` del browser: ogni dispositivo, e ogni indirizzo del sito, ha i suoi. Per spostarli si usa Esporta/Importa (JSON). L'importazione sostituisce i dati presenti.
- Le stime di `spese-calcoli.js` devono coincidere con la tabella dei costi di `index.html`: lo controlla un test.

## Test
Serve Node.js 20 o successivo, senza dipendenze:

```sh
node --test
```
