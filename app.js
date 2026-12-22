{
const U = window.UNITS;
const API = String(window.MT9_API || "").trim();
const ONLINE = /^https:\/\/script\.google(usercontent)?\.com\//.test(API);
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const app = $("#app");
const LS = {
  get(k, d = null) { try { const v = JSON.parse(localStorage.getItem("mt9." + k)); return v ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem("mt9." + k, JSON.stringify(v)); } catch {} },
  del(k) { try { localStorage.removeItem("mt9." + k); } catch {} },
};
const norm = (s) => String(s ?? "").replace(/\s+/g, " ").trim();
const lkey = (s, c, n) => "L" + [s, c, n].map((x) => norm(x).toLowerCase()).join("|");
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const today = () => { const d = new Date(); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); };

// Монгол гарын байрлалаар бичсэн тэмдэгтийг латин үсэг/тоо руу хөрвүүлнэ (ж: "№-\"₮" → "1234")
const MNK = { "№": "1", "-": "2", '"': "3", "₮": "4", ":": "5", ".": "6", "_": "7", ",": "8", "%": "9", "?": "0", ф: "q", ц: "w", у: "e", ж: "r", э: "t", н: "y", г: "u", ш: "i", ү: "o", з: "p", й: "a", ы: "s", б: "d", ө: "f", а: "g", х: "h", р: "j", о: "k", л: "l", д: ";", п: "'", я: "z", ч: "x", ё: "c", с: "v", м: "b", и: "n", т: "m", ь: ",", в: ".", ю: "/", е: "-", щ: "=" };
const mnKey = (v) => [...String(v)].map((ch) => { const l = ch.toLowerCase(), m = MNK[l]; return m == null ? ch : ch !== l ? m.toUpperCase() : m; }).join("");
const pinDigits = (v) => [...String(v)].map((ch) => (/\d/.test(ch) ? ch : /[№\-"₮:._,%?]/.test(ch) ? MNK[ch] : "")).join("").slice(0, 4);
let me = LS.get("me");          // {key, pin, school, cls, name}
let rec = me ? LS.get("rec." + me.key, null) : null; // {u:{}, final:null, days:[], upd}
let cfgSchools = (Array.isArray(window.MT9_SCHOOLS) ? window.MT9_SCHOOLS : []);
let st = { unit: 0, tab: "t0" };

// ---------- сервер ----------
async function post(b) {
  const r = await fetch(API, { method: "POST", body: JSON.stringify(b), redirect: "follow" });
  return r.json();
}
const ERR = { pin: "Нууц тоо буруу байна. Мартсан бол багшаасаа асуугаарай.", archived: "Таныг энэ ангиас хассан байна. Багшдаа хандана уу.", fields: "Бүх талбарыг бөглөнө үү.", pinfmt: "Нууц тоо 4 оронтой тоо байна.", tpin: "Багшийн нууц код буруу.", nouser: "Бүртгэл олдсонгүй. Дахин нэвтэрнэ үү." };
let pushT = null, syncState = "";
function persist() {
  if (!me || !rec) return;
  rec.upd = Date.now();
  const d = today(); rec.days = rec.days || []; if (!rec.days.includes(d)) rec.days = [...rec.days, d].slice(-90);
  LS.set("rec." + me.key, rec);
  if (!ONLINE) { const pins = LS.get("pins", {}); pins[me.key] = { school: me.school, cls: me.cls, name: me.name, pin: me.pin }; LS.set("pins", pins); return; }
  clearTimeout(pushT); paintSync("wait");
  pushT = setTimeout(push, 700);
}
async function push() {
  try {
    const r = await post({ action: "save", key: me.key, pin: me.pin, data: rec, pct: overall(rec).pct });
    if (r.ok) paintSync("ok");
    else { paintSync("fail"); if (r.error === "pin" || r.error === "archived" || r.error === "nouser") { toast(ERR[r.error]); logout(); } }
  } catch { paintSync("fail"); }
}
setInterval(() => { if (syncState === "fail") push(); }, 30000);
function paintSync(s) { syncState = s; const d = $("#sync"); if (d) { d.className = "sync " + s; d.title = { ok: "Багшид илгээгдсэн", wait: "Илгээж байна…", fail: "Илгээж чадсангүй – дахин оролдоно", "": "Зөвхөн энэ төхөөрөмжид" }[s]; } }

// ---------- туслах ----------
function toast(m) { const t = $("#toast"); t.textContent = m; t.classList.add("on"); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove("on"), 2800); }
function dialog(html, btns) {
  return new Promise((res) => {
    $("#mbody").innerHTML = html + `<div class="mbtns">${btns.map((b, i) => `<button class="btn ${b.cls || ""}" data-i="${i}">${esc(b.label)}</button>`).join("")}</div>`;
    const m = $("#modal"); m.hidden = false;
    $("#mbody .mbtns").onclick = (e) => { const b = e.target.closest("button"); if (!b) return; const inp = $("#mbody input"); m.hidden = true; res({ i: +b.dataset.i, value: inp ? inp.value : null }); };
    setTimeout(() => ($("#mbody input") || $("#mbody .mbtns button:last-child")).focus(), 30);
  });
}
async function copy(text, msg = "Хуулагдлаа") {
  try { await navigator.clipboard.writeText(text); toast(msg); }
  catch { await dialog(`<h3>Хуулж аваарай</h3><textarea style="height:160px" readonly>${esc(text)}</textarea>`, [{ label: "Хаах" }]); }
}

// ---------- ахиц ----------
function unitProg(r, id) {
  const x = ((r || {}).u || {})[id] || {};
  const n = U.find((u) => u.id === id).lessons.length;
  const ls = (x.lessons || []).length;
  const l2 = x.l2 && x.l2.best != null ? x.l2.best : null, l3 = x.l3 && x.l3.best != null ? x.l3.best : null;
  const pct = Math.round((ls / n) * 20 + (x.best != null ? x.best * 0.3 : 0) + (x.lab ? 10 : 0) + (l2 != null ? l2 * 0.15 : 0) + (l3 != null ? l3 * 0.25 : 0));
  const lv = [x.best != null, l2 != null, l3 != null];
  return { ls, n, lab: !!x.lab, best: x.best ?? null, l2, l3, lv, levels: lv.filter(Boolean).length, attempts: x.attempts || 0, pct, done: ls >= n && !!x.lab && lv.every(Boolean) };
}
function overall(r) {
  const all = U.map((u) => unitProg(r, u.id));
  const q = all.filter((x) => x.best != null);
  const fin = (r && r.final) || null;
  const o = {
    all, pct: Math.round(all.reduce((s, x) => s + x.pct, 0) / U.length),
    lessons: all.reduce((s, x) => s + x.ls, 0), lessonsTotal: all.reduce((s, x) => s + x.n, 0),
    labs: all.filter((x) => x.lab).length, quizzes: q.length,
    avg: q.length ? Math.round(q.reduce((s, x) => s + x.best, 0) / q.length) : null,
    done: all.filter((x) => x.done).length, final: fin ? fin.best : null, days: (r && r.days || []).length,
  };
  o.levels = all.reduce((s, x) => s + x.levels, 0);
  o.xp = o.lessons * 10 + o.labs * 25 + all.reduce((s, x) => s + Math.round(((x.best || 0) + (x.l2 || 0) + (x.l3 || 0)) / 2), 0) + Math.round((o.final || 0) / 2) + o.days * 5;
  return o;
}
const RANKS = [[0, "Шинэхэн"], [100, "Суралцагч"], [250, "Судлаач"], [450, "Мэргэжилтэн"], [650, "Мастер"], [850, "МТ баатар"]];
const rankOf = (xp) => { let i = 0; RANKS.forEach((r, k) => { if (xp >= r[0]) i = k; }); return { name: RANKS[i][1], next: RANKS[i + 1] || null, base: RANKS[i][0] }; };
const LEVELS = [[90, "A", "Маш сайн"], [80, "B", "Сайн"], [70, "C", "Дунд"], [60, "D", "Хангалттай"], [0, "F", "Дэмжлэг хэрэгтэй"]];
const levelOf = (s) => LEVELS.find((l) => s >= l[0]);
function ring(pct, size = 120, col = "#38bdf8") {
  const r = size / 2 - 10, c = 2 * Math.PI * r;
  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" stroke="rgba(148,163,184,.18)" stroke-width="12" fill="none"/><circle cx="${size / 2}" cy="${size / 2}" r="${r}" stroke="${col}" stroke-width="12" fill="none" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - pct / 100)}" transform="rotate(-90 ${size / 2} ${size / 2})" style="filter:drop-shadow(0 0 6px ${col})"/><text x="50%" y="53%" text-anchor="middle" dominant-baseline="middle" font-size="${size / 4.4}" font-weight="800" fill="#e0f2fe" font-family="Exo 2,Nunito,sans-serif">${pct}%</text></svg>`;
}
const mini = (pct, col) => { const c = 2 * Math.PI * 18; return `<div class="mini"><svg viewBox="0 0 46 46"><circle cx="23" cy="23" r="18" stroke="rgba(148,163,184,.18)" stroke-width="5" fill="none"/><circle cx="23" cy="23" r="18" stroke="${col}" stroke-width="5" fill="none" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - pct / 100)}"/></svg><b>${pct}%</b></div>`; };

// ---------- дүрс тэмдэг (неон шугаман) ----------
const IC = {
  1: '<circle cx="12" cy="12" r="9"/><path d="M12 7v1M12 11v6"/>',
  2: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/><circle cx="7" cy="10" r="1"/><circle cx="12" cy="10" r="1"/><circle cx="17" cy="10" r="1"/><path d="M7 10h10"/>',
  3: '<rect x="8" y="2" width="8" height="4" rx="2"/><path d="M12 6v3M12 9l5 4-5 4-5-4z"/><path d="M7 13H4v6M17 13h3v6"/><rect x="2" y="19" width="5" height="3" rx="1"/><rect x="17" y="19" width="5" height="3" rx="1"/>',
  4: '<path d="M6 2h9l5 5v15H6z"/><path d="M15 2v5h5M9 11h8M9 15h8M9 19h5"/>',
  5: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M3 17l5-5 4 4 3-3 6 6"/>',
  6: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/>',
  7: '<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18M5 7h14M5 17h14"/>',
};
const icon = (id) => `<div class="ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${IC[id]}</svg></div>`;
const heroArt = `<svg viewBox="0 0 460 380" aria-hidden="true"><defs><radialGradient id="gl" cx="40%" cy="35%"><stop offset="0" stop-color="#7dd3fc"/><stop offset=".55" stop-color="#2563eb"/><stop offset="1" stop-color="#1e1b4b"/></radialGradient><linearGradient id="sc" x1="0" x2="1"><stop offset="0" stop-color="#0ea5e9"/><stop offset="1" stop-color="#6366f1"/></linearGradient></defs>
<g stroke="#38bdf8" stroke-opacity=".35" fill="none"><path d="M40 300h80l20-20h60M420 90h-60l-20 20h-50M60 70h50l15 15"/><circle cx="40" cy="300" r="4" fill="#38bdf8"/><circle cx="420" cy="90" r="4" fill="#38bdf8"/></g>
<rect x="90" y="70" width="280" height="180" rx="16" fill="#071533" stroke="url(#sc)" stroke-width="3"/><rect x="104" y="84" width="252" height="152" rx="8" fill="#030a1c"/>
<rect x="118" y="98" width="110" height="10" rx="5" fill="#38bdf8"/><rect x="118" y="116" width="70" height="7" rx="3.5" fill="#1e3a8a"/>
<g font-family="JetBrains Mono,monospace" font-size="13" font-weight="700"><text x="118" y="150" fill="#7dd3fc">=SUM(B2:B6)</text><text x="118" y="172" fill="#a78bfa">if x &lt; y:</text><text x="132" y="192" fill="#34d399">print(x, y)</text><text x="118" y="214" fill="#fbbf24">10010001.00001010</text></g>
<circle cx="310" cy="170" r="42" fill="url(#gl)" opacity=".95"/><g stroke="#bae6fd" stroke-opacity=".7" fill="none" stroke-width="1.5"><ellipse cx="310" cy="170" rx="17" ry="42"/><path d="M268 170h84M274 150h72M274 190h72"/></g>
<path d="M60 262h340l-26 28H86z" fill="#0b1f4a" stroke="#38bdf8" stroke-opacity=".5"/>
<g transform="translate(380 40)"><circle r="34" fill="#0b1733" stroke="#38bdf8" stroke-width="2"/><text y="8" font-size="22" font-weight="800" fill="#7dd3fc" text-anchor="middle" font-family="Exo 2,sans-serif">IX</text></g>
<g transform="translate(20 150)"><rect width="64" height="64" rx="16" fill="#0b1733" stroke="#34d399" stroke-width="2"/><path d="M18 33l9 9 19-20" stroke="#34d399" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>
<g transform="translate(330 300)"><rect width="110" height="48" rx="12" fill="#0b1733" stroke="#a78bfa" stroke-width="2"/><rect x="14" y="20" width="82" height="8" rx="4" fill="#1e293b"/><rect x="14" y="20" width="60" height="8" rx="4" fill="#a78bfa"/></g>
<g transform="translate(150 300)" font-family="Exo 2,sans-serif"><rect width="130" height="48" rx="12" fill="#0b1733" stroke="#fbbf24" stroke-width="2"/><text x="65" y="31" font-size="18" font-weight="800" fill="#fde68a" text-anchor="middle">★ 450 XP</text></g></svg>`;


// ---------- нэгжийн чимэглэл (SVG) ----------
function unitArt(u) {
  const c = u.color, g = `g${u.id}`;
  const S = {
    virus: `<g transform="translate(560 18)"><circle cx="70" cy="62" r="40" fill="url(#${g}b)" opacity=".9"/>${[0, 45, 90, 135, 180, 225, 270, 315].map((d) => `<g transform="rotate(${d} 70 62)"><line x1="70" y1="22" x2="70" y2="8" stroke="${c}" stroke-width="4" stroke-linecap="round"/><circle cx="70" cy="6" r="5" fill="${c}"/></g>`).join("")}<circle cx="58" cy="52" r="8" fill="#fff" opacity=".35"/><g transform="translate(150 30)"><rect width="150" height="96" rx="14" fill="#0b1733" stroke="${c}" stroke-width="2"/><polyline points="14,80 40,74 66,62 92,42 118,14 136,8" fill="none" stroke="${c}" stroke-width="4" stroke-linejoin="round"/><text x="12" y="26" font-size="13" font-weight="800" fill="#e0f2fe" font-family="JetBrains Mono,monospace">Vₙ=V₀(1+d)ⁿ</text></g><g transform="translate(330 22)"><path d="M40 0 L80 16 V50 C80 78 60 96 40 104 C20 96 0 78 0 50 V16Z" fill="#0b1733" stroke="#34d399" stroke-width="3"/><path d="M22 52 l13 13 24-26" stroke="#34d399" stroke-width="6" fill="none" stroke-linecap="round"/></g></g>`,
    ip: `<g transform="translate(560 14)">${[[40, 30], [40, 110], [190, 70], [340, 30], [340, 110]].map(([x, y], i) => `<g><line x1="${x}" y1="${y}" x2="190" y2="70" stroke="${c}" stroke-width="3" stroke-dasharray="6 6" opacity=".7"/></g>`).join("")}${[[40, 30], [40, 110], [340, 30], [340, 110]].map(([x, y]) => `<g transform="translate(${x - 26} ${y - 18})"><rect width="52" height="34" rx="6" fill="#0b1733" stroke="${c}" stroke-width="2.5"/><rect x="18" y="36" width="16" height="4" rx="2" fill="${c}"/></g>`).join("")}<g transform="translate(150 46)"><rect width="80" height="48" rx="10" fill="url(#${g}b)"/>${[0, 1, 2, 3, 4].map((k) => `<circle cx="${14 + k * 13}" cy="34" r="3.5" fill="#e0f2fe"/>`).join("")}<text x="40" y="22" text-anchor="middle" font-size="12" font-weight="900" fill="#03101f" font-family="Exo 2,sans-serif">SWITCH</text></g></g>`,
    robot: `<g transform="translate(570 14)"><rect x="0" y="0" width="120" height="132" rx="12" fill="#0b1733" stroke="${c}" stroke-width="2"/><rect x="38" y="12" width="44" height="18" rx="9" fill="none" stroke="${c}" stroke-width="2.5"/><path d="M60 30 v12" stroke="${c}" stroke-width="2.5"/><rect x="30" y="42" width="60" height="22" fill="none" stroke="${c}" stroke-width="2.5"/><path d="M60 64 v10" stroke="${c}" stroke-width="2.5"/><path d="M60 74 l26 16 -26 16 -26 -16z" fill="none" stroke="#fbbf24" stroke-width="2.5"/><path d="M60 106 v10" stroke="${c}" stroke-width="2.5"/><rect x="38" y="116" width="44" height="10" rx="5" fill="${c}"/><g transform="translate(160 10)">${[...Array(16)].map((_, k) => `<rect x="${(k % 4) * 32}" y="${Math.floor(k / 4) * 32}" width="28" height="28" rx="6" fill="${[5, 6, 10].includes(k) ? "#1e293b" : "#0b1733"}" stroke="${c}" stroke-opacity=".4"/>`).join("")}<path d="M14 110 V78 H46 V14 H110" fill="none" stroke="${c}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="8 6"/><text x="98" y="22" font-size="20">⭐</text><text x="2" y="122" font-size="22">🐢</text></g></g>`,
    ribbon: `<g transform="translate(570 10)"><rect width="200" height="140" rx="10" fill="#e2e8f0"/><rect width="200" height="26" rx="10" fill="url(#${g}b)"/><rect x="0" y="16" width="200" height="10" fill="url(#${g}b)"/><rect x="18" y="38" width="110" height="12" rx="4" fill="#334155"/>${[60, 74, 88, 102, 116].map((y, k) => `<rect x="18" y="${y}" width="${[164, 150, 160, 120, 140][k]}" height="6" rx="3" fill="#94a3b8"/>`).join("")}<rect x="150" y="34" width="34" height="20" rx="4" fill="${c}" opacity=".5"/><g transform="translate(220 10)"><rect width="150" height="120" rx="12" fill="#0b1733" stroke="${c}" stroke-width="2"/><text x="16" y="30" font-size="13" font-weight="800" fill="#bae6fd" font-family="Exo 2,sans-serif">Гарчиг</text>${[48, 68, 88].map((y, k) => `<text x="${16 + k * 8}" y="${y}" font-size="11" fill="#94a3b8" font-family="Nunito,sans-serif">${["1. Бүлэг", "1.1 Дэд", "1.2 Дэд"][k]} ........ ${k + 3}</text>`).join("")}<text x="16" y="110" font-size="18" fill="${c}" font-family="serif">∑ ± α ≤</text></g></g>`,
    bits: `<g transform="translate(570 10)">${[...Array(48)].map((_, k) => `<rect x="${(k % 8) * 18}" y="${Math.floor(k / 8) * 18}" width="16" height="16" rx="3" fill="hsl(${(k * 37) % 360},80%,${45 + (k % 3) * 8}%)" opacity="${0.35 + ((k * 7) % 10) / 15}"/>`).join("")}<g transform="translate(170 0)"><rect width="200" height="140" rx="14" fill="#0b1733" stroke="${c}" stroke-width="2"/><circle cx="150" cy="40" r="18" fill="#fbbf24"/><path d="M0 120 L60 60 L100 96 L140 70 L200 120 V126 Q200 140 186 140 H14 Q0 140 0 126Z" fill="url(#${g}b)"/><rect x="20" y="16" width="70" height="10" rx="5" fill="${c}" opacity=".6"/></g></g>`,
    sheet: `<g transform="translate(560 10)"><rect width="220" height="140" rx="10" fill="#0b1733" stroke="${c}" stroke-width="2"/>${[0, 1, 2, 3, 4, 5].map((r) => [0, 1, 2, 3].map((k) => `<rect x="${10 + k * 52}" y="${10 + r * 21}" width="50" height="19" fill="${r === 0 ? c : "#111f3f"}" opacity="${r === 0 ? 0.55 : 1}"/>`).join("")).join("")}<text x="16" y="66" font-size="11" fill="#bae6fd" font-family="JetBrains Mono,monospace">=SUM(B2:B6)</text><g transform="translate(240 16)"><rect width="130" height="120" rx="12" fill="#0b1733" stroke="${c}" stroke-width="2"/>${[50, 80, 36, 96].map((h, k) => `<rect x="${16 + k * 28}" y="${106 - h}" width="20" height="${h}" rx="4" fill="url(#${g}b)"/>`).join("")}<polyline points="26,70 54,40 82,78 110,24" fill="none" stroke="#fbbf24" stroke-width="3"/></g></g>`,
    search: `<g transform="translate(560 12)"><circle cx="70" cy="68" r="60" fill="none" stroke="${c}" stroke-width="2" opacity=".6"/><ellipse cx="70" cy="68" rx="26" ry="60" fill="none" stroke="${c}" stroke-width="2" opacity=".6"/><path d="M10 68 H130 M20 38 H120 M20 98 H120" stroke="${c}" stroke-width="2" opacity=".6"/><g transform="translate(160 18)"><rect width="210" height="40" rx="20" fill="#0b1733" stroke="${c}" stroke-width="2"/><text x="20" y="26" font-size="14" fill="#bae6fd" font-family="JetBrains Mono,monospace">“Туул гол”</text><circle cx="184" cy="20" r="9" fill="none" stroke="${c}" stroke-width="3"/><path d="M191 27 l7 7" stroke="${c}" stroke-width="3" stroke-linecap="round"/>${[56, 84, 112].map((y) => `<g><rect x="0" y="${y}" width="${y === 56 ? 190 : 160}" height="20" rx="6" fill="#111f3f"/><rect x="10" y="${y + 7}" width="${y === 56 ? 90 : 70}" height="6" rx="3" fill="${c}"/></g>`).join("")}</g><g transform="translate(108 86)"><rect width="30" height="52" rx="7" fill="#0b1733" stroke="#fbbf24" stroke-width="2.5"/><circle cx="15" cy="44" r="3" fill="#fbbf24"/></g></g>`,
  };
  return `<svg viewBox="0 0 960 160" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${esc(u.title)}"><defs><linearGradient id="${g}a" x1="0" x2="1"><stop offset="0" stop-color="${c}" stop-opacity=".28"/><stop offset=".55" stop-color="#0b1733" stop-opacity=".2"/><stop offset="1" stop-color="${c}" stop-opacity=".12"/></linearGradient><linearGradient id="${g}b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c}"/><stop offset="1" stop-color="#818cf8"/></linearGradient><pattern id="${g}p" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M24 0H0V24" fill="none" stroke="${c}" stroke-opacity=".12"/></pattern></defs><rect width="960" height="160" fill="url(#${g}a)"/><rect width="960" height="160" fill="url(#${g}p)"/><text x="36" y="104" font-size="88" font-weight="900" fill="${c}" opacity=".22" font-family="Exo 2,sans-serif">${u.code}</text><text x="40" y="132" font-size="15" font-weight="800" fill="#e0f2fe" opacity=".75" font-family="Nunito,sans-serif">${u.lessons.length} хичээл · 3 түвшин · лаборатори</text>${S[u.lab.type] || ""}</svg>`;
}
// ---------- навигаци ----------
function nav() {
  const r = location.hash || "#/";
  const on = (p) => (p === "#/" ? r === "#/" || r === "" : r.startsWith(p)) ? "on" : "";
  $("#nav").innerHTML = `<a href="#/" class="${on("#/")}">Нүүр</a><a href="#/me" class="${on("#/me")}">Миний ахиц</a><a href="#/quiz" class="${on("#/quiz")}">Сорил</a><a href="#/teacher" class="${on("#/teacher")}">Багш</a>`;
  const w = $("#whoBox");
  if (me) {
    const o = overall(rec);
    w.innerHTML = `<div class="who"><span class="av">${esc(me.name.trim().slice(0, 1).toUpperCase())}</span><span class="nm">${esc(me.name)} · ${esc(me.cls)}</span><span title="XP">⭐ ${o.xp}</span><i id="sync" class="sync"></i><button class="btn ghost sm" id="out">Гарах</button></div>`;
    $("#out").onclick = logout; paintSync(ONLINE ? syncState || "ok" : "");
  } else w.innerHTML = "";
}
function logout() { LS.del("me"); me = null; rec = null; location.hash = "#/"; render(); }

function render() {
  const r = (location.hash || "#/").slice(1);
  nav(); window.scrollTo(0, 0);
  if (r.startsWith("/teacher")) return renderTeacher();
  if (!me) return renderLogin();
  let m = r.match(/^\/unit\/(\d)/);
  if (m && U.find((u) => u.id === +m[1])) return renderUnit(+m[1]);
  if (r.startsWith("/me")) return renderMe();
  if (r.startsWith("/quiz")) return renderFinal();
  return renderHome();
}

// ---------- нэвтрэх ----------
function renderLogin() {
  const q = new URLSearchParams(location.search);
  const pre = { s: q.get("s") || LS.get("lastS", ""), c: q.get("c") || LS.get("lastC", "") };
  const schools = cfgSchools;
  const sField = schools.length ? `<select id="ls"><option value="">— Сургуулиа сонго —</option>${schools.map((s) => `<option ${s.name === pre.s ? "selected" : ""}>${esc(s.name)}</option>`).join("")}</select>`
    : `<input id="ls" placeholder="ж: 8-р сургууль" value="${esc(pre.s)}" maxlength="60">`;
  app.innerHTML = `<div class="wrap">
  <section class="hero">
    <div>
      <span class="pill"><i></i>МЭДЭЭЛЛИЙН ТЕХНОЛОГИ · 9-Р АНГИ</span>
      <h1 style="margin-top:14px"><span class="glow">Мэдээллийн технологи IX</span><br>цахим хичээл</h1>
      <p class="lead">Сурах бичгийн 7 сэдвээр онол судалж, интерактив лабораторид туршиж, сорилоор өөрийгөө шалга. Оноо цуглуулж, цол ахиулж, ахицаа хянаарай!</p>
      <div class="card login">
        <h3 style="margin:0">Нэвтрэх</h3>
        <div class="two"><label>Сургууль ${sField}</label><label>Анги бүлэг <span id="lcw"></span></label></div>
        <label>Овог нэр <input id="ln" placeholder="ж: Б.Болд" maxlength="60" autocomplete="name"></label>
        <label class="pinrow">Нууц тоо (4 оронтой) <input id="lp" inputmode="numeric" maxlength="4" placeholder="••••" autocomplete="off"></label>
        <div class="hint">Анх удаа бол нууц тоогоо өөрөө зохиогоод санаарай. Дараа дахин орохдоо сургууль, анги, нэр, нууц тоогоо яг ижлээр бичвэл ахиц чинь хадгалагдсан байна.${ONLINE ? "" : " <b>(Сервер тохируулаагүй: ахиц зөвхөн энэ төхөөрөмжид хадгалагдана.)</b>"}</div>
        <div class="err" id="le"></div>
        <div><button class="btn" id="lgo">Эхлэх 🚀</button></div>
      </div>
    </div>
    <div class="art">${heroArt}</div>
  </section>
  <h2 style="margin-top:20px">Нэгжүүд</h2>
  <div class="units">${U.map((u) => `<div class="ucard" style="--c:${u.color}"><div class="top">${icon(u.id)}</div><div class="n">${u.code} · Сурах бичиг ${u.pages}</div><h3>${esc(u.title)}</h3><div class="sm mut">${u.lessons.length} хичээл · лаборатори · ${u.quiz.length} асуулт</div></div>`).join("")}</div></div>`;
  const drawC = () => {
    const s = schools.find((x) => x.name === $("#ls").value);
    $("#lcw").innerHTML = s && s.classes && s.classes.length ? `<select id="lc"><option value="">— Сонго —</option>${s.classes.map((c) => `<option ${c === pre.c ? "selected" : ""}>${esc(c)}</option>`).join("")}</select>`
      : `<input id="lc" placeholder="ж: 9а" value="${esc(pre.c)}" maxlength="20">`;
  };
  drawC(); if (schools.length) $("#ls").addEventListener("change", drawC);
  $("#lp").addEventListener("input", (e) => (e.target.value = pinDigits(e.target.value)));
  const go = async () => {
    const d = { school: norm($("#ls").value), cls: norm($("#lc").value).toLowerCase(), name: norm($("#ln").value), pin: $("#lp").value.trim() };
    const E = $("#le");
    if (!d.school || !d.cls || !d.name) return (E.textContent = ERR.fields);
    if (d.name.length < 3) return (E.textContent = "Овог нэрээ бүтэн бичнэ үү.");
    if (!/^\d{4}$/.test(d.pin)) return (E.textContent = ERR.pinfmt);
    $("#lgo").disabled = true; E.textContent = "";
    try {
      let key, data, created = false;
      if (ONLINE) {
        const r = await post({ action: "login", ...d });
        if (r.error) throw new Error(ERR[r.error] || "Алдаа гарлаа: " + r.error);
        key = r.key; data = r.data; created = !!r.created; if (r.name) d.name = r.name; if (r.school) d.school = r.school;
      } else {
        key = lkey(d.school, d.cls, d.name);
        const pins = LS.get("pins", {});
        if (pins[key] && pins[key].pin !== d.pin) throw new Error(ERR.pin);
        if (pins[key] && pins[key].archived) throw new Error(ERR.archived);
        created = !pins[key];
      }
      me = { key, pin: d.pin, school: d.school, cls: d.cls, name: d.name };
      const local = LS.get("rec." + key, null);
      rec = data && data.upd && (!local || data.upd >= (local.upd || 0)) ? data : local || { u: {}, days: [] };
      LS.set("me", me); LS.set("lastS", d.school); LS.set("lastC", d.cls);
      persist();
      toast(created ? `Бүртгэл үүслээ! Нууц тоо: ${d.pin} — мартуузай.` : `Тавтай морил, ${d.name}!`);
      if (!/^#\/unit\//.test(location.hash)) location.hash = "#/";
      render();
    } catch (e) {
      E.textContent = e.message === "Failed to fetch" ? "Сервертэй холбогдож чадсангүй. Интернэтээ шалгаад дахин оролдоно уу." : e.message;
      $("#lgo").disabled = false;
    }
  };
  $("#lgo").onclick = go;
  $$(".login input").forEach((i) => i.addEventListener("keydown", (e) => e.key === "Enter" && go()));
}

// ---------- нүүр (нэвтэрсэн) ----------
function unitCards() {
  const o = overall(rec);
  return `<div class="units">${U.map((u) => {
    const p = o.all[u.id - 1];
    const state = p.done ? '<span class="tag ok">✓ Дууссан</span>' : p.pct ? '<span class="tag w">Явж байна</span>' : '<span class="tag">Эхлээгүй</span>';
    return `<a class="ucard" href="#/unit/${u.id}" style="--c:${u.color}">
      <div class="top">${icon(u.id)}${mini(p.pct, u.color)}</div>
      <div class="n">${u.code} · Сурах бичиг ${u.pages}</div><h3>${esc(u.title)}</h3>
      <div class="sm mut">Хичээл ${p.ls}/${p.n} · Түвшин ${p.levels}/3</div>${lvDots(p)}
      <div>${state}</div>
      <div class="segs">${[...Array(p.n)].map((_, i) => `<i class="${i < p.ls ? "on" : ""}"></i>`).join("")}</div></a>`;
  }).join("")}
  <a class="ucard" href="#/quiz" style="--c:#fbbf24"><div class="top"><div class="ico">🏆</div>${o.final != null ? mini(o.final, "#fbbf24") : ""}</div><div class="n">Бонус · 21 асуулт</div><h3>Нэгтгэл сорил</h3><div class="sm mut">7 нэгжийн мэдлэгээ нэг дор шалгаарай</div><div>${o.final != null ? `<span class="tag ok">Шилдэг ${o.final}%</span>` : '<span class="tag">Эхлээгүй</span>'}</div></a></div>`;
}
function renderHome() {
  const o = overall(rec), rk = rankOf(o.xp);
  const next = U.find((u) => !o.all[u.id - 1].done);
  app.innerHTML = `<div class="wrap">
  <div class="dash">
    <section class="card"><div class="ringwrap">${ring(o.pct)}<div><div class="mut sm">Сайн уу,</div><h2 style="margin:0">${esc(me.name)}</h2><div class="mut sm">${esc(me.school)} · ${esc(me.cls)}</div><div class="rank" style="margin-top:8px">⭐ ${esc(rk.name)}</div></div></div>
      <div class="xpbar"><i style="width:${rk.next ? Math.round(((o.xp - rk.base) / (rk.next[0] - rk.base)) * 100) : 100}%"></i></div>
      <div class="sm mut" style="margin-top:4px">${o.xp} XP${rk.next ? ` · “${rk.next[1]}” цол хүртэл ${rk.next[0] - o.xp} XP` : " · Дээд цол!"}</div></section>
    <section class="card"><h3 style="margin-top:0">${next ? "Дараагийн алхам" : "Баяр хүргэе! 🎉"}</h3>
      ${next ? `<p class="mut">${next.code}. <b style="color:var(--ink)">${esc(next.title)}</b> — ${esc(next.goal)}</p><a class="btn" href="#/unit/${next.id}">Үргэлжлүүлэх →</a>` : `<p class="mut">Та 7 нэгжийг бүгдийг нь дуусгалаа. Нэгтгэл сорилоор мэдлэгээ бататгаарай.</p><a class="btn" href="#/quiz">Нэгтгэл сорил →</a>`}
      <div class="stats" style="margin-top:14px"><div class="stat"><b>${o.lessons}/${o.lessonsTotal}</b><span>Хичээл</span></div><div class="stat"><b>${o.levels}/21</b><span>Түвшин</span></div><div class="stat"><b>${o.labs}/7</b><span>Лаборатори</span></div><div class="stat"><b>${o.avg ?? "—"}${o.avg != null ? "%" : ""}</b><span>Дундаж</span></div></div></section>
  </div>
  <h2>Нэгжүүд</h2>${unitCards()}</div>`;
}

// ---------- миний ахиц ----------
function renderMe() {
  const o = overall(rec), rk = rankOf(o.xp);
  const B = [["Анхны алхам", o.lessons >= 1], ["Онолч", o.lessons >= 14], ["Туршигч", o.labs >= 3], ["Лабораторийн мастер", o.labs === 7], ["Сорилын баатар", o.quizzes >= 4], ["Гурван түвшин", o.all.some((x) => x.l3 != null)], ["Түвшний аварга", o.levels >= 14], ["Онц сурагч", o.avg != null && o.avg >= 90 && o.quizzes >= 3], ["Хагас зам", o.done >= 4], ["Нэгтгэл", o.final != null && o.final >= 70], ["Тууштай", o.days >= 5], ["МТ мастер", o.done === 7]];
  app.innerHTML = `<div class="wrap"><h1>Миний ахиц</h1>
  <div class="dash"><section class="card"><div class="ringwrap">${ring(o.pct, 140)}<div><div class="rank">⭐ ${esc(rk.name)}</div><div class="mut">${o.xp} XP</div><div class="mut sm">${o.days} өдөр идэвхтэй суралцсан</div></div></div>
    <h3>Тэмдэгүүд</h3><div class="badges">${B.map(([b, on]) => `<span class="badge ${on ? "on" : ""}">${on ? "★ " : ""}${b}</span>`).join("")}</div></section>
  <section class="card"><h3 style="margin-top:0">Нэгж бүрийн дүн</h3>
  <div class="scroll"><table class="t"><tr><th>Нэгж</th><th>Хичээл</th><th>1-р түвшин</th><th>2-р түвшин</th><th>3-р түвшин</th><th>Ахиц</th></tr>
  ${U.map((u) => { const p = o.all[u.id - 1]; const f = (v) => (v != null ? `<span class="sc ${scC(v)}">${v}%</span>` : "—"); return `<tr><td><a href="#/unit/${u.id}">${u.code} ${esc(u.short)}</a></td><td>${p.ls}/${p.n}</td><td>${f(p.best)}</td><td>${f(p.l2)}${p.lab ? " 🧪" : ""}</td><td>${f(p.l3)}</td><td style="min-width:110px"><div class="bar" style="--c:${u.color}"><i style="width:${p.pct}%"></i></div></td></tr>`; }).join("")}
  <tr><td><a href="#/quiz">Нэгтгэл сорил</a></td><td></td><td></td><td></td><td>${o.final != null ? o.final + "%" : "—"}</td><td></td><td></td></tr></table></div>
  <p class="hint">Нэгжийн ахиц = хичээл 20% + 1-р түвшин 30% + 2-р түвшин 25% (лаборатори 10% + даалгавар 15%) + 3-р түвшин 25%. Түвшин бүрийг нэг удаа гүйцэтгэнэ. ${ONLINE ? "Таны ахиц багшид автоматаар илгээгддэг." : "Сервер тохируулаагүй тул ахиц зөвхөн энэ төхөөрөмжид хадгалагдаж байна."}</p></section></div></div>`;
}

function setU(id, f) { rec.u = rec.u || {}; const x = (rec.u[id] = rec.u[id] || { lessons: [], lab: false, best: null, attempts: 0 }); f(x); x.at = Date.now(); persist(); nav(); }

// ---------- нэгжийн хуудас ----------
function renderUnit(id) {
  const u = U.find((x) => x.id === id);
  if (st.unit !== id) st = { unit: id, tab: "t0" };
  const p = unitProg(rec, id);
  const read = ((rec.u || {})[id] || {}).lessons || [];
  app.innerHTML = `<div class="wrap" style="--c:${u.color}">
  <div class="crumbs"><a href="#/">Нүүр</a> › ${u.code}</div>
  <div class="uban">${unitArt(u)}</div><div class="uhead">${icon(id)}<div><h1 style="margin:0;font-size:clamp(26px,4vw,42px)">${esc(u.title)}</h1><div class="mut sm">Сурах бичиг ${u.pages}-р хуудас · Нэгжийн ахиц ${p.pct}%</div></div></div>
  <div class="card goal" style="padding:14px 18px">🎯 <b>Суралцахуйн зорилт:</b> ${esc(u.goal)}</div>
  <div class="tabs" role="tablist">
    ${u.lessons.map((l, i) => `<button class="tab" role="tab" data-t="t${i}" aria-selected="${st.tab === "t" + i}"><span class="k ${read.includes(i + 1) ? "ok" : ""}">${read.includes(i + 1) ? "✓" : i + 1}</span>${esc(l.title.length > 26 ? l.title.slice(0, 24) + "…" : l.title)}</button>`).join("")}
    ${LI.map((L, k) => { const sc = [p.best, p.lab ? p.l2 : null, p.l3][k], ok = p.lv[k], lock = !lvOpen(p, k + 1); return `<button class="tab lvtab" role="tab" data-t="lv${k + 1}" aria-selected="${st.tab === "lv" + (k + 1)}"><span class="k ${ok ? "ok" : ""}">${ok ? "✓" : lock ? "🔒" : L.n}</span>${L.name}${sc != null ? " · " + sc + "%" : ""}</button>`; }).join("")}
  </div><div id="pane"></div></div>`;
  $(".tabs").onclick = (e) => { const b = e.target.closest(".tab"); if (b) { st.tab = b.dataset.t; renderUnit(id); } };
  const pane = $("#pane");
  if (st.tab === "lab" || st.tab === "quiz") st.tab = st.tab === "lab" ? "lv2" : "lv1";
  if (st.tab.startsWith("lv")) levelPane(u, pane, +st.tab.slice(2));
  else lessonPane(u, pane, +st.tab.slice(1));
}
function lessonPane(u, pane, i) {
  const L = u.lessons[i];
  const read = ((rec.u || {})[u.id] || {}).lessons || [];
  pane.innerHTML = `<article class="card lesson"><span class="slidenum">${i + 1} / ${u.lessons.length} · ${esc(L.ref)}</span><h2>${esc(L.title)}</h2><div class="tscroll">${L.html}</div>
  <div class="lnav"><button class="btn ghost" id="prev" ${i === 0 ? "disabled" : ""}>← Өмнөх</button><button class="btn" id="rd">${read.includes(i + 1) ? "✓ Уншсан · Дараах →" : "Ойлголоо · Дараах →"}</button></div></article>`;
  $("#prev").onclick = () => { st.tab = "t" + (i - 1); renderUnit(u.id); };
  $("#rd").onclick = () => {
    if (!read.includes(i + 1)) { setU(u.id, (x) => x.lessons.push(i + 1)); toast("+10 XP · Хичээл тэмдэглэгдлээ"); }
    st.tab = i < u.lessons.length - 1 ? "t" + (i + 1) : "lab"; renderUnit(u.id);
  };
}

// ---------- асуулт ----------
function qHTML(q, n) {
  let b = "";
  if (q.t === "mc") b = `<div class="opts">${q._o.map((o) => `<button class="opt" data-v="${o.i}" aria-pressed="false">${esc(o.text)}</button>`).join("")}</div>`;
  if (q.t === "tf") b = `<div class="opts"><button class="opt" data-v="1" aria-pressed="false">Үнэн</button><button class="opt" data-v="0" aria-pressed="false">Худал</button></div>`;
  if (q.t === "fill") b = `<input class="fill" placeholder="Хариултаа бич" autocomplete="off">`;
  if (q.t === "match") b = q.pairs.map((p, k) => `<div class="mrow"><span>${esc(p[0])}</span><select data-k="${k}"><option value="">— сонго —</option>${q._r.map((r) => `<option>${esc(r)}</option>`).join("")}</select></div>`).join("");
  if (q.t === "order") b = `<div class="olist">${q._cur.map((it, k) => `<div class="oitem"><span>${k + 1}. ${esc(it)}</span><button data-up="${k}" aria-label="Дээш">↑</button><button data-dn="${k}" aria-label="Доош">↓</button></div>`).join("")}</div>`;
  if (q.t === "cls") b = q._items.map((it, k) => `<div class="crow"><span>${esc(it[0])}</span><div class="seg" data-k="${k}">${q.cats.map((c, ci) => `<button data-c="${ci}" aria-pressed="${q._ans[k] === ci}">${esc(c)}</button>`).join("")}</div></div>`).join("");
  return `<div class="q" data-n="${n}" style="--c:${q._c || "var(--c)"}"><div class="qn">${n + 1}-р асуулт${q._u ? " · " + esc(q._u) : ""}</div><div class="qt">${esc(q.q)}</div><div class="qb">${b}</div><div class="fb"></div></div>`;
}
function prep(list) {
  return list.map((q) => {
    q = { ...q };
    if (q.t === "mc") q._o = shuffle(q.o.map((text, i) => ({ text, i })));
    if (q.t === "match") q._r = shuffle(q.pairs.map((p) => p[1]));
    if (q.t === "order") { q._cur = shuffle(q.items); if (q._cur.join() === q.items.join()) q._cur.reverse(); }
    if (q.t === "cls") { q._items = shuffle(q.items); q._ans = q._items.map(() => null); }
    q._v = null; return q;
  });
}
function wireQ(el, q) {
  const qb = $(".qb", el);
  qb.onclick = (e) => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.classList.contains("opt")) { $$(".opt", qb).forEach((x) => x.setAttribute("aria-pressed", x === b)); q._v = +b.dataset.v; }
    if (b.dataset.up != null || b.dataset.dn != null) {
      const up = b.dataset.up != null, k = +(up ? b.dataset.up : b.dataset.dn), j = up ? k - 1 : k + 1;
      if (j < 0 || j >= q._cur.length) return;
      [q._cur[k], q._cur[j]] = [q._cur[j], q._cur[k]];
      const n = +el.dataset.n; el.outerHTML = qHTML(q, n);
      const ne = $(`.q[data-n="${n}"]`); wireQ(ne, q); $(`[data-${up ? "up" : "dn"}="${j}"]`, ne)?.focus();
    }
    if (b.dataset.c != null) { const sg = b.parentElement; $$("button", sg).forEach((x) => x.setAttribute("aria-pressed", x === b)); q._ans[+sg.dataset.k] = +b.dataset.c; }
  };
}
const nrm = (s) => String(s).toLowerCase().replace(/\s+/g, "").replace(/^[.*]+/, "");
function grade(el, q) {
  let ok = false, fb = "";
  if (q.t === "mc") { ok = q._v === q.a; fb = "Зөв хариулт: " + q.o[q.a]; $$(".opt", el).forEach((b) => { if (+b.dataset.v === q.a) b.classList.add("good"); else if (b.getAttribute("aria-pressed") === "true") b.classList.add("badc"); }); }
  if (q.t === "tf") { ok = q._v === (q.a ? 1 : 0); fb = "Зөв хариулт: " + (q.a ? "Үнэн" : "Худал"); }
  if (q.t === "fill") { const v = nrm($(".fill", el).value); ok = q.a.some((a) => nrm(a) === v); fb = "Зөв хариулт: " + q.a[0]; }
  if (q.t === "match") { ok = $$("select", el).every((s) => s.value === q.pairs[+s.dataset.k][1]); fb = "Зөв: " + q.pairs.map((p) => p[0] + " → " + p[1]).join("; "); }
  if (q.t === "order") { ok = q._cur.join("|") === q.items.join("|"); fb = "Зөв дараалал: " + q.items.join(" → "); }
  if (q.t === "cls") { ok = q._items.every((it, k) => q._ans[k] === it[1]); fb = "Зөв: " + q.cats.map((c, ci) => c + ": " + q.items.filter((i) => i[1] === ci).map((i) => i[0]).join(", ")).join(" | "); }
  el.classList.add(ok ? "right" : "wrong");
  const f = $(".fb", el); f.className = "fb " + (ok ? "r" : "w"); f.textContent = ok ? "✓ Зөв!" : "✗ " + fb;
  return ok;
}
function runQuiz(pane, qs, intro, onDone) {
  pane.innerHTML = `<div class="quiz"><div class="task">${intro}</div>${qs.map(qHTML).join("")}<div id="qres"></div><div><button class="btn" id="chk">Шалгах</button></div></div>`;
  qs.forEach((q, n) => wireQ($(`.q[data-n="${n}"]`, pane), q));
  $("#chk").onclick = (e) => {
    let right = 0;
    qs.forEach((q, n) => { if (grade($(`.q[data-n="${n}"]`, pane), q)) right++; });
    $$(".qb button,.qb select,.qb input", pane).forEach((x) => (x.disabled = true));
    const score = Math.round((right / qs.length) * 100), lv = levelOf(score);
    const best = onDone(score);
    $("#qres").innerHTML = `<div class="result"><div class="big">${score}%</div><div><b>${right}/${qs.length} зөв · ${lv[1]} (${lv[2]})</b><br>${score >= 90 ? "Гайхалтай! Нэмэлт бүтээлч даалгавар хийж, бусаддаа туслаарай." : score >= 70 ? "Сайн байна! Алдсан асуултаа дахин уншаарай." : "Онолоо дахин уншаад оролдоорой — чи чадна!"}<br><span class="mut">Шилдэг оноо: ${best}%</span></div><button class="btn ghost" id="again">Дахин оролдох</button></div>`;
    $("#again").onclick = () => render();
    e.target.remove(); $("#qres").scrollIntoView({ behavior: "smooth", block: "center" });
  };
}
const LI = window.LEVEL_INFO || [{ n: 1, name: "1-р түвшин", sub: "" }, { n: 2, name: "2-р түвшин", sub: "" }, { n: 3, name: "3-р түвшин", sub: "" }];
const PASS = window.LEVEL_PASS || 60;
function lvOpen() { return true; } // Түвшин бүр нээлттэй, шалгуургүй
const lvDots = (p) => `<div class="lvdots">${LI.map((L, k) => `<span class="${p.lv[k] ? "on" : ""}" title="${L.name}">${L.n}</span>`).join("")}</div>`;
function levelPane(u, pane, n) {
  const p = unitProg(rec, u.id), L = LI[n - 1];
  const head = `<div class="lvhead card" style="--c:${u.color}"><div class="lvsteps">${LI.map((x, k) => `<div class="lvs ${p.lv[k] ? "ok" : ""} ${k + 1 === n ? "cur" : ""}"><b>${p.lv[k] ? "✓" : x.n}</b><span>${x.name}<small>${esc(x.sub)}</small></span></div>`).join('<i class="lvln"></i>')}</div><p class="mut" style="margin:10px 0 0">${L.emoji || ""} <b style="color:var(--ink)">${L.name} · ${esc(L.sub)}.</b> ${esc(L.desc || "")}</p></div>`;
  if (!lvOpen(p, n)) {
    const need = n === 2 ? `1-р түвшинд ${PASS}%-иас дээш оноо ав.` : `2-р түвшний лабораторийг гүйцэтгэж, даалгаварт ${PASS}%-иас дээш оноо ав.`;
    pane.innerHTML = head + `<div class="card locked"><div style="font-size:46px">🔒</div><h2>${L.name} түгжээтэй байна</h2><p class="mut">Нээхийн тулд: ${need}</p><button class="btn" id="golv">${n === 2 ? "1" : "2"}-р түвшин рүү очих →</button></div>`;
    $("#golv").onclick = () => { st.tab = "lv" + (n - 1); renderUnit(u.id); };
    return;
  }
  pane.innerHTML = head + `<div id="lvlab"></div><div id="lvq"></div>`;
  const qs = n === 1 ? u.quiz : n === 2 ? u.l2 : u.l3;
  const key = n === 1 ? null : "l" + n, prev = n === 1 ? (p.best != null ? { best: p.best, attempts: p.attempts } : null) : ((rec.u || {})[u.id] || {})[key];
  if (n === 2) labPane(u, $("#lvlab"));
  const nextBtn = () => n < 3 ? `<button class="btn" id="nxlv">${n + 1}-р түвшин рүү шилжих →</button>` : U.find((x) => x.id === u.id + 1) ? `<a class="btn" href="#/unit/${u.id + 1}">Дараагийн нэгж →</a>` : `<a class="btn" href="#/quiz">Нэгтгэл сорил →</a>`;
  const wireNext = () => { const b = $("#nxlv"); if (b) b.onclick = () => { st.tab = "lv" + (n + 1); renderUnit(u.id); }; };
  if (prev && prev.best != null) {
    const lvv = levelOf(prev.best);
    $("#lvq").innerHTML = `<div class="card result" style="--c:${u.color}"><div class="big">${prev.best}%</div><div><b>${L.name}-г гүйцэтгэсэн · ${lvv[1]} (${lvv[2]})</b><br><span class="mut">Түвшин бүрийг нэг удаа гүйцэтгэнэ. Дүн тань багшид хадгалагдсан.</span></div><div>${nextBtn()}</div></div>`;
    wireNext(); return;
  }
  const intro = `${n === 2 ? "<b>2-р алхам:</b> " : ""}${qs.length} даалгавар. ⚠️ Энэ түвшинг <b>зөвхөн нэг удаа</b> гүйцэтгэнэ. Бүх даалгаврыг сайн бодоод “Шалгах” дар.`;
  runQuiz($("#lvq"), prep(qs), intro, (score) => {
    setU(u.id, (x) => {
      if (n === 1) { x.attempts = (x.attempts || 0) + 1; x.last = score; if (x.best == null || score > x.best) x.best = score; }
      else { const y = (x[key] = x[key] || { best: null, attempts: 0 }); y.attempts++; y.last = score; if (y.best == null || score > y.best) y.best = score; }
    });
    const q = unitProg(rec, u.id), best = n === 1 ? q.best : n === 2 ? q.l2 : q.l3;
    setTimeout(() => {
      const ag = $("#again"); if (ag) ag.remove();
      const box = $("#qres .result"); if (!box) return;
      box.insertAdjacentHTML("beforeend", `<div>${n === 3 && q.done ? '<div class="tag ok" style="margin-bottom:8px">🏅 Нэгжийг бүрэн дуусгалаа!</div>' : n === 3 && !q.lab ? '<div class="mut sm" style="margin-bottom:8px">2-р түвшний лабораторийг хийж нэгжээ бүрэн дуусгаарай.</div>' : ""}${nextBtn()}</div>`);
      wireNext();
    }, 0);
    return best;
  });
}
function renderFinal() {
  const qs = prep(U.flatMap((u) => shuffle([...u.quiz, ...u.l2, ...u.l3]).slice(0, 3).map((q) => ({ ...q, _u: u.short, _c: u.color }))));
  app.innerHTML = `<div class="wrap"><div class="crumbs"><a href="#/">Нүүр</a> › Нэгтгэл сорил</div><h1>🏆 Нэгтгэл сорил</h1><div id="pane"></div></div>`;
  const f = rec.final;
  runQuiz($("#pane"), qs, `7 нэгжээс санамсаргүй сонгосон ${qs.length} асуулт.${f ? ` Шилдэг оноо: <b>${f.best}%</b> (${f.attempts} оролдлого).` : ""}`, (score) => {
    rec.final = rec.final || { best: 0, attempts: 0 }; rec.final.attempts++; rec.final.last = score; if (score > rec.final.best) rec.final.best = score; persist(); nav();
    return rec.final.best;
  });
}

