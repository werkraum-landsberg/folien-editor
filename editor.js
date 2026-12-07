/* Editor-Oberfläche „Folien überarbeiten“. Läuft in Trello (im Kartenfenster) oder als Demo (Seite direkt geöffnet). */
const Q = window.self !== window.top ? TrelloQuelle : Demo;
const $ = id => document.getElementById(id);
let post, ORIGINAL, aktiv = 0, galerieDaten = null, filterOrdner = "Alle";

const LAYOUTS = [
  { typ: "pur", name: "Nur Foto", felder: ["foto", "hand", "hand_oben"] },
  { typ: "foto", name: "Foto + Text", felder: ["label", "headline", "text", "foto"] },
  { typ: "cover", name: "Titelfolie", felder: ["foto", "label", "headline", "hand", "text", "stempel"] },
  { typ: "brief", name: "Notiz vom Team", felder: ["foto", "headline", "text", "gruss", "klein"] },
  { typ: "ton", name: "Text auf Ton", felder: ["label", "headline", "text", "text2", "klein"] },
  { typ: "rot", name: "Text auf Rot", felder: ["label", "headline", "text", "text2", "klein"] },
  { typ: "ende", name: "Schluss Rot", felder: ["headline", "text", "klein"] },
];
// Wochenübersicht: eigene Layouts, erscheinen nur, wenn die Karte eine Wochenübersicht ist
const LAYOUTS_WOCHE = [
  { typ: "titel", name: "Titel Woche", felder: ["foto", "headline", "label"] },
  { typ: "termine", name: "Terminliste", felder: ["label", "headline", "zeilen", "fuss"] },
  { typ: "kurs", name: "Kurs", felder: ["foto", "label", "headline", "text", "ausverkauft"] },
  { typ: "event", name: "Event Rot", felder: ["label", "headline", "hand", "text"] },
  { typ: "teilen", name: "Schluss Teilen", felder: ["headline", "hand", "klein"] },
];
const istWoche = () => post.folien.some(f => Folien.WOCHE.has(f.typ));
const layouts = () => istWoche() ? LAYOUTS_WOCHE : LAYOUTS;
const FELDNAMEN = { label: "Kleine Zeile oben (Label)", headline: "Überschrift", text: "Text", text2: "Zweiter Text",
  klein: "Kleingedrucktes", hand: "Handschrift-Satz", gruss: "Gruß (Handschrift)", stempel: "Stempel (z. B. WIR SUCHEN DICH)",
  fuss: "Fußzeile", zeilen: "Termine – eine Zeile pro Termin: Tag | Kurs | Uhrzeit (statt Uhrzeit „ausverkauft“ = roter Stempel)" };
const LANG = new Set(["text", "text2", "klein", "hand", "zeilen"]);
const zeilenText = z => (z || []).map(r => [r.datum, r.kurs, r.ausverkauft ? "ausverkauft" : r.zeit].join(" | ")).join("\n");
const zeilenLesen = s => s.split("\n").filter(l => l.trim()).map(l => {
  const [datum = "", kurs = "", zeit = ""] = l.split("|").map(x => x.trim());
  return /^ausverkauft$/i.test(zeit) ? { datum, kurs, zeit: "", ausverkauft: true } : { datum, kurs, zeit };
});
const kopie = o => JSON.parse(JSON.stringify(o, (k, v) => k.startsWith("_") ? undefined : v));

function toast(t, ms = 6000) { $("toast").textContent = t; $("toast").style.display = "block"; clearTimeout(toast.t); toast.t = setTimeout(() => $("toast").style.display = "none", ms); }
function laden(t) { $("laden").textContent = t || ""; $("laden").classList.toggle("an", !!t); }

async function fotosAufloesen() {
  for (const f of post.folien) if (Folien.hatFoto(f) && !f._src) {
    try { f._src = await Q.fotoUrl(f); } catch (e) { f._src = ""; }
  }
}

