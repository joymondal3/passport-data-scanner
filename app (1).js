const $ = s => document.querySelector(s);
const LABELS = ["Name","Father's Name","Mother's Name","Spouse's Name","Permanent Address","","","","Telephone No","Surname","Given Name","Date of Birth","Sex","Passport Number","Personal No","","","Place of Birth","Date of Issue","Date of Expiry"];
const MON = "JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC".split(" ");
let src = null, orig = null, rot = 0, sel = null, stream = null;

/* ---------- build the 20 serial fields ---------- */
LABELS.forEach((l, i) => {
  const r = document.createElement("div");
  r.className = "row";
  r.innerHTML = `<span class="n">${i + 1}</span><label for="f${i}">${l || "—"}</label><input id="f${i}" autocomplete="off" spellcheck="false"><button class="mini" data-i="${i}">COPY</button>`;
  $("#fields").append(r);
});
const F = i => $("#f" + i), val = i => F(i).value.trim();
$("#fields").onclick = e => { const b = e.target.closest(".mini"); if (b) copy(val(+b.dataset.i)); };

/* ---------- toast, errors, copy, download ---------- */
function toast(t) { const el = $("#toast"); el.textContent = t || "Copied Successfully!"; el.classList.add("show"); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove("show"), 1800); }
function err(m) { const e = $("#error"); e.textContent = m; e.hidden = !m; }
async function copy(t) {
  try { await navigator.clipboard.writeText(t); }
  catch { const a = document.createElement("textarea"); a.value = t; document.body.append(a); a.select(); document.execCommand("copy"); a.remove(); }
  toast();
}
const allText = () => LABELS.map((l, i) => `${i + 1}. ${l ? l + ": " : ""}${val(i)}`).join("\n");
$("#copyAll").onclick = () => copy(allText());
$("#copyName").onclick = () => copy(val(0));
$("#copyPass").onclick = () => copy(val(13));
$("#clear").onclick = () => { LABELS.forEach((_, i) => { F(i).value = ""; F(i).classList.remove("warn"); }); $("#checks").innerHTML = ""; };
$("#dl").onclick = () => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([allText() + "\n"], { type: "text/plain" }));
  a.download = "passport-data.txt"; a.click(); URL.revokeObjectURL(a.href);
};

/* ---------- loading images ---------- */
function loadFile(f) {
  if (!f || !/^image\/(jpe?g|png)$/i.test(f.type)) return err("Unsupported file. Please upload a JPG, JPEG or PNG image.");
  const im = new Image();
  im.onload = () => { setSrc(im); URL.revokeObjectURL(im.src); };
  im.onerror = () => err("This image could not be opened. Try another file.");
  im.src = URL.createObjectURL(f);
}
function setSrc(im) {
  const w = im.videoWidth || im.naturalWidth || im.width, h = im.videoHeight || im.naturalHeight || im.height;
  const k = Math.min(1, 2400 / Math.max(w, h)), c = document.createElement("canvas");
  c.width = Math.round(w * k); c.height = Math.round(h * k);
  c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
  src = c; orig = c; rot = 0; sel = null;
  $("#br").value = 0; $("#ct").value = 0; $("#gray").checked = false;
  $("#drop").hidden = true; $("#editor").hidden = false; $("#scan").disabled = false;
  err(""); draw();
}
const drop = $("#drop");
$("#browse").onclick = () => $("#file").click();
$("#replace").onclick = () => $("#file").click();
$("#file").onchange = e => { loadFile(e.target.files[0]); e.target.value = ""; };
$("#camfile").onchange = e => { loadFile(e.target.files[0]); e.target.value = ""; };
["dragenter", "dragover"].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add("over"); }));
["dragleave", "drop"].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove("over"); }));
drop.addEventListener("drop", e => loadFile(e.dataTransfer.files[0]));
drop.onkeydown = e => { if (e.key === "Enter" || e.key === " ") $("#file").click(); };
$("#remove").onclick = () => { src = orig = null; $("#editor").hidden = true; drop.hidden = false; $("#scan").disabled = true; err(""); };

/* ---------- camera ---------- */
$("#cam").onclick = async () => {
  if (!navigator.mediaDevices?.getUserMedia) return $("#camfile").click();
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment", width: { ideal: 1920 } } });
    $("#video").srcObject = stream; $("#camModal").hidden = false;
  } catch { $("#camfile").click(); }
};
const stopCam = () => { stream?.getTracks().forEach(t => t.stop()); stream = null; $("#camModal").hidden = true; };
$("#camClose").onclick = stopCam;
$("#snap").onclick = () => { const v = $("#video"); if (v.videoWidth) setSrc(v); stopCam(); };

