// Mappe dei due itinerari (Leaflet + OpenStreetMap).
// "tappe" = luoghi dove si dorme (marcatore numerato con il giorno di arrivo).
// "percorso" = punti di passaggio, il tracciato è indicativo (linee tra i punti).

const itinerari = {
  A: {
    tappe: [
      { g: "1", nome: "Gardermoen", lat: 60.197, lng: 11.100, testo: "Arrivo 21:20, ritiro auto" },
      { g: "2", nome: "Lom", lat: 61.838, lng: 8.568, testo: "Via Lillehammer · 311 km" },
      { g: "3", nome: "Geiranger", lat: 62.101, lng: 7.206, testo: "Dalsnibba + crociera sul Geirangerfjord" },
      { g: "4", nome: "Flåm", lat: 60.863, lng: 7.114, testo: "Via Stryn e Sogndal · 330 km" },
      { g: "5–6", nome: "Bergen", lat: 60.392, lng: 5.324, testo: "Crociera sul Nærøyfjord, poi 2 notti a Bergen" },
      { g: "7", nome: "Geilo", lat: 60.534, lng: 8.206, testo: "Hardangerfjord e Vøringsfossen · 246 km" },
      { g: "8", nome: "Oslo → volo", lat: 59.913, lng: 10.752, testo: "Sosta a Oslo, volo alle 21:55 da Gardermoen" }
    ],
    percorso: [
      [60.197, 11.100], [61.115, 10.466], [61.838, 8.568], [62.047, 7.270], [62.101, 7.206],
      [61.904, 6.716], [61.229, 7.100], [60.863, 7.114], [60.880, 6.840], [60.628, 6.418],
      [60.392, 5.324], [60.373, 6.137], [60.467, 7.071], [60.427, 7.253], [60.534, 8.206],
      [59.913, 10.752], [60.197, 11.100]
    ]
  },
  C: {
    tappe: [
      { g: "1–2", nome: "Tromsø", lat: 69.649, lng: 18.955, testo: "Arrivo 23:55 · crociera nei fiordi" },
      { g: "3", nome: "Alta", lat: 69.969, lng: 23.271, testo: "Traghetti del Lyngenfjord · 294 km" },
      { g: "4–5", nome: "Honningsvåg", lat: 70.982, lng: 25.970, testo: "Capo Nord al sole di mezzanotte" },
      { g: "6", nome: "Alta", lat: 69.969, lng: 23.271, testo: "Ritorno da Capo Nord · 206 km" },
      { g: "7", nome: "Lyngseidet", lat: 69.576, lng: 20.219, testo: "Via Kvænangsfjellet · 217 km" },
      { g: "8–9", nome: "Tromsø", lat: 69.649, lng: 18.955, testo: "Gita a Sommarøy · volo il giorno 10 alle 06:00" }
    ],
    extra: [
      { nome: "Capo Nord", lat: 71.169, lng: 25.783, dir: "right" },
      { nome: "Sommarøy", lat: 69.635, lng: 18.017, dir: "left" }
    ],
    percorso: [
      [69.649, 18.955], [69.632, 19.650], [69.672, 19.880], [69.576, 20.219], [69.604, 20.531],
      [69.960, 21.420], [69.969, 23.271], [70.420, 25.100], [70.982, 25.970], [71.169, 25.783],
      [70.982, 25.970], [70.420, 25.100], [69.969, 23.271], [69.960, 21.420], [69.604, 20.531],
      [69.576, 20.219], [69.672, 19.880], [69.632, 19.650], [69.649, 18.955], [69.635, 18.017]
    ]
  }
};

function creaMappa(idElemento, dati) {
  const mappa = L.map(idElemento, { scrollWheelZoom: false, zoomSnap: 0.25 });
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 18,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
  }).addTo(mappa);

  const linea = L.polyline(dati.percorso, { color: "#c8102e", weight: 4, opacity: 0.85 }).addTo(mappa);

  // Raggruppa le tappe nello stesso luogo in un solo marcatore (es. Alta, Tromsø).
  const luoghi = new Map();
  dati.tappe.forEach(t => {
    const chiave = t.lat + "," + t.lng;
    if (!luoghi.has(chiave)) luoghi.set(chiave, []);
    luoghi.get(chiave).push(t);
  });
  luoghi.forEach(gruppo => {
    const etichetta = gruppo.map(t => t.g).join(" · ");
    const icona = L.divIcon({
      className: "pin",
      html: "<span>" + etichetta + "</span>",
      iconSize: null
    });
    const popup = gruppo.map(t => "<strong>Giorno " + t.g + " · " + t.nome + "</strong><br>" + t.testo).join("<hr>");
    L.marker([gruppo[0].lat, gruppo[0].lng], { icon: icona }).addTo(mappa).bindPopup(popup);
  });

  (dati.extra || []).forEach(e => {
    L.circleMarker([e.lat, e.lng], { radius: 6, color: "#1d3b5a", fillColor: "#fff", fillOpacity: 1, weight: 3 })
      .addTo(mappa).bindTooltip(e.nome, { permanent: true, direction: e.dir || "right" });
  });

  mappa.fitBounds(linea.getBounds(), { padding: [30, 30] });
}

creaMappa("mappa-a", itinerari.A);
creaMappa("mappa-c", itinerari.C);