/* ---------- Leiste, Bühne, Seitenleiste ---------- */
function zeichneLeiste() {
  $("leiste").innerHTML = post.folien.map((f, i) =>
    `<div class="mini ${i === aktiv ? "aktiv" : ""}" data-i="${i}"><span class="nr">${i + 1}</span><div class="skala">${Folien.html(f)}</div></div>`).join("") +
    (post.folien.length < (istWoche() ? 9 : 10) ? `<button class="neu" id="neuBtn">+ Folie</button>` : "");
  $("leiste").querySelectorAll(".mini").forEach(m => m.onclick = () => { aktiv = +m.dataset.i; alles(); });
  if ($("neuBtn")) $("neuBtn").onclick = () => {
    const vorher = post.folien[aktiv] || {};
    post.folien.splice(aktiv + 1, 0, istWoche() ? { typ: "kurs", label: "Label", headline: "Kurs", text: "", foto: vorher.foto, drive_id: vorher.drive_id, _src: vorher._src }
      : { typ: "pur", foto: vorher.foto, drive_id: vorher.drive_id, _src: vorher._src });
    aktiv++; alles();
  };
  $("leiste").querySelectorAll(".skala").forEach(Folien.einpassen);
}
let leiseTimer; function zeichneLeisteLeise() { clearTimeout(leiseTimer); leiseTimer = setTimeout(zeichneLeiste, 250); }
function skalierung() { const b = document.querySelector(".buehne"); return Math.min((b.clientHeight - 60) / 1350, (b.clientWidth - 40) / 1080); }

