/* Datenquellen des Editors.
   Demo  = lokaler Test ohne Trello/Drive (Fotos aus demo/, Speichern bietet Download an).
   Trello = echte Karte: Folien-Daten liegen als Anhang „post.json“ an der Karte, Fotos kommen aus Drive.
   Tokens bleiben nur im Speicher des Browsers bzw. bei Trello, nie in Dateien. */

const Demo = {
  name: "demo",
  async laden() {
    const r = await fetch(new URLSearchParams(location.search).get("demo") === "woche" ? "demo/woche.json" : "demo/post.json");
    // online liegt kein Demo-Ordner (keine Fotos öffentlich) → Hinweis statt Fehler
    if (!r.ok) throw new Error("Diese Seite öffnet sich über den Button „Folien überarbeiten“ auf einer Trello-Karte.");
    const post = await r.json();
    return { titel: post.titel, post };
  },
  async galerie() { return await (await fetch("demo/galerie.json")).json(); },
  async fotoUrl(f) { return f.foto; },
  vorschauUrl: g => g.id,
  waehle(f, g) { f.foto = g.id; delete f.drive_id; },
  async speichern(post, pngs) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(pngs[0]); a.download = "01.png"; a.click();
    return "Demo: Folie 1 als Bild heruntergeladen. In Trello werden alle Folien an die Karte gehängt.";
  }
};

/* ---------- Google Drive (Galerie und Fotos) ---------- */
const Drive = (() => {
  // Google-Zugang (nur lesen, gilt ca. 1 Stunde) im Browser merken, damit nicht jede Karte eine neue Anmeldung braucht.
  // Liegt nur im Browser-Speicher dieser Seite, nie in Dateien; nach Ablauf ist er wertlos.
  const SPEICHER = "wrll_google_zugang";
  let token = null, ablauf = 0, client = null, fehlerAktuell = () => {};
  try { const g = JSON.parse(localStorage.getItem(SPEICHER) || "null"); if (g && g.ablauf > Date.now()) { token = g.token; ablauf = g.ablauf; } } catch (e) {}
  const merken = () => { try { localStorage.setItem(SPEICHER, JSON.stringify({ token, ablauf })); localStorage.setItem("wrll_google_ok", "1"); } catch (e) {} };
  const vergessen = () => { token = null; ablauf = 0; try { localStorage.removeItem(SPEICHER); } catch (e) {} };
  const cache = new Map();
  function anmelden() {
    return new Promise((ok, fehl) => {
      if (token && Date.now() < ablauf) return ok(token);
      if (!CONFIG.googleClientId) return fehl(new Error("Google-Client-ID fehlt in config.js"));
      if (!window.google || !google.accounts) return fehl(new Error("Google-Anmeldung lädt noch – bitte gleich noch einmal klicken."));
      // Fenster blockiert oder geschlossen → Fehler statt endlosem „wird geladen“
      fehlerAktuell = e => fehl(new Error(e && e.type === "popup_failed_to_open" ? "Das Google-Fenster wurde blockiert." : "Google-Anmeldung abgebrochen."));
      client = client || google.accounts.oauth2.initTokenClient({
        client_id: CONFIG.googleClientId,
        scope: "https://www.googleapis.com/auth/drive.readonly",
        callback: () => {},
        error_callback: e => fehlerAktuell(e)
      });
      client.callback = r => {
        if (r.error) return fehl(new Error(r.error));
        token = r.access_token; ablauf = Date.now() + (r.expires_in - 60) * 1000; merken(); ok(token);
      };
      // schon einmal zugestimmt → kein Zustimmungs-Bildschirm mehr, das Fenster geht meist sofort wieder zu
      let ok_vorher = false; try { ok_vorher = !!localStorage.getItem("wrll_google_ok"); } catch (e) {}
      client.requestAccessToken({ prompt: ok_vorher ? "" : "consent" });
    });
  }
  async function api(pfad) {
    const r = await fetch("https://www.googleapis.com/drive/v3/" + pfad, { headers: { Authorization: "Bearer " + await anmelden() } });
    if (r.status === 401) { vergessen(); throw new Error("Google-Anmeldung abgelaufen – bitte neu anmelden."); }
    if (!r.ok) throw new Error("Drive " + r.status);
    return r;
  }
  async function liste() {
    const alle = [];
    for (const [ordner, id] of Object.entries(CONFIG.ordner)) {
      let seite = "";
      do {
        const q = encodeURIComponent(`'${id}' in parents and mimeType contains 'image/' and trashed = false`);
        const d = await (await api(`files?q=${q}&fields=nextPageToken,files(id,name,thumbnailLink)&pageSize=1000${seite ? "&pageToken=" + seite : ""}`)).json();
        for (const f of d.files) {
          // Kinderfotos nur als unkenntlich gemachte Fassung (_anonym)
          const kind = CONFIG.kinderMuster.test(f.name) || ordner === "Kinderkurse" || ordner === "Kindergeburtstage";
          if (kind && !CONFIG.anonymMuster.test(f.name)) continue;
          alle.push({ id: f.id, name: f.name, ordner, thumb: f.thumbnailLink ? f.thumbnailLink.replace(/=s\d+$/, "=s400") : "" });
        }
        seite = d.nextPageToken;
      } while (seite);
    }
    return alle.sort((a, b) => b.name.localeCompare(a.name));
  }
  async function bild(id) {
    if (!cache.has(id)) cache.set(id, (async () => URL.createObjectURL(await (await api(`files/${id}?alt=media`)).blob()))());
    return cache.get(id);
  }
  return { anmelden, liste, bild, angemeldet: () => !!token && Date.now() < ablauf };
})();

