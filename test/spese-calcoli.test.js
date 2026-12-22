const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const C = require("../spese-calcoli.js");

function statoConSpese() {
  return Object.assign(C.statoIniziale(), {
    opzione: "A",
    categorie: [{ id: "extra-1", nome: "Souvenir", stima: 100 }],
    spese: [
      { id: "1", data: "2027-01-10", categoria: "voli", descrizione: "Wizz Air", importo: 1300, valuta: "EUR", opzione: "A" },
      { id: "2", data: "2027-07-04", categoria: "cibo", descrizione: "Supermercato", importo: 1170, valuta: "NOK", opzione: "A" },
      { id: "3", data: "2027-07-05", categoria: "extra-1", descrizione: "", importo: 40, valuta: "EUR", opzione: "A" },
      { id: "4", data: "2027-07-05", categoria: "voli", descrizione: "SAS", importo: 1900, valuta: "EUR", opzione: "C" }
    ]
  });
}

test("legge i numeri scritti all'italiana e all'inglese", () => {
  const casi = { "1.234,50": 1234.5, "1234,5": 1234.5, "1234.50": 1234.5, "1.234": 1234, "12.5": 12.5, " 1 200 ": 1200, "-50": -50, "0": 0 };
  for (const [testo, atteso] of Object.entries(casi)) assert.equal(C.leggiNumero(testo), atteso, testo);
  for (const testo of ["", "abc", "12,3,4", "1e5", "-", "10 kr"]) assert.ok(Number.isNaN(C.leggiNumero(testo)), testo);
});

test("converte tra corone ed euro con il cambio indicato", () => {
  assert.equal(C.inEuro(1170, "NOK", 11.7), 100);
  assert.equal(C.inCorone(100, "EUR", 11.7), 1170);
  assert.equal(C.inEuro(99.99, "EUR", 11.7), 99.99);
  assert.equal(C.inEuro(100, "NOK", 12), 8.33);
});

test("il riepilogo conta solo le spese dell'opzione scelta", () => {
  const { righe, totale } = C.riepilogo(statoConSpese());
  const riga = id => righe.find(r => r.id === id);
  assert.equal(riga("voli").reale, 1300);
  assert.equal(riga("voli").differenza, 86);
  assert.ok(Math.abs(riga("voli").percentuale - 7.084) < 0.001);
  assert.equal(riga("cibo").reale, 100);
  assert.equal(riga("extra-1").differenza, -60);
  assert.equal(riga("altro").percentuale, null);
  assert.equal(totale.stima, 5045 + 980 + 100);
  assert.equal(totale.reale, 1440);
});

test("il totale in corone resta quello pagato, senza doppi arrotondamenti", () => {
  const stato = statoConSpese();
  stato.spese = [{ id: "1", data: "2027-07-05", categoria: "carburante", descrizione: "", importo: 349.9, valuta: "NOK", opzione: "A" }];
  assert.equal(C.riepilogo(stato).totale.realeCorone, 349.9);
});

test("le stime coincidono con la tabella dei costi di index.html", () => {
  const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  const righe = { voli: "Volo andata", alloggi: "Appartamenti", auto: "Auto a noleggio", carburante: "Carburante", pedaggi: "Pedaggi", attivita: "Gite in barca e ingressi", cibo: "Pasti" };
  for (const [id, inizio] of Object.entries(righe)) {
    const riga = html.split("\n").find(r => r.includes("<tr><td>" + inizio));
    assert.ok(riga, "riga non trovata: " + inizio);
    const valori = [...riga.matchAll(/class="num">\+?([\d.]+)</g)].map(m => C.leggiNumero(m[1]));
    const { A, C: opzioneC } = C.CATEGORIE_BASE.find(c => c.id === id).stime;
    assert.deepEqual([...A, ...opzioneC], valori, inizio);
  }
});

test("i dati esportati si possono reimportare senza perdite", () => {
  const stato = statoConSpese();
  assert.deepEqual(C.validaStato(JSON.parse(JSON.stringify(stato))), stato);
});

test("rifiuta dati importati non validi", () => {
  const modifiche = [
    s => { s.versione = 99; },
    s => { s.opzione = "B"; },
    s => { s.tasso = 0; },
    s => { s.spese = null; },
    s => { s.spese[0].importo = "1300"; },
    s => { s.spese[0].data = "2027-02-30"; },
    s => { s.spese[0].valuta = "USD"; },
    s => { s.spese[0].categoria = "inesistente"; },
    s => { s.spese[1].id = "1"; },
    s => { s.categorie[0].id = "voli"; }
  ];
  for (const modifica of modifiche) {
    const stato = statoConSpese();
    modifica(stato);
    assert.throws(() => C.validaStato(stato), Error, modifica.toString());
  }
  assert.throws(() => C.validaStato(null), Error);
});