// ---------- лаборатори ----------
function labPane(u, pane) {
  const L = u.lab, done = unitProg(rec, u.id).lab;
  pane.innerHTML = `<div class="card lab"><h2>🧪 ${esc(L.title)}</h2><div class="task">${esc(L.task)}${done ? " — ✓ Гүйцэтгэсэн" : ""}</div><div id="lb"></div><div id="lw"></div></div>`;
  let fired = false;
  const win = (msg) => {
    $("#lw").innerHTML = `<div class="win">✓ ${esc(msg)}</div>`;
    if (!fired && !unitProg(rec, u.id).lab) { fired = true; setU(u.id, (x) => (x.lab = true)); toast("+25 XP · Лаборатори гүйцэтгэлээ"); const k = $('.tab[data-t="lab"] .k'); if (k) { k.textContent = "✓"; k.classList.add("ok"); } }
  };
  LABS[L.type]($("#lb"), win);
}
const bitRow = (val, i) => `<div class="bits" data-o="${i}">${[...Array(8)].map((_, b) => { const w = 2 ** (7 - b), on = (val & w) > 0; return `<div class="bit"><small>${w}</small><button data-w="${w}" aria-pressed="${on}">${on ? 1 : 0}</button></div>`; }).join("")}</div>`;
const LABS = {
  virus(el, win) {
    let v0 = 1, d = 2, n = 6;
    const draw = () => {
      const rows = []; let v = v0;
      for (let k = 1; k <= n; k++) { const c = v * d; rows.push([k, v, c, v + c]); v += c; }
      el.innerHTML = `${[["V₀ (эхний тоо)", "v0", v0, 1, 10], ["d (хуулбар)", "d", d, 1, 5], ["n (сар)", "n", n, 1, 8]].map(([l, id, val, mi, ma]) => `<div class="slider"><span>${l}</span><input type="range" id="${id}" min="${mi}" max="${ma}" value="${val}"><b>${val}</b></div>`).join("")}
      <div class="big2">Vₙ = ${v0} · (1 + ${d})<sup>${n}</sup> = <span style="color:var(--c)">${v.toLocaleString("mn-MN")}</span></div>
      <div class="scroll"><table class="t"><tr><th>Сар</th><th>Эхэнд</th><th>Хуулбар</th><th>Эцэст</th></tr>${rows.map((r) => `<tr>${r.map((x) => `<td>${x.toLocaleString("mn-MN")}</td>`).join("")}</tr>`).join("")}</table></div>`;
      ["v0", "d", "n"].forEach((id) => ($("#" + id).oninput = (e) => { const x = +e.target.value; if (id === "v0") v0 = x; if (id === "d") d = x; if (id === "n") n = x; draw(); $("#" + id).focus(); }));
      if (v === 625 && n === 4) win(`Зөв! V₀ = ${v0}, d = ${d}: ${v0}·${1 + d}⁴ = 625`);
    };
    draw();
  },
  ip(el, win) {
    const ip = [0, 0, 0, 0], goal = [145, 10, 34, 3];
    const draw = () => {
      el.innerHTML = `<div class="ipline">${ip.map((x, i) => `<span class="${x === goal[i] ? "ok" : ""}">${x}</span>`).join(".")}</div>
      <div class="octs">${ip.map((x, i) => `<div class="oct"><div class="dec">${x}</div>${bitRow(x, i)}</div>`).join("")}</div>
      <p class="hint" style="margin-top:12px">Зорилт: <code>145.10.34.3</code> · Хоёртоор: <code>${ip.map((x) => x.toString(2).padStart(8, "0")).join(".")}</code></p>`;
      $$(".bits", el).forEach((row) => (row.onclick = (e) => { const b = e.target.closest("button"); if (!b) return; ip[+row.dataset.o] ^= +b.dataset.w; draw(); }));
      if (ip.join(".") === goal.join(".")) win("Зөв! 145.10.34.3 = 10010001.00001010.00100010.00000011 — IPv4 хаяг 32 бит (4 байт).");
    };
    draw();
  },
  robot(el, win) {
    const N = 6, walls = new Set(["1,1", "1,2", "3,3", "3,4", "4,1", "2,4"]), start = [0, 5], goal = [5, 0];
    let prog = [], pos = start.slice(), running = false, cur = -1;
    const D = { "↑": [0, -1], "↓": [0, 1], "←": [-1, 0], "→": [1, 0] };
    const draw = (msg = "") => {
      let g = ""; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const k = x + "," + y; g += `<div class="cell ${walls.has(k) ? "wall" : ""}">${pos[0] === x && pos[1] === y ? "🐢" : goal[0] === x && goal[1] === y ? "⭐" : ""}</div>`; }
      el.innerHTML = `<div class="grid6">${g}</div><div class="cmds">${Object.keys(D).map((d) => `<button class="btn ghost" data-d="${d}" ${running ? "disabled" : ""}>${d}</button>`).join("")}<button class="btn ghost" id="undo" ${running ? "disabled" : ""}>⌫</button><button class="btn ghost" id="clr" ${running ? "disabled" : ""}>Цэвэрлэх</button><button class="btn" id="run" ${running || !prog.length ? "disabled" : ""}>▶ Ажиллуулах</button></div>
      <div class="prog">${prog.map((p, i) => `<span class="${i === cur ? "cur" : ""}">${p}</span>`).join("") || '<span style="background:none;color:var(--mut)">Команд нэмнэ үү…</span>'}</div><div class="fb w">${esc(msg)}</div>`;
      $(".cmds", el).onclick = (e) => { const b = e.target.closest("button"); if (!b || running) return; if (b.dataset.d) { prog.push(b.dataset.d); pos = start.slice(); draw(); } if (b.id === "undo") { prog.pop(); draw(); } if (b.id === "clr") { prog = []; pos = start.slice(); draw(); } if (b.id === "run") run(); };
    };
    const run = async () => {
      running = true; pos = start.slice();
      for (cur = 0; cur < prog.length; cur++) {
        const [dx, dy] = D[prog[cur]], nx = pos[0] + dx, ny = pos[1] + dy, out = nx < 0 || ny < 0 || nx >= N || ny >= N;
        if (out || walls.has(nx + "," + ny)) { running = false; const c = cur; cur = -1; draw(`${c + 1}-р команд дээр яст мэлхий ${out ? "талбайгаас гарлаа" : "хананд мөргөлөө"}! Алгоритмаа засаарай.`); return; }
        pos = [nx, ny]; draw(); await new Promise((r) => setTimeout(r, 300));
      }
      running = false; cur = -1;
      if (pos[0] === goal[0] && pos[1] === goal[1]) { draw(); win(`Яст мэлхий ${prog.length} командаар зорилтдоо хүрлээ!${prog.length <= 10 ? " Хамгийн богино зам!" : ""}`); } else draw("Од хүрсэнгүй. Алгоритмаа шалга.");
    };
    draw();
  },
  ribbon(el, win) {
    const R = { Home: ["Style: Heading 1", "Style: Heading 2", "Find", "Bold"], Insert: ["Header", "Footer", "Symbol", "Equation", "Cover Page", "Shapes", "WordArt", "Picture"], References: ["Table of Contents", "Insert Footnote", "Insert Endnote"], Layout: ["Orientation: Landscape", "Columns", "Margins", "Size: A4"], Format: ["Shape Fill: No Fill", "Shape Outline"] };
    const T = [["Ерөнхий гарчгийг Heading 1 болгох", ["Home", "Style: Heading 1"]], ["Автомат гарчиг (агуулга) оруулах", ["References", "Table of Contents"]], ["Хуудасны хөлд мэдээлэл оруулах", ["Insert", "Footer"]], ["± тэмдэгт оруулах", ["Insert", "Symbol"]], ["Томьёо бичих", ["Insert", "Equation"]], ["“Ньютон” үгэнд хуудасны доод зүүлт хийх", ["References", "Insert Footnote"]], ["Бэлэн загвараар нүүр хуудас хийх", ["Insert", "Cover Page"]], ["Хуудсыг хэвтээ болгох", ["Layout", "Orientation: Landscape"]], ["Shape-ийг өнгөгүй болгох", ["Format", "Shape Fill: No Fill"]]];
    let ti = 0, tab = "Home", path = [], msg = "";
    const draw = () => {
      if (ti >= T.length) { el.innerHTML = `<div class="big2">🎉 ${T.length}/${T.length}</div>`; return win("Бүх командын замыг зөв оллоо!"); }
      el.innerHTML = `<div class="sm mut">Даалгавар ${ti + 1}/${T.length}</div><h3 style="margin-top:4px">${esc(T[ti][0])}</h3>
      <div class="ribbon">${Object.keys(R).map((k) => `<button data-tab="${k}" aria-pressed="${k === tab}">${k}</button>`).join("")}</div>
      <div class="cmdl">${R[tab].map((c) => `<button data-c="${esc(c)}">${esc(c)}</button>`).join("")}</div>
      <div class="path">${path.length ? "[" + path.map(esc).join("] → [") + "]" : ""}</div><div class="fb ${msg.startsWith("✓") ? "r" : "w"}">${esc(msg)}</div>`;
      $(".ribbon", el).onclick = (e) => { const b = e.target.closest("button"); if (b) { tab = b.dataset.tab; path = [tab]; msg = ""; draw(); } };
      $(".cmdl", el).onclick = (e) => {
        const b = e.target.closest("button"); if (!b) return;
        path = [tab, b.dataset.c];
        if (path.join() === T[ti][1].join()) { msg = "✓ Зөв: [" + path.join("] → [") + "]"; ti++; path = []; setTimeout(draw, 700); draw(); }
        else { msg = "Буруу байна. Дахин оролд."; draw(); }
      };
    };
    draw();
  },
  bits(el, win) {
    let n = 1;
    const draw = () => {
      const cnt = 2 ** n, show = Math.min(cnt, 64), name = { 1: "Bitmap (хар-цагаан)", 8: "Grayscale (саарал)", 24: "RGB (бүрэн өнгө)" }[n] || "";
      const cols = n === 8 ? [...Array(show)].map((_, i) => { const g = Math.round((i / (show - 1)) * 255); return `rgb(${g},${g},${g})`; })
        : n === 1 ? ["#000", "#fff"] : [...Array(show)].map((_, i) => `hsl(${Math.round((i / show) * 360)},${n >= 6 ? 80 : 65}%,${n >= 4 ? 55 : 50}%)`);
      el.innerHTML = `<div class="slider"><span>Өнгийн гүн</span><input type="range" id="bd" min="1" max="24" value="${n}"><b>${n} бит</b></div>
      <div class="big2">2<sup>${n}</sup> = <span style="color:var(--c)">${cnt.toLocaleString("mn-MN")}</span> өнгө</div><div class="mut" style="text-align:center">${name}</div>
      <div class="palette" style="grid-template-columns:repeat(${Math.min(show, 16)},1fr)">${cols.map((c) => `<i style="background:${c}"></i>`).join("")}</div>
      <p class="hint">${cnt > 64 ? "Зөвхөн 64 өнгийг жишээ болгон харууллаа. " : ""}800×600 зураг энэ гүнтэй бол: 800 × 600 × ${n} ÷ 8 = <b>${(800 * 600 * n / 8).toLocaleString("mn-MN")}</b> байт.</p>`;
      $("#bd").oninput = (e) => { n = +e.target.value; draw(); $("#bd").focus(); };
      if (n === 8) win("Зөв! 8 бит = 2⁸ = 256 өнгө — Grayscale зураг.");
    };
    draw();
  },
  sheet(el, win) {
    const data = [["Хичээл", "6-р анги", "7-р анги", "8-р анги"], ["Монгол хэл", 90, 85, 78], ["Математик", 72, 80, 88], ["МТ", 95, 92, 97], ["Физик", 64, 70, 75], ["Түүх", 81, 77, 69]];
    const cell = (ref) => { const m = ref.match(/^\$?([A-D])\$?([1-6])$/); if (!m) throw new Error("Хаяг буруу: " + ref); const v = data[+m[2] - 1][m[1].charCodeAt(0) - 65]; return typeof v === "number" ? v : null; };
    const range = (a, b) => { a = a.replace(/\$/g, ""); b = b.replace(/\$/g, ""); const o = []; for (let c = Math.min(a.charCodeAt(0), b.charCodeAt(0)); c <= Math.max(a.charCodeAt(0), b.charCodeAt(0)); c++) for (let r = Math.min(+a.slice(1), +b.slice(1)); r <= Math.max(+a.slice(1), +b.slice(1)); r++) o.push(cell(String.fromCharCode(c) + r)); return o; };
    const FN = { SUM: (a) => a.reduce((s, x) => s + x, 0), AVERAGE: (a) => a.reduce((s, x) => s + x, 0) / a.length, MAX: (a) => Math.max(...a), MIN: (a) => Math.min(...a), COUNT: (a) => a.length, SQRT: (a) => Math.sqrt(a[0]), POWER: (a) => a[0] ** a[1] };
    function ev(src) {
      let s = src.trim().toUpperCase().replace(/\s+/g, ""); if (!s.startsWith("=")) throw new Error("Томьёо = тэмдгээр эхэлнэ.");
      s = s.slice(1); let i = 0; const pk = () => s[i], eat = (c) => (s[i] === c ? (i++, true) : false);
      const expr = () => { let v = term(); while (pk() === "+" || pk() === "-") { const o = s[i++], r = term(); v = o === "+" ? v + r : v - r; } return v; };
      const term = () => { let v = pw(); while (pk() === "*" || pk() === "/") { const o = s[i++], r = pw(); v = o === "*" ? v * r : v / r; } return v; };
      const pw = () => { let v = un(); while (eat("^")) v = v ** un(); return v; };
      const un = () => (eat("-") ? -un() : at());
      const at = () => {
        if (eat("(")) { const v = expr(); if (!eat(")")) throw new Error("Хаалт дутуу."); return v; }
        let m = s.slice(i).match(/^\d+([.,]\d+)?/); if (m) { i += m[0].length; return +m[0].replace(",", "."); }
        m = s.slice(i).match(/^([A-Z]+)\(/);
        if (m && FN[m[1]]) { i += m[0].length; const a = []; do { const r = s.slice(i).match(/^(\$?[A-D]\$?[1-6]):(\$?[A-D]\$?[1-6])/); if (r) { i += r[0].length; a.push(...range(r[1], r[2])); } else a.push(expr()); } while (eat(";") || eat(",")); if (!eat(")")) throw new Error("Хаалт дутуу."); return FN[m[1]](a.filter((x) => x != null)); }
        if (m) throw new Error("Энд SUM, AVERAGE, MAX, MIN, COUNT, SQRT, POWER функц ажиллана.");
        m = s.slice(i).match(/^\$?[A-Z]+\$?\d+/); if (m) { i += m[0].length; const v = cell(m[0]); if (v == null) throw new Error(m[0] + " нүд бичвэр агуулж байна."); return v; }
        throw new Error("Томьёог ойлгосонгүй.");
      };
      const v = expr(); if (i < s.length) throw new Error("Томьёог ойлгосонгүй: “" + s.slice(i) + "”"); return v;
    }
    const T = [["МТ-ийн 3 жилийн дундаж (B4:D4)", 94.67, /AVERAGE/], ["6-р ангийн бүх хичээлийн нийлбэр (B2:B6)", 402, /SUM/], ["8-р ангийн хамгийн бага дүн", 69, /MIN/], ["Математикийн 8-р ангийн дүнгийн квадрат язгуур", 9.38, /SQRT/], ["Монгол хэлний 7 ба 8-р ангийн зөрүү", 7, /C2.*D2|D2.*C2/]];
    const ok = T.map(() => false);
    const draw = (msg = "", res = "", f = "") => {
      el.innerHTML = `<div class="scroll"><table class="sheet"><tr><th></th>${"ABCD".split("").map((c) => `<th>${c}</th>`).join("")}</tr>${data.map((r, i) => `<tr><th>${i + 1}</th>${r.map((v) => `<td class="${typeof v === "string" ? "txt" : ""}">${esc(v)}</td>`).join("")}</tr>`).join("")}</table></div>
      <div class="fx"><input id="fx" placeholder="=AVERAGE(B4:D4)" autocomplete="off" spellcheck="false"><button class="btn" id="calc">Бодох</button></div>
      <div style="font-weight:800">${res}</div><div class="fb w">${esc(msg)}</div>
      <div class="tasks">${T.map((t, k) => `<div class="${ok[k] ? "y" : ""}">${ok[k] ? "✓" : "○"} ${esc(t[0])}</div>`).join("")}</div>`;
      $("#fx").value = f;
      const go = () => {
        const f = $("#fx").value;
        try { const v = ev(f), r = Math.round(v * 100) / 100; T.forEach((t, k) => { if (Math.abs(r - t[1]) < 0.01 && t[2].test(f.toUpperCase())) ok[k] = true; }); draw("", `${esc(f)} → <span style="color:var(--c);font-size:22px">${r}</span>`, ""); if (ok.every(Boolean)) win("Бүх даалгаврыг томьёогоор зөв бодлоо!"); }
        catch (e) { draw(e.message, "", f); }
        $("#fx").focus(); $("#fx").select();
      };
      $("#calc").onclick = go; $("#fx").onkeydown = (e) => { if (e.key === "Enter") go(); };
    };
    draw();
  },
  search(el, win) {
    const P = [["Туул гол — Улаанбаатарын гол мөрөн", "Туул гол Хэнтийн нурууны өвөр хэсгээс эх авдаг."], ["Туул хотын аялал", "Туул нэртэй зочид буудал, хотын аялал."], ["Монголын том голууд", "Сэлэнгэ, Орхон, Хэрлэн гол зэрэг."], ["Компьютерын түүх", "Анхны компьютер, компьютерын хөгжил."], ["Компьютер технологи 2024", "Компьютер ба шинэ технологийн мэдээ."], ["Компьютертой ажиллах дүрэм", "Компьютер ашиглахдаа зөв суух зөвлөгөө."], ["Мэдээллийн технологийн хичээл", "9-р ангийн мэдээллийн технологи."], ["Хэрлэн гол ба Туул", "Хэрлэн, Туул голын харьцуулалт."]];
    const T = [["“Туул гол” гэсэн хэллэгийг яг агуулсан хуудсыг л ол", [0]], ["“компьютер” гэдэг үгтэй, гэхдээ “технологи”-гүй хуудсууд", [3, 5]], ["“Туул” ЭСВЭЛ “Хэрлэн” аль нэг нь орсон хуудсууд", [0, 1, 2, 7]], ["“компьютер”-ын бүх хувирсан хэлбэр (компьютерын, компьютертой…)", [3, 4, 5]]];
    const low = (s) => s.toLowerCase();
    function match(q, txt) {
      const t = low(txt); q = q.trim(); if (!q) return false;
      if (/\sOR\s/.test(q)) return q.split(/\sOR\s/).some((p) => match(p, txt));
      const parts = []; q.replace(/[“"]([^”"]+)[”"]|(\S+)/g, (_, ph, w) => (parts.push(ph ? { ph: low(ph) } : { w: low(w) }), ""));
      return parts.filter((p) => p.w !== "and").every((p) => {
        if (p.ph) return new RegExp("(^|[^а-яөүa-z])" + p.ph.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "($|[^а-яөүa-z])").test(t);
        if (p.w.startsWith("-") || p.w.startsWith("−")) { const w = p.w.slice(1); return !w || !new RegExp("(^|[^а-яөүa-z])" + w.replace(/\*$/, "") + (w.endsWith("*") ? "" : "($|[^а-яөүa-z])")).test(t); }
        const w = p.w, star = w.endsWith("*"), base = star ? w.slice(0, -1) : w;
        return new RegExp("(^|[^а-яөүa-z])" + base + (star ? "" : "($|[^а-яөүa-z])")).test(t);
      });
    }
    let ti = 0, q = "";
    const draw = () => {
      if (ti >= T.length) { el.innerHTML = `<div class="big2">🎉 ${T.length}/${T.length}</div>`; return win("Хайлтын бүх операторыг зөв ашиглалаа!"); }
      const res = q ? P.map((p, i) => [p, i]).filter(([p]) => match(q, p[0] + " " + p[1])) : [];
      const ids = res.map((r) => r[1]).join(), good = ids === T[ti][1].join();
      el.innerHTML = `<div class="sm mut">Даалгавар ${ti + 1}/${T.length}</div><h3 style="margin-top:4px">${esc(T[ti][0])}</h3>
      <div class="fx"><input id="sq" placeholder='ж: "Туул гол"  ·  компьютер -технологи  ·  Туул OR Хэрлэн  ·  компьютер*' value="${esc(q)}" autocomplete="off"><button class="btn" id="sgo">Хайх</button></div>
      <div class="sm mut">${q ? res.length + " үр дүн" : "Нийт " + P.length + " хуудас индексжсэн"}</div>
      <div class="serp">${res.map(([p]) => `<div class="${good ? "hit" : ""}"><b>${esc(p[0])}</b><small>${esc(p[1])}</small></div>`).join("")}</div>
      ${good ? `<div class="win">✓ Яг зөв үр дүн! <button class="btn sm" id="nx">Дараагийн даалгавар →</button></div>` : ""}`;
      const go = () => { q = $("#sq").value; draw(); $("#sq").focus(); $("#sq").select(); };
      $("#sgo").onclick = go; $("#sq").onkeydown = (e) => { if (e.key === "Enter") go(); };
      const nx = $("#nx"); if (nx) nx.onclick = () => { ti++; q = ""; draw(); };
    };
    draw();
  },
};

// ---------- багш ----------
let T = { list: [], school: "", cls: "" };
async function renderTeacher() {
  const tp = LS.get("tpin");
  if (!tp) {
    app.innerHTML = `<div class="wrap"><section class="card" style="max-width:520px;margin:30px auto"><div style="font-size:44px">👩‍🏫</div><h2>Багшийн нэвтрэх хэсэг</h2><p class="mut sm">Анги бүрийн сурагчдын ахиц, нууц тоо, нэгжийн нэгтгэл, хичээлийн холбоосыг харна. Зөвхөн багшийн нууц кодоор нэвтэрнэ.</p>
    <label for="tpw">Нууц код</label><input id="tpw" type="password" autocomplete="current-password" autocapitalize="off" spellcheck="false" style="width:100%;margin-top:6px"><label class="sm mut" style="display:flex;gap:6px;align-items:center;font-weight:700;margin-top:8px"><input type="checkbox" id="tshow" style="width:auto;min-height:0"> Кодыг харуулах</label><div class="err" id="te"></div><button class="btn" id="tgo">Нэвтрэх</button></section></div>`;
    const go = async () => {
      const raw = $("#tpw").value.trim(), tries = [...new Set([raw, mnKey(raw)])].filter(Boolean);
      try {
        if (!raw) throw new Error("Нууц кодоо оруулна уу.");
        let v = null;
        if (ONLINE) { for (const t of tries) { const r = await post({ action: "tlogin", tpin: t }); if (!r.error) { v = t; break; } if (r.error !== "tpin") throw new Error(ERR[r.error] || r.error); } }
        else { const P = String(window.MT9_OFFLINE_PIN || "").trim().toUpperCase(); v = tries.find((t) => t.toUpperCase() === P) || null; }
        if (v == null) throw new Error(ERR.tpin + (/[а-яөүё№₮]/i.test(raw) ? " Гарын байрлал Монгол (МН) байна — англи (EN) болгоод дахин бичээрэй." : " Том, жижиг үсгийг шалгаарай."));
        LS.set("tpin", v); render();
      } catch (e) { $("#te").textContent = e.message === "Failed to fetch" ? "Сервертэй холбогдсонгүй." : e.message; }
    };
    $("#tshow").onchange = (e) => ($("#tpw").type = e.target.checked ? "text" : "password"); $("#tgo").onclick = go; $("#tpw").onkeydown = (e) => { if (e.key === "Enter") go(); };
    return;
  }
  app.innerHTML = `<p class="loading">Сурагчдын мэдээлэл ачаалж байна…</p>`;
  try {
    if (ONLINE) {
      const r = await post({ action: "tlist", tpin: tp });
      if (r.error) { LS.del("tpin"); toast(ERR[r.error] || r.error); return render(); }
      T.list = r.students;
      const c = await post({ action: "config" }); if (c.ok && c.schools.length) cfgSchools = c.schools;
    } else {
      const pins = LS.get("pins", {});
      T.list = Object.entries(pins).map(([key, p]) => { const d = LS.get("rec." + key, {}); return { key, ...p, archived: !!p.archived, updated: d.upd || 0, data: d }; });
    }
  } catch (e) { app.innerHTML = `<div class="wrap"><p class="err">Сервертэй холбогдсонгүй: ${esc(e.message)}</p></div>`; return; }
  drawTeacher();
}
function tSchools() {
  const m = new Map();
  cfgSchools.forEach((s) => m.set(s.name, new Set(s.classes || [])));
  T.list.forEach((s) => { if (!m.has(s.school)) m.set(s.school, new Set()); m.get(s.school).add(s.cls); });
  return [...m].map(([name, c]) => ({ name, classes: [...c].sort((a, b) => a.localeCompare(b, "mn", { numeric: true })) }));
}
const scC = (v) => (v == null ? "s0" : v >= 80 ? "s3" : v >= 60 ? "s2" : "s1");
const ago = (t) => { if (!t) return "—"; const m = (Date.now() - t) / 6e4; return m < 60 ? Math.max(1, Math.round(m)) + " мин" : m < 1440 ? Math.round(m / 60) + " цаг" : Math.round(m / 1440) + " өдөр"; };
function drawTeacher() {
  const sch = tSchools();
  if (!sch.find((s) => s.name === T.school)) T.school = sch[0]?.name || "";
  const S = sch.find((s) => s.name === T.school);
  if (!S || !S.classes.includes(T.cls)) T.cls = S?.classes[0] || "";
  const list = T.list.filter((s) => s.school === T.school && s.cls === T.cls).sort((a, b) => a.name.localeCompare(b.name, "mn"));
  const act = list.filter((s) => !s.archived), arch = list.filter((s) => s.archived);
  const rows = act.map((s) => ({ s, o: overall(s.data) }));
  const uAvg = U.map((u, i) => { const v = rows.map((r) => r.o.all[i]).filter((x) => x.pct > 0).map((x) => x.pct); return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null; });
  const uDone = U.map((u, i) => rows.filter((r) => r.o.all[i].done).length);
  const avg = rows.length ? Math.round(rows.reduce((a, r) => a + r.o.pct, 0) / rows.length) : 0;
  const base = location.origin + location.pathname;
  const link = (id) => `${base}?s=${encodeURIComponent(T.school)}&c=${encodeURIComponent(T.cls)}#/${id ? "unit/" + id : ""}`;
  app.innerHTML = `<div class="wrap"><h1>Багшийн самбар</h1>
  ${ONLINE ? "" : `<div class="card" style="border-color:var(--warn);margin-bottom:14px">⚠️ Сервер (Google Sheets) тохируулаагүй тул зөвхөн энэ төхөөрөмж дээр нэвтэрсэн сурагчид харагдана. <b>ZAAVAR.md</b>-г дагаж тохируулна уу.</div>`}
  <div class="tbar">
    <label>Сургууль <select id="tsch">${sch.map((s) => `<option ${s.name === T.school ? "selected" : ""}>${esc(s.name)}</option>`).join("") || "<option value=''>— Сурагч алга —</option>"}</select></label>
    <label>Анги бүлэг <select id="tcls">${(S?.classes || []).map((c) => `<option ${c === T.cls ? "selected" : ""}>${esc(c)}</option>`).join("") || "<option value=''>—</option>"}</select></label>
    <button class="btn ghost" id="trf">↻ Шинэчлэх</button><button class="btn ghost" id="tcp">Excel-д хуулах</button><button class="btn ghost" id="tout">Гарах</button>
  </div>
  <div class="kpis"><div class="card kpi"><b>${act.length}</b><span>Сурагч</span></div><div class="card kpi"><b>${avg}%</b><span>Ангийн дундаж ахиц</span></div><div class="card kpi"><b>${rows.filter((r) => r.o.done === 7).length}</b><span>7 нэгжийг бүрэн дуусгасан</span></div><div class="card kpi"><b>${rows.filter((r) => Date.now() - (r.s.updated || 0) < 7 * 864e5).length}</b><span>7 хоногт идэвхтэй</span></div></div>
  <section class="card" style="padding:0;overflow:hidden"><div class="scroll"><table class="cls">
    <thead><tr><th>№</th><th style="text-align:left">Овог нэр</th><th>Нууц тоо</th>${U.map((u) => `<th title="${esc(u.title)}">${u.code}<br>${esc(u.short)}</th>`).join("")}<th>Нэгтгэл</th><th>Нийт</th><th>Сүүлд</th><th>Үйлдэл</th></tr></thead>
    <tbody>${rows.map(({ s, o }, k) => `<tr><td>${k + 1}</td><td class="nm">${esc(s.name)}${o.done === 7 ? ' <span style="color:var(--warn)">★</span>' : ""}</td><td><span class="pin">${esc(s.pin)}</span></td>
      ${o.all.map((x) => `<td><span class="sc ${scC(x.pct ? x.pct : null)}" title="Хичээл ${x.ls}/${x.n} · 1-р түвшин ${x.best ?? "—"}% · лаб ${x.lab ? "✓" : "—"} · 2-р түвшин ${x.l2 ?? "—"}% · 3-р түвшин ${x.l3 ?? "—"}%">${x.pct ? x.pct + "%" : "—"}</span>${x.done ? "✓" : ""}${lvDots(x)}</td>`).join("")}
      <td><span class="sc ${scC(o.final)}">${o.final != null ? o.final + "%" : "—"}</span></td><td><b>${o.pct}%</b></td><td>${ago(s.updated)}</td>
      <td><div class="acts"><button data-op="menu" data-k="${esc(s.key)}">Засах</button><button data-op="archive" data-k="${esc(s.key)}">Хасах</button><button class="del" data-op="delete" data-k="${esc(s.key)}">Устгах</button></div></td></tr>`).join("") || `<tr><td colspan="${U.length + 7}" style="padding:30px;color:var(--mut)">Энэ ангид бүртгэлтэй сурагч алга. Доорх холбоосыг сурагчдадаа илгээгээрэй.</td></tr>`}</tbody>
    ${rows.length ? `<tfoot><tr><td></td><td style="text-align:left">Дундаж / дуусгасан</td><td></td>${uAvg.map((v, i) => `<td><span class="sc ${scC(v)}">${v != null ? v + "%" : "—"}</span><div class="sm mut">${uDone[i]}/${rows.length}</div></td>`).join("")}<td></td><td>${avg}%</td><td></td><td></td></tr></tfoot>` : ""}
  </table></div></section>
  <p class="hint">Нүдэнд нэгжийн ахиц (%), доор нь гүйцэтгэсэн түвшнүүд (1 · 2 · 3). Хулганаа нүдэн дээр аваачвал түвшин бүрийн оноо харагдана. ✓ — 4 хичээл, 3 түвшин бүгд гүйцэтгэсэн. Ногоон ≥80%, шар 60–79%, улаан &lt;60%.</p>
  ${arch.length ? `<details class="card sec"><summary>Хасагдсан сурагчид (${arch.length})</summary>${arch.map((s) => `<div class="crow"><span>${esc(s.name)} · <span class="pin">${esc(s.pin)}</span></span><div class="acts"><button data-op="restore" data-k="${esc(s.key)}">Сэргээх</button><button class="del" data-op="delete" data-k="${esc(s.key)}">Бүр мөсөн устгах</button></div></div>`).join("")}</details>` : ""}
  <section class="sec"><h2>Цахим хичээлийн холбоос — ${esc(T.school || "…")} ${esc(T.cls)}</h2>
    <p class="hint">Холбоос нь сургууль, анги бүлгийг урьдчилан бөглөнө. Сурагч зөвхөн нэр, нууц тоогоо оруулна. Анги бүлгээ дээрээс сольж бусад бүлгийн холбоосыг авна.</p>
    <div class="links"><div class="link" style="--c:#38bdf8"><b>Нүүр хуудас (бүх нэгж)</b><code>${esc(decodeURI(link(0)))}</code><button class="btn sm" data-copy="${esc(link(0))}">Хуулах</button></div>
    ${U.map((u) => `<div class="link" style="--c:${u.color}"><b>${u.code}. ${esc(u.title)}</b><code>${esc(decodeURI(link(u.id)))}</code><button class="btn sm" data-copy="${esc(link(u.id))}">Хуулах</button></div>`).join("")}</div>
    <button class="btn ghost" id="cpall" style="margin-top:10px">Бүх холбоосыг хуулах</button></section>
  ${ONLINE ? `<section class="card sec"><h2>Сургууль, анги бүлгийн жагсаалт</h2><p class="hint">Энд бүртгэсэн нь нэвтрэх хэсэгт сонголт болж харагдана. Ангиудыг таслалаар тусгаарла.</p>
    <div id="cfg">${(cfgSchools.length ? cfgSchools : [{ name: "", classes: [] }]).map(cfgRow).join("")}</div>
    <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn ghost" id="addS">+ Сургууль</button><button class="btn" id="saveS">Хадгалах</button></div></section>` : ""}</div>`;
  $("#tsch").onchange = (e) => { T.school = e.target.value; T.cls = ""; drawTeacher(); };
  $("#tcls").onchange = (e) => { T.cls = e.target.value; drawTeacher(); };
  $("#trf").onclick = renderTeacher;
  $("#tout").onclick = () => { LS.del("tpin"); render(); };
  $("#tcp").onclick = () => copy([T.school + " " + T.cls, ["№", "Овог нэр", "Нууц тоо", ...U.flatMap((u) => [u.code + " " + u.short + " %", u.code + " 1-р түв.", u.code + " 2-р түв.", u.code + " 3-р түв."]), "Нэгтгэл", "Нийт %"].join("\t"), ...rows.map(({ s, o }, k) => [k + 1, s.name, s.pin, ...o.all.flatMap((x) => [x.pct, x.best ?? "", x.l2 ?? "", x.l3 ?? ""]), o.final ?? "", o.pct].join("\t"))].join("\n"), "Хүснэгт хуулагдлаа — Excel-д буулгана уу");
  $("#cpall").onclick = () => copy([`${T.school} ${T.cls} — МТ IX цахим хичээл`, "Нүүр: " + link(0), ...U.map((u) => `${u.code}. ${u.title}: ${link(u.id)}`)].join("\n"), "Бүх холбоос хуулагдлаа");
  $$("[data-copy]").forEach((b) => (b.onclick = () => copy(b.dataset.copy)));
  app.onclick = async (e) => { const b = e.target.closest("button[data-op]"); if (!b) return; const s = T.list.find((x) => x.key === b.dataset.k); if (s) await tAction(b.dataset.op, s); };
  if (ONLINE) {
    $("#addS").onclick = () => $("#cfg").insertAdjacentHTML("beforeend", cfgRow({ name: "", classes: [] }));
    $("#cfg").onclick = (e) => { if (e.target.matches(".rmS")) e.target.closest(".cfgRow").remove(); };
    $("#saveS").onclick = async () => {
      const schools = $$(".cfgRow").map((r) => ({ name: norm($(".sn", r).value), classes: $(".sc2", r).value.split(/[,;]/).map((x) => norm(x).toLowerCase()).filter(Boolean) })).filter((x) => x.name);
      try { const r = await post({ action: "tconfig", tpin: LS.get("tpin"), schools }); if (r.error) throw new Error(ERR[r.error] || r.error); cfgSchools = r.schools; toast("Хадгаллаа ✓"); drawTeacher(); } catch (e2) { toast(e2.message); }
    };
  }
}
const cfgRow = (s) => `<div class="cfgRow"><input class="sn" placeholder="Сургуулийн нэр" value="${esc(s.name)}"><input class="sc2" placeholder="9а, 9б, 9в" value="${esc((s.classes || []).join(", "))}"><button class="btn ghost rmS">Хасах</button></div>`;
async function tAction(op, s) {
  const b = { action: "tstudent", tpin: LS.get("tpin"), key: s.key, op };
  if (op === "menu") {
    const r = await dialog(`<h3>${esc(s.name)}</h3><p class="mut">${esc(s.school)} · ${esc(s.cls)} · Нууц тоо <span class="pin">${esc(s.pin)}</span></p>`, [{ label: "Хаах", cls: "ghost" }, { label: "Нууц тоо солих", cls: "ghost" }, { label: "Ахиц тэглэх", cls: "red" }]);
    if (r.i === 0) return;
    if (r.i === 1) { const p = await dialog(`<h3>Шинэ нууц тоо</h3><input inputmode="numeric" maxlength="4" placeholder="4 оронтой">`, [{ label: "Болих", cls: "ghost" }, { label: "Хадгалах" }]); if (p.i !== 1) return; b.op = "setpin"; b.pin = pinDigits(p.value || ""); if (!/^\d{4}$/.test(b.pin)) return toast(ERR.pinfmt); }
    else { const c = await dialog(`<h3>Ахицыг тэглэх үү?</h3><p>${esc(s.name)}-ийн бүх ахиц устна. Буцаах боломжгүй.</p>`, [{ label: "Болих", cls: "ghost" }, { label: "Тэглэх", cls: "red" }]); if (c.i !== 1) return; b.op = "reset"; }
  } else if (op === "archive") { const c = await dialog(`<h3>Ангиас хасах уу?</h3><p><b>${esc(s.name)}</b> жагсаалтаас хасагдаж, нэвтрэх боломжгүй болно. Мэдээлэл нь хадгалагдах тул дараа сэргээж болно.</p>`, [{ label: "Болих", cls: "ghost" }, { label: "Хасах" }]); if (c.i !== 1) return; }
  else if (op === "delete") { const c = await dialog(`<h3>Бүр мөсөн устгах уу?</h3><p><b>${esc(s.name)}</b>-ийн бүртгэл, бүх ахиц устна. Буцаах боломжгүй.</p>`, [{ label: "Болих", cls: "ghost" }, { label: "Устгах", cls: "red" }]); if (c.i !== 1) return; }
  try {
    if (ONLINE) { const r = await post(b); if (r.error) throw new Error(ERR[r.error] || r.error); }
    else {
      const pins = LS.get("pins", {});
      if (b.op === "delete") { delete pins[s.key]; LS.del("rec." + s.key); }
      else if (b.op === "archive" || b.op === "restore") pins[s.key].archived = b.op === "archive";
      else if (b.op === "setpin") pins[s.key].pin = b.pin;
      else if (b.op === "reset") LS.set("rec." + s.key, { u: {}, days: [] });
      LS.set("pins", pins);
    }
    if (b.op === "delete") T.list = T.list.filter((x) => x.key !== s.key);
    else if (b.op === "archive" || b.op === "restore") s.archived = b.op === "archive";
    else if (b.op === "setpin") s.pin = b.pin;
    else if (b.op === "reset") s.data = { u: {} };
    toast({ delete: "Устгалаа", archive: "Ангиас хаслаа", restore: "Сэргээлээ", setpin: "Нууц тоо солигдлоо", reset: "Ахиц тэглэгдлээ" }[b.op]);
    drawTeacher();
  } catch (e) { toast(e.message); }
}

// ---------- эхлэл ----------
addEventListener("hashchange", () => { app.onclick = null; render(); });
render();
if (ONLINE) post({ action: "config" }).then((c) => { if (c.ok && c.schools && c.schools.length) { cfgSchools = c.schools; if (!me && !(location.hash || "").startsWith("#/teacher")) render(); } }).catch(() => {});
}