/* ---------- rotate, adjust, crop ---------- */
function rotated() {
  const q = rot % 180 !== 0, c = document.createElement("canvas");
  c.width = q ? src.height : src.width; c.height = q ? src.width : src.height;
  const x = c.getContext("2d"); x.translate(c.width / 2, c.height / 2); x.rotate(rot * Math.PI / 180);
  x.drawImage(src, -src.width / 2, -src.height / 2); return c;
}
function adjust(c, gray) {
  const b = +$("#br").value, k = +$("#ct").value, f = 259 * (k + 255) / (255 * (259 - k));
  const x = c.getContext("2d"), d = x.getImageData(0, 0, c.width, c.height), p = d.data;
  for (let i = 0; i < p.length; i += 4) {
    let r = p[i], g = p[i + 1], bl = p[i + 2];
    if (gray) r = g = bl = .299 * r + .587 * g + .114 * bl;
    p[i] = f * (r + b - 128) + 128; p[i + 1] = f * (g + b - 128) + 128; p[i + 2] = f * (bl + b - 128) + 128;
  }
  x.putImageData(d, 0, 0); return c;
}
function draw() {
  if (!src) return;
  const c = adjust(rotated(), $("#gray").checked), v = $("#view");
  v.width = c.width; v.height = c.height; v.getContext("2d").drawImage(c, 0, 0); showSel();
}
function showSel() {
  const b = $("#box"); if (!sel) return (b.style.display = "none");
  Object.assign(b.style, { display: "block", left: sel[0] * 100 + "%", top: sel[1] * 100 + "%", width: sel[2] * 100 + "%", height: sel[3] * 100 + "%" });
}
$("#rl").onclick = () => { rot = (rot + 270) % 360; sel = null; draw(); };
$("#rr").onclick = () => { rot = (rot + 90) % 360; sel = null; draw(); };
["br", "ct", "gray"].forEach(id => $("#" + id).oninput = draw);
$("#reset").onclick = () => { src = orig; rot = 0; sel = null; $("#br").value = 0; $("#ct").value = 0; $("#gray").checked = false; draw(); };
let st = null;
const pos = e => { const r = $("#view").getBoundingClientRect(); return [Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))]; };
$("#view").onpointerdown = e => { st = pos(e); $("#view").setPointerCapture(e.pointerId); };
$("#view").onpointermove = e => { if (!st) return; const p = pos(e); sel = [Math.min(st[0], p[0]), Math.min(st[1], p[1]), Math.abs(p[0] - st[0]), Math.abs(p[1] - st[1])]; showSel(); };
$("#view").onpointerup = () => { st = null; $("#crop").disabled = !(sel && sel[2] > .05 && sel[3] > .05); };
$("#crop").onclick = () => {
  const rc = rotated(), c = document.createElement("canvas");
  c.width = Math.round(sel[2] * rc.width); c.height = Math.round(sel[3] * rc.height);
  c.getContext("2d").drawImage(rc, sel[0] * rc.width, sel[1] * rc.height, c.width, c.height, 0, 0, c.width, c.height);
  src = c; rot = 0; sel = null; $("#crop").disabled = true; draw();
};

/* ---------- MRZ parsing ---------- */
const cd = s => { let t = 0; [...s].forEach((c, i) => { const v = c === "<" ? 0 : /\d/.test(c) ? +c : c.charCodeAt(0) - 55; t += v * [7, 3, 1][i % 3]; }); return t % 10; };
const toD = s => s.replace(/O|Q|D/g, "0").replace(/[IL]/g, "1").replace(/B/g, "8").replace(/S/g, "5").replace(/Z/g, "2").replace(/G/g, "6");
const toA = s => s.replace(/0/g, "O").replace(/1/g, "I").replace(/5/g, "S").replace(/8/g, "B");
function mrzDate(s, dob) {
  if (!/^\d{6}$/.test(s)) return "";
  const yy = +s.slice(0, 2), mm = +s.slice(2, 4), dd = +s.slice(4, 6);
  if (mm < 1 || mm > 12 || dd < 1 || dd > 31) return "";
  const cur = new Date().getFullYear() % 100, yr = dob ? (yy > cur ? 1900 + yy : 2000 + yy) : 2000 + yy;
  return `${String(dd).padStart(2, "0")} ${MON[mm - 1]} ${yr}`;
}
function parseMRZ(text) {
  const L = text.toUpperCase().split("\n").map(l => l.replace(/\s/g, "").replace(/«/g, "<")).filter(l => l.length >= 30);
  if (L.length < 2) return null;
  let i = L.findIndex((l, k) => l.includes("<<") && L[k + 1]);
  if (i < 0) i = L.length - 2;
  const l1 = L[i].padEnd(44, "<").slice(0, 44), l2 = L[i + 1].padEnd(44, "<").slice(0, 44);
  const doc = l2.slice(0, 9), dob = toD(l2.slice(13, 19)), exp = toD(l2.slice(21, 27)), per = l2.slice(28, 42);
  const [s, ...g] = l1.slice(5).split(/<<+/);
  const nm = x => toA(x.replace(/</g, " ")).replace(/\s+/g, " ").replace(/\s+[KCL]{3,}$/, "").trim();
  const perBlank = /^<*$/.test(per);
  return {
    doc: doc.replace(/</g, ""), dob: mrzDate(dob, true), exp: mrzDate(exp, false),
    sex: "MFX".includes(l2[20]) && l2[20] !== "<" ? l2[20] : "", per: per.replace(/</g, ""),
    surname: nm(s), given: nm(g.join(" ")),
    ok: { doc: cd(doc) === +toD(l2[9]), dob: cd(dob) === +toD(l2[19]), exp: cd(exp) === +toD(l2[27]), per: perBlank ? null : cd(per) === +toD(l2[42]) }
  };
}