/* ---------- Packen für den Power-Up-Speicher (gzip + Base64) ---------- */
async function packen(obj) {
  const strom = new Blob([JSON.stringify(obj)]).stream().pipeThrough(new CompressionStream("gzip"));
  const bytes = new Uint8Array(await new Response(strom).arrayBuffer());
  let bin = ""; for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}
async function entpacken(text) {
  const bytes = Uint8Array.from(atob(text), c => c.charCodeAt(0));
  const strom = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
  return JSON.parse(await new Response(strom).text());
}

/* ---------- Trello ---------- */
const TrelloQuelle = (() => {
  let t, karte, rest;
  const API = "https://api.trello.com/1";
  async function kopf() {
    const tok = await rest.getToken();
    return { Authorization: `OAuth oauth_consumer_key="${CONFIG.trelloAppKey}", oauth_token="${tok}"` };
  }
  return {
    name: "trello",
    async start() {
      t = TrelloPowerUp.iframe({ appKey: CONFIG.trelloAppKey, appName: CONFIG.appName });
      rest = t.getRestApi();
      if (!(await rest.isAuthorized())) {
        // Browser lassen das Freigabe-Fenster nur nach einem echten Klick zu → Knopf zeigen
        await new Promise((ok, fehl) => {
          const box = document.createElement("div");
          box.style.cssText = "position:fixed;inset:0;z-index:999;background:#F9F0E8;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;font-family:RC,sans-serif;text-align:center;padding:24px";
          box.innerHTML = `<p style="font-size:20px;margin:0;color:#323232">Einmalig: Erlaube „WRLL Folien“, auf deine Trello-Karten zuzugreifen.</p>` +
            `<button style="font:700 18px RC,sans-serif;background:#EC6254;color:#fff;border:0;border-radius:8px;padding:12px 26px;cursor:pointer">Mit Trello verbinden</button>`;
          document.body.appendChild(box);
          box.querySelector("button").onclick = () =>
            rest.authorize({ scope: "read,write", expiration: "never", returnUrl: new URL("auth.html", location.href).href }).then(() => { box.remove(); ok(); }, fehl);
        });
      }
    },
    async laden() {
      karte = await t.card("id", "name");
      const anh = await (await fetch(`${API}/cards/${karte.id}/attachments?fields=id,name,date`, { headers: await kopf() })).json();
      const pj = anh.filter(a => a.name === "post.json").sort((a, b) => b.date.localeCompare(a.date))[0];
      let post = { titel: karte.name, folien: [{ typ: "pur" }] }, hinweis = "";
      // Folien-Daten kommen aus drei Quellen, die neueste gewinnt:
      // 1. Power-Up-Speicher der Karte (schreibt der Editor beim Speichern)
      // 2. Daten-Kommentar „wrll-folien:…“ (schreiben Entwurfs-Routine und Claude; Kommentare sind immer lesbar)
      // 3. alter Anhang post.json (lässt sich im Browser meist nicht laden → nur Notlösung)
      const kandidaten = [];
      try { const d = await t.get("card", "shared", "post"); if (d) kandidaten.push({ zeit: d.zeit, daten: d.daten }); } catch (e) {}
      try {
        const akt = await (await fetch(`${API}/cards/${karte.id}/actions?filter=commentCard&fields=data,date&limit=100`, { headers: await kopf() })).json();
        const k = akt.find(a => /wrll-folien:[A-Za-z0-9+/=]+/.test(a.data && a.data.text || ""));
        if (k) kandidaten.push({ zeit: k.date, daten: k.data.text.match(/wrll-folien:([A-Za-z0-9+/=]+)/)[1] });
      } catch (e) {}
      kandidaten.sort((a, b) => String(b.zeit).localeCompare(String(a.zeit)));
      let geladen = false;
      for (const k of kandidaten) { try { post = await entpacken(k.daten); geladen = true; break; } catch (e) {} }
      if (!geladen && pj) {
        try {
          const r = await fetch(`${API}/cards/${karte.id}/attachments/${pj.id}/download/post.json`, { headers: await kopf() });
          if (!r.ok) throw new Error(r.status);
          post = await r.json(); geladen = true;
        } catch (e) {}
      }
      if (!geladen) hinweis = pj
        ? "Die Folien-Daten dieser Karte ließen sich nicht laden. Du startest mit einer leeren Folie – die Bilder an der Karte bleiben, bis du neu speicherst."
        : "Diese Karte hat noch keine Folien-Daten. Du startest mit einer leeren Folie – die Bilder an der Karte bleiben, bis du neu speicherst.";
      return { titel: karte.name, post, hinweis };
    },
    // ohne Anmeldung gleich den Knopf „Mit Google anmelden“ zeigen (das Google-Fenster braucht einen eigenen Klick)
    galerie: () => Drive.angemeldet() ? Drive.liste() : Promise.reject(new Error("")),
    async fotoUrl(f) { return f.drive_id && Drive.angemeldet() ? await Drive.bild(f.drive_id) : ""; },  // ohne Anmeldung: leer, kein Popup ohne Klick
    vorschauUrl: g => g.thumb,
    waehle(f, g) { f.drive_id = g.id; f.foto = g.name; },
    async speichern(post, pngs) {
      const h = await kopf();
      const alt = (await (await fetch(`${API}/cards/${karte.id}/attachments?fields=id,name`, { headers: h })).json())
        .filter(a => /^\d\d\.(png|jpe?g)$/i.test(a.name) || a.name === "post.json");
      const hoch = async (blob, name, cover) => {
        const fd = new FormData();
        fd.append("file", blob, name); fd.append("name", name); fd.append("setCover", cover ? "true" : "false");
        const r = await fetch(`${API}/cards/${karte.id}/attachments`, { method: "POST", headers: h, body: fd });
        if (!r.ok) throw new Error(`Hochladen von ${name} fehlgeschlagen (${r.status})`);
      };
      // erst alles Neue hochladen, dann das Alte löschen – so fehlt nie etwas, falls unterwegs ein Fehler kommt
      for (let i = 0; i < pngs.length; i++) await hoch(pngs[i], String(i + 1).padStart(2, "0") + ".png", i === 0);
      const sauber = JSON.parse(JSON.stringify(post, (k, v) => k.startsWith("_") ? undefined : v));
      // Folien-Daten in den Power-Up-Speicher der Karte (max. 4096 Zeichen, daher gepackt);
      // zu groß → als Daten-Kommentar, damit nichts verloren geht
      const gepackt = await packen(sauber);
      try { await t.set("card", "shared", "post", { zeit: new Date().toISOString(), daten: gepackt }); }
      catch (e) { await fetch(`${API}/cards/${karte.id}/actions/comments?text=` + encodeURIComponent("🗂️ Folien-Daten für „Folien überarbeiten“ (bitte nicht löschen)\n\n`wrll-folien:" + gepackt + "`"), { method: "POST", headers: h }); }
      for (const a of alt) await fetch(`${API}/cards/${karte.id}/attachments/${a.id}`, { method: "DELETE", headers: h });
      const wer = (await t.member("fullName")).fullName || "Team";
      await fetch(`${API}/cards/${karte.id}/actions/comments?text=` +
        encodeURIComponent(`✏️ Folien im Editor überarbeitet (${wer}, ${new Date().toLocaleString("de-DE")}): ${pngs.length} ${pngs.length === 1 ? "Folie" : "Folien"} neu angehängt. Bitte vor dem Posten noch einmal prüfen.`),
        { method: "POST", headers: h });
      return `${pngs.length} ${pngs.length === 1 ? "Folie ist" : "Folien sind"} neu an der Karte. Die Freigabe-Haken sind unverändert.`;
    },
    schliessen: () => t.closeModal()
  };
})();