function zeichneGross() {
  const f = post.folien[aktiv], s = skalierung();
  $("gross").style.width = 1080 * s + "px"; $("gross").style.height = 1350 * s + "px";
  $("grossSkala").style.transform = `scale(${s})`;
  $("grossSkala").innerHTML = Folien.html(f); Folien.einpassen($("grossSkala"));
  const mitFoto = Folien.hatFoto(f) && ["pur", "foto", "cover", "brief", "titel", "kurs"].includes(f.typ);
  $("gross").classList.toggle("ziehen", mitFoto);
  $("tipp").textContent = mitFoto ? "Tipp: Foto mit der Maus verschieben, um den Ausschnitt zu ändern." : "";
  if (mitFoto) ziehenAktivieren();
  $("info").textContent = `Folie ${aktiv + 1} von ${post.folien.length} · Änderungen werden erst beim Klick rechts gespeichert`;
}
function ziehenAktivieren() {
  const im = $("grossSkala").querySelector(".foto"); if (!im) return;
  im.onmousedown = ev => {
    ev.preventDefault(); const f = post.folien[aktiv];
    let [x, y] = (f.fokus || "50% 50%").split(" ").map(parseFloat); if (isNaN(y)) y = 50;
    const r = im.getBoundingClientRect(), sx = ev.clientX, sy = ev.clientY; im.style.cursor = "grabbing";
    const mv = m => {
      const nx = Math.max(0, Math.min(100, x - (m.clientX - sx) / r.width * 160)), ny = Math.max(0, Math.min(100, y - (m.clientY - sy) / r.height * 160));
      f.fokus = `${nx.toFixed(0)}% ${ny.toFixed(0)}%`; im.style.objectPosition = f.fokus; im.style.transformOrigin = f.fokus;
    };
    const up = () => { document.removeEventListener("mousemove", mv); document.removeEventListener("mouseup", up); zeichneLeiste(); };
    document.addEventListener("mousemove", mv); document.addEventListener("mouseup", up);
  };
}
function layoutIcon(t) {
  const ic = { pur: "background:#b7a99a", foto: "background:linear-gradient(#F9F0E8 45%,#b7a99a 45%)",
    cover: "background:linear-gradient(#b7a99a 55%,#F9F0E8 55%)", titel: "background:linear-gradient(#b7a99a 60%,#F9F0E8 60%)",
    kurs: "background:linear-gradient(#b7a99a 60%,#F9F0E8 60%)", termine: "background:repeating-linear-gradient(#F9F0E8 0 5px,#999 5px 6px)",
    event: "background:#EC6254", teilen: "background:#EC6254", brief: "background:linear-gradient(#b7a99a 40%,#F9F0E8 40%)",
    ton: "background:#F9F0E8;box-shadow:inset 0 0 0 1px #ccc", rot: "background:#EC6254", ende: "background:#EC6254" }[t];
  return `<i class="ic" style="${ic}"></i>`;
}
function zeichneSeite() {
  const f = post.folien[aktiv], L = layouts().find(l => l.typ === f.typ) || layouts()[0];
  let h = `<h2>Layout dieser Folie</h2><div class="layouts">` +
    layouts().map(l => `<button data-t="${l.typ}" class="${l.typ === f.typ ? "aktiv" : ""}">${layoutIcon(l.typ)}${l.name}</button>`).join("") + `</div>`;
  if (L.felder.includes("foto")) {
    const mf = Folien.hatFoto(f);
    h += `<h2>Foto</h2><div class="fotowahl">${mf && f._src ? `<img src="${f._src}">` : ""}<button class="knopf" id="fotoBtn">${mf ? "Foto tauschen" : "Foto wählen"}</button>` +
      `${mf && f.typ === "brief" ? `<button class="knopf klein" id="fotoWeg">ohne Foto</button>` : ""}</div>`;
    if (mf) h += `<div class="regler"><span>Zoom</span><input type="range" id="zoom" min="1" max="2" step="0.02" value="${f.zoom || 1}"><span id="zoomW">${Math.round((f.zoom || 1) * 100)}%</span></div>` +
      `<div class="regler"><span>Helligkeit</span><input type="range" id="hell" min="-0.25" max="0.25" step="0.01" value="${f.belichtung || 0}"><span id="hellW">${Math.round((f.belichtung || 0) * 100)}</span></div>` +
      `<button class="knopf klein" id="mitte">Ausschnitt zurücksetzen</button>`;
  }
  const textfelder = L.felder.filter(k => FELDNAMEN[k]);
  if (textfelder.length) h += `<h2>Texte</h2>`;
  for (const k of textfelder) {
    const v = k === "zeilen" ? zeilenText(f.zeilen) : (f[k] || "").replace(/<br\s*\/?>/g, "\n");
    h += `<label class="feld">${FELDNAMEN[k]}</label>` + (LANG.has(k) ? `<textarea data-k="${k}">${v}</textarea>` : `<input type="text" data-k="${k}" value="${v.replace(/"/g, "&quot;")}">`);
  }
  if (L.felder.includes("ausverkauft")) h += `<label class="chk"><input type="checkbox" id="ausverk" ${f.ausverkauft ? "checked" : ""}> Ausverkauft (roter Stempel)</label>`;
  if (L.felder.includes("hand_oben")) h += `<label class="chk"><input type="checkbox" id="handOben" ${f.hand_oben ? "checked" : ""}> Handschrift oben statt unten</label>`;
  h += `<h2>Folie</h2><div class="folienknoepfe">` +
    `<button class="knopf klein" id="hoch" ${aktiv === 0 ? "disabled" : ""}>↑ nach vorne</button>` +
    `<button class="knopf klein" id="runter" ${aktiv === post.folien.length - 1 ? "disabled" : ""}>↓ nach hinten</button>` +
    `<button class="knopf klein" id="kopie" ${post.folien.length >= (istWoche() ? 9 : 10) ? "disabled" : ""}>Duplizieren</button>` +
    `<button class="knopf klein" id="loeschen" ${post.folien.length <= 1 ? "disabled" : ""}>Löschen</button></div>`;
  $("seite").innerHTML = h;
  $("seite").querySelectorAll(".layouts button").forEach(b => b.onclick = () => {
    f.typ = b.dataset.t;
    if (["foto", "cover", "ton", "rot", "ende", "brief", "kurs", "event"].includes(f.typ) && !f.headline) f.headline = "Überschrift";
    if (["titel", "termine", "kurs"].includes(f.typ) && !f.label) f.label = "Label";
    if (f.typ === "termine" && !f.zeilen) f.zeilen = [{ datum: "MO 01.01.", kurs: "Kurs", zeit: "18 Uhr" }];
    if (f.typ === "brief" && !f.text) f.text = "Ein paar Sätze vom Team.";
    alles();
  });
  $("seite").querySelectorAll("[data-k]").forEach(el => el.oninput = () => {
    if (el.dataset.k === "zeilen") f.zeilen = zeilenLesen(el.value); else f[el.dataset.k] = el.value.replace(/\n/g, "<br>");
    zeichneGross(); zeichneLeisteLeise();
  });
  if ($("ausverk")) $("ausverk").onchange = ev => { f.ausverkauft = ev.target.checked; alles(); };
  if ($("fotoBtn")) $("fotoBtn").onclick = galerieOeffnen;
  if ($("fotoWeg")) $("fotoWeg").onclick = () => { delete f.foto; delete f.drive_id; delete f._src; alles(); };
  if ($("zoom")) $("zoom").oninput = ev => { f.zoom = +ev.target.value; $("zoomW").textContent = Math.round(f.zoom * 100) + "%"; zeichneGross(); zeichneLeisteLeise(); };
  if ($("hell")) $("hell").oninput = ev => { f.belichtung = +ev.target.value; $("hellW").textContent = Math.round(f.belichtung * 100); zeichneGross(); zeichneLeisteLeise(); };
  if ($("mitte")) $("mitte").onclick = () => { delete f.fokus; delete f.zoom; alles(); };
  if ($("handOben")) $("handOben").onchange = ev => { f.hand_oben = ev.target.checked; alles(); };
  const tausch = (a, b) => { [post.folien[a], post.folien[b]] = [post.folien[b], post.folien[a]]; aktiv = b; alles(); };
  $("hoch").onclick = () => tausch(aktiv, aktiv - 1); $("runter").onclick = () => tausch(aktiv, aktiv + 1);
  $("kopie").onclick = () => { const k = kopie(f); k._src = f._src; post.folien.splice(aktiv + 1, 0, k); aktiv++; alles(); };
  $("loeschen").onclick = () => { post.folien.splice(aktiv, 1); aktiv = Math.max(0, aktiv - 1); alles(); };
}
function alles() { zeichneLeiste(); zeichneGross(); zeichneSeite(); }