/* ---------- visual-zone extraction ---------- */
const STOP = /NAME|ADDRESS|DATE|PLACE|SEX|NATIONALITY|PASSPORT|PERSONAL|TELEPHONE|SIGNATURE|AUTHORITY|SURNAME|GIVEN|FATHER|MOTHER|SPOUSE|HOLDER|TYPE|CODE|<</;
const DR = /(\d{1,2})\s*(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)\s*(\d{4})/g;
const clean = s => s.replace(/[^A-Z0-9 ,.'\/-]/g, " ").replace(/\s+/g, " ").trim();
const pick = (vis, mrz) => !mrz ? vis : (vis && vis.replace(/[^A-Z]/g, "") === mrz.replace(/[^A-Z]/g, "") ? vis : mrz);
function extract(text, m) {
  const U = text.toUpperCase().split("\n").map(s => s.trim()).filter(Boolean);
  const ok = s => /[A-Z]{2}/.test(s) && !STOP.test(s);
  const after = (re, n = 2) => {
    for (let i = 0; i < U.length; i++) {
      const mm = U[i].match(re); if (!mm) continue;
      const r = clean(U[i].slice(mm.index + mm[0].length)).replace(/^[\/\s.:-]+/, "");
      if (ok(r)) return r;
      for (let j = i + 1; j <= i + n && j < U.length; j++) { const s = clean(U[j]); if (ok(s)) return s; }
      return "";
    }
    return "";
  };
  const dates = s => [...s.matchAll(DR)].map(d => `${d[1].padStart(2, "0")} ${d[2]} ${d[3]}`);
  const dateAt = (re, idx) => {
    const i = U.findIndex(l => re.test(l)); if (i < 0) return "";
    const d = dates(U.slice(i, i + 3).join(" ")); return d[idx] || d[0] || "";
  };
  const both = U.some(l => /ISSUE/.test(l) && /EXPIR/.test(l));
  let issue = dateAt(/ISSUE/, 0), expV = dateAt(/EXPIR/, both ? 1 : 0), dobV = dateAt(/BIRTH/, 0);
  const dobF = m?.ok.dob && m.dob ? m.dob : dobV || m?.dob || "";
  const expF = m?.ok.exp && m.exp ? m.exp : expV || m?.exp || "";
  if (!issue) { const rest = [...new Set(dates(U.join(" ")))].filter(d => d !== dobF && d !== expF && d !== dobV && d !== expV); if (rest.length === 1) issue = rest[0]; }
  const tx = U.join(" ");
  const docV = (tx.match(/\b[A-Z]{1,2}\d{7,8}\b/) || [""])[0];
  const docF = m?.ok.doc && m.doc ? m.doc : docV || m?.doc || "";
  const surname = pick(after(/SURNAME/), m?.surname), given = pick(after(/GIVEN\s*NAMES?/), m?.given);
  let sex = m?.sex || (after(/\bSEX\b/, 1).match(/\b([MF])\b/) || ["", ""])[1];
  let per = ""; { const i = U.findIndex(l => /PERSONAL\s*N[O0]/.test(l)); if (i >= 0) per = (U.slice(i, i + 2).join(" ").replace(/\s/g, "").match(/\d{8,17}/) || [""])[0]; }
  if (!per && m && /^\d{6,}$/.test(m.per)) per = m.per;
  let tel = ""; { const i = U.findIndex(l => /TELEPH?ONE|PHONE/.test(l)); if (i >= 0) tel = (U.slice(i, i + 2).join(" ").match(/\+?\d[\d\s-]{6,}/) || [""])[0].trim(); }
  let addr = []; {
    const i = U.findIndex(l => /PERMANENT\s*ADDR/.test(l));
    if (i >= 0) {
      const first = clean(U[i].replace(/.*PERMANENT\s*ADDRESS/, "")).replace(/^[\/\s.:-]+/, "");
      if (/[A-Z]{2}/.test(first)) addr.push(first);
      for (let j = i + 1; j < U.length && j < i + 7 && addr.length < 4; j++) {
        if (/TELEPH|PHONE|DATE OF|PLACE OF|SIGNATURE|AUTHORITY|ISSUING|HOLDER|<</.test(U[j])) break;
        const s = clean(U[j]); if (/[A-Z]{2}/.test(s)) addr.push(s);
      }
    }
  }
  const spouse = after(/SPOUSE\W{0,2}S?\s*NAME|HUSBAND|WIFE/) || "X";
  const out = Array(20).fill("");
  Object.assign(out, {
    0: [given, surname].filter(Boolean).join(" "),
    1: after(/FATHER\W{0,2}S?\s*NAME/), 2: after(/MOTHER\W{0,2}S?\s*NAME/), 3: spouse,
    4: addr[0] || "", 5: addr[1] || "", 6: addr[2] || "", 7: addr[3] || "",
    8: tel, 9: surname, 10: given, 11: dobF, 12: sex || "", 13: docF, 14: per,
    17: after(/PLACE\s*OF\s*BIRTH/), 18: issue, 19: expF
  });
  return out;
}

/* ---------- scanning ---------- */
const scaleTo = (c, w) => { const k = w / c.width, o = document.createElement("canvas"); o.width = w; o.height = Math.round(c.height * k); o.getContext("2d").drawImage(c, 0, 0, o.width, o.height); return o; };
const bottom = (c, from) => { const o = document.createElement("canvas"), y = Math.round(c.height * from); o.width = c.width; o.height = c.height - y; o.getContext("2d").drawImage(c, 0, y, c.width, o.height, 0, 0, c.width, o.height); return o; };
const busy = b => { $("#loader").hidden = !b; $("#scan").disabled = b; };

$("#scan").onclick = async () => {
  if (!src) return;
  err(""); busy(true); $("#msg").textContent = "Preparing image…";
  let w;
  try {
    const base = adjust(rotated(), true), full = scaleTo(base, 2000), mrzC = scaleTo(bottom(base, .62), 1800);
    w = await Tesseract.createWorker("eng", 1, { logger: m => { if (m.status) $("#msg").textContent = `${m.status[0].toUpperCase() + m.status.slice(1)} ${Math.round((m.progress || 0) * 100)}%`; } });
    const t1 = (await w.recognize(full)).data.text;
    await w.setParameters({ tessedit_char_whitelist: "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789<", tessedit_pageseg_mode: "6" });
    const t2 = (await w.recognize(mrzC)).data.text;
    await w.terminate(); w = null;
    const m = parseMRZ(t2) || parseMRZ(t1), res = extract(t1, m);
    res.forEach((v, i) => { F(i).value = v; F(i).classList.remove("warn"); });
    const chips = $("#checks"); chips.innerHTML = "";
    const chip = (t, good) => { const s = document.createElement("span"); s.className = "chip" + (good ? "" : " bad"); s.textContent = t; chips.append(s); };
    if (m) {
      [["Passport Number", m.ok.doc, 13], ["Date of Birth", m.ok.dob, 11], ["Date of Expiry", m.ok.exp, 19], ["Personal No", m.ok.per, 14]].forEach(([n, g, i]) => {
        if (g === null) return;
        chip(g ? `${n}: MRZ check passed` : `${n}: MRZ check failed, please verify`, g);
        if (!g) F(i).classList.add("warn");
      });
    } else chip("MRZ not detected: please verify every field manually", false);
    const found = res.filter((v, i) => v && i !== 3).length;
    if (!m && found < 3) err("The passport could not be read. Use a sharper, well-lit, flat photo, crop to the data page, rotate it upright and try again.");
    else if (found < 6) err("Only part of the passport was readable. Check the highlighted fields or try a clearer image.");
  } catch (e) {
    err("Scanning failed. The OCR engine needs an internet connection the first time to download its language data. " + (e.message || ""));
  } finally { if (w) try { await w.terminate(); } catch {} busy(false); }
};
