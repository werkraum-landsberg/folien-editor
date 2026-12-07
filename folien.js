/* Folien zeichnen – JS-Fassung von folie() aus vorlage-sonderpost/wrll_sonderpost.py.
   Bei Änderungen an der Python-Vorlage hier mitziehen (CSS kommt automatisch über build_app.py).
   f._src = aufgelöste Bildadresse (Demo-Datei, Blob aus Drive); sonst f.foto. */
const Folien = (() => {
  function e(s) {
    s = (s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    return s.replace(/&lt;(\/?b|br\s*\/?)&gt;/g, "<$1>").replace(/\n/g, "<br>");
  }
  const quelle = f => f._src || f.foto || "";
  const hatFoto = f => !!(f.foto || f.drive_id);

  function img(f, stil, rund = true) {
    const pos = f.fokus || "50% 50%", z = f.zoom || 1, b = 1 + (f.belichtung || 0);
    return `<div class="rahmen" style="${stil};${rund ? "" : "border-radius:0"}"><img class="foto" draggable="false" src="${quelle(f)}"` +
      ` style="object-position:${pos};transform:scale(${z});transform-origin:${pos};filter:url(#wr-look) brightness(${b})"/></div>`;
  }

  function inhalt(f) {
    const t = f.typ, lab = f.label ? `<p class="label">${e(f.label)}</p>` : "", txt = f.text ? `<p class="text">${e(f.text)}</p>` : "";
    if (t === "pur") {
      let h = "";
      if (f.hand) {
        const pos = f.hand_oben ? "top:90px" : "bottom:110px";
        h = `<p class="hand" style="position:absolute;left:80px;${pos};margin:0;color:#fff;font-size:56px;line-height:1.15;text-shadow:0 2px 14px rgba(0,0,0,.45)">${e(f.hand)}</p>`;
      }
      return `<div class="seite" style="padding:0">${hatFoto(f) ? img(f, "height:100%", false) : ""}</div>${h}`;
    }
    if (t === "foto") return `<div class="form"></div><div class="seite">${lab}<h1 class="punkt">${e(f.headline)}</h1>${txt}` +
      `<div style="flex:1;min-height:0;margin-top:48px;display:flex">${hatFoto(f) ? img(f, "height:100%;width:100%") : ""}</div></div>`;
    if (t === "cover") {
      let st = "";
      if (f.stempel) {
        const w = (f.stempel.toUpperCase() + " · ").repeat(2);
        st = `<div class="stempel"><svg viewBox="0 0 120 120"><defs><path id="k" d="M60,60 m-48,0 a48,48 0 1,1 96,0 a48,48 0 1,1 -96,0"/></defs>` +
          `<text font-family="RC" font-weight="700" font-size="12.5" fill="#000"><textPath href="#k" textLength="301" lengthAdjust="spacing">${e(w)}</textPath></text></svg>` +
          `<b><img src="${VORLAGE.marke_ton}" style="width:62px"/></b></div>`;
      }
      const hand = f.hand ? `<p class="hand">${e(f.hand)}</p>` : "";
      return `<div class="seite" style="padding-top:80px">${hatFoto(f) ? img(f, "height:760px;flex:none") : ""}` +
        `<div style="margin-top:60px">${lab}<h1 class="punkt">${e(f.headline)}</h1>${hand}${txt}</div></div>${st}`;
    }
    if (t === "ton" || t === "rot") {
      const t2 = f.text2 ? `<p class="text2">${e(f.text2)}</p>` : "", kl = f.klein ? `<p class="klein" style="margin-top:40px">${e(f.klein)}</p>` : "";
      const tx = t === "rot" ? txt.replace('class="text"', 'class="text" style="font-size:40px"') : txt, h = t === "rot" ? "" : ' class="punkt"';
      return `<div class="seite ${t} mitte">${lab}<h1${h} style="line-height:.95">${e(f.headline)}</h1>${tx}${t2}${kl}</div>` +
        `<img class="marke gross" src="${t === "rot" ? VORLAGE.marke_ton : VORLAGE.marke_rot}"/>`;
    }
    if (t === "ende") {
      const tx = f.text ? `<p class="text2">${e(f.text)}</p>` : "";
      const kl = f.klein ? `<p class="klein" style="color:#fff;position:absolute;left:0;right:0;top:1100px;text-align:center">${e(f.klein)}</p>` : "";
      return `<div class="seite rot mitte zentriert"><h1>${e(f.headline)}</h1>${tx}</div>${kl}<img class="marke gross" src="${VORLAGE.marke_ton}"/>`;
    }
    if (t === "brief") {
      const foto = hatFoto(f) ? `<div style="height:560px;flex:none;margin-bottom:64px;display:flex">${img(f, "height:100%;width:100%")}</div>` : "";
      const gruss = f.gruss ? `<p class="hand" style="margin:36px 0 0 0;font-size:43px">${e(f.gruss)}</p>` : "";
      let kl = f.klein ? `<p class="fuss">${e(f.klein)}</p>` : "";
      const rand = hatFoto(f) ? "" : "margin:auto 0";
      if (kl && !hatFoto(f)) kl = kl.replace('class="fuss"', 'class="fuss" style="margin-top:0"');
      return `<div class="seite brief">${foto}<div style="${rand}"><h1 style="font-size:72px;margin-top:0">${e(f.headline)}</h1>` +
        `<p class="text" style="font-size:38px;font-weight:400;line-height:1.4">${e(f.text)}</p>${gruss}</div>${kl}</div>`;
    }
    return "";
  }


  /* ---------- Wochenübersicht (JS-Fassung von folie() aus wochenuebersicht/wrll_wochenuebersicht.py) ---------- */
  const WOCHE = new Set(["titel", "termine", "kurs", "event", "teilen"]);
  const STEMPEL = '<span class="ausverk">AUSVERKAUFT</span>';
  function fotoOben(f) {
    const pos = f.fokus || "50% 50%", z = f.zoom || 1, b = 1 + (f.belichtung || 0);
    const im = hatFoto(f) ? `<img class="foto" draggable="false" src="${quelle(f)}" style="object-position:${pos};transform:scale(${z});` +
      `transform-origin:${pos};filter:url(#wr-look) brightness(${b})"/>` : "";
    return `<div class="oben">${im}</div><div class="bogen"></div>`;
  }
  function woche(f) {
    const t = f.typ, mr = `<img class="marke" src="${VORLAGE.marke_rot}"/>`, mt = `<img class="marke" src="${VORLAGE.marke_ton}"/>`;
    if (t === "titel") return fotoOben(f) + `<div class="unten" style="top:930px"><h2>${e(f.headline || "Nächste Woche<br>im Werkraum")}</h2></div>` +
      `<p class="label" style="position:absolute;left:80px;top:1238px">${e(f.label)}</p>${VORLAGE.pfeil}${mr}`;
    if (t === "termine") {
      const z = (f.zeilen || []).map(r => `<tr><td class="d">${e(r.datum)}</td><td class="k">${e(r.kurs)}</td><td class="z">${r.ausverkauft ? STEMPEL : e(r.zeit)}</td></tr>`).join("");
      return `<div class="unten" style="top:84px"><p class="label">${e(f.label)}</p><h2 style="margin-top:34px">${e(f.headline || "Nächste Woche<br>im Werkraum")}</h2>` +
        `<table>${z}</table></div><p class="fuss">${e(f.fuss || "Buchung über Eventbrite (Link in Bio) oder an der Theke")}</p>${mr}`;
    }
    if (t === "kurs") return fotoOben(f) + `<div class="unten" style="top:868px"><p class="label">${e(f.label)}</p>` +
      `<h2 class="punkt" style="margin-top:22px;font-size:92px">${e(f.headline)}</h2><p class="text">${e(f.text)}</p>` +
      `${f.ausverkauft ? `<p style="margin-top:26px">${STEMPEL.replace('class="ausverk"', 'class="ausverk" style="font-size:32px"')}</p>` : ""}</div>${mr}`;
    if (t === "event") return `<div class="unten" style="top:560px">${f.label ? `<p class="label" style="margin-bottom:40px">${e(f.label)}</p>` : ""}` +
      `<h2>${e(f.headline)}</h2>${f.hand ? `<p class="hand" style="margin-top:34px">${e(f.hand)}</p>` : ""}</div>${f.text ? `<p class="klein">${e(f.text)}</p>` : ""}${mt}`;
    if (t === "teilen") return `<div style="position:absolute;top:300px;left:0;right:0;text-align:center">${VORLAGE.herz}</div>` +
      `<div style="position:absolute;left:60px;right:60px;top:600px;text-align:center"><h2 style="font-size:96px">${e(f.headline || "Wen nimmst du mit?")}</h2>` +
      `<p class="hand" style="margin-top:60px">${e(f.hand || "Teil das mit deinen Töpfer-Besties")}</p></div>` +
      `<p class="klein">${e(f.klein || "Und speichern nicht vergessen – bis bald im Werkraum!")}</p>${mt}`;
    return "";
  }

  const html = f => WOCHE.has(f.typ)
    ? `<div class="folie wo${f.typ === "event" || f.typ === "teilen" ? " rot" : ""}">${woche(f)}</div>`
    : `<div class="folie" style="background:${f.typ === "rot" || f.typ === "ende" ? "#EC6254" : "#F9F0E8"}">${inhalt(f)}</div>`;

  function einpassen(el) { // wie FIT_JS der Vorlage: zu breite Überschriften verkleinern
    for (const h of el.querySelectorAll("h1")) {
      let s = parseInt(getComputedStyle(h).fontSize);
      while (h.scrollWidth > h.clientWidth + 2 && s > 56) { s -= 4; h.style.fontSize = s + "px"; }
    }
    for (const h of el.querySelectorAll(".wo h2")) {
      let s = parseInt(getComputedStyle(h).fontSize);
      while (h.scrollWidth > h.clientWidth + 2 && s > 60) { s -= 4; h.style.fontSize = s + "px"; }
    }
    for (const k of el.querySelectorAll(".wo td.k")) {
      let s = 37; while (k.scrollWidth > k.clientWidth + 2 && s > 26) { s -= 1; k.style.fontSize = s + "px"; }
    }
  }

  /* ---------- Export als PNG (1080×1350) ---------- */
  const zuDataUrl = blob => new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(blob); });
  let schriftCss = null, folienCss = null;
  async function stile() {
    if (!folienCss) {
      let css = await (await fetch("folien.css")).text();
      for (const m of css.matchAll(/url\('(fonts\/[^']+)'\)/g)) {
        const data = await zuDataUrl(await (await fetch(m[1])).blob());
        css = css.replace(m[0], `url('${data}')`);
      }
      folienCss = css;
    }
    return folienCss;
  }

  async function alsPng(f) {
    // 1) unsichtbar in echter Größe aufbauen, damit Schrift und Einpassen stimmen
    const box = document.createElement("div");
    box.style.cssText = "position:fixed;left:-20000px;top:0;width:1080px;height:1350px";
    box.innerHTML = html(f);
    document.body.appendChild(box);
    await document.fonts.ready;
    await Promise.all([...box.querySelectorAll("img")].map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; })));
    einpassen(box);
    // 2) Bilder als data-URL einbetten (SVG darf nichts nachladen)
    for (const i of box.querySelectorAll("img")) {
      if (!i.src.startsWith("data:")) i.setAttribute("src", await zuDataUrl(await (await fetch(i.src)).blob()));
    }
    const css = await stile();
    const xhtml = new XMLSerializer().serializeToString(box.firstElementChild);
    box.remove();
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1350"><foreignObject width="1080" height="1350">` +
      `<div xmlns="http://www.w3.org/1999/xhtml"><style>${css.replace(/</g, "\\3c ")}</style>${VORLAGE.filter.replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" ')}${xhtml}</div></foreignObject></svg>`;
    const bild = new Image();
    // data:-Adresse statt Blob: Chrome sperrt sonst das Exportieren der Zeichenfläche („tainted canvas“)
    const url = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
    await new Promise((ok, fehl) => { bild.onload = ok; bild.onerror = fehl; bild.src = url; });
    const c = document.createElement("canvas"); c.width = 1080; c.height = 1350;
    c.getContext("2d").drawImage(bild, 0, 0);
    return await new Promise(r => c.toBlob(r, "image/png"));
  }

  return { html, einpassen, alsPng, hatFoto, WOCHE };
})();