/* ---------- Galerie: alle Fotos aller Ordner auf einer Seite ---------- */
async function galerieOeffnen() {
  $("galerieHg").classList.add("offen"); $("suche").value = "";
  if (!galerieDaten) {
    $("filter").innerHTML = ""; $("kacheln").innerHTML = `<div class="anmelden">Fotos werden geladen …</div>`;
    try { galerieDaten = await Q.galerie(); }
    catch (e) {
      $("kacheln").innerHTML = `<div class="anmelden">Für die Fotos aus Google Drive einmal mit dem Werkraum-Google-Konto anmelden.` +
        `<button class="knopf rot" id="gAnmelden">Mit Google anmelden</button><small>${e.message}</small></div>`;
      $("gAnmelden").onclick = async () => { try { await Drive.anmelden(); galerieDaten = null; post.folien.forEach(f => delete f._src); await fotosAufloesen(); alles(); galerieOeffnen(); } catch (x) { toast("Anmeldung nicht möglich: " + x.message); } };
      return;
    }
  }
  zeichneGalerie(); $("suche").focus();
}
function zeichneGalerie() {
  const ordnerListe = ["Alle", ...new Set(galerieDaten.map(g => g.ordner))];
  const zahl = o => o === "Alle" ? galerieDaten.length : galerieDaten.filter(g => g.ordner === o).length;
  $("filter").innerHTML = ordnerListe.map(o => `<button class="${o === filterOrdner ? "aktiv" : ""}" data-o="${o}">${o} (${zahl(o)})</button>`).join("");
  $("filter").querySelectorAll("button").forEach(b => b.onclick = () => { filterOrdner = b.dataset.o; zeichneGalerie(); });
  const q = $("suche").value.trim().toLowerCase();
  const liste = galerieDaten.filter(g => (filterOrdner === "Alle" || g.ordner === filterOrdner) && (!q || g.name.toLowerCase().includes(q)));
  $("kacheln").innerHTML = liste.map((g, i) => `<div class="kachel" data-i="${galerieDaten.indexOf(g)}"><img loading="lazy" referrerpolicy="no-referrer" src="${Q.vorschauUrl(g)}"><span>${g.name.replace(/\.\w+$/, "").replace(/T\d\d:\d\d:\d\d\S*/, "").replace(/_/g, " ")}</span></div>`).join("") ||
    `<p class="ghinweis">Keine Fotos gefunden.</p>`;
  $("kacheln").querySelectorAll(".kachel").forEach(k => k.onclick = async () => {
    const f = post.folien[aktiv], g = galerieDaten[+k.dataset.i];
    Q.waehle(f, g); delete f.fokus; delete f.zoom; delete f._src;
    $("galerieHg").classList.remove("offen"); laden("Foto wird geladen …");
    await fotosAufloesen(); laden(""); alles();
  });
}
$("suche").oninput = () => galerieDaten && zeichneGalerie();
$("galZu").onclick = () => $("galerieHg").classList.remove("offen");

