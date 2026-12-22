// Logica del consuntivo spese: nessun accesso alla pagina, così si può provare con "node --test".
// Nel browser espone l'oggetto globale SpeseCalcoli, in Node un modulo CommonJS.

(function (radice, crea) {
  if (typeof module === "object" && module.exports) module.exports = crea();
  else radice.SpeseCalcoli = crea();
})(this, function () {
  const VERSIONE = 1;
  const TASSO_PREDEFINITO = 11.7; // NOK per 1 euro, cambio usato nella scheda del viaggio
  const PERSONE = 4;
  const OPZIONI = ["A", "C"];
  const LIVELLI = ["economico", "consigliato"];
  const VALUTE = ["EUR", "NOK"];

  // Stime in euro per 4 persone. Sono le stesse della tabella "Costi" di index.html:
  // se cambia una, va cambiata anche l'altra (un test controlla che coincidano).
  const CATEGORIE_BASE = [
    { id: "voli", nome: "Voli", stime: { A: [1214, 1214], C: [1915, 1915] } },
    { id: "alloggi", nome: "Alloggi", stime: { A: [1555, 2176], C: [1518, 2048] } },
    { id: "auto", nome: "Noleggio auto", stime: { A: [560, 700], C: [700, 855] } },
    { id: "carburante", nome: "Carburante / elettricità", stime: { A: [240, 240], C: [215, 215] } },
    { id: "pedaggi", nome: "Pedaggi e traghetti", stime: { A: [150, 200], C: [120, 150] } },
    { id: "attivita", nome: "Attività e ingressi", stime: { A: [515, 515], C: [580, 580] } },
    { id: "cibo", nome: "Cibo", stime: { A: [980, 980], C: [1400, 1400] } },
    { id: "altro", nome: "Altre spese", stime: { A: [0, 0], C: [0, 0] } }
  ];

  function statoIniziale() {
    return {
      versione: VERSIONE,
      opzione: null,
      livello: "consigliato",
      tasso: TASSO_PREDEFINITO,
      categorie: [], // solo quelle aggiunte dall'utente: { id, nome, stima }
      spese: []      // { id, data, categoria, descrizione, importo, valuta, opzione }
    };
  }

  const arrotonda = n => Math.round((n + Number.EPSILON) * 100) / 100;

  // Accetta "1.234,50", "1234,5", "1234.50" e "1.234" (punto delle migliaia). NaN se non è un numero.
  function leggiNumero(testo) {
    let t = String(testo).trim().replace(/[\s\u00a0]/g, "").replace("−", "-");
    if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(t)) t = t.replace(/\./g, "");
    t = t.replace(",", ".");
    return /^-?(\d+(\.\d*)?|\.\d+)$/.test(t) ? Number(t) : NaN;
  }

  function inEuro(importo, valuta, tasso) {
    return arrotonda(valuta === "NOK" ? importo / tasso : importo);
  }

  function inCorone(importo, valuta, tasso) {
    return arrotonda(valuta === "NOK" ? importo : importo * tasso);
  }

  function elencoCategorie(stato) {
    return CATEGORIE_BASE.concat(stato.categorie);
  }

  function stimaCategoria(categoria, opzione, livello) {
    if (categoria.stime) return categoria.stime[opzione][LIVELLI.indexOf(livello)];
    return categoria.stima || 0;
  }

  function confronto(stima, reale) {
    const differenza = arrotonda(reale - stima);
    return {
      stima: arrotonda(stima),
      reale: arrotonda(reale),
      differenza,
      percentuale: stima > 0 ? differenza / stima * 100 : null
    };
  }

  // Confronto stima/reale dell'opzione scelta, per categoria e in totale (euro).
  function riepilogo(stato) {
    const spese = stato.spese.filter(s => s.opzione === stato.opzione);
    const righe = elencoCategorie(stato).map(c => {
      const proprie = spese.filter(s => s.categoria === c.id);
      const reale = proprie.reduce((somma, s) => somma + inEuro(s.importo, s.valuta, stato.tasso), 0);
      // Sommate a parte: riconvertire il totale in euro cambierebbe di qualche centesimo le corone pagate.
      const realeCorone = arrotonda(proprie.reduce((somma, s) => somma + inCorone(s.importo, s.valuta, stato.tasso), 0));
      return Object.assign(
        { id: c.id, nome: c.nome, voci: proprie.length, realeCorone },
        confronto(stimaCategoria(c, stato.opzione, stato.livello), reale)
      );
    });
    const somma = campo => righe.reduce((totale, r) => totale + r[campo], 0);
    const totale = confronto(somma("stima"), somma("reale"));
    totale.realeCorone = arrotonda(somma("realeCorone"));
    return { righe, totale };
  }

  function dataValida(testo) {
    if (typeof testo !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(testo)) return false;
    const d = new Date(testo + "T00:00:00Z");
    return !isNaN(d) && d.toISOString().slice(0, 10) === testo;
  }

  // Controlla dati salvati o importati e ne restituisce una copia pulita. Lancia Error se non sono validi.
  function validaStato(dati) {
    const errore = messaggio => { throw new Error(messaggio); };
    const testoPieno = v => typeof v === "string" && v.trim() !== "";
    const numero = v => typeof v === "number" && Number.isFinite(v);

    if (!dati || typeof dati !== "object") errore("Il file non contiene un consuntivo.");
    if (dati.versione !== VERSIONE) errore("Versione del file non riconosciuta.");
    if (dati.opzione !== null && !OPZIONI.includes(dati.opzione)) errore("Opzione di viaggio non valida.");
    if (!LIVELLI.includes(dati.livello)) errore("Livello di stima non valido.");
    if (!numero(dati.tasso) || dati.tasso <= 0) errore("Cambio non valido.");
    if (!Array.isArray(dati.categorie) || !Array.isArray(dati.spese)) errore("Elenco delle spese mancante.");

    const idCategorie = new Set(CATEGORIE_BASE.map(c => c.id));
    const categorie = dati.categorie.map((c, i) => {
      if (!c || !testoPieno(c.id) || !testoPieno(c.nome) || !numero(c.stima) || c.stima < 0 || idCategorie.has(c.id)) {
        errore("Categoria aggiunta n. " + (i + 1) + " non valida.");
      }
      idCategorie.add(c.id);
      return { id: c.id, nome: c.nome, stima: c.stima };
    });

    const idSpese = new Set();
    const spese = dati.spese.map((s, i) => {
      const valida = s && testoPieno(s.id) && !idSpese.has(s.id) && dataValida(s.data) &&
        idCategorie.has(s.categoria) && typeof s.descrizione === "string" &&
        numero(s.importo) && s.importo !== 0 && VALUTE.includes(s.valuta) && OPZIONI.includes(s.opzione);
      if (!valida) errore("Spesa n. " + (i + 1) + " non valida.");
      idSpese.add(s.id);
      return {
        id: s.id, data: s.data, categoria: s.categoria, descrizione: s.descrizione,
        importo: s.importo, valuta: s.valuta, opzione: s.opzione
      };
    });

    return { versione: VERSIONE, opzione: dati.opzione, livello: dati.livello, tasso: dati.tasso, categorie, spese };
  }

  return {
    PERSONE, OPZIONI, CATEGORIE_BASE,
    statoIniziale, arrotonda, leggiNumero, inEuro, inCorone,
    elencoCategorie, stimaCategoria, riepilogo, dataValida, validaStato
  };
});
