// Pagina "Spese reali": modulo, elenco, riepilogo e salvataggio nel browser.
// I calcoli e la validazione dei dati stanno in spese-calcoli.js.

(function () {
  const C = SpeseCalcoli;
  const CHIAVE = "norvegia2027-spese";
  const CHIAVE_SCARTATI = CHIAVE + "-illeggibili";

  const $ = id => document.getElementById(id);
  const formato = new Intl.NumberFormat("it-IT", { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: "always" });
  const segno = new Intl.NumberFormat("it-IT", { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: "always", signDisplay: "exceptZero" });
  const percento = new Intl.NumberFormat("it-IT", { minimumFractionDigits: 1, maximumFractionDigits: 1, signDisplay: "exceptZero" });

  let stato = carica();
  let inModifica = null; // id della spesa che si sta modificando
  let annullaUltima = null;
  let timerAvviso;

  // ---------- Salvataggio ----------

  function carica() {
    let testo = null;
    try {
      testo = localStorage.getItem(CHIAVE);
      return testo ? C.validaStato(JSON.parse(testo)) : C.statoIniziale();
    } catch (e) {
      if (testo) {
        // Non perdere dati illeggibili: restano da parte e si possono recuperare.
        try { localStorage.setItem(CHIAVE_SCARTATI, testo); } catch (_) { /* spazio esaurito */ }
        mostraErrore("I dati salvati non sono leggibili (" + e.message + "). Se hai una copia esportata, importala.");
      } else {
        mostraErrore("Questo browser non permette di salvare i dati: esporta le spese prima di chiudere la pagina.");
      }
      return C.statoIniziale();
    }
  }

  function salva() {
    try {
      localStorage.setItem(CHIAVE, JSON.stringify(stato));
      mostraErrore("");
    } catch (e) {
      mostraErrore("Salvataggio non riuscito: esporta le spese prima di chiudere la pagina.");
    }
    disegna();
  }

  function nuovoId() {
    return Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10);
  }

  // ---------- Messaggi ----------

  function mostraErrore(testo) {
    $("errore").textContent = testo;
    $("errore").hidden = !testo;
  }

  function avvisa(testo, annulla) {
    annullaUltima = annulla || null;
    $("avviso-testo").textContent = testo;
    $("avviso-annulla").hidden = !annulla;
    $("avviso").hidden = false;
    clearTimeout(timerAvviso);
    timerAvviso = setTimeout(() => { $("avviso").hidden = true; }, annulla ? 10000 : 4000);
  }

  // Segnala il campo sbagliato con il messaggio nativo del browser.
  function campoErrato(campo, messaggio) {
    campo.setCustomValidity(messaggio);
    campo.reportValidity();
    campo.addEventListener("input", () => campo.setCustomValidity(""), { once: true });
  }

  // ---------- Disegno della pagina ----------

  function elemento(tag, testo, classe) {
    const e = document.createElement(tag);
    if (testo !== undefined) e.textContent = testo;
    if (classe) e.className = classe;
    return e;
  }

  function pulsante(testo, etichetta, azione) {
    const b = elemento("button", testo);
    b.type = "button";
    b.setAttribute("aria-label", etichetta);
    b.addEventListener("click", azione);
    return b;
  }

  const dataItaliana = iso => iso.split("-").reverse().join("/");
  const nomeCategoria = id => C.elencoCategorie(stato).find(c => c.id === id).nome;
  const speseCorrenti = () => stato.spese.filter(s => s.opzione === stato.opzione);

  function disegna() {
    const scelta = stato.opzione !== null;
    document.querySelectorAll("[data-dopo-scelta]").forEach(e => { e.hidden = !scelta; });
    document.querySelectorAll("input[name=opzione]").forEach(r => { r.checked = r.value === stato.opzione; });
    $("invito-scelta").hidden = scelta;
    disegnaAltraOpzione();
    if (!scelta) return;

    $("livello").value = stato.livello;
    $("tasso").value = String(stato.tasso).replace(".", ",");
    disegnaCategorie();
    disegnaElenco();
    disegnaRiepilogo();
    disegnaAnteprima();
  }

  function disegnaAltraOpzione() {
    const altre = stato.opzione === null ? 0 : stato.spese.length - speseCorrenti().length;
    $("altra-opzione").hidden = altre === 0;
    if (!altre) return;
    const altra = stato.opzione === "A" ? "C" : "A";
    $("altra-opzione-testo").textContent = (altre === 1 ? "C'è 1 spesa registrata" : "Ci sono " + altre + " spese registrate") +
      " nell'opzione " + altra + ": qui sotto non " + (altre === 1 ? "è conteggiata." : "sono conteggiate.");
    $("sposta-spese").textContent = "Sposta nell'opzione " + stato.opzione;
  }

  function disegnaCategorie() {
    const prima = $("categoria").value;
    $("categoria").replaceChildren(...C.elencoCategorie(stato).map(c => new Option(c.nome, c.id)));
    if (C.elencoCategorie(stato).some(c => c.id === prima)) $("categoria").value = prima;

    $("categorie-aggiunte").replaceChildren(...stato.categorie.map(c => {
      const li = elemento("li", c.nome + " · stima € " + formato.format(c.stima) + " ");
      li.append(pulsante("Elimina", "Elimina la categoria " + c.nome, () => eliminaCategoria(c)));
      return li;
    }));
  }

  function disegnaElenco() {
    const spese = speseCorrenti().sort((a, b) => b.data.localeCompare(a.data));
    $("elenco-vuoto").hidden = spese.length > 0;
    $("elenco-tabella").hidden = spese.length === 0;
    $("righe-spese").replaceChildren(...spese.map(s => {
      const riga = elemento("tr");
      const nome = s.descrizione || nomeCategoria(s.categoria);
      const azioni = elemento("td", undefined, "azioni");
      azioni.append(
        pulsante("Modifica", "Modifica " + nome, () => iniziaModifica(s)),
        pulsante("Elimina", "Elimina " + nome, () => eliminaSpesa(s))
      );
      riga.append(
        elemento("td", dataItaliana(s.data)),
        elemento("td", nomeCategoria(s.categoria)),
        elemento("td", s.descrizione),
        elemento("td", formato.format(C.inCorone(s.importo, s.valuta, stato.tasso)), "num" + (s.valuta === "NOK" ? " originale" : "")),
        elemento("td", formato.format(C.inEuro(s.importo, s.valuta, stato.tasso)), "num" + (s.valuta === "EUR" ? " originale" : "")),
        azioni
      );
      return riga;
    }));
  }

  function rigaRiepilogo(nome, r, divisore, classe) {
    const riga = elemento("tr", undefined, classe);
    const verso = r.differenza > 0 ? " sopra" : r.differenza < 0 ? " sotto" : "";
    riga.append(
      elemento("td", nome),
      elemento("td", formato.format(r.stima / divisore), "num"),
      elemento("td", formato.format(r.reale / divisore), "num"),
      elemento("td", segno.format(r.differenza / divisore), "num" + verso),
      elemento("td", r.percentuale === null ? "—" : percento.format(r.percentuale) + "%", "num" + verso),
      elemento("td", formato.format(r.realeCorone / divisore), "num")
    );
    return riga;
  }

  function disegnaRiepilogo() {
    const { righe, totale } = C.riepilogo(stato);
    $("righe-riepilogo").replaceChildren(
      ...righe.map(r => rigaRiepilogo(r.nome, r, 1)),
      rigaRiepilogo("Totale gruppo", totale, 1, "totale"),
      rigaRiepilogo("Per persona", totale, C.PERSONE, "totale")
    );

    const cifra = "€ " + formato.format(Math.abs(totale.differenza));
    const vuote = righe.filter(r => r.stima > 0 && r.voci === 0).map(r => r.nome);
    let esito = "Avete speso € " + formato.format(totale.reale) + " su una stima di € " + formato.format(totale.stima) + ": ";
    esito += totale.differenza > 0 ? cifra + " in più del previsto."
      : totale.differenza < 0 ? cifra + " in meno della stima."
      : "esattamente quanto previsto.";
    if (vuote.length) esito += " Il confronto è ancora parziale, mancano spese in: " + vuote.join(", ") + ".";
    $("esito").textContent = esito;
    $("esito").classList.toggle("attenzione", totale.differenza > 0);
  }

  function disegnaAnteprima() {
    const importo = C.leggiNumero($("importo").value);
    const valuta = $("valuta").value;
    $("anteprima").textContent = Number.isNaN(importo)
      ? "Per un rimborso scrivi l'importo con il segno meno."
      : formato.format(C.inCorone(importo, valuta, stato.tasso)) + " NOK = € " + formato.format(C.inEuro(importo, valuta, stato.tasso));
  }

  // ---------- Spese ----------

  function oggi() {
    const d = new Date();
    return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
  }

  function chiudiModifica() {
    inModifica = null;
    $("titolo-modulo").textContent = "2. Nuova spesa";
    $("salva-spesa").textContent = "Aggiungi spesa";
    $("annulla-modifica").hidden = true;
    $("descrizione").value = "";
    $("importo").value = "";
    disegnaAnteprima();
  }

  function iniziaModifica(s) {
    inModifica = s.id;
    $("data").value = s.data;
    $("categoria").value = s.categoria;
    $("descrizione").value = s.descrizione;
    $("importo").value = String(s.importo).replace(".", ",");
    $("valuta").value = s.valuta;
    $("titolo-modulo").textContent = "2. Modifica spesa";
    $("salva-spesa").textContent = "Salva modifica";
    $("annulla-modifica").hidden = false;
    disegnaAnteprima();
    $("nuova").scrollIntoView();
    $("importo").focus({ preventScroll: true });
  }

  function salvaSpesa(evento) {
    evento.preventDefault();
    if (!C.dataValida($("data").value)) return campoErrato($("data"), "Inserisci la data della spesa.");
    const importo = C.arrotonda(C.leggiNumero($("importo").value));
    if (!importo) return campoErrato($("importo"), "Inserisci un importo, per esempio 349,90.");

    const spesa = {
      id: inModifica || nuovoId(),
      data: $("data").value,
      categoria: $("categoria").value,
      descrizione: $("descrizione").value.trim(),
      importo,
      valuta: $("valuta").value,
      opzione: stato.opzione
    };
    const posizione = stato.spese.findIndex(s => s.id === spesa.id);
    if (posizione >= 0) stato.spese[posizione] = spesa;
    else stato.spese.push(spesa);

    const messaggio = inModifica ? "Spesa modificata." : "Spesa aggiunta.";
    chiudiModifica();
    salva();
    avvisa(messaggio);
  }

  function eliminaSpesa(s) {
    if (inModifica === s.id) chiudiModifica();
    stato.spese = stato.spese.filter(x => x.id !== s.id);
    salva();
    avvisa("Spesa eliminata.", () => {
      if (!stato.spese.some(x => x.id === s.id)) stato.spese.push(s);
      salva();
    });
  }

  // ---------- Categorie ----------

  function aggiungiCategoria(evento) {
    evento.preventDefault();
    const nome = $("nome-categoria").value.trim();
    if (!nome) return campoErrato($("nome-categoria"), "Scrivi il nome della categoria.");
    if (C.elencoCategorie(stato).some(c => c.nome.toLowerCase() === nome.toLowerCase())) {
      return campoErrato($("nome-categoria"), "Questa categoria esiste già.");
    }
    const testoStima = $("stima-categoria").value.trim();
    const stima = testoStima ? C.arrotonda(C.leggiNumero(testoStima)) : 0;
    if (!(stima >= 0)) return campoErrato($("stima-categoria"), "Inserisci una stima in euro, per esempio 100.");

    const categoria = { id: "extra-" + nuovoId(), nome, stima };
    stato.categorie.push(categoria);
    evento.target.reset();
    salva();
    $("categoria").value = categoria.id;
    avvisa("Categoria \"" + nome + "\" aggiunta.");
  }

  function eliminaCategoria(c) {
    if (stato.spese.some(s => s.categoria === c.id)) {
      return avvisa("\"" + c.nome + "\" contiene delle spese: prima spostale o eliminale.");
    }
    stato.categorie = stato.categorie.filter(x => x.id !== c.id);
    salva();
    avvisa("Categoria eliminata.", () => {
      if (!stato.categorie.some(x => x.id === c.id)) stato.categorie.push(c);
      salva();
    });
  }

  // ---------- Esporta e importa ----------

  function esporta() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(stato, null, 2)], { type: "application/json" }));
    const link = elemento("a");
    link.href = url;
    link.download = "spese-norvegia-" + oggi() + ".json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function importa(evento) {
    const file = evento.target.files[0];
    evento.target.value = ""; // permette di scegliere di nuovo lo stesso file
    if (!file) return;
    let nuovo;
    try {
      nuovo = C.validaStato(JSON.parse(await file.text()));
    } catch (e) {
      const motivo = e instanceof SyntaxError ? "Il file non è un JSON valido." : e.message;
      return mostraErrore("Importazione non riuscita, i tuoi dati non sono cambiati. " + motivo);
    }
    const precedente = stato;
    chiudiModifica();
    stato = nuovo;
    salva();
    avvisa("Importate " + nuovo.spese.length + " spese al posto delle " + precedente.spese.length + " presenti.", () => {
      stato = precedente;
      salva();
    });
  }

  // ---------- Eventi ----------

  document.querySelectorAll("input[name=opzione]").forEach(r => r.addEventListener("change", () => {
    chiudiModifica();
    stato.opzione = r.value;
    salva();
  }));
  $("sposta-spese").addEventListener("click", () => {
    stato.spese.forEach(s => { s.opzione = stato.opzione; });
    salva();
    avvisa("Spese spostate nell'opzione " + stato.opzione + ".");
  });
  $("livello").addEventListener("change", () => { stato.livello = $("livello").value; salva(); });
  $("tasso").addEventListener("change", () => {
    const tasso = C.leggiNumero($("tasso").value);
    if (!(tasso > 0)) return campoErrato($("tasso"), "Inserisci un cambio maggiore di zero, per esempio 11,7.");
    stato.tasso = tasso;
    salva();
  });
  $("importo").addEventListener("input", disegnaAnteprima);
  $("valuta").addEventListener("change", disegnaAnteprima);
  $("modulo-spesa").addEventListener("submit", salvaSpesa);
  $("annulla-modifica").addEventListener("click", chiudiModifica);
  $("modulo-categoria").addEventListener("submit", aggiungiCategoria);
  $("esporta").addEventListener("click", esporta);
  $("importa").addEventListener("click", () => $("file-importa").click());
  $("file-importa").addEventListener("change", importa);
  $("avviso-annulla").addEventListener("click", () => {
    $("avviso").hidden = true;
    if (annullaUltima) annullaUltima();
  });
  // Se la pagina è aperta in due schede, tieni allineata anche l'altra.
  window.addEventListener("storage", evento => {
    if (evento.key !== CHIAVE) return;
    stato = carica();
    if (inModifica && !speseCorrenti().some(s => s.id === inModifica)) chiudiModifica();
    disegna();
  });

  $("data").value = oggi();
  disegna();
})();