/* ---------- Speichern ---------- */
$("bauen").onclick = async () => {
  try {
    const pngs = [];
    for (let i = 0; i < post.folien.length; i++) { laden(`Folie ${i + 1} von ${post.folien.length} wird gebaut …`); pngs.push(await Folien.alsPng(post.folien[i])); }
    laden("Folien werden an die Karte gehängt …");
    const msg = await Q.speichern(post, pngs);
    ORIGINAL = kopie(post); laden(""); toast(msg, 9000);
  } catch (e) { laden(""); toast("Das hat nicht geklappt: " + e.message + " – an der Karte wurde nichts gelöscht.", 12000); }
};
$("verwerfen").onclick = async () => { post = kopie(ORIGINAL); aktiv = 0; await fotosAufloesen(); alles(); toast("Alle Änderungen verworfen."); };
$("zu").onclick = () => Q.schliessen ? Q.schliessen() : toast("In Trello schließt sich hier das Fenster.");
window.onresize = () => post && zeichneGross();

/* ---------- Start ---------- */
(async () => {
  $("wrDefs").innerHTML = VORLAGE.filter;
  if (Q === Demo) document.body.insertAdjacentHTML("beforeend", `<div class="demo-band">DEMO · ohne Trello und Drive</div>`);
  try {
    laden("Karte wird geladen …");
    if (Q.start) await Q.start();
    const d = await Q.laden();
    post = d.post; ORIGINAL = kopie(post);
    $("kartentitel").textContent = d.titel ? "🖼️ " + d.titel.replace(/^🖼️\s*/, "") : "";
    await document.fonts.ready; await fotosAufloesen(); laden(""); alles();
    if (d.hinweis) toast(d.hinweis, 9000);
    if (Q === TrelloQuelle && post.folien.some(f => f.drive_id) && !Drive.angemeldet())
      toast("Für die Fotos einmal mit Google anmelden: „Foto tauschen“ antippen.", 9000);
  } catch (e) { laden(""); toast("Fehler beim Laden: " + e.message, 15000); }
})();
