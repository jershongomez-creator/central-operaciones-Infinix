// ============================================================================
// INFINIX OPSCORE · NÚCLEO
// Utilidades, capa de datos (Firestore + respaldo local), sesión, login dual,
// ajustes de tienda, navegación por rol y motor de exportación gráfica.
// ============================================================================

// ---------- Utilidades -------------------------------------------------------
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const slug = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
const int = v => { const n = parseInt(v, 10); return isNaN(n) ? 0 : n; };
const numf = v => { const n = parseFloat(String(v ?? '').replace(',', '.')); return isNaN(n) ? 0 : n; };
const sum = arr => arr.reduce((a, b) => a + (+b || 0), 0);
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const pctNum = (a, b) => b > 0 ? Math.round(a / b * 100) : 0;
const pctStr = (a, b, dash = '—') => b > 0 ? Math.round(a / b * 100) + '%' : dash;
const fmt1 = n => (Math.round((+n || 0) * 10) / 10).toLocaleString('es-CO', { maximumFractionDigits: 1 });
const money = n => new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(Math.round(+n || 0));

// Fechas: siempre como texto 'AAAA-MM-DD' en hora local (evita el desfase UTC-5)
const pad2 = n => String(n).padStart(2, '0');
const dstr = d => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const parseD = s => new Date(s + 'T12:00:00');
const todayStr = () => dstr(new Date());
const addDays = (s, n) => { const d = parseD(s); d.setDate(d.getDate() + n); return dstr(d); };
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const DIAS_CORTO = ['LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB', 'DOM'];
// Meta semanal = cuota del mes ÷ 4 (por tienda y por asesor)
const metaSemana = metaMes => Math.round((+metaMes || 0) / 4);
// Venta DCR de una tienda en un rango de fechas del mes del snapshot: total y por referencia
function dcrRange(Z, from, to) {
    if (!Z || !Z.dias) return null;
    const m = (Z.month || (Z.corte || '').slice(0, 7)); let total = 0; const ventas = {};
    // "Día 00" = lo cargado el último día del mes anterior después de las 7 p.m.: entra en cualquier rango que arranque el 1 (y no sea un solo día)
    const inR = dd => { if (dd === '00') return from <= `${m}-01` && to >= `${m}-01` && to > from; const ds = `${m}-${dd}`; return ds >= from && ds <= to; };
    Object.entries(Z.dias).forEach(([dd, q]) => { if (inR(dd)) total += q; });
    Object.entries(Z.diasRef || {}).forEach(([dd, r]) => { if (inR(dd)) Object.entries(r).forEach(([k, v]) => { ventas[k] = (ventas[k] || 0) + v; }); });
    return { total, ventas };
}
// Días de un rango para sumar venta por asesor: si arranca el 1 y es más de un día, suma también el "día 00" (traspaso del cierre de mes)
const withTrans = D => D.length > 1 ? D.concat(D.filter(d => d.endsWith('-01')).map(d => d.slice(0, 8) + '00')) : D;
const fechaHora = ms => { const d = new Date(ms); return `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`; };
const fechaLarga = s => { const d = parseD(s); return `${DIAS[d.getDay()]} ${d.getDate()} de ${MESES[d.getMonth()]} de ${d.getFullYear()}`; };
const mesLargo = ym => { const [y, m] = ym.split('-'); return `${MESES[+m - 1]} de ${y}`; };
function isoWeek(s) {                      // misma fórmula que ProTrainer (semana ISO, lunes a domingo)
    const d = parseD(s), t = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    t.setDate(t.getDate() + 4 - (t.getDay() || 7));
    return Math.ceil((((t - new Date(t.getFullYear(), 0, 1)) / 86400000) + 1) / 7);
}
function weekDays(s) {                     // 7 fechas, de lunes a domingo, de la semana de s
    const d = parseD(s), off = (d.getDay() || 7) - 1, mon = addDays(s, -off);
    return Array.from({ length: 7 }, (_, i) => addDays(mon, i));
}
const daysInMonth = ym => { const [y, m] = ym.split('-').map(Number); return new Date(y, m, 0).getDate(); };
function weeksOfMonth(ym) {                // semanas ISO que tocan el mes (W44…W48)
    const out = [];
    for (let i = 1; i <= daysInMonth(ym); i++) { const w = isoWeek(`${ym}-${pad2(i)}`); if (!out.includes(w)) out.push(w); }
    return out;
}
// Semanas del mes para evaluaciones: una semana pertenece al mes donde cae su jueves
// (noviembre de 2026 → W45 a W48; la W44 solo toca el 1 de noviembre y no cuenta).
function evalWeeksOfMonth(ym) {
    const out = [];
    for (let i = 1; i <= daysInMonth(ym); i++) {
        const s = `${ym}-${pad2(i)}`;
        if (parseD(s).getDay() === 4) out.push(isoWeek(s));
    }
    return out;
}
function businessDaysBetween(from, to, days) {   // días hábiles entre dos fechas, inclusive
    let n = 0;
    for (let s = from; s <= to; s = addDays(s, 1)) if (days.includes(parseD(s).getDay())) n++;
    return n;
}
// Días exigibles de reporte: hasta ayer, y hoy solo si ya se envió (el cierre de hoy llega en la noche)
function expectedDays(from, to, days, sentToday) {
    const today = todayStr(), end = to >= today ? addDays(today, -1) : to;
    return (from <= end ? businessDaysBetween(from, end, days) : 0) + (to >= today && from <= today && sentToday ? 1 : 0);
}

// SHA-256 síncrono (funciona también sin HTTPS). Las contraseñas nunca se guardan en claro.
function sha256(str) {
    const ascii0 = unescape(encodeURIComponent(str));
    const rr = (v, a) => (v >>> a) | (v << (32 - a));
    const maxWord = Math.pow(2, 32);
    let i, j, result = '', ascii = ascii0;
    const words = [], bitLen = ascii.length * 8;
    let hash = sha256.h = sha256.h || [];
    const k = sha256.k = sha256.k || [];
    let primeCounter = k.length;
    const isComposite = {};
    for (let c = 2; primeCounter < 64; c++) {
        if (!isComposite[c]) {
            for (i = 0; i < 313; i += c) isComposite[i] = c;
            hash[primeCounter] = (Math.pow(c, .5) * maxWord) | 0;
            k[primeCounter++] = (Math.pow(c, 1 / 3) * maxWord) | 0;
        }
    }
    ascii += '\x80';
    while (ascii.length % 64 - 56) ascii += '\x00';
    for (i = 0; i < ascii.length; i++) { j = ascii.charCodeAt(i); words[i >> 2] |= j << ((3 - i) % 4) * 8; }
    words[words.length] = ((bitLen / maxWord) | 0);
    words[words.length] = bitLen;
    for (j = 0; j < words.length;) {
        const w = words.slice(j, j += 16), oldHash = hash;
        hash = hash.slice(0, 8);
        for (i = 0; i < 64; i++) {
            const w15 = w[i - 15], w2 = w[i - 2], a = hash[0], e = hash[4];
            const t1 = hash[7] + (rr(e, 6) ^ rr(e, 11) ^ rr(e, 25)) + ((e & hash[5]) ^ ((~e) & hash[6])) + k[i]
                + (w[i] = (i < 16) ? w[i] : (w[i - 16] + (rr(w15, 7) ^ rr(w15, 18) ^ (w15 >>> 3)) + w[i - 7] + (rr(w2, 17) ^ rr(w2, 19) ^ (w2 >>> 10))) | 0);
            const t2 = (rr(a, 2) ^ rr(a, 13) ^ rr(a, 22)) + ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
            hash = [(t1 + t2) | 0].concat(hash);
            hash[4] = (hash[4] + t1) | 0;
        }
        for (i = 0; i < 8; i++) hash[i] = (hash[i] + oldHash[i]) | 0;
    }
    for (i = 0; i < 8; i++) for (j = 3; j + 1; j--) { const b = (hash[i] >> (j * 8)) & 255; result += ((b < 16) ? '0' : '') + b.toString(16); }
    return result;
}
const splitLines = t => String(t || '').split(/\n|;/).map(x => x.trim().replace(/^[-•*]\s*/, '')).filter(Boolean);
const pwdHash = p => sha256('opscore:' + String(p || ''));

// ---------- Avisos y modales -------------------------------------------------
function toast(msg, type = 'ok', ms = 3800) {
    const box = $('#toast'); if (!box) return;
    const el = document.createElement('div');
    el.className = `toast toast-${type}`; el.textContent = msg;
    box.appendChild(el);
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 300); }, ms);
}
function openModal(html, opts = {}) {
    const root = $('#modal-root');
    const wrap = document.createElement('div');
    wrap.className = 'modal-backdrop' + (opts.sheet ? ' sheet' : '');
    wrap.innerHTML = `<div class="modal ${opts.wide ? 'modal-wide' : ''}" role="dialog" aria-modal="true">${opts.locked ? '' : '<button class="modal-x" aria-label="Cerrar">✕</button>'}${html}</div>`;
    if (!opts.locked) {
        wrap.addEventListener('click', e => { if (e.target === wrap) closeModal(wrap); });
        $('.modal-x', wrap).addEventListener('click', () => closeModal(wrap));
    }
    root.appendChild(wrap);
    document.body.classList.add('no-scroll');
    return wrap;
}
function closeModal(wrap) {
    (wrap || $('#modal-root').lastElementChild)?.remove();
    if (!$('#modal-root').children.length) document.body.classList.remove('no-scroll');
}
function confirmBox(msg, okLabel = 'Confirmar') {
    return new Promise(res => {
        const m = openModal(`<h3 class="modal-title">Confirmar</h3><p class="mute" style="margin:8px 0 18px">${esc(msg)}</p>
            <div class="row end"><button class="btn btn-ghost" data-no>Cancelar</button><button class="btn btn-danger" data-ok>${esc(okLabel)}</button></div>`);
        $('[data-no]', m).onclick = () => { closeModal(m); res(false); };
        $('[data-ok]', m).onclick = () => { closeModal(m); res(true); };
    });
}
function busy(btn, on) {
    if (!btn) return;
    if (on) { btn.dataset.label = btn.innerHTML; btn.disabled = true; btn.innerHTML = '<span class="spin"></span> Generando…'; }
    else { btn.disabled = false; if (btn.dataset.label) btn.innerHTML = btn.dataset.label; }
}

// ---------- Capa de datos: Firestore + respaldo local ------------------------
// Toda lectura cae al caché local si no hay red; toda escritura queda en el
// equipo y en una cola que se reenvía cuando vuelve la conexión.
const Data = (() => {
    let db = null, online = null, denied = false, persisted = false;
    const listeners = [];
    const TIMEOUT = 15000, LONG = 45000;
    const ck = col => 'opscore_c_' + col;
    // Colecciones pesadas (data plana, evaluaciones, reportes y fotos): NO se copian al almacenamiento del navegador (5 MB),
    // que al llenarse dejaba la app "pensando" y obligaba a borrar la caché de Chrome. Su respaldo sin red es el de Firebase.
    const NOLOCAL = new Set(['zone_data', 'eval_data', 'zone_reports']);
    const memC = {};
    const heavyCol = col => !!db && NOLOCAL.has(col);
    // Copia en memoria de cada colección: se lee del teléfono una sola vez y se guarda en él de a poco (no en cada cambio).
    // Antes cada cambio de una tienda volvía a leer y escribir varios MB del almacenamiento y la app se quedaba "pensando".
    const memL = {}, dirty = new Set(); let saveT = null;
    const readCache = col => {
        if (heavyCol(col)) return { ...(memC[col] || {}) };
        if (!memL[col]) { try { memL[col] = JSON.parse(localStorage.getItem(ck(col))) || {}; } catch (e) { memL[col] = {}; } }
        return { ...memL[col] };
    };
    // Lo local que pasa de ~70 días no hace falta en el teléfono (la nube lo conserva)
    const prune = map => { const lim = Date.now() - 70 * 864e5, out = {}; Object.entries(map).forEach(([k, d]) => { const t = d && (d.updatedAt || d.createdAt || (d.fecha ? Date.parse(d.fecha) : 0)); if (!t || t >= lim) out[k] = d; }); return out; };
    const persistNow = () => {
        clearTimeout(saveT); saveT = null;
        dirty.forEach(col => {
            const map = memL[col] || {};
            try { localStorage.setItem(ck(col), JSON.stringify(map)); }
            catch (e) { freeSpace(); try { memL[col] = prune(map); localStorage.setItem(ck(col), JSON.stringify(memL[col])); } catch (e2) { console.warn('[Central] caché local lleno', e2); } }
        });
        dirty.clear();
    };
    const writeCache = (col, map) => {
        if (heavyCol(col)) { memC[col] = map; return; }
        memL[col] = map; dirty.add(col);
        if (!saveT) saveT = setTimeout(persistNow, 1200);
    };
    try { addEventListener('pagehide', persistNow); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') persistNow(); }); } catch (e) { }
    // Libera el almacenamiento del navegador: borra las copias locales de colecciones pesadas de versiones anteriores
    function freeSpace() {
        try {
            NOLOCAL.forEach(c => localStorage.removeItem(ck(c)));
            ['daily_closures', 'work_plans', 'visit_reports'].forEach(c => { const raw = localStorage.getItem(ck(c)); if (raw && raw.length > 400000) { const pr = prune(memL[c] || JSON.parse(raw)); memL[c] = pr; localStorage.setItem(ck(c), JSON.stringify(pr)); } });
            const q = JSON.parse(localStorage.getItem('opscore_pending') || '[]'); const q2 = q.filter(o => !NOLOCAL.has(o.col)); if (q2.length !== q.length) localStorage.setItem('opscore_pending', JSON.stringify(q2));
        } catch (e) { /* nada que liberar */ }
    }
    const readQueue = () => { try { return JSON.parse(localStorage.getItem('opscore_pending')) || []; } catch (e) { return []; } };
    const writeQueue = q => { try { localStorage.setItem('opscore_pending', JSON.stringify(q)); } catch (e) { /* sin espacio */ } };
    // Sin red no se hace esperar al usuario: 8 s la primera vez, 2,5 s mientras siga sin conexión
    const waitMs = long => navigator.onLine === false ? 50 : long ? LONG : online === false ? 5000 : TIMEOUT;
    const withTimeout = (p, long) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), waitMs(long)))]);
    const setOnline = (v, err) => {
        const d = !v && !!err && err.code === 'permission-denied';      // reglas de Firestore sin publicar
        if (online !== v || denied !== d) { online = v; denied = d; listeners.forEach(fn => fn(v)); }
    };
    const match = (doc, f) => {
        const v = doc[f[0]];
        if (f[1] === '==') return v === f[2];
        if (f[1] === 'in') return f[2].includes(v);
        if (f[1] === '>=') return v >= f[2];
        if (f[1] === '<=') return v <= f[2];
        return true;
    };

    function init() {
        try {
            if (typeof firebase === 'undefined') throw new Error('SDK de Firebase no disponible');
            if (!firebase.apps.length) firebase.initializeApp(FIREBASE_CONFIG);
            db = firebase.firestore();
            // Cola sin conexión del propio Firebase (guardada en el teléfono): lo que no alcanza a subir se envía al volver a abrir
            try { db.enablePersistence({ synchronizeTabs: true }).then(() => { persisted = true; }).catch(e => console.warn('[Central] sin respaldo de Firebase en el equipo', e.code || e.message)); } catch (e) { /* navegador sin IndexedDB */ }
            if (firebase.firestore.setLogLevel) firebase.firestore.setLogLevel('silent');   // sin ruido en consola cuando no hay red
        } catch (e) { console.warn('[Central] Firebase no disponible; modo local.', e.message); db = null; setOnline(false); }
        if (db) freeSpace();
        window.addEventListener('online', flush);
    }

    async function fetch(col, filters = []) {
        const heavy = NOLOCAL.has(col);
        const local = () => Object.values(readCache(col)).filter(d => filters.every(f => match(d, f)));
        if (!db) return { docs: local(), fromServer: false };
        let q = db.collection(col);
        filters.forEach(f => { q = q.where(f[0], f[1], f[2]); });
        try {
            const snap = await withTimeout(q.get(), heavy);
            if (snap.metadata && snap.metadata.fromCache) throw new Error('offline');
            const docs = snap.docs.map(d => ({ ...d.data(), id: d.id }));
            let cache = readCache(col);
            if (!filters.length) {          // lista completa: el servidor manda, salvo lo pendiente de subir
                const pend = readQueue().filter(p => p.col === col && p.op === 'set').map(p => p.id);
                const keep = {}; pend.forEach(id => { if (cache[id]) keep[id] = cache[id]; });
                cache = keep;
            }
            docs.forEach(d => { cache[d.id] = d; });
            writeCache(col, cache);
            setOnline(true);
            return { docs, fromServer: true };
        } catch (e) {
            if (!(heavy && e.message === 'timeout' && navigator.onLine !== false)) setOnline(false, e);
            if (heavy) {          // sin red: lo último que Firebase guardó en el equipo
                try { const sn = await q.get({ source: 'cache' }); const docs = sn.docs.map(d => ({ ...d.data(), id: d.id })); const seen = new Set(docs.map(d => d.id)); local().forEach(d => { if (!seen.has(d.id)) docs.push(d); }); return { docs, fromServer: false }; } catch (e2) { /* sin respaldo */ }
            }
            return { docs: local(), fromServer: false };
        }
    }
    const list = async (col, filters) => (await fetch(col, filters)).docs;

    async function get(col, id) {
        if (db) {
            try {
                const snap = await withTimeout(db.collection(col).doc(id).get(), NOLOCAL.has(col));
                if (snap.metadata && snap.metadata.fromCache && !snap.exists) throw new Error('offline');
                setOnline(true);
                const cache = readCache(col);
                if (snap.exists) { cache[id] = { ...snap.data(), id }; writeCache(col, cache); return cache[id]; }
                return cache[id] && readQueue().some(p => p.col === col && p.id === id) ? cache[id] : null;
            } catch (e) {
                setOnline(false, e);
                if (NOLOCAL.has(col) && !readCache(col)[id]) { try { const sn = await db.collection(col).doc(id).get({ source: 'cache' }); if (sn.exists) return { ...sn.data(), id }; } catch (e2) { /* sin respaldo */ } }
            }
        }
        return readCache(col)[id] || null;
    }

    const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
    const deepMerge = (a, b) => { const o = { ...a }; Object.entries(b || {}).forEach(([k, v]) => { o[k] = isObj(v) && isObj(a[k]) ? deepMerge(a[k], v) : v; }); return o; };
    async function set(col, id, data, merge = true) {
        const cache = readCache(col);
        cache[id] = merge ? { ...deepMerge(cache[id] || {}, data), id } : { ...data, id };       // igual que Firestore: los mapas se unen
        writeCache(col, cache);
        const payload = JSON.parse(JSON.stringify(data)); delete payload.id;       // Firestore no admite valores undefined
        if (db) {
            try { await withTimeout(db.collection(col).doc(id).set(payload, { merge }), NOLOCAL.has(col)); setOnline(true); return { synced: true }; }
            catch (e) { const bad = e && /invalid-argument|resource-exhausted|too large|exceeds/i.test((e.code || '') + ' ' + (e.message || '')); if (!bad) setOnline(false, e); if (bad) return { synced: false, error: e.code || e.message }; if (!denied && NOLOCAL.has(col)) return { synced: false, error: '' }; retryLater(); }      // sin respuesta: además de la cola de Firebase, queda en la cola de la app (se reenvía sola)      // Firebase ya lo tiene en su cola y lo sube solo
        }
        const q = readQueue().filter(p => !(p.col === col && p.id === id && p.op === 'set' && !merge));
        q.push({ op: 'set', col, id, data: payload, merge: !!merge }); writeQueue(q);
        return { synced: false };
    }

    // Varias escrituras de una vez (lotes de 400): datos de demostración, ajustes masivos
    async function commit(ops) {
        for (let i = 0; i < ops.length; i += 400) {
            const b = db.batch();
            ops.slice(i, i + 400).forEach(o => {
                const ref = db.collection(o.col).doc(o.id);
                if (o.op === 'del') b.delete(ref); else b.set(ref, o.data, { merge: !!o.merge });
            });
            await withTimeout(b.commit(), ops.some(o => NOLOCAL.has(o.col)));
        }
    }
    async function batch(ops) {                // ops: [{ op:'set'|'del', col, id, data, merge }]
        const caches = {};
        ops.forEach(o => {
            const c = caches[o.col] = caches[o.col] || readCache(o.col);
            if (o.op === 'del') delete c[o.id];
            else c[o.id] = o.merge ? { ...(c[o.id] || {}), ...o.data, id: o.id } : { ...o.data, id: o.id };
        });
        Object.keys(caches).forEach(col => writeCache(col, caches[col]));
        const clean = ops.map(o => {
            const d = o.data ? JSON.parse(JSON.stringify(o.data)) : null; if (d) delete d.id;
            return o.op === 'del' ? { op: 'del', col: o.col, id: o.id } : { op: 'set', col: o.col, id: o.id, data: d, merge: !!o.merge };
        });
        if (db) {
            try { await commit(clean); setOnline(true); return { synced: true }; }
            catch (e) { const bad = e && /invalid-argument|resource-exhausted|too large|exceeds/i.test((e.code || '') + ' ' + (e.message || '')); if (!bad) setOnline(false, e); if (bad) return { synced: false, error: e.code || e.message }; if (!denied && clean.some(o => NOLOCAL.has(o.col))) return { synced: false, error: '' }; retryLater(); }      // sin respuesta: además de la cola de Firebase, queda en la cola de la app (se reenvía sola)
        }
        writeQueue(readQueue().concat(clean));
        return { synced: false };
    }

    async function del(col, id) {
        const cache = readCache(col); delete cache[id]; writeCache(col, cache);
        if (db) {
            try { await withTimeout(db.collection(col).doc(id).delete()); setOnline(true); return { synced: true }; }
            catch (e) { const bad = e && /invalid-argument|resource-exhausted|too large|exceeds/i.test((e.code || '') + ' ' + (e.message || '')); if (!bad) setOnline(false, e); if (bad) return { synced: false, error: e.code || e.message }; if (!denied && NOLOCAL.has(col)) return { synced: false, error: '' }; retryLater(); }      // sin respuesta: además de la cola de Firebase, queda en la cola de la app (se reenvía sola)
        }
        const q = readQueue(); q.push({ op: 'del', col, id }); writeQueue(q);
        return { synced: false };
    }

    // Reintento automático de lo que quedó en la cola (cierres, tiendas…) mientras la app siga abierta
    let retryT = null;
    const retryLater = () => { if (!retryT) retryT = setTimeout(() => { retryT = null; flush().then(() => { if (readQueue().length) retryLater(); }); }, 20000); };
    const pending = () => readQueue().length;
    let flushing = false;
    async function flush() {                // reenvía lo pendiente, por lotes; al primer fallo se detiene
        if (!db || flushing) return;
        flushing = true; let sent = 0;
        try {
            for (;;) {
                const q = readQueue(); if (!q.length) break;
                const part = q.slice(0, 400);
                // Un cambio guardado hace tiempo en este equipo no pisa uno más nuevo que otra persona ya subió
                const fresh = [];
                for (const o of part) {
                    if (o.op === 'set' && o.data && (o.data.demo === true || o.data.demoConfig === true || o.col === 'opscore_config' && o.id === 'demo')) continue;   // datos de prueba: nunca a la nube
                    if (o.op === 'set' && o.data && o.data.updatedAt) {
                        try { const sn = await withTimeout(db.collection(o.col).doc(o.id).get()); const cur = sn.exists ? sn.data() : null; if (cur && (cur.updatedAt || 0) > o.data.updatedAt) continue; } catch (e) { throw e; }
                    }
                    fresh.push(o);
                }
                if (fresh.length) await commit(fresh);
                writeQueue(readQueue().slice(part.length)); sent += part.length; setOnline(true);
            }
        } catch (e) { setOnline(false, e); }
        flushing = false;
        if (sent) toast(`${sent} registro(s) pendientes sincronizados`, 'ok');
    }

    function watch(col, cb) {               // tiempo real para colecciones pequeñas
        if (!db) return () => { };
        try {
            return db.collection(col).onSnapshot(snap => {
                if (snap.metadata.fromCache) return;
                const pend = readQueue().filter(p => p.col === col && p.op === 'set').map(p => p.id);
                const old = readCache(col), cache = {};
                pend.forEach(id => { if (old[id]) cache[id] = old[id]; });
                snap.docs.forEach(d => { cache[d.id] = { ...d.data(), id: d.id }; });
                writeCache(col, cache); setOnline(true);
                let changed = null; try { changed = snap.docChanges().map(c => c.doc.id); } catch (e) { }
                cb(Object.values(cache), changed);
            }, err => console.warn('[Central] watch', col, err.code || err.message));
        } catch (e) { return () => { }; }
    }

    // Tiempo real de una consulta (p. ej. la data plana de mis zonas): avisa cada vez que alguien sube algo nuevo
    function watchQuery(col, filters, cb) {
        if (!db) return () => { };
        try {
            let q = db.collection(col); filters.forEach(f => { q = q.where(f[0], f[1], f[2]); });
            return q.onSnapshot(snap => { if (snap.metadata.fromCache || snap.metadata.hasPendingWrites) return; setOnline(true); cb(snap.docs.map(d => ({ ...d.data(), id: d.id }))); }, err => console.warn('[Central] watch', col, err.code || err.message));
        } catch (e) { return () => { }; }
    }

    // Archivos pesados (fotos en base64): van directo a Firestore, sin la caché del navegador (no cabrían en ella).
    // Sin señal, Firebase los deja en su cola del teléfono y los sube solo al volver la conexión.
    const mem = {};
    const memList = (col, filters) => Object.values(mem[col] || {}).filter(d => filters.every(f => match(d, f)));
    async function setRaw(col, id, data) {
        (mem[col] = mem[col] || {})[id] = { ...data, id };
        if (!db) return { synced: false };
        const payload = JSON.parse(JSON.stringify(data)); delete payload.id;
        try { await withTimeout(db.collection(col).doc(id).set(payload), true); setOnline(true); return { synced: true }; }
        catch (e) {
            if (e && (e.code === 'invalid-argument' || /maximum|exceeds|too large/i.test(e.message || ''))) { delete mem[col][id]; throw new Error('El archivo quedó muy pesado para la nube (máximo 1 MB por documento). Prueba con otra foto o súbelo como foto en vez de PDF.'); }
            setOnline(false, e); return { synced: false, denied };
        }
    }
    async function listRaw(col, filters = []) {
        if (!db) return memList(col, filters);
        let q = db.collection(col); filters.forEach(f => { q = q.where(f[0], f[1], f[2]); });
        try {
            const snap = await withTimeout(q.get(), true); setOnline(true);
            const docs = snap.docs.map(d => ({ ...d.data(), id: d.id }));
            memList(col, filters).forEach(m => { if (!docs.some(d => d.id === m.id)) docs.push(m); });   // lo recién subido que aún no llega
            return docs;
        } catch (e) {
            setOnline(false, e);
            try { const snap = await q.get({ source: 'cache' }); const docs = snap.docs.map(d => ({ ...d.data(), id: d.id })); return docs.length ? docs : memList(col, filters); }
            catch (e2) { return memList(col, filters); }
        }
    }
    async function getRaw(col, id) {
        if (mem[col] && mem[col][id]) return mem[col][id];
        if (memC[col] && memC[col][id]) return memC[col][id];
        if (!db) return null;
        try { const sn = await withTimeout(db.collection(col).doc(id).get(), true); setOnline(true); return sn.exists ? { ...sn.data(), id } : null; }
        catch (e) { setOnline(false, e); try { const sn = await db.collection(col).doc(id).get({ source: 'cache' }); return sn.exists ? { ...sn.data(), id } : null; } catch (e2) { return null; } }
    }
    // Lectura directa del servidor (sin caché): para confirmar que algo ya quedó en la nube
    async function serverGet(col, id) {
        if (!db) return null;
        const sn = await withTimeout(db.collection(col).doc(id).get({ source: 'server' }), true); setOnline(true);
        return sn.exists ? { ...sn.data(), id } : null;
    }
    async function delRaw(col, id) {
        if (mem[col]) delete mem[col][id];
        if (!db) return { synced: false };
        try { await withTimeout(db.collection(col).doc(id).delete()); setOnline(true); return { synced: true }; }
        catch (e) { setOnline(false, e); return { synced: false }; }
    }

    return {
        init, fetch, list, get, set, del, batch, flush, watch, watchQuery, serverGet, setRaw, persisted: () => persisted, online: () => online, listRaw, getRaw, delRaw, hasCloud: () => !!db, denied: () => denied,
        local: col => Object.values(readCache(col)),
        pending, retryLater,
        dropLocal: () => { Object.keys(memL).forEach(k => delete memL[k]); dirty.clear(); clearTimeout(saveT); saveT = null; },
        persistNow,
        seedLocal: (col, docs) => { const c = readCache(col); docs.forEach(d => { if (!c[d.id]) c[d.id] = d; }); writeCache(col, c); },
        onStatus: fn => { listeners.push(fn); if (online !== null) fn(online); },
        pending: () => readQueue().length
    };
})();

// ---------- Estado global ----------------------------------------------------
const State = {
    stores: [], zones: [], staff: [],
    auth: { ...DEFAULT_MASTER_HASH },
    rates: JSON.parse(JSON.stringify(DEFAULT_RATES)),
    comisiones: JSON.parse(JSON.stringify(DEFAULT_COMISIONES)),
    cadenas: { off: [] },          // cadenas que NO se trabajan (global, la fija el administrador)
    radar: JSON.parse(JSON.stringify(DEFAULT_RADAR)),   // umbrales y referencias foco del radar de asesores
    chainView: [],                 // cadenas que cada persona oculta de su análisis (solo en su equipo)
    demo: null, session: null, tab: null, zoneSnaps: {}
};
const Modules = {};                         // cada archivo de módulo registra aquí su render
const registerModule = (id, mod) => { Modules[id] = mod; };

const storeById = id => State.stores.find(s => s.id === id) || null;
const currentStore = () => State.session && State.session.type === 'store' ? storeById(State.session.storeId) : null;
const isAllZones = () => { const s = State.session; return !!s && (s.rol === 'admin' || (s.rol === 'gerente' && !s.regional && (!s.zona || s.zona === 'NACIONAL'))); };
// Alcance: supervisor y formador ven su zona; coordinador (y gerente regional) todas las zonas de su regional
const myZones = () => {
    const s = State.session; if (!s) return [];
    const reg = s.regional || ((s.rol === 'coordinador' || s.rol === 'gerente') ? zoneRegional(s.zona) : '');
    const ofReg = reg ? State.zones.filter(z => z.regional === reg).map(z => z.nombre) : [];
    const own = s.rol === 'coordinador' ? State.zones.filter(z => z.createdBy === s.userId).map(z => z.nombre) : [];
    return [...new Set([s.zona, ...ofReg, ...own].filter(z => z && z !== 'NACIONAL'))];
};
const myRegional = () => { const s = State.session; return s ? (s.regional || zoneRegional(s.zona) || '') : ''; };
const scopedRegionales = () => isAllZones() ? regionales() : [...new Set(myZones().map(zoneRegional).filter(Boolean))].sort();
const inScope = zona => isAllZones() || myZones().includes(zona);
// ---------- Cadenas de trabajo ----------------------------------------------------
// La data nacional trae de todo (retail, IR, independientes…). El administrador elige qué cadenas se
// trabajan; las demás salen de rankings, central, plan y evaluaciones, pero sus ventas quedan guardadas.
// Cadena para reportes: Alkosto y Ktronix son la misma cadena (Corbeta) y en los reportes van juntas como ALKOSTO KTRONIX;
// en el resto de la app (logo, tienda, filtros de datos) cada una conserva su nombre.
const CHAIN_GROUPS = { alkosto: 'alkosto-ktronix', ktronix: 'alkosto-ktronix' };
const chainGroupLabel = k => k === 'alkosto-ktronix' ? 'ALKOSTO KTRONIX' : (CHAINS[k] ? CHAINS[k].name.toUpperCase() : String(k).replace(/^x:/, '').toUpperCase());
const chainGroup = st => { const k = normLogoKey(st && st.logoKey); if (CHAIN_GROUPS[k]) return { key: CHAIN_GROUPS[k], label: chainGroupLabel(CHAIN_GROUPS[k]) }; return k !== 'otro' ? { key: k, label: CHAINS[k].name.toUpperCase() } : { key: 'x:' + (slug(st && st.cadena) || 'sin_cadena'), label: String((st && st.cadena) || 'SIN CADENA').toUpperCase() }; };
// Logo de una cadena de reporte (Alkosto Ktronix lleva los dos logos)
const chainGroupLogo = (k, cls) => k === 'alkosto-ktronix' ? `<span class="row" style="gap:3px;flex-wrap:nowrap;display:inline-flex">${chainLogo('alkosto', 'Alkosto', cls)}${chainLogo('ktronix', 'Ktronix', cls)}</span>` : chainLogo(CHAINS[k] ? k : 'otro', chainGroupLabel(k), cls);
const chainOn = st => !State.cadenas.off.includes(chainGroup(st).key);
const chainViewOn = st => !State.chainView.includes(chainGroup(st).key);
const chainViewKey = () => 'opscore_cv_' + ((State.session && (State.session.userId || State.session.storeId)) || 'x');
const loadChainView = () => { try { State.chainView = JSON.parse(localStorage.getItem(chainViewKey())) || []; } catch (e) { State.chainView = []; } };
const scopedStoresAll = () => State.stores.filter(s => inScope(s.zona)).sort((a, b) => a.tienda.localeCompare(b.tienda, 'es'));
const scopedStores = () => scopedStoresAll().filter(chainOn);
// Cadenas presentes en una lista de tiendas: [{ key, label, official, pdv, units }]
function chainList(stores, units = {}) {
    const m = {};
    stores.forEach(s => { const g = chainGroup(s); const c = m[g.key] = m[g.key] || { key: g.key, label: g.label, official: !g.key.startsWith('x:'), pdv: 0, units: 0 }; c.pdv++; });
    Object.keys(m).forEach(k => { m[k].units = int(units[k]); });
    return Object.values(m).sort((a, b) => (b.official - a.official) || (b.pdv - a.pdv) || a.label.localeCompare(b.label, 'es'));
}
// Selector de cadenas. global = true (administrador): cambia las cadenas de trabajo de toda la app.
// global = false: solo oculta cadenas en el análisis de esta persona (dentro de lo que el administrador dejó activo).
function openChainPicker(opts = {}) {
    const global = !!opts.global;
    const base = global ? State.stores.slice() : scopedStores();
    const list = chainList(base, opts.units || {});
    let off = new Set(global ? State.cadenas.off : State.chainView);
    const m = openModal(`<h3 class="modal-title">🏷️ ${global ? 'Cadenas de trabajo' : 'Cadenas en mi análisis'}</h3>
        <p class="mute">${global ? 'Marca las cadenas que <b>sí se trabajan</b>. Las demás (por ejemplo IR o tiendas independientes) salen del análisis, la central, el plan y las evaluaciones <b>de toda la app</b>, pero su data queda guardada y vuelven en cuanto las marques.' : 'Marca las cadenas que quieres ver en este análisis. Solo cambia tu vista; el administrador define cuáles se trabajan en toda la app.'}</p>
        <div class="row wrap" style="gap:8px;margin:10px 0">
            <input class="input grow" id="cp-q" placeholder="Buscar cadena…">
            <button class="btn btn-ghost" id="cp-all">Todas</button><button class="btn btn-ghost" id="cp-off">Ninguna</button><button class="btn btn-ghost" id="cp-off7">Solo las 7 oficiales</button>
        </div>
        <div class="chain-grid" id="cp-grid">${list.map(c => `<label class="chain-it" data-q="${esc(slug(c.label))}"><input type="checkbox" data-k="${esc(c.key)}" ${off.has(c.key) ? '' : 'checked'}><span><b>${esc(c.label)}</b><small>${c.pdv} PDV${c.units ? ' · ' + c.units + ' uds en la data' : ''}${c.official ? '' : ' · otra'}</small></span></label>`).join('')}</div>
        <p class="hint" id="cp-sum"></p>
        <div class="row end" style="margin-top:14px"><button class="btn btn-ghost" id="cp-cancel">Cancelar</button><button class="btn btn-primary" id="cp-save">${global ? 'Guardar para toda la app' : 'Aplicar'}</button></div>`, { wide: true });
    const boxes = () => $$('#cp-grid input', m);
    const sumTxt = () => { const on = boxes().filter(b => b.checked).length; const pdv = list.filter(c => boxes().some(b => b.dataset.k === c.key && b.checked)).reduce((a, c) => a + c.pdv, 0); $('#cp-sum', m).textContent = `${on} de ${list.length} cadenas · ${pdv} de ${base.length} PDV`; };
    $('#cp-grid', m).onchange = sumTxt; sumTxt();
    $('#cp-q', m).oninput = e => { const q = slug(e.target.value); $$('.chain-it', m).forEach(l => { l.hidden = !!q && !l.dataset.q.includes(q); }); };
    $('#cp-all', m).onclick = () => { boxes().forEach(b => b.checked = true); sumTxt(); };
    $('#cp-off', m).onclick = () => { boxes().forEach(b => b.checked = false); sumTxt(); };
    $('#cp-off7', m).onclick = () => { boxes().forEach(b => b.checked = !b.dataset.k.startsWith('x:')); sumTxt(); };
    $('#cp-cancel', m).onclick = () => closeModal(m);
    $('#cp-save', m).onclick = async () => {
        const nOff = boxes().filter(b => !b.checked).map(b => b.dataset.k);
        if (boxes().every(b => !b.checked)) return toast('Deja al menos una cadena marcada.', 'warn');
        if (global) {
            // Se conservan las cadenas que no aparecen en la lista (por ejemplo, de tiendas que se agreguen después)
            State.cadenas = { off: nOff };
            try { await Data.set(COL.config, 'cadenas', { off: nOff, updatedAt: Date.now(), updatedBy: (State.session && State.session.nombre) || '' }, false); } catch (e) { console.error(e); }
        } else { State.chainView = nOff; try { localStorage.setItem(chainViewKey(), JSON.stringify(nOff)); } catch (e) { /* sin almacenamiento */ } }
        closeModal(m); toast(global ? 'Cadenas de trabajo guardadas' : 'Vista aplicada', 'ok');
        if (opts.onDone) opts.onDone();
    };
}

// Lista de asesores asignados al PDV: la configurada; si nunca se configuró, la que trae la data base.
// asesoresVacio = la lista quedó vacía a propósito (todos salieron): no se vuelve a la data base.
const advCfg = st => (st && Array.isArray(st.asesores) && (st.asesores.length || st.asesoresVacio)) ? st.asesores : ((st && st.asesoresSeed) || []);
// ---------- Asesores activos y retirados ---------------------------------------------
// Un asesor que renuncia puede seguir apareciendo en la data. Se marca como retirado en la tienda: sale de
// rankings, HC, calculadora y evaluaciones, pero sus unidades siguen sumando a la venta de la tienda y la zona.
const _ankC = new Map();
const advNameKey = n => { const k = String(n == null ? '' : n); let v = _ankC.get(k); if (v === undefined) { v = slug(k).split('_').filter(Boolean).sort().join('_'); if (_ankC.size > 5000) _ankC.clear(); _ankC.set(k, v); } return v; };
// Solo números de cédula: un código con letras (ej. el código DCR "CO2026446") no es cédula y no se usa para cruzar
const advDigits = c => { const t = String(c || '').trim(); return /[a-z]/i.test(t.replace(/^(C\.?\s*C|C\.?\s*E|T\.?\s*I|P\.?\s*P\.?\s*T)\.?\s*[:#.-]?\s*(?=\d)/i, '')) ? '' : t.replace(/\D/g, ''); };
// Dos registros son la misma persona si comparten cédula o si su nombre (o algún alias con el que se unieron) coincide sin importar el orden
const sameAdvisor = (a, b) => {
    const ca = advDigits(a.cedula), cb = advDigits(b.cedula);
    if (ca.length >= 5 && cb.length >= 5 && ca === cb) return true;
    const ka = [a.nombre, ...(a.nombres || [])].map(advNameKey).filter(Boolean), kb = [b.nombre, ...(b.nombres || [])].map(advNameKey).filter(Boolean);
    if (ca.length >= 5 && cb.length >= 5) return ka.some(k => k.split('_').length >= 3 && kb.includes(k));   // cédulas distintas (una mal digitada en la malla o la data): mismo nombre completo = misma persona
    return ka.some(k => kb.includes(k));
};
// "Mariana Hoyos" y "Mariana Hoyos Sepulveda" (data) son la misma persona al unir la lista de la tienda con la data
const nameSubset = (a, b) => { const A = advNameKey(a).split('_').filter(Boolean), B = advNameKey(b).split('_').filter(Boolean), [s, l] = A.length <= B.length ? [A, B] : [B, A]; return s.length >= 2 && s.every(x => l.includes(x)); };
// Mismo nombre con una letra de más o de menos ("Girarldo"/"Giraldo", "Patermina"/"Paternina"): todas las palabras del nombre
// más corto (mínimo 3) están en el otro, iguales o con 1 letra de diferencia (2 en palabras largas)
const _lev = (a, b) => { if (Math.abs(a.length - b.length) > 2) return 9; const d = Array.from({ length: b.length + 1 }, (_, k) => k); for (let i = 1; i <= a.length; i++) { let prev = d[0]; d[0] = i; for (let k = 1; k <= b.length; k++) { const t = d[k]; d[k] = Math.min(d[k] + 1, d[k - 1] + 1, prev + (a[i - 1] === b[k - 1] ? 0 : 1)); prev = t; } } return d[b.length]; };
const nameClose = (a, b) => { const A = advNameKey(a).split('_').filter(Boolean), B = advNameKey(b).split('_').filter(Boolean), [S, L] = A.length <= B.length ? [A, B] : [B, A]; if (S.length < 3) return false; const used = new Set(); return S.every(t => { const k = L.findIndex((x, i) => !used.has(i) && (x === t || (Math.min(x.length, t.length) >= 4 && _lev(x, t) <= (Math.min(x.length, t.length) >= 7 ? 2 : 1)))); if (k < 0) return false; used.add(k); return true; }); };
// Retirado: en la tienda o en CUALQUIER tienda (un retiro saca al asesor de todas, también los hechos antes de la v1.15).
// Si luego se reactiva en una tienda, esa reactivación manda (asesoresReact).
let _bajasRef = null, _bajasAll = [];
const allBajas = () => { if (_bajasRef !== State.stores) { _bajasRef = State.stores; _bajasAll = State.stores.flatMap(s => (s.bajas || []).map(b => ({ ...b, sid: s.id, at: b.at || 0 }))); } return _bajasAll; };
// Eliminados: el nombre desaparece de toda la app (listas, rankings, calculadora, evaluaciones, gestión); lo que vendió
// sigue sumando a la tienda, la zona y el cierre del mes. Se guarda en la tienda donde se eliminó y vale para todas.
let _elimRef = null, _elimAll = [];
const allElim = () => { if (_elimRef !== State.stores) { _elimRef = State.stores; _elimAll = State.stores.flatMap(s => (s.eliminados || []).map(e => ({ ...e, sid: s.id }))); } return _elimAll; };
const resetAdvCache = () => { _elimRef = null; _bajasRef = null; };
const isElim = (nombre, cedula) => { const p = { nombre, cedula }; return allElim().some(e => sameAdvisor(e, p) || (e.nombres || []).some(n => sameAdvisor({ nombre: n, cedula: e.cedula }, p))); };
const isBaja = (st, nombre, cedula) => {
    const p = { nombre, cedula };
    if (isElim(nombre, cedula)) return true;
    if (((st && st.bajas) || []).some(b => sameAdvisor(b, p))) return true;
    const g = allBajas().filter(b => sameAdvisor(b, p)); if (!g.length) return false;
    const react = ((st && st.reactivados) || []).find(r => sameAdvisor(r, p));
    return !(react && react.at >= Math.max(...g.map(b => b.at)));
};
const isPseudoAdvisor = n => !n || n === 'Sin asesor' || /^Formador/i.test(n) || /^Asesor\s*\d+$/i.test(String(n).trim());     // 'Asesor 1…' = nombres de prueba
// Todos los asesores conocidos de una tienda (configurados + semilla + data de zona + retirados) con su venta y estado
function storeAdvisors(st) {
    const out = [];
    const push = (nombre, cedula) => {
        if (isPseudoAdvisor(nombre) || isElim(nombre, cedula)) return null;
        const probe = { nombre, cedula };
        let a = out.find(x => sameAdvisor(x, probe));
        if (!a) a = out.find(x => { const cx = advDigits(x.cedula), cp = advDigits(cedula); return !(cx.length >= 5 && cp.length >= 5 && cx !== cp) && x.alias.some(n => nameSubset(n, nombre)); });
        if (!a) { a = { nombre, cedula: advDigits(cedula), total: 0, ventas: {}, alias: [nombre] }; out.push(a); }
        else { if (!a.cedula && cedula) a.cedula = advDigits(cedula); if (!a.alias.includes(nombre)) a.alias.push(nombre); }
        return a;
    };
    // Asignados al PDV: los de la tienda (o, si nunca se configuró, los que trae la data base). Solo ellos cuentan como asesores
    // de la tienda; quien aparece en la data sin estar asignado vende para la tienda pero no entra a rankings ni comparativos.
    const cfg = advCfg(st);
    cfg.forEach(n => { const a = push(n, (st.cedulas || {})[n]); if (a) a.asignado = true; });
    const Z = typeof ZoneData !== 'undefined' ? ZoneData.forStore(st.id) : null;
    const addV = (a, x) => { if (x.dr) { a.dr = { ...(a.dr || {}) }; Object.entries(x.dr).forEach(([k, v]) => { a.dr[k] = (a.dr[k] || 0) + v; }); } if (x.drr) { a.drr = JSON.parse(JSON.stringify(a.drr || {})); Object.entries(x.drr).forEach(([d, r]) => { const o = a.drr[d] = a.drr[d] || {}; Object.entries(r).forEach(([k, v]) => { o[k] = (o[k] || 0) + v; }); }); } if (x.lastAt && (x.lastAt > (a.lastAt || ''))) a.lastAt = x.lastAt; a.total += x.total || 0; a.ventas = { ...(a.ventas || {}) }; Object.entries(x.ventas || {}).forEach(([k, v]) => { a.ventas[k] = (a.ventas[k] || 0) + (v || 0); }); a.sem = { ...(a.sem || {}) }; Object.entries(x.sem || {}).forEach(([k, v]) => { a.sem[k] = (a.sem[k] || 0) + (v || 0); }); a.semRef = JSON.parse(JSON.stringify(a.semRef || {})); Object.entries(x.semRef || {}).forEach(([w, r]) => { const o = a.semRef[w] = a.semRef[w] || {}; Object.entries(r).forEach(([k, v]) => { o[k] = (o[k] || 0) + v; }); }); };
    if (Z && Z.asesores) Object.values(Z.asesores).forEach(x => { const a = push(x.nombre, x.cedula); if (a) addV(a, x); });
    // Accesorios que paga el plan, por asesor (de la data DCR): se unen al asesor que ya existe; quien solo vendió accesorios no se crea
    if (Z && Z.accAs) Object.entries(Z.accAs).forEach(([n, x]) => {
        const probe = { nombre: n, cedula: x.cedula }, a = out.find(o => sameAdvisor(o, probe)) || out.find(o => { const cx = advDigits(o.cedula), cp = advDigits(x.cedula); return !(cx.length >= 5 && cp.length >= 5 && cx !== cp) && o.alias.some(al => nameSubset(al, n)); });
        if (a) { a.acc = { ...(a.acc || {}) }; Object.entries(x.acc || {}).forEach(([k, v]) => { a.acc[k] = (a.acc[k] || 0) + (v || 0); }); }
    });
    (st.bajas || []).forEach(b => push(b.nombre, b.cedula));
    out.forEach(a => { a.activo = !isBaja(st, a.nombre, a.cedula) && !a.alias.some(n => isBaja(st, n, a.cedula)); });
    // Asesor de apoyo en otra tienda (vendió aquí pero su meta está en otra tienda de la zona): sus unidades siguen en la venta
    // de esta tienda, pero como asesor se mide en su tienda de origen, donde se le suma lo que vendió aquí (igual que el seguimiento por asesor)
    const listed = (s, a) => s.metasAsesor && Object.keys(s.metasAsesor).some(k => a.alias.some(n => sameAdvisor({ nombre: k }, { nombre: n })));
    out.forEach(a => {
        if (st.metasAsesor && !listed(st, a)) { const home = State.stores.find(s => s.id !== st.id && s.zona === st.zona && listed(s, a)); if (home) { a.home = home.id; a.homeTienda = home.tienda; } }
    });
    // Lo que el asesor vendió en OTRAS tiendas de la zona (cargado en la tienda donde estuvo antes, apoyo, traslado) también es suyo:
    // se suma a su panel (Mi central, calculadora, rankings). La venta de la tienda donde se cargó no cambia.
    const ZS = State.zoneSnaps && State.zoneSnaps[st.zona];
    const assignedIn = (o, a) => advCfg(o).some(n => a.alias.some(al => sameAdvisor({ nombre: n, cedula: (o.cedulas || {})[n] }, { nombre: al, cedula: a.cedula })));
    if (ZS && ZS.stores) out.filter(a => !a.home && (a.asignado || listed(st, a))).forEach(a => {
        Object.entries(ZS.stores).forEach(([sid, S]) => {
            if (sid === st.id) return; const other = storeById(sid); if (!other || listed(other, a) || assignedIn(other, a)) return;
            Object.values(S.asesores || {}).forEach(x => { if (a.alias.some(n => sameAdvisor({ nombre: n, cedula: a.cedula }, { nombre: x.nombre, cedula: x.cedula }))) { addV(a, x); (a.otras = a.otras || []).push({ tienda: other.tienda, total: x.total || 0 }); } });
        });
    });
    // Vigencia del mes en curso: si la tienda tiene la malla de este mes, quien está asignado solo sigue visible si aparece en esa malla
    // como vigente, si vendió este mes (DCR) o si un líder lo agregó este mes. Así una lista vieja (semilla, restauración o una
    // escritura atrasada de otro equipo) no devuelve a quien ya salió de la compañía. Sin malla de la tienda, no se filtra.
    if (viewYM() === todayStr().slice(0, 7)) {
        const V = mallaVigentes(st);
        if (V) return out.filter(a => { if (!a.asignado || !a.activo) return true; const vende = (a.total || 0) > 0 || Object.keys(a.dr || {}).length > 0; return vende || V(a) || altaMes(st, a); });
    }
    return out;
}
// Malla de la tienda para el mes en curso: devuelve una función (asesor → ¿vigente?) o null si la tienda no tiene malla de este mes.
// Un promotor cuya fila quedó en VACANTE o RETIRADO hasta hoy ya no cuenta (malla.fuera).
function mallaVigentes(st) {
    const M = typeof DayStatus !== 'undefined' ? DayStatus.mallaOf(st) : null; if (!M) return null;
    const mes = todayStr().slice(0, 7);
    if (st.__mvRaw !== st.malla.data || st.__mvMes !== mes) {
        st.__mvRaw = st.malla.data; st.__mvMes = mes;
        let C = {}, F = []; try { C = JSON.parse(st.malla.ced || '{}'); } catch (e) { } try { F = JSON.parse(st.malla.fuera || '[]'); } catch (e) { }
        const names = Object.keys(M).filter(n => Object.keys(M[n] || {}).some(d => d.slice(0, 7) === mes));
        st.__mv = names.length ? names.filter(n => !F.includes(n)).map(n => ({ nombre: n, cedula: C[n] || '' })) : null;
    }
    const L = st.__mv; if (!L) return null;
    return a => L.some(p => a.alias.some(al => sameAdvisor({ nombre: p.nombre, cedula: p.cedula }, { nombre: al, cedula: a.cedula }) || nameSubset(p.nombre, al) || nameClose(p.nombre, al)));
}
// Altas hechas a mano por un líder en el mes (agregar, asignar, reactivar): cuentan como vigentes aunque aún no estén en la malla ni vendan
const altaMes = (st, a) => (st.altas || []).some(x => x.mes === todayStr().slice(0, 7) && a.alias.some(n => sameAdvisor({ nombre: x.nombre }, { nombre: n })));
const altasUpd = (st, nombres) => { const mes = todayStr().slice(0, 7), L = (st.altas || []).filter(x => x.mes === mes); nombres.forEach(n => { if (!L.some(x => sameAdvisor({ nombre: x.nombre }, { nombre: n }))) L.push({ nombre: n, mes, at: Date.now() }); }); return L; };
const activeAdvisors = st => storeAdvisors(st).filter(a => a.activo && !a.home && a.asignado);
// Asesores que reportan en la tienda (cierre, parcial): los asignados y activos, también cuando la tienda nunca se configuró
// y la lista viene de la data base (antes el cierre solo miraba la lista configurada y pedía "asignar un asesor").
const storeAdvNames = st => st ? storeAdvisors(st).filter(a => a.activo && a.asignado).map(a => a.nombre) : [];
// ---------- Altas automáticas de asesores -------------------------------------------------
// 1) MALLA del mes: quien aparece con turnos en un PDV queda asignado ahí. Si estaba retirado o eliminado, se reactiva
//    (reingreso). Si estaba asignado en otra tienda que también viene en la malla y allá ya no aparece, se mueve.
// 2) DATA DCR del mes en curso: quien vende en un PDV (2 o más unidades) y no está asignado en ninguna tienda, se asigna
//    a ese PDV. La data nunca reactiva a un retirado ni a un eliminado (eso lo hace la malla o un líder a mano).
const advLike = (a, p) => a.alias.some(n => { const ca = advDigits(a.cedula), cp = advDigits(p.cedula); if (ca.length >= 5 && cp.length >= 5) return ca === cp || sameAdvisor({ nombre: n, cedula: ca }, p) || nameClose(n, p.nombre); return sameAdvisor({ nombre: n }, { nombre: p.nombre }) || nameSubset(n, p.nombre) || nameClose(n, p.nombre); });
const advBase = st => advCfg(st).slice();
function advSyncOps(items, opts = {}) {
    // items: [{ st, nombre, cedula, src: 'malla'|'dcr' }]; opts.mallaCover: Map storeId -> [promotores vigentes en la malla de esa tienda] (solo las tiendas que trae el archivo); opts.sinCruzar: personas de filas sin tienda reconocida
    const by = (State.session && State.session.nombre) || '', at = Date.now(), upd = {}, log = { nuevos: [], reingresos: [], movidos: [], salen: [], renombrados: [], tiendasFuera: [], protegidos: [] };
    const U = st => (upd[st.id] = upd[st.id] || { st, asesores: advBase(st), cedulas: { ...(st.cedulas || {}) }, bajas: (st.bajas || []).slice(), reactivados: (st.reactivados || []).slice(), eliminados: (st.eliminados || []).slice(), metasAsesor: { ...(st.metasAsesor || {}) }, ch: false });
    const assignedIn = (st, p) => { const u = upd[st.id]; return (u ? u.asesores : advBase(st)).some(n => advLike({ alias: [n], cedula: (st.cedulas || {})[n] }, p)); };
    items.forEach(p => {
        const st = p.st; if (!st || isPseudoAdvisor(p.nombre)) return;
        const elim = isElim(p.nombre, p.cedula), baja = isBaja(st, p.nombre, p.cedula);
        if (p.src === 'dcr') {
            if (elim || baja) return;
            if ((opts._asg = opts._asg || State.stores.flatMap(o => storeAdvisors(o).filter(a => a.asignado))).some(a => advLike(a, p))) return;
        }
        const u = U(st);
        // Mismo asesor escrito distinto en la tienda (letra de más o de menos): queda el nombre de la malla, con su meta
        if (p.src === 'malla') { const old = u.asesores.find(n => n !== p.nombre && !sameAdvisor({ nombre: n }, { nombre: p.nombre }) && advLike({ alias: [n], cedula: u.cedulas[n] }, p)); if (old && nameClose(old, p.nombre)) { u.asesores = u.asesores.map(n => n === old ? p.nombre : n); if (u.metasAsesor[old] != null) { u.metasAsesor[p.nombre] = u.metasAsesor[old]; delete u.metasAsesor[old]; } delete u.cedulas[old]; u.ch = true; log.renombrados.push(`${old} → ${p.nombre} (${st.tienda})`); } }
        if (!assignedIn(st, p)) { u.asesores.push(p.nombre); u.ch = true; (elim || baja ? log.reingresos : log.nuevos).push(`${p.nombre} (${st.tienda})`); if (opts._asg) opts._asg.push({ alias: [p.nombre], cedula: p.cedula, asignado: true }); }
        if (p.cedula && advDigits(p.cedula).length >= 5 && !u.cedulas[p.nombre]) { u.cedulas[p.nombre] = advDigits(p.cedula); u.ch = true; }
        if (p.src === 'malla' && (elim || baja)) {
            // Reingreso: sale de retirados y eliminados en todas las tiendas y queda reactivado aquí
            State.stores.forEach(o => { const v = (o.bajas || []).some(b => sameAdvisor(b, p)) || (o.eliminados || []).some(e => sameAdvisor(e, p)); if (!v && o.id !== st.id) return; const w = U(o); w.bajas = w.bajas.filter(b => !sameAdvisor(b, p)); w.eliminados = w.eliminados.filter(e => !sameAdvisor(e, p)); w.ch = true; });
            u.reactivados = u.reactivados.filter(r => !sameAdvisor(r, p)).concat({ nombre: p.nombre, cedula: advDigits(p.cedula), at, by, por: 'malla' }); u.ch = true;
        }
        // Movido: estaba asignado en otra tienda de la malla y allá ya no aparece
        if (p.src === 'malla' && opts.mallaCover) opts.mallaCover.forEach((names, sid) => {
            if (sid === st.id) return; const o = storeById(sid); if (!o || !assignedIn(o, p)) return;
            if (names.some(n => advLike({ alias: [n] }, p))) return;
            const w = U(o); w.asesores = w.asesores.filter(n => !advLike({ alias: [n], cedula: (o.cedulas || {})[n] }, p)); w.ch = true; log.movidos.push(`${p.nombre} (${o.tienda} → ${st.tienda})`);
        });
    });
    // Malla = lista oficial de las TIENDAS que trae el archivo (de las zonas del archivo): ahí solo quedan sus promotores vigentes.
    // Lo que el archivo no trae no se toca: otras zonas, tiendas que no vienen y filas cuya tienda no se pudo cruzar.
    // Quien está asignado en una tienda del archivo y la malla lo pone en otra tienda, sale de esta (traslado).
    // Quien no aparece en ninguna tienda del archivo, ni está asignado en una zona que no vino, ya no está en la compañía:
    // se elimina (deja de verse en toda la app; lo que vendió sigue sumando). El target de la tienda no cambia.
    if (opts.zonasMalla && opts.zonasMalla.size && opts.mallaCover) {
        const mal = items.filter(p => p.src === 'malla' && p.st), sinCruzar = opts.sinCruzar || [];
        const fuera = State.stores.filter(o => opts.zonasMalla.has(o.zona) && !o.deleted && !opts.mallaCover.has(o.id) && (typeof inScope !== 'function' || inScope(o.zona)));
        fuera.forEach(o => log.tiendasFuera.push(o.tienda));
        // Tienda de la zona que NO viene en el archivo: no se toca, salvo quien el archivo ya ubica vigente en OTRA tienda y esta no lo lista en su malla (traslado)
        fuera.forEach(o => {
            const base = upd[o.id] ? upd[o.id].asesores.slice() : advBase(o), vig = mallaVigentes(o);
            base.forEach(n => {
                const ced = ((upd[o.id] || {}).cedulas || o.cedulas || {})[n], me = { alias: [n], cedula: ced }, hits = mal.filter(p => advLike(me, p) && p.st.id !== o.id);
                if (!hits.length || sinCruzar.some(p => advLike(me, p))) return;
                if (vig && vig({ alias: [n], cedula: ced })) return;                       // su malla de esta tienda lo sigue listando: trabaja en las dos
                const w = U(o); w.asesores = w.asesores.filter(x => x !== n); if (w.metasAsesor[n] != null) delete w.metasAsesor[n]; w.ch = true;
                log.movidos.push(`${n} (${o.tienda} → ${hits[0].st.tienda})`);
            });
        });
        State.stores.filter(o => opts.zonasMalla.has(o.zona) && !o.deleted && opts.mallaCover.has(o.id) && (typeof inScope !== 'function' || inScope(o.zona))).forEach(o => {
            const base = upd[o.id] ? upd[o.id].asesores.slice() : advBase(o);
            base.forEach(n => {
                const ced = ((upd[o.id] || {}).cedulas || o.cedulas || {})[n], me = { alias: [n], cedula: ced }, hits = mal.filter(p => advLike(me, p));
                if (hits.some(p => p.st.id === o.id)) return;
                if (sinCruzar.some(p => advLike(me, p))) { log.protegidos.push(`${n} (${o.tienda})`); return; }          // aparece en una fila cuya tienda no se reconoció: no se toca
                const w = U(o); w.asesores = w.asesores.filter(x => x !== n); if (w.metasAsesor[n] != null) delete w.metasAsesor[n]; w.ch = true;
                if (hits.length) { log.movidos.push(`${n} (${o.tienda} → ${hits[0].st.tienda})`); return; }
                // Asignado en una tienda de una zona que no vino en el archivo: es un traslado de zona, no una salida de la compañía
                const otra = State.stores.find(x => x.id !== o.id && !x.deleted && !opts.zonasMalla.has(x.zona) && advCfg(x).some(m => advLike({ alias: [m], cedula: (x.cedulas || {})[m] }, { nombre: n, cedula: ced })));
                if (otra) { log.movidos.push(`${n} (${o.tienda} → ${otra.tienda})`); return; }
                if (!w.eliminados.some(e => sameAdvisor(e, { nombre: n, cedula: ced }))) w.eliminados.push({ nombre: n, cedula: advDigits(ced), nombres: [n], at, by, por: 'malla' });
                const vend = opts.ventasMes ? int(opts.ventasMes(o, n, ced)) : 0;
                log.salen.push({ nombre: n, tienda: o.tienda, vend });
            });
        });
    }
    const ops = Object.values(upd).filter(u => u.ch).map(u => {
        const data = { asesores: [...new Set(u.asesores)], asesoresVacio: !u.asesores.length, cedulas: u.cedulas, bajas: u.bajas, reactivados: u.reactivados, eliminados: u.eliminados, metasAsesor: Object.keys(u.metasAsesor).length ? u.metasAsesor : null, metaRetenida: null, isConfigured: true, updatedAt: at };
        if (!opts.dry) Object.assign(u.st, data); return { op: 'set', col: COL.stores, id: u.st.id, data, merge: true };
    });
    if (ops.length && !opts.dry) resetAdvCache();
    return { ops, log };
}
// Altas desde la data DCR recién cargada (mes en curso, tiendas del alcance)
async function advSyncFromSnaps(snaps) {
    if (!canWrite() || !State.session || State.session.type !== 'staff') return null;
    const items = [];
    Object.values(snaps || {}).forEach(sn => {
        if (!sn || sn.month !== todayStr().slice(0, 7)) return;
        Object.entries(sn.stores || {}).forEach(([sid, S]) => {
            const st = storeById(sid); if (!st || !inScope(st.zona)) return;
            Object.values(S.asesores || {}).forEach(x => { const dias = Object.keys(x.dr || {}).length; if ((x.total || 0) >= 2 || dias >= 2) items.push({ st, nombre: x.nombre, cedula: x.cedula, src: 'dcr', total: x.total || 0 }); });
        });
    });
    items.sort((a, b) => b.total - a.total);           // si vendió en dos tiendas, queda en la que más vendió
    const { ops, log } = advSyncOps(items);
    if (!ops.length) return null;
    await Data.batch(ops);
    toast(`👥 ${log.nuevos.length} asesor(es) nuevo(s) desde la data DCR: ${log.nuevos.slice(0, 4).join(', ')}${log.nuevos.length > 4 ? '…' : ''}`, 'info', 7000);
    return log;
}
const scopedZones = () => (isAllZones() ? State.zones.map(z => z.nombre) : myZones()).sort();
// Meta del mes: el total fijado para la tienda o, si no hay, la suma de las metas por referencia.
// Se escribe una sola vez y se mantiene hasta que alguien la cambie.
// ---------- Referencias que maneja cada tienda (cierre, parcial, calculadora) -------------------------
// Referencias activas de la tienda (lo que ven en el cierre, el parcial y la calculadora):
// · Solo el supervisor, el formador o el coordinador las activan o desactivan (Gestión › Tiendas › 📦). Esa decisión vale
//   todo el mes en que se tomó (refsEstado = { mes, on, off }).
// · Sin decisión del líder, una referencia está activa si tiene target, si la tienda tiene inventario, si se vendió este mes
//   o si tuvo inventario en algún momento del mes (refsMes): quedarse sin unidades NO la desactiva sola.
// · Las obsoletas (HOT 60 Pro+…) solo si tienen target o el líder las activa.
const OBSOLETE_KEYS = ['hot-60-pro'];
const refsEstadoMes = st => { const e = st && st.refsEstado; return e && e.mes === todayStr().slice(0, 7) ? e : null; };
function refAuto(st, key) {
    if (!st) return false;
    if (int(st.metas && st.metas[key]) > 0) return true;
    if (OBSOLETE_KEYS.includes(key)) return false;
    if (Array.isArray(st.refsSel) && st.refsSel.includes(key)) return true;               // habilitada a mano antes de la v1.26
    if (int(st.inventario && st.inventario[key]) > 0) return true;
    const rm = st.refsMes; if (rm && rm.mes === todayStr().slice(0, 7) && (rm.keys || []).includes(key)) return true;
    const Z = typeof ZoneData !== 'undefined' ? ZoneData.forStore(st.id) : null;
    return !!Z && (!Z.month || Z.month === todayStr().slice(0, 7)) && int(Z.ventas && Z.ventas[key]) > 0;
}
function storeRefs(st) {
    const e = refsEstadoMes(st);
    const L = INFINIX_MODELS.filter(m => e && (e.on || []).includes(m.key) ? true : e && (e.off || []).includes(m.key) ? false : refAuto(st, m.key));
    return L.length ? L : INFINIX_MODELS.filter(m => !OBSOLETE_KEYS.includes(m.key));
}
// Referencias que tuvieron inventario este mes (se guarda al registrar inventario): siguen activas aunque se agoten
const refsMesUpd = (st, inv) => { const mes = todayStr().slice(0, 7), prev = st && st.refsMes && st.refsMes.mes === mes ? st.refsMes.keys || [] : []; const keys = [...new Set([...prev, ...Object.entries(inv || {}).filter(([, v]) => int(v) > 0).map(([k]) => k)])]; return keys.length === prev.length ? null : { mes, keys }; };
const storeAccs = st => INFINIX_ACCESSORIES.filter(a => int(st && st.metasAcc && st.metasAcc[a.key]) > 0 || (st && Array.isArray(st.accSel) && st.accSel.includes(a.key)));
// Unidades de referencias obsoletas que la tienda aún tiene en bodega: [{ ref, uds }]
const storeObsoletas = st => ((st && st.obsoletas) || []).filter(o => o && o.ref && int(o.uds) > 0);
// Editor de referencias de una tienda (coordinador, supervisor y formador)
function openStoreRefs(storeId) {
    const st = storeById(storeId); if (!st) return;
    const on = new Set(storeRefs(st).map(m => m.key)), acc = new Set(storeAccs(st).map(a => a.key));
    let obs = storeObsoletas(st).map(o => ({ ...o }));
    const chip = (k, name, checked, tgt, extra) => `<label class="chip rf-chip ${tgt ? 'tg' : ''}"><input type="checkbox" value="${k}" ${checked ? 'checked' : ''}><span><b>${esc(name)}</b><small>${tgt ? `target ${tgt}` : extra || 'sin target'}</small></span></label>`;
    const m = openModal(`<h3 class="modal-title">📦 Referencias de ${esc(st.tienda)}</h3>
        <p class="mute">Activa o desactiva lo que maneja la tienda: es lo que verán en el cierre (inventario), el parcial y la calculadora. Solo tú (supervisor, formador o coordinador) lo cambias; la tienda no. Lo que decidas vale todo el mes: una referencia activa no se apaga sola aunque se agote.</p>
        <h4 class="sec">Celulares</h4><div class="chips" id="rf-m">${INFINIX_MODELS.map(x => chip(x.key, x.name, on.has(x.key), int(st.metas && st.metas[x.key]), OBSOLETE_KEYS.includes(x.key) ? 'obsoleta' : '')).join('')}</div>
        <h4 class="sec">Accesorios</h4><div class="chips" id="rf-a">${INFINIX_ACCESSORIES.map(x => chip(x.key, x.name, acc.has(x.key), int(st.metasAcc && st.metasAcc[x.key]))).join('')}</div>
        <h4 class="sec">Referencias obsoletas en bodega</h4><p class="hint">Equipos que ya no tienen target pero siguen en la tienda (SMART 10, NOTE 50 PRO, GT 30…). La tienda también los actualiza desde su cierre.</p>
        <div id="rf-obs"></div>
        <div class="row" style="gap:6px;margin-top:6px"><input class="input grow" id="rf-on" list="rf-ol" placeholder="Referencia obsoleta"><datalist id="rf-ol">${REFS_OBSOLETAS.map(r => `<option value="${esc(r)}">`).join('')}</datalist><input class="input num" id="rf-ou" type="number" inputmode="numeric" min="1" placeholder="Uds" style="width:80px"><button class="btn btn-ghost" id="rf-oadd">➕</button></div>
        <div class="actions"><button class="btn btn-primary" id="rf-save">Guardar</button></div>`);
    const paintObs = () => { $('#rf-obs', m).innerHTML = obs.length ? obs.map((o, i) => `<div class="adv-edit"><span class="grow"><b>${esc(o.ref)}</b></span><input class="input num" type="number" min="0" data-ou="${i}" value="${int(o.uds)}" style="width:80px"><button class="icon-btn" data-ox="${i}">✕</button></div>`).join('') : '<p class="empty sm">Sin referencias obsoletas.</p>'; };
    paintObs();
    $('#rf-obs', m).addEventListener('input', e => { const i = e.target.dataset.ou; if (i !== undefined) obs[+i].uds = int(e.target.value); });
    $('#rf-obs', m).addEventListener('click', e => { const i = e.target.dataset.ox; if (i !== undefined) { obs.splice(+i, 1); paintObs(); } });
    $('#rf-oadd', m).onclick = () => { const r = ($('#rf-on', m).value || '').trim().toUpperCase().replace(/\s+/g, ' '), u = int($('#rf-ou', m).value); if (!r || !u) return toast('Escribe la referencia y las unidades.', 'warn'); const e = obs.find(o => o.ref === r); if (e) e.uds = u; else obs.push({ ref: r, uds: u }); $('#rf-on', m).value = ''; $('#rf-ou', m).value = ''; paintObs(); };
    $('#rf-save', m).onclick = async () => {
        if (!canWrite()) return;
        const onK = $$('#rf-m input:checked', m).map(i => i.value), offK = INFINIX_MODELS.map(x => x.key).filter(k => !onK.includes(k));
        const upd = { refsEstado: { mes: todayStr().slice(0, 7), on: onK, off: offK, by: State.session.nombre || '', at: Date.now() }, refsSel: onK, accSel: $$('#rf-a input:checked', m).map(i => i.value), obsoletas: obs.filter(o => int(o.uds) > 0), refsBy: State.session.nombre || '', updatedAt: Date.now() };
        Object.assign(st, upd); const r = await Data.set(COL.stores, st.id, upd, true);
        closeModal(m); toast(r.synced ? 'Referencias de la tienda actualizadas ✔' : 'Guardado; se sincroniza al volver la señal', r.synced ? 'ok' : 'info');
        if (State.tab && Modules[State.tab] && Modules[State.tab].onData) Modules[State.tab].onData();
    };
}
// Target de la tienda = el del archivo del mes (cargado por el administrador) con los ajustes del coordinador de la zona.
// No depende de los asesores: si uno sale o entra, el target del PDV no cambia (se reparte entre los asesores activos).
const storeMetaBase = st => int(st && st.metaMes) || sum(INFINIX_MODELS.map(m => int(st && st.metas && st.metas[m.key])));
const storeMetaMes = storeMetaBase;
// Inserta o reemplaza en el estado sin duplicar (el listener en tiempo real puede haber llegado antes)
const upsertState = (key, doc) => { State[key] = State[key].filter(x => x.id !== doc.id).concat(doc); };
const storeInvTotal = st => sum(INFINIX_MODELS.map(m => int(st && st.inventario && st.inventario[m.key])));

function chainLogo(logoKey, label, cls = '') {
    const c = CHAINS[normLogoKey(logoKey)];
    if (c.logo && LOGOS[c.logo]) return `<img class="chain-logo ${cls}" src="${LOGOS[c.logo]}" alt="${esc(c.name)}">`;
    return `<span class="chain-badge ${cls}" style="background:${c.color};color:${c.ink}">${esc(label || 'OTRA')}</span>`;   // cadena escrita a mano
}
const storeLogo = (st, cls) => chainLogo(st && st.logoKey, st && st.cadena, cls);

// ---------- Arranque ---------------------------------------------------------
async function boot() {
    Data.init();
    if (!Data.hasCloud()) $('#local-banner').hidden = false;      // el SDK de Firebase no cargó: se trabaja solo en este equipo
    $('#brand-logo').src = LOGO_INFINIX;
    Data.onStatus(v => {
        const dot = $('#conn'), ban = $('#local-banner');
        if (dot) { dot.className = 'conn ' + (v ? 'on' : 'off'); dot.title = v ? 'Conectado a la nube' : 'Sin conexión: trabajando con respaldo local'; }
        if (ban && Data.denied()) { ban.hidden = false; ban.textContent = 'Firebase respondió "sin permisos": falta publicar las reglas de Firestore (ver LEEME). Mientras tanto los datos quedan en este equipo.'; }
        else if (ban && Data.hasCloud()) ban.hidden = true;
    });

    // 1) Respaldo local inmediato (la app abre aunque no haya red)
    purgeSeeds();
    Data.seedLocal(COL.zones, INITIAL_ZONES_SEED);
    Data.seedLocal(COL.stores, INITIAL_STORES_SEED);                 // aditiva: agrega las tiendas de la semilla que falten
    Data.seedLocal(COL.staff, staffSeedDocs());
    State.stores = officialStores(Data.local(COL.stores)); State.zones = liveDocs(Data.local(COL.zones)).filter(regionActive); State.staff = activeStaff(Data.local(COL.staff));
    try { State.session = JSON.parse(localStorage.getItem('opscore_session')); } catch (e) { State.session = null; }
    renderLogin();
    if (State.session && (State.session.type === 'staff' || storeById(State.session.storeId))) enterApp();

    // 2) Nube: sembrar si está vacía, cargar configuración y escuchar cambios
    const [st, zn, sf, cfgAuth, cfgRates, cfgDemo, cfgCom, cfgCad, cfgRad, cfgSeed] = await Promise.all([
        Data.fetch(COL.stores), Data.fetch(COL.zones), Data.fetch(COL.staff),
        Data.get(COL.config, 'auth'), Data.get(COL.config, 'rates'), Data.get(COL.config, 'demo'), Data.get(COL.config, 'comisiones'), Data.get(COL.config, 'cadenas'), Data.get(COL.config, 'radar'), Data.get(COL.config, 'seed')
    ]);
    if (cfgRad && Array.isArray(cfgRad.focoRefs)) State.radar = { ...DEFAULT_RADAR, ...cfgRad };
    if (cfgCad && Array.isArray(cfgCad.off)) State.cadenas = { off: cfgCad.off };
    if (cfgCom && cfgCom.plan === PLAN_ID) State.comisiones = { ...JSON.parse(JSON.stringify(DEFAULT_COMISIONES)), ...cfgCom, valores: { ...DEFAULT_COMISIONES.valores, ...(cfgCom.valores || {}) }, valoresAcc: { ...DEFAULT_COMISIONES.valoresAcc, ...(cfgCom.valoresAcc || {}) } };
    else if (cfgCom && cfgCom.kpiPay) State.comisiones = { ...JSON.parse(JSON.stringify(DEFAULT_COMISIONES)), kpiPay: cfgCom.kpiPay, nota: DEFAULT_COMISIONES.nota };   // plan anterior: se toma el oficial del mes (ni los valores ni la nota se arrastran)
    else if (false && cfgCom && cfgCom.valores) State.comisiones = { ...JSON.parse(JSON.stringify(DEFAULT_COMISIONES)), ...cfgCom, valores: { ...DEFAULT_COMISIONES.valores, ...cfgCom.valores }, valoresAcc: { ...DEFAULT_COMISIONES.valoresAcc, ...(cfgCom.valoresAcc || {}) } };
    // Siembra aditiva en la nube: lo que falte de la semilla (tiendas, zonas, usuarios base) se crea en un lote
    if (st.fromServer || zn.fromServer || sf.fromServer) {
        const ops = [];
        const add = (col, docs, have) => docs.filter(d => !have.some(x => x.id === d.id)).forEach(d => { const doc = { ...d, createdAt: Date.now() }; have.push(doc); ops.push({ op: 'set', col, id: d.id, data: doc, merge: false }); });
        if (st.fromServer) add(COL.stores, INITIAL_STORES_SEED, st.docs);
        if (zn.fromServer) add(COL.zones, INITIAL_ZONES_SEED, zn.docs);
        if (sf.fromServer) add(COL.staff, staffSeedDocs(), sf.docs);
        if (ops.length) await Data.batch(ops);
    }
    if (cfgAuth) State.auth = { ...DEFAULT_MASTER_HASH, ...cfgAuth };
    if (cfgRates) Object.keys(cfgRates).forEach(k => { if (State.rates[k] && cfgRates[k] && typeof cfgRates[k] === 'object') State.rates[k] = { ...State.rates[k], ...cfgRates[k] }; });
    State.demo = cfgDemo || null;
    applyCollections({ stores: st.docs, zones: zn.docs, staff: sf.docs });
    // La data base del mes se aplica una sola vez, y solo si Firebase respondió de verdad: con red lenta o sin conexión
    // no se sabe si ya se aplicó, y aplicarla de nuevo pisaría lo que el equipo cambió en la app
    if (st.fromServer || !Data.hasCloud()) { await applySeedUpgrade(cfgSeed, st.docs); await cleanupDemo(); }
    // Hasta tener la versión de la nube no se editan tiendas ni asesores (se reintenta sola)
    State.cloudReady = !Data.hasCloud() || st.fromServer;
    if (!State.cloudReady) waitCloud();
    // Tiempo real con pausa corta: diez cambios seguidos (p. ej. una carga de target) se pintan una sola vez
    const debWatch = (key, ms) => { let t = null, last = null, ids = new Set(), all = false; return (docs, ch) => { last = docs; if (ch) ch.forEach(i => ids.add(i)); else all = true; clearTimeout(t); t = setTimeout(() => { const c = all ? null : [...ids]; ids = new Set(); all = false; if (key === 'stores' && !State.cloudReady) cloudOk(); applyCollections({ [key]: last }, c); }, ms); }; };
    Data.watch(COL.stores, debWatch('stores', 350));
    Data.watch(COL.zones, debWatch('zones', 350));
    Data.watch(COL.staff, debWatch('staff', 350));
    purgeRegionales();
    Data.flush();
    startLive();
    if (State.session && typeof ZoneData !== 'undefined') { const zs = State.session.type === 'store' ? [(currentStore() || {}).zona] : scopedZones(); ZoneData.loadMany(zs.filter(Boolean), todayStr().slice(0, 7)).catch(() => { }); if (State.session.type === 'staff' && typeof Evals !== 'undefined') Evals.load(zs.filter(Boolean), todayStr().slice(0, 7)).catch(() => { }); }
    // Primera vez con la base vacía: se cargan los datos de demostración (se borran desde Gestión › Configuración)
    if (DEMO_AUTOLOAD && !State.demo && typeof Demo !== 'undefined' && (st.fromServer || !Data.hasCloud() || Data.denied())) {
        await Demo.load({ silent: true });
        toast('Datos de demostración cargados. Se restauran de cero en Gestión › Configuración.', 'info', 6000);
        if (State.session && State.tab) navigate(State.tab);
    }
}

// ---------- Depuración de regionales (solo Antioquia y Suroccidente) ----------
function purgeSeeds() {
    const cut = (arr, keep) => { for (let i = arr.length - 1; i >= 0; i--) if (!regionActive(arr[i])) { const [x] = arr.splice(i, 1); if (keep && x) keep.push({ id: x.id, tienda: x.tienda, usuario: x.usuario, shopId: x.shopId, zona: x.zona, logoKey: x.logoKey }); } };
    if (typeof INITIAL_STORES_SEED !== 'undefined') cut(INITIAL_STORES_SEED, INACTIVE_STORES.length ? null : INACTIVE_STORES);
    if (typeof INITIAL_ZONES_SEED !== 'undefined') cut(INITIAL_ZONES_SEED);
}
// Una sola vez (la hace el primer líder que entra con nube): borra de la nube tiendas, zonas, usuarios y data plana de las
// regionales que ya no se trabajan. El historial de las zonas activas (cierres, data real, evaluaciones) no se toca.
async function purgeRegionales(force) {
    try {
        const s = State.session;
        if (!Data.hasCloud() || !State.cloudReady || !s || s.type !== 'staff' || !['admin', 'coordinador', 'gerente'].includes(s.rol)) return null;
        const done = await Data.get(COL.config, 'purge');
        if (!force && done && done.version === PURGE_VERSION) return null;
        const ops = [], n = { tiendas: 0, zonas: 0, usuarios: 0, data: 0 };
        const [st, zn, sf] = await Promise.all([Data.fetch(COL.stores), Data.fetch(COL.zones), Data.fetch(COL.staff)]);
        if (!st.fromServer || !zn.fromServer || !sf.fromServer) return null;
        st.docs.filter(d => !regionActive(d)).forEach(d => { ops.push({ op: 'del', col: COL.stores, id: d.id }); n.tiendas++; });
        zn.docs.filter(d => !regionActive(d)).forEach(d => { ops.push({ op: 'del', col: COL.zones, id: d.id }); n.zonas++; });
        sf.docs.filter(d => !d.base && d.zona && !regionActive(d)).forEach(d => { ops.push({ op: 'del', col: COL.staff, id: d.id }); n.usuarios++; });
        const zonas = [...new Set(INACTIVE_ZONES.concat(st.docs.filter(d => !regionActive(d)).map(d => d.zona)).filter(Boolean))];
        for (let i = 0; i < zonas.length; i += 10) {
            const heads = await Data.listRaw(COL.zoneData, [['zona', 'in', zonas.slice(i, i + 10)]]).catch(() => []);
            heads.filter(h => h.kind !== 'real').forEach(h => { ops.push({ op: 'del', col: COL.zoneData, id: h.id }); n.data++; for (let k = 0; k < (h.parts || 0); k++) ops.push({ op: 'del', col: COL.zoneData, id: `${h.id}__p${k}` }); });
        }
        ops.push({ op: 'set', col: COL.config, id: 'purge', data: { version: PURGE_VERSION, at: Date.now(), by: s.nombre || '', ...n }, merge: false });
        const r = await Data.batch(ops);
        if (r && r.synced && (n.tiendas || n.zonas || n.usuarios)) toast(`Depuración: se quitaron ${n.tiendas} tiendas, ${n.zonas} zonas y ${n.usuarios} usuarios de Centro y Costa`, 'info', 6000);
        return n;
    } catch (e) { console.warn('[Central] depuración', e); return null; }
}

// ---------- Una sola versión de los datos para todos -----------------------------------
// Un teléfono nuevo o con red lenta arranca con la data base guardada en la app. Mientras no baje la versión de la nube,
// se ve un aviso y no se guardan cambios de tiendas ni asesores: así nadie pisa la nube con datos viejos.
function cloudOk() {
    State.cloudReady = true;
    const ban = $('#sync-banner'); if (ban) ban.remove();
}
async function waitCloud() {
    if (!$('#sync-banner')) { const b = document.createElement('div'); b.id = 'sync-banner'; b.className = 'sync-banner'; b.textContent = 'Sincronizando con la nube… Mientras tanto puedes consultar, pero los cambios de tiendas y asesores se habilitan al terminar.'; document.body.prepend(b); }
    for (let i = 0; i < 40 && !State.cloudReady; i++) {
        await new Promise(r => setTimeout(r, i < 5 ? 5000 : 15000));
        if (State.cloudReady) break;
        const r = await Data.fetch(COL.stores);
        if (r.fromServer) {
            cloudOk(); applyCollections({ stores: r.docs }); await cleanupDemo(); const z = await Data.fetch(COL.zones); if (z.fromServer) applyCollections({ zones: z.docs });
            if (State.session && typeof ZoneData !== 'undefined') { const zs = State.session.type === 'store' ? [(currentStore() || {}).zona] : scopedZones(); await ZoneData.loadMany(zs.filter(Boolean), todayStr().slice(0, 7)).catch(() => { }); }
            if (State.session && State.tab && !$('#modal-root').children.length) navigate(State.tab);
        }
    }
}
const canWrite = () => {
    if (!Data.hasCloud() || State.cloudReady) return true;
    toast('Aún no hay conexión con la nube. Espera a que sincronice para no guardar datos desactualizados.', 'warn', 5500);
    return false;
};

// Regla de oro: en toda la app solo existen las tiendas de las 7 cadenas oficiales
// Eliminar = marcar como eliminada (no se borra el documento): así la siembra de la data base no la vuelve a crear
// al abrir la app, y se puede restaurar desde Gestión. Las eliminadas no aparecen en ninguna parte.
const liveDocs = arr => (arr || []).filter(d => !d.deleted);
const officialStores = arr => { State.storesDeleted = (arr || []).filter(s => s.deleted && regionActive(s)); return liveDocs(arr).filter(s => normLogoKey(s.logoKey) !== 'otro' && regionActive(s)); };
const activeStaff = arr => (arr || []).filter(u => u.base || ['admin', 'gerente'].includes(u.rol) && !u.zona || regionActive(u));
// Actualización de la data base del mes (targets, HC, KPI de comisión, asesores, inventario): se aplica una sola vez por versión
// de semilla. Quita la data de demostración y respeta lo que es propio de cada tienda (asesores retirados, foco, contraseña).
// Quién edita qué: target, HC y parámetros de tienda = coordinador (y gerente/admin); supervisor y formador = asesores
const esLunes = () => !!window.__fakeMonday || parseD(todayStr()).getDay() === 1;
// HC e inventario de la tienda: se abren los lunes y, a inicio de mes, del 1 al 5 (una vez por día)
const lunesAbierto = st => (esLunes() || inReminderWindow()) && (st && st.lunesEdit) !== todayStr();
const mesAbierto = () => !esLunes() && inReminderWindow();
const canTarget = () => !!(State.session && ['coordinador', 'gerente', 'admin'].includes(State.session.rol));
// Target: el Excel del mes lo carga SOLO el administrador y los ajustes de cada PDV los hace SOLO el coordinador de su zona
// (el administrador, de cualquier zona). Supervisor, formador, gerente y tienda ven el target pero no lo cambian.
// Cargar el Excel del target: el administrador (todas las regionales) y cada coordinador (solo las zonas de su regional)
const canTargetLoad = () => !!(State.session && State.session.type === 'staff' && ['admin', 'coordinador'].includes(State.session.rol));
const canTargetEdit = zona => !!(State.session && State.session.type === 'staff' && (State.session.rol === 'admin' || (State.session.rol === 'coordinador' && (!zona || inScope(zona)))));
// Mes operativo: el último día del mes, desde las 7:00 p. m., ya cuenta como el mes siguiente (igual que la data DCR)
const opMonth = (d = new Date()) => { const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); const x = new Date(d.getFullYear(), d.getMonth() + (d.getDate() === last && d.getHours() >= 19 ? 1 : 0), 1); return `${x.getFullYear()}-${pad2(x.getMonth() + 1)}`; };
// Ajustes manuales: lo que el staff corrige a mano queda marcado y ninguna carga automática lo pisa
const MANUAL_KEYS = ['asesores', 'hc', 'metas', 'metaMes', 'metasComp', 'metasAcc', 'metasAsesor', 'kpi'];
// manualMes = mes al que pertenecen los ajustes: valen todo ese mes y ninguna carga del archivo los pisa. En un mes nuevo se empieza de cero.
const manualMesOf = st => (st && (st.manualMes || st.targetMes)) || '';
const markManual = (st, fields) => { const mes = todayStr().slice(0, 7), keep = manualMesOf(st) === mes ? (st.manualFields || []) : []; return { manualFields: [...new Set([...keep, ...fields.filter(f => MANUAL_KEYS.includes(f))])], manualMes: mes, manualAt: Date.now(), manualBy: (State.session && State.session.nombre) || '' }; };
const isManual = (st, f) => !!(st && (st.manualFields || []).includes(f));
const seedOf = id => (typeof INITIAL_STORES_SEED !== 'undefined' ? INITIAL_STORES_SEED : []).find(s => s.id === id) || null;
function seedFields(st, s) {
    const upd = {
        cadena: s.cadena, logoKey: s.logoKey, zona: s.zona, regional: s.regional, tienda: st.tienda || s.tienda,
        metas: s.metas || {}, metaMes: s.metaMes || 0, kpi: s.kpi || null, capa: s.capa || 0,
        hc: { ...(st.demoConfig ? {} : (st.hc || {})), ...(s.hc || {}) },
        metasAsesor: s.metasAsesor || null, asesoresApoyo: s.asesoresApoyo || [], targetsAsesor: null,
        metasComp: null, isConfigured: true, demoConfig: false, seedVersion: SEED_VERSION, targetMes: '2026-11', updatedAt: Date.now()
    };
    if (s.inventario) { upd.inventario = s.inventario; upd.invAt = '2026-11-17'; }
    if (s.asesoresSeed && s.asesoresSeed.length) upd.asesores = s.asesoresSeed.slice();
    if (s.ciudad && !st.ciudad) upd.ciudad = s.ciudad;
    (st.manualFields || []).forEach(f => { delete upd[f]; if (f === 'metas') delete upd.metaMes; });      // lo manual manda
    // Si la tienda ya tiene el target de un mes posterior (cargado por el administrador o ajustado), la semilla de noviembre no lo toca
    if ((st.targetMes && st.targetMes > upd.targetMes) || (st.targetBase && st.targetBase.mes > upd.targetMes)) ['metas', 'metaMes', 'kpi', 'capa', 'hc', 'targetMes', 'metasAsesor', 'targetsAsesor'].forEach(k => { delete upd[k]; });
    if (st.targetMes && st.targetMes > upd.targetMes) delete upd.targetMes;
    // Los asesores de la semilla solo sirven para una tienda que nunca se configuró: la malla y la data DCR manejan la lista después
    if (Array.isArray(st.asesores) && (st.asesores.length || st.asesoresVacio)) delete upd.asesores;
    return upd;
}
// Limpieza única: datos de demostración que quedaron en la nube ("Asesor 1, Asesor 2…", targets e inventario de prueba,
// cierres, planes, visitas y data de zona marcados como demo). Las tiendas afectadas vuelven a la data base del mes;
// lo ajustado a mano después (✋ manual) se respeta, solo se le quitan los nombres de prueba.
const CLEANUP_VERSION = 'asesores-demo-1';
const fakeAdv = n => /^Asesor\s*\d+$/i.test(String(n || '').trim());
async function cleanupDemo() {
    try {
        const done = await Data.get(COL.config, 'cleanup');
        if (done && done.version === CLEANUP_VERSION) return;
        const ops = [];
        for (const col of [COL.closures, COL.plans, COL.visits, COL.staff, COL.zoneData, COL.zoneReports]) {
            (await Data.list(col, [['demo', '==', true]])).forEach(d => ops.push({ op: 'del', col, id: d.id }));
        }
        const strip = o => o ? Object.fromEntries(Object.entries(o).filter(([k]) => !fakeAdv(k))) : o;
        let fixed = 0;
        State.stores.concat(State.storesDeleted || []).forEach(st => {
            const dirty = st.demoConfig || (st.asesores || []).some(fakeAdv) || Object.keys(st.metasAsesor || {}).some(fakeAdv) || Object.keys(st.targetsAsesor || {}).some(fakeAdv);
            if (!dirty) return;
            const seed = seedOf(st.id);
            const upd = seed && st.demoConfig ? seedFields({ ...st, demoConfig: true }, seed) : {};
            const base = { ...st, ...upd };
            Object.assign(upd, {
                asesores: (base.asesores || []).filter(n => !fakeAdv(n)),
                metasAsesor: strip(base.metasAsesor) || null, targetsAsesor: st.demoConfig ? null : (strip(st.targetsAsesor) || null),
                cedulas: strip(st.cedulas) || {}, bajas: (st.bajas || []).filter(b => !fakeAdv(b.nombre)),
                demoConfig: false, updatedAt: Date.now()
            });
            if (!upd.asesores.length && seed && !isManual(st, 'asesores')) upd.asesores = (seed.asesoresSeed || []).slice();
            Object.assign(st, upd); ops.push({ op: 'set', col: COL.stores, id: st.id, data: upd, merge: true }); fixed++;
        });
        State.demo = { loaded: false, cleared: true, at: Date.now() };
        ops.push({ op: 'set', col: COL.config, id: 'demo', data: State.demo, merge: false });
        ops.push({ op: 'set', col: COL.config, id: 'cleanup', data: { version: CLEANUP_VERSION, at: Date.now(), tiendas: fixed, registros: ops.length }, merge: false });
        await Data.batch(ops);
        if (State.zoneSnaps) Object.keys(State.zoneSnaps).forEach(z => { if (State.zoneSnaps[z] && State.zoneSnaps[z].demo) delete State.zoneSnaps[z]; });
        if (fixed && State.session && State.tab) navigate(State.tab);
    } catch (e) { console.warn('limpieza demo', e); }
}

// Devuelve una tienda al target del archivo del mes (el que cargó el administrador) y quita las marcas de ajuste manual.
// Los asesores no se tocan: los maneja la malla y la data DCR.
function restoreAuto(st) {
    const upd = { manualFields: [], manualAt: null, manualBy: null, manualMes: null, updatedAt: Date.now() };
    const B = st.targetBase && st.targetBase.mes === todayStr().slice(0, 7) ? st.targetBase : null;
    if (B) {
        (st.manualFields || []).forEach(f => { if (f in B && ['metas', 'metaMes', 'hc', 'kpi', 'capa'].includes(f)) upd[f] = B[f]; if (f === 'metas') upd.metaMes = B.metaMes; });
        if ((st.manualFields || []).includes('metasAsesor')) { upd.metasAsesor = null; upd.targetsAsesor = null; }
    } else {
        // El administrador aún no cargó el target de este mes: lo que se puede restaurar es la base con la que arrancó la tienda
        const sd = seedOf(st.id);
        if (sd) {
            (st.manualFields || []).forEach(f => { if (f === 'metas') { upd.metas = sd.metas || {}; upd.metaMes = sd.metaMes || 0; } else if (f === 'hc') upd.hc = { ...(st.hc || {}), ...(sd.hc || {}) }; else if (['kpi', 'capa'].includes(f)) upd[f] = sd[f] || null; });
            if ((st.manualFields || []).includes('metasAsesor')) { upd.metasAsesor = sd.metasAsesor || null; upd.targetsAsesor = null; }
        }
    }
    return upd;
}
async function applySeedUpgrade(cfgSeed, docs) {
    if (typeof SEED_VERSION === 'undefined' || (cfgSeed && cfgSeed.version === SEED_VERSION)) return;
    if (Data.hasCloud()) { const again = await Data.get(COL.config, 'seed'); if (!Data.denied() && again && again.version === SEED_VERSION) return; }   // segunda confirmación
    try {
        if (State.demo && State.demo.loaded && typeof Demo !== 'undefined') await Demo.clear();
        const ops = [], seed = new Map(INITIAL_STORES_SEED.map(s => [s.id, s]));
        State.stores.forEach(st => { const s = seed.get(st.id); if (!s || st.deleted) return; const upd = seedFields(st, s); Object.assign(st, upd); ops.push({ op: 'set', col: COL.stores, id: st.id, data: upd, merge: true }); });
        ops.push({ op: 'set', col: COL.config, id: 'seed', data: { version: SEED_VERSION, at: Date.now() }, merge: false });
        await Data.batch(ops);
        if (State.session && State.tab) navigate(State.tab);
    } catch (e) { console.warn('seed upgrade', e); }
}

function applyCollections(part, changed) {
    if (part.stores) State.stores = officialStores(part.stores);
    if (part.zones) State.zones = liveDocs(part.zones).filter(regionActive);
    if (part.staff) State.staff = activeStaff(part.staff);
    // Sesión de un usuario eliminado por el Coordinador/Admin: se cierra sola
    const s = State.session;
    if (s && s.type === 'staff' && part.staff && !State.staff.some(u => u.id === s.userId)) { toast('Tu usuario fue retirado. Vuelve a registrarte si corresponde.', 'warn'); logout(); return; }
    if (s && s.type === 'store' && part.stores && !storeById(s.storeId)) { logout(); return; }
    // Permisos extra (p. ej. Evaluaciones para un supervisor): el menú se actualiza solo, sin volver a entrar
    if (s && s.type === 'staff' && part.staff && State.navSig && State.navSig !== userModules().join()) { enterApp(); toast('Tu menú se actualizó con los permisos que te asignaron.', 'info'); return; }
    if (!State.session) { refreshLoginLists(); return; }
    // Un cambio en una tienda que no es de mi alcance (otra zona) no vuelve a pintar mi pantalla
    if (part.stores && changed && changed.length && !part.zones && !part.staff) {
        const mine = s.type === 'store' ? changed.includes(s.storeId) : changed.some(id => { const st = storeById(id); return !!st && inScope(st.zona); });
        if (!mine) return;
    }
    renderHeader();
    const mod = Modules[State.tab];
    if (mod && mod.onData && !$('#modal-root').children.length) mod.onData(part);
}

// ---------- Recordar usuario y contraseña (solo en este equipo) ----------------
// Se guarda en el navegador del teléfono o del PC, nunca en la nube. "Salir" cierra la sesión pero conserva lo recordado;
// desmarcar la casilla al entrar lo borra.
const Remember = {
    key: t => 'opscore_rem_' + t,
    enc: v => { try { return btoa(unescape(encodeURIComponent(v))); } catch (e) { return ''; } },
    dec: v => { try { return decodeURIComponent(escape(atob(v))); } catch (e) { return ''; } },
    save(type, on, d) {
        try {
            if (!on) { localStorage.removeItem(this.key(type)); return; }
            localStorage.setItem(this.key(type), JSON.stringify({ ...d, pass: this.enc(d.pass || ''), at: Date.now() }));
            localStorage.setItem('opscore_rem_last', type);
        } catch (e) { /* sin almacenamiento */ }
    },
    get(type) { try { const r = JSON.parse(localStorage.getItem(this.key(type))); return r ? { ...r, pass: this.dec(r.pass) } : null; } catch (e) { return null; } },
    fill() {
        const unlock = i => { if (i) { i.removeAttribute('readonly'); } };
        const s = this.get('store'), f = this.get('staff');
        if (s && $('#ls-search')) { const st = storeById(s.id); if (st) { const q = $('#ls-search'); unlock(q); q.value = st.usuario; q.dataset.id = st.id; const p = $('#ls-pass'); unlock(p); p.value = s.pass; $('#ls-rem').checked = true; } }
        if (f && $('#lf-dcr')) { const d = $('#lf-dcr'); unlock(d); d.value = f.user; const p = $('#lf-pass'); unlock(p); p.value = f.pass; $('#lf-rem').checked = true; }
        let last = null; try { last = localStorage.getItem('opscore_rem_last'); } catch (e) { }
        if (last === 'staff' && f) { const b = $('.seg-btn[data-mode="staff"]'); if (b) b.click(); }
    }
};

// ---------- Login dual -------------------------------------------------------
function renderLogin() {
    const el = $('#login-screen');
    el.innerHTML = `
    <div class="login-card">
        <img class="login-logo" src="${LOGO_INFINIX}" alt="Infinix">
        <h1 class="login-title">Central de <span>Operaciones</span></h1>
        <p class="login-sub">Panel operativo y de ejecución retail</p>
        <div class="seg" role="tablist">
            <button class="seg-btn active" data-mode="store">Acceso Tienda (PDV)</button>
            <button class="seg-btn" data-mode="staff">Acceso Administrativo</button>
        </div>

        <form id="login-store" class="login-form" autocomplete="off">
            <label class="lbl">Punto de venta</label>
            <div class="ac">
                <input id="ls-search" name="pdv-buscar" class="input" placeholder="Escribe el nombre de tu tienda…" autocomplete="off" readonly data-noauto>
                <div id="ls-list" class="ac-list" hidden></div>
            </div>
            <label class="lbl">Contraseña de tienda</label>
            <div class="pw-wrap"><input id="ls-pass" name="pdv-clave" class="input" type="password" placeholder="Contraseña de la tienda" autocomplete="new-password" readonly data-noauto><button type="button" class="pw-eye" data-eye="ls-pass" title="Ver contraseña">👁</button></div>
            <label class="remember"><input type="checkbox" id="ls-rem"><span>Recordar tienda y contraseña en este equipo</span></label>
            <p id="ls-err" class="err" hidden></p>
            <button class="btn btn-primary btn-block" type="submit">Ingresar al PDV</button>
        </form>

        <form id="login-staff" class="login-form" autocomplete="off" hidden>
            <div id="lf-login-fields">
                <label class="lbl">Código DCR</label>
                <input id="lf-dcr" name="staff-codigo" class="input" placeholder="Ej. DCR-1023" autocomplete="off" autocapitalize="characters" readonly data-noauto>
                <label class="lbl">Contraseña</label>
                <div class="pw-wrap"><input id="lf-pass" name="staff-clave" class="input" type="password" placeholder="Tu contraseña" autocomplete="new-password" readonly data-noauto><button type="button" class="pw-eye" data-eye="lf-pass" title="Ver contraseña">👁</button></div>
                <label class="remember"><input type="checkbox" id="lf-rem"><span>Recordar código y contraseña en este equipo</span></label>
            </div>
            <div id="lf-reg" hidden>
                <p class="hint" id="lf-reg-hint">Si eres nuevo, la contraseña actual es la clave inicial de tu cargo. Si ya tienes usuario, aquí cambias tu contraseña.</p>
                <label class="lbl">Cargo</label>
                <select id="lf-rol" class="input">${STAFF_ROLES.filter(r => r !== 'admin').map(r => `<option value="${r}">${ROLES[r].label}</option>`).join('')}</select>
                <label class="lbl">Nombre completo</label>
                <input id="lf-nombre" class="input" placeholder="Nombre y apellido">
                <label class="lbl">Código DCR</label>
                <input id="lf-dcr-reg" class="input" placeholder="Tu código DCR" autocapitalize="characters">
                <div id="lf-zona-wrap">
                    <label class="lbl">Zona / Regional asignada</label>
                    <select id="lf-zona" class="input"></select>
                    <input id="lf-zona-new" class="input" placeholder="Nombre de la nueva zona" hidden style="margin-top:8px">
                </div>
                <label class="lbl">Contraseña actual / clave inicial del cargo</label>
                <input id="lf-actual" class="input" type="password" autocomplete="off">
                <label class="lbl">Nueva contraseña (mínimo 6 caracteres)</label>
                <input id="lf-nueva" class="input" type="password" autocomplete="new-password">
            </div>
            <p id="lf-err" class="err" hidden></p>
            <button class="btn btn-primary btn-block" type="submit" id="lf-submit">Ingresar</button>
            <button class="btn btn-link btn-block" type="button" id="lf-toggle">Registrarme / Cambiar contraseña</button>
        </form>

        <p class="login-foot">Infinix · Central de Operaciones v${OPS_VERSION}</p>
    </div>`;

    // Sin autollenado del navegador: los campos abren vacíos para cada asesor o líder (se habilitan al tocarlos)
    $$('[data-noauto]', el).forEach(i => { const on = () => i.removeAttribute('readonly'); i.addEventListener('focus', on); i.addEventListener('pointerdown', on); i.value = ''; });
    setTimeout(() => { $$('[data-noauto]', el).forEach(i => { if (i.hasAttribute('readonly')) i.value = ''; }); Remember.fill(); }, 650);
    $$('[data-eye]', el).forEach(b => b.onclick = () => { const i = $('#' + b.dataset.eye); i.removeAttribute('readonly'); i.type = i.type === 'password' ? 'text' : 'password'; b.textContent = i.type === 'password' ? '👁' : '🙈'; });

    // Entrada directa al demo: carga los datos de prueba si aún no existen y abre la sesión
    $$('[data-demo]', el).forEach(b => b.onclick = async () => {
        const kind = b.dataset.demo, err = $('#demo-err'); err.hidden = true;
        busy(b, true);
        try {
            const hasDemo = () => State.staff.some(u => u.demo) && State.stores.some(s => s.demoConfig);
            if (!hasDemo()) { await Demo.load({ silent: true }); State.demo = { loaded: true, at: Date.now() }; }
            if (kind === 'store') {
                const st = State.stores.find(s => s.demoConfig && s.lastClosure && DEMO_CLOSURE_ZONES.includes(s.zona)) || State.stores.find(s => s.demoConfig) || State.stores[0];
                setSession({ type: 'store', rol: 'asesor', storeId: st.id });
            } else {
                const u = State.staff.find(x => x.demo && x.rol === kind);
                if (!u) throw new Error('No se encontró el usuario de demostración.');
                setSession({ type: 'staff', rol: u.rol, userId: u.id, nombre: u.nombre, zona: u.zona, regional: u.regional || '', dcr: u.dcr || '' });
            }
            enterApp();
        } catch (e) { busy(b, false); err.textContent = 'No se pudo abrir el demo: ' + (e.message || e); err.hidden = false; }
    });

    // Conmutador Tienda | Staff
    $$('.seg-btn', el).forEach(b => b.onclick = () => {
        $$('.seg-btn', el).forEach(x => x.classList.toggle('active', x === b));
        $('#login-store').hidden = b.dataset.mode !== 'store';
        $('#login-staff').hidden = b.dataset.mode !== 'staff';
    });

    // Buscador autocompletable de tiendas
    const search = $('#ls-search'), list = $('#ls-list');
    const paint = () => {
        const q = slug(search.value);
        const items = State.stores.filter(s => !q || slug(s.usuario + ' ' + s.tienda + ' ' + s.ciudad).includes(q))
            .sort((a, b) => a.usuario.localeCompare(b.usuario, 'es')).slice(0, 40);
        list.innerHTML = items.length ? items.map(s => `<button type="button" class="ac-item" data-id="${esc(s.id)}">${storeLogo(s, 'sm')}<span><b>${esc(s.usuario)}</b><small>${esc(s.ciudad || '')} · ${esc(s.zona || '')}</small></span></button>`).join('')
            : '<div class="ac-empty">Sin coincidencias. Pide a tu coordinador que cree la tienda.</div>';
        list.hidden = false;
    };
    search.addEventListener('focus', paint);
    search.addEventListener('input', () => { delete search.dataset.id; paint(); });
    list.addEventListener('click', e => {
        const it = e.target.closest('.ac-item'); if (!it) return;
        const s = storeById(it.dataset.id); search.value = s.usuario; search.dataset.id = s.id; list.hidden = true; $('#ls-pass').focus();
    });
    document.addEventListener('click', e => { if (!e.target.closest('.ac')) list.hidden = true; });

    $('#login-store').addEventListener('submit', e => {
        e.preventDefault();
        const err = $('#ls-err'); err.hidden = true;
        let st = storeById(search.dataset.id);
        if (!st) st = State.stores.find(s => slug(s.usuario) === slug(search.value));
        if (!st) { err.textContent = 'Selecciona tu punto de venta de la lista.'; err.hidden = false; return; }
        if (pwdHash($('#ls-pass').value) !== (st.passHash || State.auth.store)) { err.textContent = 'Contraseña de tienda incorrecta.'; err.hidden = false; return; }
        Remember.save('store', $('#ls-rem').checked, { id: st.id, user: st.usuario, pass: $('#ls-pass').value });
        setSession({ type: 'store', rol: 'asesor', storeId: st.id });
        enterApp();
    });

    // Staff: ingreso por código DCR + contraseña; registro con la clave inicial del cargo
    const rolSel = $('#lf-rol'), regBox = $('#lf-reg'), toggle = $('#lf-toggle');
    const setReg = on => {
        regBox.hidden = !on; $('#lf-login-fields').hidden = on;
        $('#lf-submit').textContent = on ? 'Guardar y entrar' : 'Ingresar';
        toggle.textContent = on ? 'Volver a ingresar' : 'Registrarme / Cambiar contraseña';
        $('#lf-err').hidden = true;
        if (on && !$('#lf-dcr-reg').value) $('#lf-dcr-reg').value = $('#lf-dcr').value;
    };
    toggle.onclick = () => setReg(regBox.hidden);
    rolSel.onchange = () => refreshLoginLists();
    $('#lf-zona').onchange = () => { $('#lf-zona-new').hidden = $('#lf-zona').value !== '__new'; };
    refreshLoginLists();

    $('#login-staff').addEventListener('submit', async e => {
        e.preventDefault();
        const err = $('#lf-err'); err.hidden = true;
        const fail = m => { err.textContent = m; err.hidden = false; };
        if (regBox.hidden) {                 // --- Ingreso normal
            const code = normDcr($('#lf-dcr').value), h = pwdHash($('#lf-pass').value);
            if (!code) return fail('Escribe tu código DCR.');
            const u = staffByDcr(code);
            if (!u) {
                // Clave inicial de algún cargo → pasa al registro con el cargo detectado
                const rol = STAFF_ROLES.find(r => State.auth[r] === h);
                if (rol) { setReg(true); $('#lf-dcr-reg').value = code; $('#lf-actual').value = $('#lf-pass').value; if (rol !== 'admin') rolSel.value = rol; refreshLoginLists(); $('#lf-reg-hint').textContent = 'Clave inicial correcta. Completa tus datos y crea tu contraseña personal.'; return; }
                return fail('Código DCR no registrado. Si eres nuevo, toca "Registrarme" y usa la clave inicial de tu cargo.');
            }
            if (u.passHash !== h) return fail('Contraseña incorrecta.');
            Remember.save('staff', $('#lf-rem').checked, { user: code, pass: $('#lf-pass').value });
            setSession({ type: 'staff', rol: u.rol, userId: u.id, nombre: u.nombre, zona: u.zona, regional: u.regional || '', dcr: u.dcr || '' });
            return enterApp();
        }
        // --- Registro / cambio de contraseña (autogestión, sin soporte técnico)
        const nombre = $('#lf-nombre').value.trim().replace(/\s+/g, ' ');
        const code = normDcr($('#lf-dcr-reg').value);
        const actual = pwdHash($('#lf-actual').value), nueva = $('#lf-nueva').value;
        if (nombre.length < 5) return fail('Escribe tu nombre completo.');
        if (!code) return fail('Escribe tu código DCR.');
        if (nueva.length < 6) return fail('La nueva contraseña debe tener al menos 6 caracteres.');
        const existing = staffByDcr(code);
        // El cargo sale del usuario existente; si es nuevo, del selector, salvo que la clave inicial sea la de Administrador (oculto)
        let rol = existing ? existing.rol : (actual === State.auth.admin ? 'admin' : rolSel.value);
        if (existing) { if (existing.passHash !== actual) return fail('Ese código DCR ya está registrado: la contraseña actual no coincide.'); }
        else if (actual !== State.auth[rol]) return fail('La clave inicial del cargo no es correcta.');
        if (!existing && rol === 'admin' && State.staff.some(u => u.rol === 'admin')) return fail('Ya existe el usuario Administrador.');
        if (STAFF_ROLES.some(r => pwdHash(nueva) === State.auth[r])) return fail('La nueva contraseña no puede ser una clave inicial.');
        let zona = existing ? existing.zona : 'NACIONAL', regional = existing ? (existing.regional || '') : '';
        if (!existing && rol !== 'admin') {
            zona = $('#lf-zona').value;
            if (zona === '__new') zona = $('#lf-zona-new').value.trim().toUpperCase();
            if (!zona) return fail(['coordinador', 'gerente'].includes(rol) ? 'Indica tu regional.' : 'Indica tu zona.');
            if (zona.startsWith('REG:')) { regional = zona.slice(4); zona = State.zones.filter(z => z.regional === regional).map(z => z.nombre).sort()[0] || regional; }
        }
        const id = existing ? existing.id : `u_${slug(code)}`;
        if (zona && zona !== 'NACIONAL' && !State.zones.some(z => z.nombre === zona)) {
            const z = { id: slug(zona), nombre: zona, createdBy: id, createdAt: Date.now() };
            await Data.set(COL.zones, z.id, z, false); upsertState('zones', z);
        }
        const user = { ...(existing || {}), id, rol, nombre, dcr: code, zona, regional, passHash: pwdHash(nueva), updatedAt: Date.now(), createdAt: (existing && existing.createdAt) || Date.now() };
        const r = await Data.set(COL.staff, id, user, false);
        upsertState('staff', user);
        Remember.save('staff', $('#lf-rem').checked, { user: code, pass: nueva });
        setSession({ type: 'staff', rol, userId: id, nombre, zona, regional, dcr: code });
        toast(existing ? 'Contraseña actualizada' : (r.synced ? 'Usuario creado' : 'Usuario creado en este equipo; se sincronizará al tener conexión'), 'ok');
        enterApp();
    });
}

const normDcr = v => String(v || '').trim().toUpperCase().replace(/\s+/g, '');
// Usuarios base de la semilla con su contraseña ya cifrada
// Usuarios genéricos (base): solo el administrador ve lo que hacen
// Contraseña de la tienda visible para los líderes en Gestión › Tiendas (codificada, no en texto plano)
const STORE_INITIAL_PASS = 'Infinix2026';
const passEnc = p => { try { return btoa(unescape(encodeURIComponent('ix:' + p))); } catch (e) { return ''; } };
const passDec = v => { try { const t = decodeURIComponent(escape(atob(v))); return t.startsWith('ix:') ? t.slice(3) : ''; } catch (e) { return ''; } };
const BASE_USER_IDS = INITIAL_STAFF_SEED.map(u => u.id);
const isBaseOwner = id => !!id && (BASE_USER_IDS.includes(id) || BASE_USER_IDS.map(x => slug(x)).includes(id));
const hideBase = () => !State.session || State.session.rol !== 'admin';
const staffSeedDocs = () => INITIAL_STAFF_SEED.map(u => { const { pass, ...rest } = u; return { ...rest, passHash: pwdHash(pass), base: true, createdAt: 0, updatedAt: 0 }; });
const zoneRegional = zona => { const z = State.zones.find(x => x.nombre === zona); return z && z.regional ? z.regional : ''; };
const regionales = () => [...new Set(State.zones.map(z => z.regional).filter(Boolean))].sort();
const staffByDcr = code => State.staff.find(u => normDcr(u.dcr) === code) || State.staff.find(u => u.id === code.toLowerCase()) || null;

function refreshLoginLists() {
    const rolSel = $('#lf-rol'); if (!rolSel) return;
    const rol = rolSel.value;
    const regional = ['coordinador', 'gerente'].includes(rol);
    const zsel = $('#lf-zona'), prevZ = zsel.value, lbl = $('#lf-zona-wrap .lbl');
    if (lbl) lbl.textContent = regional ? 'Regional a cargo' : 'Zona asignada';
    if (regional) {
        zsel.innerHTML = (rol === 'gerente' ? '<option value="NACIONAL">NACIONAL (todas las regionales)</option>' : '')
            + regionales().map(r => `<option value="REG:${esc(r)}">${esc(r)} · ${State.zones.filter(z => z.regional === r).length} zonas</option>`).join('')
            + (rol === 'coordinador' ? '<option value="__new">➕ Crear nueva zona…</option>' : '');
    } else {
        const regs = regionales(), byReg = r => State.zones.filter(z => (z.regional || '') === r).map(z => z.nombre).sort();
        zsel.innerHTML = regs.map(r => `<optgroup label="${esc(r)}">${byReg(r).map(z => `<option value="${esc(z)}">${esc(z)}</option>`).join('')}</optgroup>`).join('')
            + (byReg('').length ? `<optgroup label="OTRAS">${byReg('').map(z => `<option value="${esc(z)}">${esc(z)}</option>`).join('')}</optgroup>` : '');
    }
    if ($$('option', zsel).some(o => o.value === prevZ)) zsel.value = prevZ;
    $('#lf-zona-new').hidden = zsel.value !== '__new';
}

function setSession(s) { State.session = s; try { localStorage.setItem('opscore_session', JSON.stringify(s)); } catch (e) { /* almacenamiento no disponible */ } }
function logout() {
    State.session = null; State.tab = null; try { localStorage.removeItem('opscore_session'); } catch (e) { /* sin almacenamiento */ }
    $('#modal-root').innerHTML = ''; document.body.classList.remove('no-scroll');
    $('#app').hidden = true; $('#login-screen').hidden = false; renderLogin();
    const bn = $('#bnav'); if (bn) bn.hidden = true; document.body.classList.remove('has-bnav');
}

// ---------- Shell y navegación por rol ---------------------------------------
function enterApp() {
    $('#login-screen').hidden = true; $('#app').hidden = false;
    loadChainView();
    renderHeader();
    const mods = userModules(); State.navSig = mods.join();
    const cn = $('#conn'); if (cn) { cn.onclick = openCloudStatus; cn.setAttribute('role', 'button'); cn.tabIndex = 0; }
    const navMods = mods.filter(m => !(NAV_HIDDEN.includes(m) && mods.includes('reportes')));
    $('#tabs').innerHTML = navMods.map(m => `<button class="tab" data-tab="${m}">${NAV_ICON[m] ? `<i class="tab-ic">${NAV_ICON[m]}</i> ` : ''}${MODULE_LABELS[m]}</button>`).join('');
    $$('#tabs .tab').forEach(b => b.onclick = () => navigate(b.dataset.tab));
    paintBottomNav(navMods);
    navigate(mods.includes(State.tab) ? State.tab : mods[0]);
    startLive.key = ''; startLive();
    const st = currentStore();
    if (st && !st.isConfigured) openStoreSettings(st.id, { onboarding: true });
    setTimeout(() => purgeRegionales(), 4000);
}

// ---------- Estado de la nube y reparación ------------------------------------------
// Toca el punto de conexión (arriba) para ver si todo está en la nube y, si la app se queda pensando, repararla
// sin borrar las contraseñas ni el historial de Chrome.
function openCloudStatus() {
    const on = Data.online(), pend = Data.pending(), Z = Object.values(State.zoneSnaps || {}).filter(z => z && z.zona);
    const hora = t => t ? new Date(t).toLocaleString('es-CO', { day: '2-digit', month: 'short', hour: 'numeric', minute: '2-digit' }) : '—';
    const m = openModal(`<h3 class="modal-title">☁️ Estado de la nube</h3>
        <div class="cs-row"><span class="conn ${on ? 'on' : 'off'}"></span><b>${!Data.hasCloud() ? 'Sin Firebase (modo local)' : on ? 'Conectado a la nube' : 'Sin conexión: se trabaja con lo guardado en el equipo'}</b></div>
        <p class="mute">${pend ? `⏳ ${pend} registro(s) esperando subir a la nube.` : '✅ No hay nada pendiente por subir desde este equipo.'} ${Data.persisted() ? 'Respaldo sin señal activo.' : ''}</p>
        ${Z.length ? `<h4 class="sec">Data plana que estás viendo</h4><div class="tbl-scroll"><table class="tbl compact"><thead><tr><th class="l">Zona</th><th>Corte</th><th class="l">Cargada por</th><th>Cuándo</th></tr></thead><tbody>${Z.map(z => `<tr><td class="l">${esc(z.zona)}</td><td>${esc((z.corte || '').slice(5))}</td><td class="l">${esc(z.seed ? 'Precargada en la app' : z.uploadedBy || '—')}</td><td>${z.seed ? '—' : esc(hora(z.updatedAt))}</td></tr>`).join('')}</tbody></table></div>` : ''}
        <h4 class="sec">¿La app se queda pensando o no muestra lo último?</h4>
        <p class="hint">Primero toca <b>Actualizar datos</b>. Si sigue igual, <b>Reparar la app</b> borra solo las copias de la app en este teléfono y la vuelve a bajar de la nube. <b>No</b> borra contraseñas de Chrome ni tu sesión. No hace falta borrar la caché de Chrome.</p>
        <div class="actions"><button class="btn btn-primary" data-cs="sync">🔄 Actualizar datos</button><button class="btn btn-ghost" data-cs="fix">🛠️ Reparar la app</button></div>`);
    $('[data-cs="sync"]', m).onclick = async e => {
        busy(e.target, true);
        try {
            await Data.flush();
            const zs = (State.session.type === 'store' ? [(currentStore() || {}).zona] : scopedZones()).filter(Boolean);
            const r = await Data.fetch(COL.stores); if (r.fromServer) applyCollections({ stores: r.docs });
            if (typeof ZoneData !== 'undefined') await ZoneData.loadMany(zs, todayStr().slice(0, 7));
            closeModal(m); toast('Datos actualizados desde la nube ✔', 'ok'); if (State.tab) navigate(State.tab);
        } catch (err) { toast('No se pudo actualizar: ' + (err.message || err), 'error'); busy(e.target, false); }
    };
    $('[data-cs="fix"]', m).onclick = async e => { busy(e.target, true); await repairApp(); };
}
async function repairApp() {
    try { await Data.flush(); } catch (e) { }
    try { Data.dropLocal(); Object.keys(localStorage).filter(k => k.startsWith('opscore_c_')).forEach(k => localStorage.removeItem(k)); } catch (e) { }
    try { if (window.caches) { const ks = await caches.keys(); await Promise.all(ks.filter(k => k.startsWith('infinix-opscore')).map(k => caches.delete(k))); } } catch (e) { }
    try { if (navigator.serviceWorker) { const regs = await navigator.serviceWorker.getRegistrations(); await Promise.all(regs.map(r => r.unregister())); } } catch (e) { }
    try { if (typeof firebase !== 'undefined' && firebase.apps.length) { const db = firebase.firestore(); await db.terminate(); await db.clearPersistence(); } } catch (e) { console.warn('reparar', e); }
    location.reload();
}
// Errores internos del respaldo de Firebase (lo que antes obligaba a borrar la caché de Chrome): se ofrece reparar
window.addEventListener('unhandledrejection', e => { const m = String((e.reason && (e.reason.message || e.reason)) || ''); if (/INTERNAL ASSERTION|IndexedDB|Failed to obtain exclusive access|persistence layer/i.test(m) && !window.__fixOffered) { window.__fixOffered = true; toast('La app tuvo un problema con su copia local. Toca el punto de conexión (arriba) › Reparar la app.', 'warn', 9000); } });

// Data plana en vivo: si cualquiera de los líderes de la zona (o el coordinador) sube data, a todos les llega sola
function startLive() {
    if (!State.session || typeof ZoneData === 'undefined' || !Data.hasCloud()) return;
    const zs = (State.session.type === 'store' ? [(currentStore() || {}).zona] : scopedZones()).filter(Boolean);
    const key = zs.join('|'); if (startLive.key === key) return; startLive.key = key;
    ZoneData.live(zs, todayStr().slice(0, 7), ch => {
        const nuevos = ch.filter(c => c.isNew);
        if (nuevos.length && State.session && State.session.type === 'staff') {
            const d = nuevos[0].doc, h = new Date(d.updatedAt || Date.now()).toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' });
            toast(`🔄 Data plana nueva de ${nuevos.map(c => c.doc.zona).join(', ')} · cargada por ${d.uploadedBy || '—'} a las ${h}`, 'info', 6500);
        }
        const mod = Modules[State.tab];
        if (mod && mod.onZoneData) mod.onZoneData();
        else if (mod && mod.onData && ['central', 'ventas'].includes(State.tab)) mod.onData();
    });
}

function renderHeader() {
    const s = State.session, box = $('#user-chip'); if (!s || !box) return;
    if (s.type === 'store') {
        const st = currentStore(); if (!st) return;
        box.innerHTML = `${storeLogo(st, 'sm')}<span class="uc-txt"><b>${esc(st.tienda)}</b><small>${esc(st.ciudad || '')} · ${esc(st.zona || '')}</small></span>
            <button class="icon-btn" id="btn-store-cfg" title="Ajustes de tienda">⚙️</button>`;
        $('#btn-store-cfg').onclick = () => openStoreSettings(st.id);
    } else {
        const amb = isAllZones() ? 'Nacional' : (['coordinador', 'gerente'].includes(s.rol) && myRegional() ? `Regional ${esc(myRegional())}` : `Zona ${esc(s.zona || '—')}`);
        box.innerHTML = `<span class="avatar">${esc((s.nombre || '?').charAt(0).toUpperCase())}</span><span class="uc-txt"><b>${slug(s.nombre || '').startsWith(slug(ROLES[s.rol].label)) ? '' : ROLES[s.rol].label + ' '}${esc(s.nombre)}</b><small>${amb}${s.dcr ? ' · DCR ' + esc(s.dcr) : ''}</small></span>`;
    }
    paintReminder();
}

// ---------- Recordatorio mensual: target y HC (del 1 al 5 de cada mes) ------------------
// Cada tienda guarda de qué mes es su target (targetMes). Del 1 al 5 se avisa en la app y, si se dieron permisos,
// con una notificación del teléfono al abrirla (una vez al día) cuáles PDV aún no tienen target y HC del mes.
const storeTargetMonth = st => (st && (st.targetMes || (st.seedVersion ? '2026-11' : ''))) || '';
const targetPending = st => storeTargetMonth(st) !== todayStr().slice(0, 7) && !(st && st.targetBase && st.targetBase.mes === todayStr().slice(0, 7));
const reminderDay = () => window.__reminderDay || int(todayStr().slice(8));
const inReminderWindow = () => reminderDay() >= 1 && reminderDay() <= 5;
function pendingTargetStores() {
    const s = State.session; if (!s || s.type !== 'staff' || !['admin', 'coordinador'].includes(s.rol)) return [];
    return scopedStoresAll().filter(chainOn).filter(targetPending);
}
// Recordatorios de la app: cada uno dice si aplica hoy, su texto, su botón y su notificación del teléfono (una vez al día).
// Las notificaciones salen cuando la app está abierta o se abre ese día (sin servidor de notificaciones).
const monthStart = () => todayStr().slice(0, 7) + '-01';
const prevMonthName = () => { const d = parseD(monthStart()); d.setMonth(d.getMonth() - 1); return MESES[d.getMonth()]; };
// Del 1 al 5: lo que le falta a la tienda del mes (cargas administrativas, HC e inventario)
function inicioMesPend(st) {
    if (!st || !inReminderWindow()) return [];
    const out = [];
    if (typeof admPendientes === 'function') admPendientes(st).forEach(x => out.push({ k: 'adm', txt: x }));
    if ((st.invAt || '') < monthStart()) out.push({ k: 'hcinv', txt: 'HC e inventario del mes' });
    return out;
}
// repeat: horas entre una notificación y la siguiente (del 1 al 5 se insiste varias veces al día)
const REMINDERS = [
    {   id: 'target', repeat: 3, when: () => inReminderWindow() && pendingTargetStores().length > 0,
        text: () => { const P = pendingTargetStores(), tot = scopedStoresAll().filter(chainOn).length, ad = canTargetLoad(); return ad ? `📅 Del 1 al 5: carga el <b>target de ${esc(mesLargo(todayStr().slice(0, 7)))}</b>${isAllZones() ? '' : ' de tu regional'} (Cargar datos). Faltan <b>${P.length}</b> de ${tot} PDV. Mientras tanto se trabaja con el target de ${esc(prevMonthName())}.` : `📅 Aún no han cargado el <b>target de ${esc(mesLargo(todayStr().slice(0, 7)))}</b> en <b>${P.length}</b> de ${tot} PDV de tu zona (lo carga el coordinador de tu regional). Mientras tanto se trabaja con el de ${esc(prevMonthName())}.`; },
        btn: 'Ver pendientes', go: () => { if (canTargetLoad()) navigate('datos'); else { State.adminPend = true; navigate('admin'); } },
        note: () => { const P = pendingTargetStores(); return `Faltan ${P.length} PDV por cargar target y HC: ${P.slice(0, 3).map(x => x.tienda).join(', ')}${P.length > 3 ? '…' : ''}`; } },
    {   id: 'tgtprev', when: () => { const st = currentStore(); return !!st && inReminderWindow() && targetPending(st); },
        text: () => `🎯 Se trabaja con el <b>target de ${esc(prevMonthName())}</b> hasta que carguen el de ${esc(MESES[+todayStr().slice(5, 7) - 1])}.` },
    {   id: 'hcinv', repeat: 2, when: () => { const st = currentStore(); return !!st && inReminderWindow() && lunesAbierto(st) && (st.invAt || '') < monthStart(); },
        text: () => `📦 <b>Del 1 al 5:</b> actualiza el <b>HC y el inventario</b> de ${esc(mesLargo(todayStr().slice(0, 7)))} en ⚙️ Ajustes.`,
        btn: 'Actualizar ⚙️', go: () => openStoreSettings(currentStore().id),
        note: () => `Inicio de mes: actualiza el HC y el inventario de tu tienda (del 1 al 5).` },
    {   id: 'lunes', when: () => { const st = currentStore(); return !!st && esLunes() && lunesAbierto(st) && !((st.invAt || '') < monthStart() && inReminderWindow()); },
        text: () => '📦 <b>Hoy es lunes:</b> actualiza el <b>inventario y el HC</b> de tu tienda (se habilita una vez por semana).',
        btn: 'Actualizar ⚙️', go: () => openStoreSettings(currentStore().id),
        note: () => 'Hoy es lunes: actualiza el inventario y el HC de tu tienda en ⚙️ Ajustes.' },
    {   id: 'cierre', when: () => { const st = currentStore(); return !!st && new Date().getHours() >= 20 && st.lastClosure !== todayStr(); },
        text: () => '🌙 <b>Son más de las 8 p.m.:</b> no olvides llenar y guardar tu <b>reporte de cierre de ventas</b> de hoy.',
        btn: 'Llenar cierre', go: () => navigate('m1'),
        note: () => 'Recuerda llenar tu reporte de cierre de ventas de hoy.' },
    {   id: 'adm', repeat: 2, when: () => { const st = currentStore(); return !!st && inReminderWindow() && typeof admPendientes === 'function' && admPendientes(st).length > 0; },
        text: () => `📁 <b>Del 1 al 5:</b> sube las <b>cargas administrativas de ${esc(mesLargo(todayStr().slice(0, 7)))}</b> (quedan ${6 - reminderDay()} día${6 - reminderDay() === 1 ? '' : 's'}). Falta: ${esc(admPendientes(currentStore()).join(', '))}.`,
        btn: 'Cargar ahora', go: () => navigate('adm'),
        note: () => `Cargas administrativas del mes (quedan ${6 - reminderDay()} días): falta ${admPendientes(currentStore()).join(', ')}.` },
    {   id: 'planilla', when: () => { const st = currentStore(); return !!st && (window.__fakeSunday || new Date().getDay() === 0) && new Date().getHours() >= 20 && typeof admPlanSemanaPend === 'function' && admPlanSemanaPend(st); },
        text: () => '🗒️ <b>Es domingo:</b> sube la foto de la <b>planilla física de ventas</b> de esta semana.',
        btn: 'Subir planilla', go: () => navigate('adm'),
        note: () => 'Es domingo: sube la foto de la planilla física de ventas de la semana.' }
];
function paintReminder() {
    const ban = $('#month-banner'); if (!ban) return;
    const s = State.session, list = s ? REMINDERS.filter(r => { try { return r.when(); } catch (e) { return false; } }) : [];
    if (!list.length) { ban.hidden = true; ban.innerHTML = ''; return; }
    const canAsk = typeof Notification !== 'undefined' && Notification.permission === 'default';
    ban.innerHTML = list.map(r => `<div class="mb-row"><span>${r.text()}</span>${r.btn ? `<button class="btn btn-sm" data-mb="${r.id}">${esc(r.btn)}</button>` : ''}</div>`).join('') + (canAsk ? '<div class="mb-row"><button class="btn btn-sm ghost" id="mb-notif">🔔 Activar avisos en este teléfono</button></div>' : '');
    ban.hidden = false;
    $$('[data-mb]', ban).forEach(b => b.onclick = () => { const r = REMINDERS.find(x => x.id === b.dataset.mb); if (r) r.go(); });
    if ($('#mb-notif', ban)) $('#mb-notif', ban).onclick = async () => { try { await Notification.requestPermission(); } catch (e) { } paintReminder(); };
    list.forEach(r => notifyReminder(r));
    clearTimeout(paintReminder.t); paintReminder.t = setTimeout(() => inicioMesGate(), 1500);
}
// Del 1 al 5, al entrar (y cada 2 horas con la app abierta): ventana que hay que atender o posponer con lo que le falta a la tienda
function inicioMesGate(force) {
    const st = currentStore(); if (!st || $('#ini-gate')) return;
    const P = inicioMesPend(st); if (!P.length) return;
    const key = 'opscore_inigate_' + st.id; let last = 0;
    try { last = +sessionStorage.getItem(key) || 0; } catch (e) { }
    if (!force && Date.now() - last < 2 * 3600e3) return;
    if ($('#modal-root').children.length) return;           // no interrumpe otra ventana abierta
    const adm = P.filter(p => p.k === 'adm'), inv = P.some(p => p.k === 'hcinv'), dias = 6 - reminderDay();
    const canAsk = typeof Notification !== 'undefined' && Notification.permission === 'default';
    const m = openModal(`<div id="ini-gate"><h3 class="modal-title">📅 Inicio de ${esc(mesLargo(todayStr().slice(0, 7)))}</h3>
        <p class="mute">Del 1 al 5 de cada mes. ${dias > 0 ? `Quedan <b>${dias} día${dias === 1 ? '' : 's'}</b>.` : ''} Lo que le falta a <b>${esc(st.tienda)}</b>:</p>
        <ul class="ini-list">${adm.map(p => `<li>📁 ${esc(p.txt)}</li>`).join('')}${inv ? '<li>📦 HC e inventario del mes (⚙️ Ajustes)</li>' : ''}</ul>
        ${targetPending(st) ? `<p class="hint">🎯 Mientras cargan el target de ${esc(MESES[+todayStr().slice(5, 7) - 1])}, se trabaja con el de ${esc(prevMonthName())}.</p>` : ''}
        <div class="ini-acts">${adm.length ? '<button class="btn btn-primary" data-ig="adm">📁 Cargar administrativo</button>' : ''}${inv ? '<button class="btn btn-dark" data-ig="inv">📦 Actualizar HC e inventario</button>' : ''}
        ${canAsk ? '<button class="btn btn-ghost" data-ig="notif">🔔 Activar avisos</button>' : ''}<button class="btn btn-ghost" data-ig="later">Lo hago después</button></div></div>`);
    const close = () => { try { sessionStorage.setItem(key, String(Date.now())); } catch (e) { } closeModal(m); };
    $$('[data-ig]', m).forEach(b => b.onclick = async () => {
        const k = b.dataset.ig;
        if (k === 'notif') { try { await Notification.requestPermission(); } catch (e) { } b.remove(); paintReminder(); return; }
        close();
        if (k === 'adm') navigate('adm'); else if (k === 'inv') openStoreSettings(st.id);
    });
}
async function notifyReminder(r) {
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted' || !r || !r.note) return;
    const slot = r.repeat ? '_' + Math.floor(new Date().getHours() / r.repeat) : '';       // del 1 al 5 se repite cada pocas horas
    const key = 'opscore_notif_' + r.id + '_' + todayStr() + slot + '_' + ((State.session && (State.session.userId || State.session.storeId)) || '');
    try { if (localStorage.getItem(key)) return; } catch (e) { }
    const opts = { body: r.note(), icon: 'icon-192.png', badge: 'favicon-64.png', tag: 'rec-' + r.id, data: { url: './index.html' } };
    try {
        const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration();
        if (reg && reg.showNotification) await reg.showNotification('Central Infinix', opts); else new Notification('Central Infinix', opts);
        localStorage.setItem(key, '1');
    } catch (e) { console.warn('notificación', e); }
}
// Con la app abierta se revisa cada minuto (para que a las 8 p.m. salga el aviso del cierre)
setInterval(() => { if (State.session && !document.hidden) paintReminder(); }, 60000);

// ---------- Menú del celular: barra fija abajo con lo más usado + "Más" con el resto ----------------
function paintBottomNav(navMods) {
    let bn = $('#bnav'); if (!bn) { bn = document.createElement('nav'); bn.id = 'bnav'; bn.setAttribute('aria-label', 'Menú'); document.body.appendChild(bn); }
    const rol = State.session.rol, prim = (NAV_PRIMARY[rol] || navMods.slice(0, 4)).filter(m => navMods.includes(m)).slice(0, 4), rest = navMods.filter(m => !prim.includes(m));
    const btn = m => `<button class="bn-b" data-tab="${m}"><i>${NAV_ICON[m] || '•'}</i><span>${esc(NAV_SHORT[m] || MODULE_LABELS[m])}</span></button>`;
    bn.innerHTML = prim.map(btn).join('') + (rest.length ? `<button class="bn-b" data-more><i>☰</i><span>Más</span></button>` : '');
    bn.hidden = false; document.body.classList.add('has-bnav');
    $$('[data-tab]', bn).forEach(b => b.onclick = () => navigate(b.dataset.tab));
    const more = $('[data-more]', bn);
    if (more) more.onclick = () => {
        const m = openModal(`<h3 class="modal-title">Menú</h3><div class="more-grid">${navMods.map(k => `<button class="more-it ${navKeyOf(State.tab) === k ? 'on' : ''}" data-go="${k}"><i>${NAV_ICON[k] || '•'}</i><b>${esc(MODULE_LABELS[k])}</b><small>${esc(NAV_DESC[k] || '')}</small></button>`).join('')}</div>`, { sheet: true });
        $$('[data-go]', m).forEach(b => b.onclick = () => { closeModal(m); navigate(b.dataset.go); });
    };
}
const navKeyOf = tab => (State.session && userModules().includes('reportes') && NAV_PARENT[tab]) || tab;
// Abrir un módulo directo en una de sus pestañas (lo usa el centro de Reportes)
function goTo(tab, sub) { State.deep = { tab, sub }; navigate(tab); }
const takeDeep = tab => { const d = State.deep; if (d && d.tab === tab) { State.deep = null; return d.sub; } return null; };
// Botón flotante "↑ Menú": cuando se baja mucho en el celular, devuelve a las pestañas de la sección
window.addEventListener('scroll', () => {
    let f = $('#to-menu');
    if (!f) { f = document.createElement('button'); f.id = 'to-menu'; f.className = 'to-menu'; f.innerHTML = '↑ Menú'; f.hidden = true; document.body.appendChild(f); f.onclick = () => { const nav = $$('#view .ztabs').find(n => n.offsetParent); if (nav) nav.scrollIntoView({ behavior: 'smooth', block: 'start' }); else window.scrollTo({ top: 0, behavior: 'smooth' }); }; }
    f.hidden = window.scrollY < 700 || !State.session;
}, { passive: true });

function navigate(tab) {
    if (!State.session || !userModules().includes(tab)) return;   // RBAC
    State.tab = tab;
    const nk = navKeyOf(tab);
    $$('#tabs .tab').forEach(b => b.classList.toggle('active', b.dataset.tab === nk));
    $$('#bnav .bn-b').forEach(b => b.classList.toggle('active', b.dataset.tab === nk || (b.dataset.more !== undefined && !$(`#bnav [data-tab="${nk}"]`))));
    // Contenedor nuevo en cada cambio de pestaña: así no quedan listeners huérfanos del módulo anterior
    const old = $('#view'), view = old.cloneNode(false); old.replaceWith(view);
    Charts.destroyAll('view');
    const mod = Modules[tab];
    if (mod) mod.render(view); else view.innerHTML = '<div class="card">Módulo no disponible.</div>';
    window.scrollTo(0, 0);
}

// ---------- Ajustes de tienda (onboarding y edición) --------------------------
function openStoreSettings(storeId, opts = {}) {
    const st = storeById(storeId); if (!st) return;
    // Asesores: los configurados o, la primera vez, los que trae la data DCR para ese PDV
    const as = storeAdvNames(st), hc = st.hc || {}, inv = st.inventario || {}, metas = st.metas || {};
    const foco = st.foco || {};
    const metasComp = st.metasComp || {}, invAcc = st.invAcc || {}, metasAcc = st.metasAcc || {};
    const numIn = (id, v) => `<input class="input num" type="number" inputmode="numeric" min="0" id="${id}" value="${int(v)}">`;
    // El staff (supervisor, formador, coordinador, gerente) edita todo a mano: asesores, meta por asesor, targets y clave
    const staffEdit = !!(State.session && State.session.type === 'staff') && canTarget() && inScope(st.zona);      // cada regional edita solo lo suyo
    // Target (por referencia, total del mes, accesorios y meta por asesor): solo el coordinador de la zona o el administrador
    const tgtEdit = canTargetEdit(st.zona);
    const init = { asesores: as.slice(), hc: { ...hc }, inventario: { ...inv }, metas: { ...metas }, metasComp: { ...metasComp }, metasAcc: { ...metasAcc }, invAcc: { ...invAcc }, foco: { ref: foco.ref || '', nota: foco.nota || '' }, logoKey: normLogoKey(st.logoKey), cadena: st.cadena || '' };
    // Tienda: todo bloqueado salvo la contraseña; los lunes se abre una vez el HC y el inventario
    const storeUser = !(State.session && State.session.type === 'staff') && !opts.onboarding;
    const mondayOpen = storeUser && lunesAbierto(st);
    const metaAs = st.metasAsesor || {};
    const metaKeyOf = n => Object.keys(metaAs).find(k => sameAdvisor({ nombre: k }, { nombre: n }) || nameSubset(k, n));
    const advRow = (n, i) => `<div class="adv-edit" data-row><input class="input" data-asn placeholder="Nombre del asesor ${i + 1}" value="${esc(n || '')}">${staffEdit ? `<input class="input num" type="number" inputmode="numeric" min="0" data-asm placeholder="—" title="${tgtEdit ? 'Meta del mes del asesor (unidades)' : 'Solo el coordinador de la zona cambia la meta del asesor'}" value="${n && metaKeyOf(n) ? int(metaAs[metaKeyOf(n)]) : ''}" ${tgtEdit ? '' : 'disabled'}>` : ''}<button type="button" class="icon-btn" data-asx title="Quitar asesor">✕</button></div>`;
    const manualTxt = (st.manualFields || []).length ? `<div class="manual-note">✋ Ajustado a mano${st.manualBy ? ' por ' + esc(st.manualBy) : ''}${st.manualAt ? ' el ' + dstr(new Date(st.manualAt)) : ''}: ${(st.manualFields || []).map(f => ({ asesores: 'asesores', hc: 'HC', metas: 'target por referencia', metaMes: 'target del mes', metasComp: 'target competencia', metasAcc: 'target accesorios', metasAsesor: 'meta por asesor', kpi: 'ROI' })[f] || f).join(', ')}. Ninguna carga del archivo cambia estos datos este mes.${staffEdit ? ' <button type="button" class="btn btn-ghost sm" id="sc-auto">↺ Volver a datos automáticos</button>' : ''}</div>` : '';
    const m = openModal(`
        <h3 class="modal-title">${opts.onboarding ? 'Configuración inicial de la tienda' : 'Ajustes de tienda'}</h3>
        <p class="mute">${esc(st.tienda)} · ${esc(st.ciudad || '')}. ${opts.onboarding ? 'Se hace una sola vez; después el reporte abre listo para llenar.' : ''}</p>
        ${manualTxt}
        ${storeUser ? `<div class="manual-note ${mondayOpen ? 'ok' : ''}">${mondayOpen ? (mesAbierto() ? `📅 <b>Inicio de mes (1 al 5):</b> actualiza el <b>HC</b>, los <b>targets de la competencia</b> y el <b>inventario</b> de ${esc(mesLargo(todayStr().slice(0, 7)))} y guarda.` : '📅 <b>Hoy es lunes:</b> actualiza el <b>HC</b>, los <b>targets de la competencia</b> y el <b>inventario</b> de tu tienda y guarda. Se puede una sola vez por semana.') : `🔒 Target, HC y asesores los ajusta el coordinador. El HC y el inventario se actualizan los lunes${st.lunesEdit ? ` (último: ${esc(fechaLarga(st.lunesEdit))})` : ''}.`}</div>` : ''}

        <h4 class="sec">1 · Cadena comercial</h4>
        <div class="row">
            <select id="sc-chain" class="input grow">${Object.keys(CHAINS).map(k => `<option value="${k}" ${k === normLogoKey(st.logoKey) ? 'selected' : ''}>${CHAINS[k].name}</option>`).join('')}</select>
            <span id="sc-logo" class="logo-prev">${storeLogo(st)}</span>
        </div>
        <input class="input" id="sc-chain-name" style="margin-top:8px" placeholder="Nombre de la cadena" value="${esc(normLogoKey(st.logoKey) === 'otro' ? st.cadena || '' : '')}" ${normLogoKey(st.logoKey) === 'otro' ? '' : 'hidden'}>

        <h4 class="sec">2 · Asesores asignados al PDV</h4>
        ${!(st.asesores && st.asesores.length) && (st.asesoresSeed || []).length ? '<p class="hint">Precargados desde la data DCR del PDV; corrige lo que haga falta.</p>' : ''}
        ${staffEdit ? '<div class="adv-edit head"><span>Nombre</span><span>Meta mes (uds)</span><span></span></div>' : ''}
        <div id="sc-advs">${(as.length ? as : ['']).map(advRow).join('')}</div>
        <div class="row between wrap" style="margin-top:6px"><button type="button" class="btn btn-ghost sm" id="sc-add">➕ Agregar asesor</button>${staffEdit ? '<small class="mute">Quitar a un asesor lo marca como retirado: sus unidades siguen en la venta de la tienda. Sin meta, se reparte el target de la tienda.</small>' : ''}</div>
        ${opts.onboarding ? '' : `<div class="row end" style="margin-top:8px"><button type="button" class="btn btn-ghost sm" id="sc-photos">📸 Fotos del equipo (medio cuerpo, con uniforme)</button></div>`}

        <h4 class="sec">2b · Foco de la semana <small class="mute">(lo ajusta el supervisor o formador; cambia semana a semana)</small></h4>
        <div class="row wrap" style="gap:8px">
            <select class="input grow" id="sc-foco-ref"><option value="">— Referencia foco automática (mayor brecha frente al target) —</option>${INFINIX_MODELS.map(x => `<option value="${x.key}" ${foco.ref === x.key ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>
            <input class="input grow" id="sc-foco-nota" placeholder="Foco de trabajo (ej. Movimiento de mesa · Note Edge)" value="${esc(foco.nota || '')}">
        </div>

        <h4 class="sec">3 · Headcount y target del mes por marca</h4>
        <p class="hint">Se fijan una vez. La meta de Infinix sale de la suma por referencia (punto 4).</p>
        <table class="tbl compact"><thead><tr><th>Marca</th><th>HC (promotores)</th><th>Target mes</th></tr></thead><tbody>
            ${BRANDS.map(b => `<tr class="${b === 'INFINIX' ? 'row-own' : ''}"><td><span class="dot" style="background:${BRAND_COLORS[b]}"></span><b>${b}</b></td><td><input class="input num" type="number" inputmode="decimal" min="0" step="0.5" id="sc-hc-${b}" value="${+(hc[b] ?? (b === 'INFINIX' ? Math.max(1, as.filter(Boolean).length) : 0)) || 0}"></td><td>${b === 'INFINIX' ? `<input class="input num" id="sc-mc-INFINIX" value="${storeMetaMes(st) || 0}" readonly>` : numIn('sc-mc-' + b, metasComp[b])}</td></tr>`).join('')}
        </tbody></table>

        <h4 class="sec">4 · Target del mes e inventario por referencia Infinix</h4>
        <table class="tbl compact"><thead><tr><th>Referencia</th><th>Target mes</th><th>Inventario</th></tr></thead><tbody>
            ${INFINIX_MODELS.map(x => `<tr><td>${esc(x.name)}</td><td>${numIn('sc-meta-' + x.key, metas[x.key])}</td><td>${numIn('sc-inv-' + x.key, inv[x.key])}</td></tr>`).join('')}
        </tbody></table>
        ${tgtEdit ? '<p class="hint">El target viene del Excel del mes que carga el administrador. Lo que ajustes aquí queda guardado todo el mes: ninguna carga posterior lo cambia.</p>' : '<p class="hint">🔒 El target lo ajusta solo el coordinador de la zona (viene del Excel que carga el administrador).</p>'}

        <h4 class="sec">5 · Target e inventario de accesorios</h4>
        <table class="tbl compact"><thead><tr><th>Accesorio</th><th>Target mes</th><th>Inventario</th></tr></thead><tbody>
            ${INFINIX_ACCESSORIES.map(x => `<tr><td>${esc(x.name)}</td><td>${numIn('sc-macc-' + x.key, metasAcc[x.key])}</td><td>${numIn('sc-iacc-' + x.key, invAcc[x.key])}</td></tr>`).join('')}
        </tbody></table>

        <h4 class="sec">6 · Comisiones</h4>
        <p class="hint">El plan comisional es general y lo fija el Administrador en Gestión › Configuración. En la Calculadora cada asesor ve su target (el de la tienda repartido entre los asesores) y lo que lleva ganado.</p>

        <h4 class="sec">7 · Contraseña de la tienda (opcional)</h4>
        <div class="row wrap" style="gap:8px"><input class="input grow" type="${staffEdit ? 'text' : 'password'}" id="sc-pass" placeholder="Nueva contraseña · dejar vacío para conservar la actual" autocomplete="new-password">${staffEdit ? '<button type="button" class="btn btn-ghost sm" id="sc-pass-reset">🔑 Volver a la clave inicial</button>' : ''}</div>

        <p id="sc-err" class="err" hidden></p>
        <div class="row end" style="margin-top:16px">
            ${opts.onboarding ? '<button class="btn btn-ghost" id="sc-out">Cerrar sesión</button>' : '<button class="btn btn-ghost" id="sc-cancel">Cancelar</button>'}
            <button class="btn btn-primary" id="sc-save">Guardar configuración</button>
        </div>`, { wide: true, locked: !!opts.onboarding });

    if (!storeUser && !tgtEdit) $$('[id^="sc-meta-"], [id^="sc-macc-"]', m).forEach(el => { el.disabled = true; });
    if (storeUser) {
        $$('input, select, textarea, #sc-add, [data-asx]', m).forEach(el => { if (el.id !== 'sc-pass' && !el.closest('.modal-x')) { el.disabled = true; } });
        if (mondayOpen) $$('[id^="sc-hc-"], [id^="sc-inv-"], [id^="sc-iacc-"], [id^="sc-mc-"]', m).forEach(el => { el.disabled = false; });
        $$('[data-eye]', m).forEach(el => { el.disabled = false; });
    }
    const chainPrev = () => {
        const k = $('#sc-chain', m).value; $('#sc-chain-name', m).hidden = k !== 'otro';
        $('#sc-logo', m).innerHTML = chainLogo(k, $('#sc-chain-name', m).value.toUpperCase());
    };
    $('#sc-chain', m).onchange = chainPrev; $('#sc-chain-name', m).oninput = chainPrev;
    m.addEventListener('input', e => { if (e.target.id && e.target.id.startsWith('sc-meta-')) $('#sc-mc-INFINIX', m).value = sum(INFINIX_MODELS.map(x => int($('#sc-meta-' + x.key, m).value))); });
    if ($('#sc-out', m)) $('#sc-out', m).onclick = logout;
    if ($('#sc-cancel', m)) $('#sc-cancel', m).onclick = () => closeModal(m);
    if ($('#sc-photos', m)) $('#sc-photos', m).onclick = () => { if (typeof openAdvisorPhotos === 'function') openAdvisorPhotos(st.id); };
    $('#sc-add', m).onclick = () => { const box = $('#sc-advs', m); box.insertAdjacentHTML('beforeend', advRow('', box.children.length)); $('[data-row]:last-child [data-asn]', box).focus(); };
    $('#sc-advs', m).onclick = e => { const x = e.target.closest('[data-asx]'); if (!x) return; const box = $('#sc-advs', m); if (box.children.length > 1) x.closest('[data-row]').remove(); else $('[data-asn]', box).value = ''; };
    if ($('#sc-pass-reset', m)) $('#sc-pass-reset', m).onclick = async () => {
        if (!await confirmBox('La tienda volverá a entrar con la clave inicial de PDV. ¿Restablecer?', 'Restablecer')) return;
        await Data.set(COL.stores, st.id, { passHash: null, passVer: null }, true); st.passHash = null; st.passVer = null; toast('Contraseña restablecida a la clave inicial', 'ok');
    };
    if ($('#sc-auto', m)) $('#sc-auto', m).onclick = async () => {
        if (!await confirmBox('Se quitan los ajustes manuales de target y HC y la tienda vuelve a lo que dice el Excel del mes cargado por el administrador. Los asesores no cambian. ¿Continuar?', 'Volver al archivo')) return;
        const upd = restoreAuto(st); await Data.set(COL.stores, st.id, upd, true); Object.assign(st, upd);
        closeModal(m); toast('Tienda de nuevo con el target del archivo', 'ok'); openStoreSettings(st.id, opts);
    };
    $('#sc-save', m).onclick = async () => {
        if (!canWrite()) return;
        if (storeUser) {            // la tienda solo guarda su contraseña y, el lunes, el HC y el inventario
            const pass = $('#sc-pass', m).value, err = $('#sc-err', m), upd = { updatedAt: Date.now() };
            if (pass && pass.length < 6) { err.textContent = 'La contraseña debe tener al menos 6 caracteres.'; err.hidden = false; return; }
            if (pass) { upd.passHash = pwdHash(pass); upd.passVer = passEnc(pass); }
            if (mondayOpen) upd.metasComp = Object.fromEntries(BRANDS.filter(b => b !== 'INFINIX').map(b => [b, int(($('#sc-mc-' + b, m) || {}).value)]));
            if (mondayOpen) Object.assign(upd, {
                hc: { ...(st.hc || {}), ...Object.fromEntries(BRANDS.map(b => [b, numf($('#sc-hc-' + b, m).value)])) },
                inventario: Object.fromEntries(INFINIX_MODELS.map(x => [x.key, int($('#sc-inv-' + x.key, m).value)])),
                invAcc: Object.fromEntries(INFINIX_ACCESSORIES.map(x => [x.key, int($('#sc-iacc-' + x.key, m).value)])),
                lunesEdit: todayStr(), lunesBy: 'tienda', invAt: todayStr()
            });
            if (upd.inventario) { const rm = refsMesUpd(st, upd.inventario); if (rm) upd.refsMes = rm; }
            if (Object.keys(upd).length === 1) { closeModal(m); return; }
            await Data.set(COL.stores, st.id, upd, true); Object.assign(st, upd); closeModal(m);
            toast(mondayOpen ? 'HC, targets de la competencia e inventario actualizados.' : 'Contraseña actualizada', 'ok', 5000);
            renderHeader(); if (State.tab) navigate(State.tab); return;
        }
        const rows = $$('#sc-advs [data-row]', m).map(r => ({ n: $('[data-asn]', r).value.trim().replace(/\s+/g, ' '), meta: staffEdit && $('[data-asm]', r) ? $('[data-asm]', r).value.trim() : '' })).filter(x => x.n);
        const asesores = [...new Set(rows.map(x => x.n))];
        const err = $('#sc-err', m);
        if (!asesores.length) { err.textContent = 'Registra al menos un asesor.'; err.hidden = false; return; }
        const logoKey = $('#sc-chain', m).value, pass = $('#sc-pass', m).value;
        if (pass && pass.length < 6) { err.textContent = 'La contraseña debe tener al menos 6 caracteres.'; err.hidden = false; return; }
        const chainName = $('#sc-chain-name', m).value.trim().toUpperCase();
        if (logoKey === 'otro' && !chainName) { err.textContent = 'Escribe el nombre de la cadena.'; err.hidden = false; return; }
        // Solo se guarda lo que la persona cambió en esta ventana: así un formulario abierto desde hace rato nunca pisa el target
        // que el administrador cargó mientras tanto ni la lista de asesores que dejó la malla.
        const norm = v => { if (v && typeof v === 'object' && !Array.isArray(v)) { const e = Object.entries(v).filter(([, x]) => x !== 0 && x !== '' && x != null).sort(); return e.length ? JSON.stringify(e) : 'null'; } return JSON.stringify(Array.isArray(v) ? (v.length ? v : null) : (v || null)); };
        const upd = { isConfigured: true, updatedAt: Date.now() };
        const put = (k, v) => { if (norm(v) !== norm(init[k])) upd[k] = v; };
        put('hc', Object.fromEntries(BRANDS.map(b => [b, numf($('#sc-hc-' + b, m).value)])));
        put('inventario', Object.fromEntries(INFINIX_MODELS.map(x => [x.key, int($('#sc-inv-' + x.key, m).value)])));
        put('metasComp', Object.fromEntries(BRANDS.filter(b => b !== 'INFINIX').map(b => [b, int($('#sc-mc-' + b, m).value)])));
        put('invAcc', Object.fromEntries(INFINIX_ACCESSORIES.map(x => [x.key, int($('#sc-iacc-' + x.key, m).value)])));
        if (tgtEdit) {
            put('metas', Object.fromEntries(INFINIX_MODELS.map(x => [x.key, int($('#sc-meta-' + x.key, m).value)])));
            put('metasAcc', Object.fromEntries(INFINIX_ACCESSORIES.map(x => [x.key, int($('#sc-macc-' + x.key, m).value)])));
        }
        if (upd.hc) upd.hc = { ...(st.hc || {}), ...upd.hc };
        const foco2 = { ref: $('#sc-foco-ref', m).value, nota: $('#sc-foco-nota', m).value.trim() };
        if (foco2.ref !== init.foco.ref || foco2.nota !== init.foco.nota) upd.foco = { ...foco2, at: Date.now() };
        if (logoKey !== init.logoKey || (logoKey === 'otro' && chainName !== init.cadena)) {
            upd.logoKey = logoKey;       // si cambia la cadena, el nombre comercial sigue al logo; si no, se conserva (p. ej. "ALKOSTO CENTRO")
            upd.cadena = logoKey === 'otro' ? chainName : CHAINS[logoKey].name.toUpperCase();
        }
        const advChanged = norm([...asesores].sort()) !== norm([...as].sort());
        if (advChanged) {
            upd.asesores = asesores; upd.asesoresVacio = !asesores.length;
            upd.cedulas = Object.fromEntries(asesores.map(a => [a, (st.cedulas || {})[a] || '']));
            const nuevos = asesores.filter(n => !as.some(x => sameAdvisor({ nombre: x }, { nombre: n })));
            if (nuevos.length) upd.altas = altasUpd(st, nuevos);
        }
        if (upd.inventario) { const rm = refsMesUpd(st, upd.inventario); if (rm) upd.refsMes = rm; }
        if (upd.metas) {
            const sumMetas = sum(Object.values(upd.metas));
            if (sumMetas > 0) upd.metaMes = sumMetas;               // las metas por referencia definen el total del mes
            upd.targetMes = todayStr().slice(0, 7);                  // target ajustado para este mes (recordatorio del 1 al 5)
        }
        if (pass) { upd.passHash = pwdHash(pass); upd.passVer = passEnc(pass); }
        if (staffEdit) {
            // Meta por asesor: se conserva el nombre con el que vino del seguimiento; sin valor = reparto del target de la tienda
            const nextMeta = { ...metaAs };
            as.forEach(n => { if (!asesores.some(a => sameAdvisor({ nombre: a }, { nombre: n }))) { const k = metaKeyOf(n); if (k) delete nextMeta[k]; } });
            if (tgtEdit) rows.forEach(x => { const k = metaKeyOf(x.n); if (k) delete nextMeta[k]; if (x.meta !== '') nextMeta[k || x.n] = int(x.meta); });
            if (norm(nextMeta) !== norm(metaAs)) upd.metasAsesor = Object.keys(nextMeta).length ? nextMeta : null;
            // Quitar = retirado (sale de rankings y calculadora; sus unidades siguen en la tienda). Volver a agregarlo lo reactiva.
            if (advChanged) {
                const bajas = (st.bajas || []).filter(b => !asesores.some(a => sameAdvisor(b, { nombre: a }) || nameSubset(b.nombre, a)));
                as.filter(n => !asesores.some(a => sameAdvisor({ nombre: a }, { nombre: n }))).forEach(n => { if (!bajas.some(b => sameAdvisor(b, { nombre: n }))) bajas.push({ nombre: n, cedula: (st.cedulas || {})[n] || '', at: Date.now(), by: State.session.nombre }); });
                upd.bajas = bajas;
            }
        }
        const changed = MANUAL_KEYS.filter(k => k in upd);
        if (changed.length && !opts.onboarding) Object.assign(upd, markManual(st, changed));
        const r = await Data.set(COL.stores, st.id, upd, true);
        Object.assign(st, upd);
        closeModal(m);
        toast(r.synced ? 'Tienda configurada' : 'Tienda configurada en este equipo; se sincronizará al tener conexión', 'ok');
        renderHeader();
        if (opts.onSaved) opts.onSaved(st); else if (State.tab) navigate(State.tab);
    };
}

// ---------- Gráficas (Chart.js) ----------------------------------------------
const Charts = {
    items: [],
    add(chart, scope) { this.items.push({ chart, scope }); return chart; },
    destroyAll(scope) { this.items = this.items.filter(it => { if (it.scope === scope) { try { it.chart.destroy(); } catch (e) { } return false; } return true; }); },
    // Anillo/torta estático para los lienzos (sin animación para que html2canvas lo capture completo)
    ring(canvas, values, colors, opts = {}) {
        if (typeof Chart === 'undefined') return null;
        const total = sum(values);
        return this.add(new Chart(canvas, {
            type: 'doughnut',
            data: { datasets: [{ data: total > 0 ? values : [1], backgroundColor: total > 0 ? colors : [THEME.line], borderWidth: opts.gap ? 2 : 0, borderColor: '#FFFFFF' }] },
            options: {
                responsive: false, animation: false, devicePixelRatio: 4, cutout: opts.cutout || '74%', events: [],
                rotation: opts.rotation || 0, circumference: opts.circumference || 360,
                plugins: { legend: { display: false }, tooltip: { enabled: false } }
            }
        }), opts.scope || 'stage');
    }
};
// Tarjeta con anillo de avance (valor/total) y texto central
function ringCardHTML(id, size, center, sub) {
    return `<div class="ring" style="width:${size}px;height:${size}px"><canvas id="${id}" width="${size}" height="${size}"></canvas>
        <div class="ring-c"><b>${center}</b>${sub ? `<small>${sub}</small>` : ''}</div></div>`;
}
const semaforo = ratio => ratio >= 1 ? { color: THEME.green, label: 'En meta', cls: 'ok' } : ratio >= 0.7 ? { color: THEME.amber, label: 'En riesgo', cls: 'warn' } : { color: THEME.red, label: 'Crítico', cls: 'bad' };

// ---------- Motor de exportación gráfica (html2canvas) ------------------------
const Exporter = {
    // Calidad para WhatsApp: en HD manda hasta 4096 px por el lado más largo (en calidad estándar, 1600 px).
    // Cada imagen sale con su lado más largo en 4096 px; si el reporte es muy largo se parte en varias imágenes
    // (cortando entre secciones o entre filas de tabla) para que al llegar al teléfono se lea sin hacer zoom.
    WA_MAX: 4096, HI_MAX: 7680, RATIO: 1.6, SPLIT_AT: 2.05,
    iOS() { return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); },
    // Tope de memoria: un lienzo más grande de lo que el teléfono aguanta sale en BLANCO o el archivo queda dañado.
    // iPhone y teléfonos de 4 GB o menos: 16 millones de píxeles; los demás, 24 millones; ningún lado pasa de 8192 px.
    limits() {
        const low = this.iOS() || (navigator.deviceMemory && navigator.deviceMemory <= 4);
        return { area: low ? 16e6 : 24e6, dim: 8190 };
    },
    scaleFor(w, h, target) {
        const L = this.limits(), maxArea = L.area, maxDim = L.dim;
        let sc = Math.max(1.5, (target || this.WA_MAX) / Math.max(1, w, h));
        sc = Math.min(sc, maxDim / Math.max(w, h), Math.sqrt(maxArea / Math.max(1, w * h)));
        return Math.max(1, Math.round(sc * 100) / 100);
    },
    async ready(el) {
        if (document.fonts) { try { await Promise.all([400, 500, 600, 700, 800].map(w => document.fonts.load(`${w} 14px Plex`, '0123456789'))); await document.fonts.ready; } catch (e) { } }   // la tipografía propia debe estar lista antes de dibujar la imagen
        await Promise.all($$('img', el).map(img => img.complete ? null : new Promise(r => { img.onload = img.onerror = r; })));
        await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    },
    shot1(el, target) {
        return html2canvas(el, { scale: this.scaleFor(el.offsetWidth, el.offsetHeight, target), backgroundColor: '#FFFFFF', useCORS: true, logging: false,
            width: el.offsetWidth, height: el.offsetHeight, windowWidth: el.offsetWidth + 80, scrollX: 0, scrollY: 0 });
    },
    // ¿Salió dibujada? (un lienzo que el teléfono no pudo crear queda vacío o todo blanco)
    blank(c) {
        try {
            if (!c || !c.width || !c.height) return true;
            const t = document.createElement('canvas'); t.width = 48; t.height = 48; const g = t.getContext('2d'); g.drawImage(c, 0, 0, 48, 48);
            const d = g.getImageData(0, 0, 48, 48).data; let dark = 0; for (let i = 0; i < d.length; i += 4) if (d[i] < 235 || d[i + 1] < 235 || d[i + 2] < 235) dark++;
            return dark < 3;
        } catch (e) { return false; }
    },
    // Si la imagen sale en blanco o falla por memoria, se repite a menor resolución (4096 → 2560 → 1600 px)
    async shot(el, target) {
        let t = target || this.WA_MAX, last;
        for (let k = 0; k < 4; k++) {
            try { const c = await this.shot1(el, t); if (!this.blank(c)) return c; last = new Error('imagen en blanco'); }
            catch (e) { last = e; }
            t = k === 0 && t > this.WA_MAX ? this.WA_MAX : Math.round(t * 0.62); if (t < 1200) break;
        }
        throw new Error('El teléfono no tuvo memoria para dibujar la imagen (' + (last && last.message || 'error') + '). Cierra otras apps e intenta de nuevo.');
    },
    // Lienzo → archivo. Si el PNG no se puede crear (memoria), se intenta JPEG; nunca se entrega un archivo vacío.
    async toBlob(c, type = 'image/png', q) {
        let b = await new Promise(r => { try { c.toBlob(r, type, q); } catch (e) { r(null); } });
        if (!b || b.size < 200) b = await new Promise(r => { try { c.toBlob(r, 'image/jpeg', 0.92); } catch (e) { r(null); } });
        if (!b || b.size < 200) throw new Error('No se pudo crear el archivo de la imagen');
        return b;
    },
    // Parte un reporte largo en páginas: encabezado y pie se repiten; las tablas largas se cortan por filas
    paginate(el, stage) {
        $$('canvas', el).forEach(c => { try { const img = new Image(); img.src = c.toDataURL('image/png'); img.style.width = c.offsetWidth + 'px'; img.style.height = c.offsetHeight + 'px'; img.style.display = 'block'; c.replaceWith(img); } catch (e) { } });
        const kids = [...el.children], W = el.offsetWidth, top0 = el.getBoundingClientRect().top;
        let i = 0; while (i < kids.length && (kids[i].classList.contains('rp-bar') || kids[i].classList.contains('rp-head'))) i++;
        let j = kids.length; while (j > i && (kids[j - 1].classList.contains('rp-bar') || kids[j - 1].classList.contains('rp-foot'))) j--;
        const head = kids.slice(0, i), body = kids.slice(i, j), foot = kids.slice(j);
        if (!body.length) return [el];
        const T = x => x.getBoundingClientRect().top - top0, endY = foot.length ? T(foot[0]) : el.offsetHeight;
        const hh = T(body[0]), fh = el.offsetHeight - endY, budget = Math.max(400, Math.round(W * this.RATIO) - hh - fh);
        let blocks = body.map((b, k) => ({ el: b, h: (k + 1 < body.length ? T(body[k + 1]) : endY) - T(b) }));
        // Tablas más altas que una página: se cortan por filas (cada trozo repite el encabezado de la tabla)
        blocks = blocks.flatMap(B => {
            if (B.el.tagName !== 'TABLE' || B.h <= budget * .9) return [B];
            const thead = $('thead', B.el), rows = $$('tbody > tr', B.el); if (rows.length < 4) return [B];
            const th = thead ? thead.offsetHeight : 0, out = []; let cur = [], ch = th;
            rows.forEach(r => { const rh = r.offsetHeight; if (cur.length && ch + rh > budget * .9) { out.push(cur); cur = []; ch = th; } cur.push(r); ch += rh; });
            if (cur.length) out.push(cur);
            return out.map(rs => { const t = B.el.cloneNode(false); if (thead) t.appendChild(thead.cloneNode(true)); const tb = document.createElement('tbody'); rs.forEach(r => tb.appendChild(r.cloneNode(true))); t.appendChild(tb); return { el: t, h: th + sum(rs.map(r => r.offsetHeight)) + 4, clone: true }; });
        });
        // Un título de sección nunca queda solo al final de una página
        const pages = []; let pg = [], used = 0;
        for (let k = 0; k < blocks.length; k++) {
            const B = blocks[k], isSec = B.el.classList && B.el.classList.contains('rp-sec'), need = B.h + (isSec && blocks[k + 1] ? Math.min(blocks[k + 1].h, budget * .3) : 0);
            if (pg.length && used + need > budget) { pages.push(pg); pg = []; used = 0; }
            pg.push(B); used += B.h;
        }
        if (pg.length) pages.push(pg);
        if (pages.length < 2) return [el];
        return pages.map((P, n) => {
            const page = el.cloneNode(false);
            head.forEach(h => page.appendChild(h.cloneNode(true)));
            const sub = $('.rp-sub', page) || $('.rp-kicker', page); if (sub) sub.insertAdjacentHTML('beforeend', ` · <b>parte ${n + 1} de ${pages.length}</b>`);
            P.forEach(B => page.appendChild(B.clone ? B.el : B.el.cloneNode(true)));
            foot.forEach(f => page.appendChild(f.cloneNode(true)));
            stage.appendChild(page); return page;
        });
    },
    // Copia reducida para WhatsApp (lado más largo = 4096 px, el máximo que WhatsApp HD conserva)
    fit(c, max) {
        const k = max / Math.max(c.width, c.height); if (k >= 1) return c;
        const o = document.createElement('canvas'); o.width = Math.round(c.width * k); o.height = Math.round(c.height * k);
        const g = o.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, o.width, o.height); return o;
    },
    async renderPages(build, target) {
        const stage = $('#stage');
        stage.innerHTML = ''; Charts.destroyAll('stage');
        const el = await build(stage);
        await this.ready(el);
        const pages = el.classList.contains('rp') && el.offsetHeight > el.offsetWidth * this.SPLIT_AT ? this.paginate(el, stage) : [el];
        if (pages.length > 1) { el.remove(); await this.ready(stage); }
        const out = [];
        for (const p of pages) out.push(await this.shot(p, target));
        Charts.destroyAll('stage'); stage.innerHTML = '';
        return out;
    },
    async render(build) { return (await this.renderPages(build))[0]; }
};

// Descarga de archivos. En un navegador normal (GitHub Pages) usa un enlace de descarga.
// Si la app corre dentro de un visor que entrega su propio servicio de descargas
// (window.claude), se usa ese servicio, que pide confirmación a la persona.
async function downloadBlob(blob, name) {
    if (window.claude && typeof window.claude.use === 'function') {
        const cap = await window.claude.use('downloads').catch(() => null);
        if (cap) {
            try { await cap.save({ filename: name, data: blob }); return true; }
            catch (e) {
                if (e && e.code === 'declined') return false;
                if (e && e.code === 'rate_limited') { toast('Ya hay una descarga esperando confirmación.', 'warn'); return false; }
            }
        }
    }
    // iPhone/iPad (sobre todo con la app instalada): el enlace de descarga no funciona; se usa el menú de compartir
    // ("Guardar en Archivos", WhatsApp, Drive…). Si el toque ya expiró mientras se armaba el archivo, se pide otro toque.
    const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (ios && navigator.canShare && typeof File === 'function') {
        const file = new File([blob], name, { type: blob.type || 'application/octet-stream' });
        if (navigator.canShare({ files: [file] })) {
            try { await navigator.share({ files: [file], title: name }); return true; }
            catch (e) {
                if (e && e.name === 'AbortError') return false;
                return await new Promise(res => {
                    const m = openModal(`<h3 class="modal-title">Archivo listo</h3><p class="mute">${esc(name)}</p><div class="actions"><button class="btn btn-ghost" data-x>Cerrar</button><button class="btn btn-primary" data-sv>📤 Guardar o compartir</button></div>`);
                    $('[data-x]', m).onclick = () => { closeModal(m); res(false); };
                    $('[data-sv]', m).onclick = async () => { let ok = false; try { await navigator.share({ files: [file], title: name }); ok = true; } catch (e2) { } closeModal(m); res(ok); };
                });
            }
        }
    }
    const url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = name; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);   // archivos grandes en celulares lentos: no soltar el enlace antes de que termine
    return true;
}

// PDF de una página con la imagen en alta resolución (JPEG). WhatsApp lo envía como documento, sin comprimirlo:
// se puede ampliar sin perder calidad. Se arma a mano para no depender de librerías externas.
async function canvasToPdf(canvas) {
    const blob = await new Promise(r => canvas.toBlob(r, 'image/jpeg', 0.94));
    const jpg = new Uint8Array(await blob.arrayBuffer());
    const W = canvas.width, H = canvas.height, k = 1400 / W, pw = Math.round(W * k * 0.75 * 100) / 100, ph = Math.round(H * k * 0.75 * 100) / 100;
    const enc = new TextEncoder(), parts = [], offs = []; let len = 0;
    const push = x => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); len += b.length; };
    const obj = (n, body) => { offs[n] = len; push(`${n} 0 obj\n`); body(); push('\nendobj\n'); };
    push('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
    const content = `q ${pw} 0 0 ${ph} 0 0 cm /Im0 Do Q`;
    obj(1, () => push('<< /Type /Catalog /Pages 2 0 R >>'));
    obj(2, () => push('<< /Type /Pages /Kids [3 0 R] /Count 1 >>'));
    obj(3, () => push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw} ${ph}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`));
    obj(4, () => { push(`<< /Type /XObject /Subtype /Image /Width ${W} /Height ${H} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`); push(jpg); push('\nendstream'); });
    obj(5, () => push(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`));
    const xref = len;
    push(`xref\n0 6\n0000000000 65535 f \n${[1, 2, 3, 4, 5].map(n => String(offs[n]).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
    return new Blob(parts, { type: 'application/pdf' });
}

// Los 3 botones obligatorios: Vista previa · Compartir en WhatsApp · Guardar imagen (+ PDF en alta calidad)
const actionBarHTML = () => `
    <div class="actions">
        <button class="btn btn-ghost" data-act="preview">👁️ Vista previa</button>
        <button class="btn btn-wa" data-act="share">📲 Compartir en WhatsApp</button>
        <button class="btn btn-primary" data-act="save">💾 Guardar imagen</button>
    </div>`;

const ReportActions = {
    // cfg: { validate():string|null, build(stage):Promise<HTMLElement>, filename():string, title, persist?():Promise<{synced}>, afterStore?() }
    bind(root, cfg) {
        // Todo reporte que guarda datos tiene además "Solo guardar": registra en la nube sin generar imagen
        if (cfg.persist && !cfg.noStore) $$('.actions', root).forEach(bar => {
            if ($('[data-act="store"]', bar)) return;
            const b = document.createElement('button'); b.className = 'btn btn-ok'; b.dataset.act = 'store'; b.type = 'button';
            b.textContent = '✅ Solo guardar'; b.title = 'Guarda la información en el sistema sin generar imagen'; bar.prepend(b);
        });
        $$('[data-act]', root).forEach(btn => btn.onclick = () => this.run(btn.dataset.act, cfg, btn));
    },
    // Se dibuja en la máxima calidad del equipo (hasta 8K): "Guardar imagen" entrega ese original, para enviarlo
    // por WhatsApp como Documento sin compresión; "Compartir" manda la copia de 4096 px, ideal para WhatsApp HD.
    // Compartir y vista previa: 4096 px (rápido; WhatsApp no conserva más). Guardar: el original en la máxima calidad que aguante el equipo.
    async make(cfg, pdf, hi) {
        const canvases = await Exporter.renderPages(cfg.build, pdf || !hi ? Exporter.WA_MAX : Exporter.HI_MAX);
        if (pdf) return { blob: await canvasToPdf(canvases[0]) };
        const full = [], blobs = [];
        for (const c of canvases) {
            full.push(await Exporter.toBlob(c));
            const f = Exporter.fit(c, Exporter.WA_MAX), fb = f === c ? full[full.length - 1] : await Exporter.toBlob(f);
            // Archivos muy pesados fallan al compartir en algunos teléfonos: la copia para WhatsApp va en JPEG de alta calidad
            blobs.push(fb.size > 6e6 ? await Exporter.toBlob(f, 'image/jpeg', 0.93) : fb);
        }
        const big = canvases[0] ? Math.max(canvases[0].width, canvases[0].height) : 0;
        return { blob: blobs[0], url: URL.createObjectURL(blobs[0]), blobs, full, big, urls: blobs.map(b => URL.createObjectURL(b)) };
    },
    names(out, cfg, list) { const L = list || out.blobs || [out.blob], ext = b => b && b.type === 'image/jpeg' ? '.jpg' : '.png', n = cfg.filename().replace(/\.png$/i, ''), k = L.length; return L.map((b, i) => n + (k < 2 ? '' : `_parte${i + 1}de${k}`) + ext(b)); },
    async run(act, cfg, btn) {
        const err = cfg.validate ? cfg.validate() : null;
        if (err) { toast(err, 'warn'); return; }
        busy(btn, true);
        if (act === 'store') {
            try { await this.persist(cfg); if (cfg.afterStore) cfg.afterStore(); }
            finally { busy(btn, false); }
            return;
        }
        try {
            if (act === 'pdf') { const out = await this.make(cfg, true); await this.sharePdf(out, cfg); return; }
            const out = await this.make(cfg, false, act === 'save');
            if (act === 'preview') this.preview(out, cfg);
            else if (act === 'share') await this.share(out, cfg);
            else await this.save(out, cfg);
        } catch (e) { console.error(e); toast('No se pudo generar la imagen: ' + (e.message || e), 'error'); }
        finally { busy(btn, false); }
    },
    preview(out, cfg) {
        const k = (out.urls || [out.url]).length;
        const m = openModal(`<h3 class="modal-title">Vista previa${k > 1 ? ` · ${k} imágenes` : ''}</h3>
            <p class="mute">${k > 1 ? `El reporte es largo: sale en ${k} imágenes para que en WhatsApp se lea completo. ` : ''}<b>📲 Compartir</b> envía la versión de 4096 px: en WhatsApp toca <b>HD</b> antes de enviar (o déjalo fijo en Ajustes › Almacenamiento y datos › Calidad de subida de fotos › HD). <b>💾 Guardar</b> baja el original${out.big ? ` de ${out.big} px` : ''}: envíalo en WhatsApp por 📎 › <b>Documento</b> y llega sin ninguna compresión.</p>
            <div class="preview-box">${(out.urls || [out.url]).map((u, i) => `<img src="${u}" alt="Vista previa ${i + 1}">`).join('')}</div>
            <div class="actions"><button class="btn btn-wa" data-p="share">📲 Compartir en WhatsApp</button><button class="btn btn-primary" data-p="save">💾 Guardar ${k > 1 ? 'imágenes' : 'imagen'}</button></div>`, { wide: true });
        $('[data-p="share"]', m).onclick = async () => { await this.share(out, cfg); closeModal(m); };
        $('[data-p="save"]', m).onclick = async () => { await this.save(out, cfg); closeModal(m); };
    },
    async share(out, cfg) {
        const blobs = out.blobs || [out.blob], names = this.names(out, cfg);
        const files = blobs.map((b, i) => new File([b], names[i], { type: b.type || 'image/png' }));
        const saving = this.persist(cfg);                        // Regla de oro: compartir = guardar en Firestore
        const dlAll = async () => { let ok = false; for (let i = 0; i < blobs.length; i++) { ok = await downloadBlob(blobs[i], names[i]) || ok; if (blobs.length > 1) await new Promise(r => setTimeout(r, 400)); } return ok; };
        let via = '';
        if (navigator.canShare && navigator.canShare({ files })) {
            try { await navigator.share({ files, title: cfg.title || 'Central de Operaciones' }); via = 'whatsapp'; }
            catch (e) {
                // Si la imagen tardó en dibujarse, el teléfono ya no deja abrir el menú de compartir sin un toque nuevo
                if (e.name === 'NotAllowedError') via = await this.tapToShare(files, cfg, dlAll);
                else if (e.name !== 'AbortError' && await dlAll()) { via = 'descarga'; toast('No se pudo abrir el menú de compartir: la imagen se descargó.', 'warn'); }
            }
        } else if (await dlAll()) {
            via = 'descarga';
            toast(`Este navegador no comparte archivos directamente: ${blobs.length > 1 ? 'las imágenes se descargaron' : 'la imagen se descargó'} para enviarla por WhatsApp Web.`, 'info', 5200);
        }
        await saving;
        if (via && cfg.onShared) { try { await cfg.onShared(via); } catch (e) { console.warn(e); } }
    },
    tapToShare(files, cfg, dlAll) {
        return new Promise(res => {
            const m = openModal(`<h3 class="modal-title">✅ Imagen lista</h3><p class="mute">Toca el botón para abrir WhatsApp y enviarla.</p>
                <div class="actions"><button class="btn btn-wa" data-t="share">📲 Enviar por WhatsApp</button><button class="btn btn-ghost" data-t="dl">💾 Descargar</button><button class="btn btn-ghost" data-t="no">Cancelar</button></div>`, { locked: true });
            $('[data-t="share"]', m).onclick = async () => { try { await navigator.share({ files, title: cfg.title || 'Central de Operaciones' }); closeModal(m); res('whatsapp'); } catch (e) { if (e.name !== 'AbortError') { closeModal(m); res(await dlAll() ? 'descarga' : ''); } } };
            $('[data-t="dl"]', m).onclick = async () => { closeModal(m); res(await dlAll() ? 'descarga' : ''); };
            $('[data-t="no"]', m).onclick = () => { closeModal(m); res(''); };
        });
    },
    async sharePdf(out, cfg) {
        const name = cfg.filename().replace(/\.png$/i, '') + '.pdf';
        const file = new File([out.blob], name, { type: 'application/pdf' });
        const saving = this.persist(cfg);
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
            try { await navigator.share({ files: [file], title: cfg.title || 'Central de Operaciones' }); }
            catch (e) { if (e.name !== 'AbortError') await downloadBlob(out.blob, name); }
        } else await downloadBlob(out.blob, name);
        await saving;
    },
    async save(out, cfg) {
        const saving = this.persist(cfg);                        // Regla de oro: guardar imagen = guardar en Firestore
        const blobs = out.full || out.blobs || [out.blob], names = this.names(out, cfg, blobs);
        for (let i = 0; i < blobs.length; i++) { await downloadBlob(blobs[i], names[i]); if (blobs.length > 1) await new Promise(r => setTimeout(r, 400)); }
        await saving;
    },
    async persist(cfg) {
        if (!cfg.persist) return;
        try {
            const r = await cfg.persist();
            toast(r && r.synced ? 'Registro guardado en la nube ✔' : 'Registro guardado en el equipo; se sincronizará al recuperar conexión', r && r.synced ? 'ok' : 'info');
        } catch (e) { console.error(e); toast('La imagen se generó, pero el registro no se pudo guardar.', 'error'); }
    }
};

// ---------- Cálculo de indicadores de tienda (compartido por los módulos) ----
// A partir de los cierres diarios arma semanas, días, share, ROI y proyecciones.
const closureKeysFor = (storeId, fecha) => {
    const days = weekDays(fecha), prev = weekDays(addDays(days[0], -1));
    const yms = [fecha.slice(0, 7), days[0].slice(0, 7), days[6].slice(0, 7), prev[0].slice(0, 7)];
    return [...new Set(yms)].map(ym => `${storeId}_${ym}`);
};
const fetchStoreClosures = (storeId, fecha) => Data.list(COL.closures, [['storeMonth', 'in', closureKeysFor(storeId, fecha)]]);
const closureInfinix = c => sum(INFINIX_MODELS.map(m => int(c.ventas && c.ventas[m.key])));
const closureBrand = (c, b) => b === 'INFINIX' ? closureInfinix(c) : int(c.competencia && c.competencia[b]);

// Crecimiento contra la semana anterior: de lunes a la fecha contra los mismos días de la semana pasada.
// dr = { 'AAAA-MM-DD': uds } o, con key, { 'AAAA-MM-DD': { ref: uds } }
function wowOf(dr, fecha, key) {
    const wd = weekDays(fecha), n = (parseD(fecha).getDay() + 6) % 7, val = d => key ? int(((dr || {})[d] || {})[key]) : int((dr || {})[d]);
    const cur = sum(wd.slice(0, n + 1).map(val)), prev = sum(weekDays(addDays(wd[0], -1)).slice(0, n + 1).map(val));
    return { cur, prev, pct: prev ? (cur - prev) / prev : (cur ? null : 0) };
}
const wowTxt = w => !w ? '—' : w.pct == null ? '▲ nuevo' : `${w.pct > 0.005 ? '▲' : w.pct < -0.005 ? '▼' : '='} ${Math.round(w.pct * 100)}%`;
const wowCls = w => !w ? '' : w.pct == null || w.pct > 0.005 ? 'up' : w.pct < -0.005 ? 'dn' : 'eq';
// Días cubiertos por los cierres (un cierre semanal del piloto cubre todos los días de su semana)
function closureDaysCovered(cs) {
    const set = new Set();
    cs.forEach(c => { if (c.semana && c.semana.desde && c.semana.hasta) { for (let d = c.semana.desde; d <= c.semana.hasta; d = addDays(d, 1)) set.add(d); } else if (c.fecha) set.add(c.fecha); });
    return set;
}
function computeStore(store, closures, fecha) {
    const ym = fecha.slice(0, 7);
    const byDate = {}; closures.forEach(c => { if (c.storeId === store.id) byDate[c.fecha] = c; });
    const monthCl = Object.values(byDate).filter(c => c.fecha.slice(0, 7) === ym && c.fecha <= fecha);
    const weeks = weeksOfMonth(ym), wk = isoWeek(fecha), days = weekDays(fecha);
    const prevDays = weekDays(addDays(days[0], -1));
    const today = byDate[fecha];
    const hc = { ...(store.hc || {}), ...((today && today.hc) || {}) };
    const metas = store.metas || {};
    const upTo = d => d <= fecha && byDate[d];

    const dowIdx = (parseD(fecha).getDay() + 6) % 7;                       // 0 = lunes … 6 = domingo
    const rowFor = getter => {
        const w = weeks.map(n => sum(monthCl.filter(c => isoWeek(c.fecha) === n).map(getter)));
        const d = days.map(ds => upTo(ds) ? getter(byDate[ds]) : 0);
        const prevAFecha = sum(prevDays.slice(0, dowIdx + 1).map(ds => byDate[ds] ? getter(byDate[ds]) : 0));   // semana anterior, mismos días
        const semana = sum(d);
        return { w, d, semana, mes: sum(w), prevAFecha, varSem: prevAFecha > 0 ? (semana - prevAFecha) / prevAFecha : (semana > 0 ? null : 0) };
    };

    const models = INFINIX_MODELS.map(m => ({
        ...m, meta: int(metas[m.key]),
        inv: today && today.inventario ? int(today.inventario[m.key]) : int(store.inventario && store.inventario[m.key]),
        ...rowFor(c => int(c.ventas && c.ventas[m.key]))
    }));
    const infMes = sum(models.map(m => m.mes)), infSem = sum(models.map(m => m.semana));
    models.forEach(m => { m.share = pctNum(m.mes, infMes); m.cumpl = m.meta > 0 ? pctNum(m.mes, m.meta) : null; });
    const metaMes = storeMetaMes(store);

    const metasComp = store.metasComp || {};
    const brands = BRANDS.map(b => ({ brand: b, hc: int(hc[b]), meta: b === 'INFINIX' ? metaMes : int(metasComp[b]), ...rowFor(c => closureBrand(c, b)) }));
    const storeMes = sum(brands.map(b => b.mes)), storeSem = sum(brands.map(b => b.semana));
    const ranked = brands.filter(b => b.mes > 0).map(b => b.mes).sort((a, b) => b - a);
    brands.forEach(b => {
        b.cumpl = b.meta > 0 ? pctNum(b.mes, b.meta) : null;
        b.share = pctNum(b.mes, storeMes);
        b.pos = b.mes > 0 ? ranked.indexOf(b.mes) + 1 : null;           // los empates comparten puesto
        b.roi = b.hc > 0 ? b.mes / b.hc : null;
    });

    const metasAcc = store.metasAcc || {};
    const accs = INFINIX_ACCESSORIES.map(a => ({
        ...a, meta: int(metasAcc[a.key]),
        inv: today && today.invAcc ? int(today.invAcc[a.key]) : int(store.invAcc && store.invAcc[a.key]),
        ...rowFor(c => int(c.accesorios && c.accesorios[a.key]))
    }));
    accs.forEach(a => { a.cumpl = a.meta > 0 ? pctNum(a.mes, a.meta) : null; });

    // Proyecciones (misma regla del reporte actual: venta ÷ días transcurridos × días del periodo)
    const dayOfMonth = parseD(fecha).getDate(), dim = daysInMonth(ym);
    const projMes = Math.round(infMes / dayOfMonth * dim);
    const dow = (parseD(fecha).getDay() || 7);
    const projSem = Math.round(infSem / dow * 7);
    const prevSem = sum(prevDays.map(ds => byDate[ds] ? closureInfinix(byDate[ds]) : 0));
    const prevSemAFecha = sum(prevDays.slice(0, dowIdx + 1).map(ds => byDate[ds] ? closureInfinix(byDate[ds]) : 0));
    const hcInf = int(hc.INFINIX);
    const inf = brands[0];
    return {
        fecha, ym, weeks, wk, days, models, brands, accs, hc,
        hasData: monthCl.length > 0, cierresMes: monthCl.length,
        infMes, infSem, infHoy: today ? closureInfinix(today) : 0, storeMes, storeSem, metaMes,
        accMes: sum(accs.map(a => a.mes)),
        invTotal: sum(models.map(m => m.inv)),
        shareMes: pctNum(infMes, storeMes), shareSem: pctNum(infSem, storeSem), pos: inf.pos,
        cumpl: metaMes > 0 ? infMes / metaMes : null,
        projMes, projSem, prevSem, dayOfMonth, dim, dow,
        cumplProj: metaMes > 0 ? projMes / metaMes : null,
        varSem: prevSem > 0 ? (projSem - prevSem) / prevSem : null,
        prevWk: isoWeek(prevDays[0]), prevSemAFecha, varSemAFecha: prevSemAFecha > 0 ? (infSem - prevSemAFecha) / prevSemAFecha : null,
        hcInf, roi: hcInf > 0 ? infMes / hcInf : null, roiProj: hcInf > 0 ? projMes / hcInf : null,
        roiMeta: hcInf > 0 && metaMes > 0 ? metaMes / hcInf : null
    };
}

document.addEventListener('DOMContentLoaded', () => {
    $('#btn-logout').onclick = logout;
    boot();
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => { });
});

// ---------- Cámara dentro de la app (v1.20) ----------------------------------------------------
// En muchos Android, al abrir la cámara del teléfono (input con "capture") el sistema cierra Chrome por memoria y la app
// vuelve al inicio sin la foto. Por eso los botones 📷 abren la cámara AQUÍ MISMO (sin salir de la app). Si el teléfono
// no lo permite, se usa la cámara del teléfono como antes, y siempre queda el botón de galería.
const InAppCam = (() => {
    let stream = null, facing = 'environment';
    const ok = () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia) && window.isSecureContext !== false;
    const stop = () => { if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; };
    async function start(video) {
        stop();
        stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: facing }, width: { ideal: 1920 }, height: { ideal: 1440 } } });
        video.srcObject = stream; await video.play().catch(() => { });
    }
    function open(input) {
        return new Promise(res => {
            const wrap = document.createElement('div'); wrap.className = 'cam-wrap';
            wrap.innerHTML = `<video class="cam-v" playsinline muted autoplay></video><img class="cam-p" hidden alt="Foto">
                <div class="cam-msg" hidden></div>
                <div class="cam-bar"><button type="button" class="cam-b" data-c="x">✕</button><button type="button" class="cam-shot" data-c="shot" aria-label="Tomar foto"></button><button type="button" class="cam-b" data-c="flip">🔄</button></div>
                <div class="cam-bar2" hidden><button type="button" class="btn btn-ghost" data-c="again">↺ Repetir</button><button type="button" class="btn btn-primary" data-c="use">✅ Usar foto</button></div>
                <button type="button" class="cam-gal" data-c="gal">🖼️ Galería</button>`;
            document.body.appendChild(wrap); document.body.classList.add('no-scroll');
            const v = $('.cam-v', wrap), p = $('.cam-p', wrap), msg = $('.cam-msg', wrap); let blob = null;
            const close = f => { stop(); wrap.remove(); if (!$('#modal-root').children.length) document.body.classList.remove('no-scroll'); res(f); };
            const fail = e => { msg.hidden = false; msg.innerHTML = `No se pudo abrir la cámara aquí (${esc(e && (e.name || e.message) || 'permiso')}). Toca <b>🖼️ Galería</b> o <b>Usar la cámara del teléfono</b>.<br><button type="button" class="btn btn-primary" data-c="native" style="margin-top:10px">📷 Usar la cámara del teléfono</button>`; };
            start(v).catch(fail);
            wrap.onclick = async e => {
                const c = e.target.closest('[data-c]'); if (!c) return;
                const k = c.dataset.c;
                if (k === 'x') return close(null);
                if (k === 'flip') { facing = facing === 'environment' ? 'user' : 'environment'; start(v).catch(fail); return; }
                if (k === 'shot') {
                    if (!v.videoWidth) return;
                    const cv = document.createElement('canvas'); cv.width = v.videoWidth; cv.height = v.videoHeight; cv.getContext('2d').drawImage(v, 0, 0);
                    blob = await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.9));
                    if (!blob) return toast('No se pudo tomar la foto. Intenta de nuevo.', 'error');
                    p.src = URL.createObjectURL(blob); p.hidden = false; v.hidden = true; stop();
                    $('.cam-bar', wrap).hidden = true; $('.cam-bar2', wrap).hidden = false; return;
                }
                if (k === 'again') { p.hidden = true; v.hidden = false; $('.cam-bar', wrap).hidden = false; $('.cam-bar2', wrap).hidden = true; start(v).catch(fail); return; }
                if (k === 'use') return close(new File([blob], `foto_${Date.now()}.jpg`, { type: 'image/jpeg' }));
                if (k === 'gal' || k === 'native') {
                    stop(); wrap.remove(); document.body.classList.remove('no-scroll');
                    const cap = input.getAttribute('capture');
                    if (k === 'gal') input.removeAttribute('capture');
                    input.dataset.native = '1'; input.click();
                    setTimeout(() => { if (cap && k === 'gal') input.setAttribute('capture', cap); delete input.dataset.native; }, 1500);
                    res(undefined);
                }
            };
        });
    }
    // Todo botón con input[capture] usa la cámara de la app y entrega la foto al mismo campo (el resto del flujo no cambia)
    document.addEventListener('click', async e => {
        const lab = e.target.closest('label'); if (!lab) return;
        const input = lab.querySelector('input[type=file][capture]') || (lab.htmlFor && document.getElementById(lab.htmlFor));
        if (!input || !input.hasAttribute('capture') || input.dataset.native || !ok() || e.target === input) return;
        e.preventDefault();
        const f = await open(input);
        if (!f) return;
        try { const dt = new DataTransfer(); dt.items.add(f); input.files = dt.files; input.dispatchEvent(new Event('change', { bubbles: true })); }
        catch (err) { toast('Este teléfono no permite pasar la foto: usa 🖼️ Galería.', 'warn'); }
    }, true);
    return { open, ok };
})();

// ----------------------------------------------------------------------------
// FOTOS · abrir cualquier foto del teléfono (cámara o galería) sin quedarse sin memoria
// Antes se leía como texto base64 (FileReader) y se decodificaba entera: con cámaras de 50–108 MP o fotos HEIC
// (Samsung/iPhone "alta eficiencia") el navegador fallaba con "No se pudo leer la foto". Ahora:
// 1) se abre directo del archivo (URL temporal), 2) si falla, se decodifica ya reducida (createImageBitmap),
// 3) si es HEIC, se convierte a JPG (heic2any, se descarga solo la primera vez que hace falta).
// ----------------------------------------------------------------------------
const Foto = (() => {
    let heicLib = null;
    const sig = async f => { try { return new TextDecoder('latin1').decode(new Uint8Array(await f.slice(0, 16).arrayBuffer())); } catch (e) { return ''; } };
    const isHeic = async f => /hei[cf]/i.test(f.type || '') || /\.hei[cf]$/i.test(f.name || '') || /ftyp(heic|heix|hevc|heim|heis|mif1|msf1)/.test(await sig(f));
    const loadHeic = () => heicLib || (heicLib = new Promise((res, rej) => {
        if (window.heic2any) return res(window.heic2any);
        const s = document.createElement('script'); s.src = './vendor/heic2any.min.js'; s.async = true;   // heic2any 0.0.4 (MIT), copiado en el repo
        s.onload = () => window.heic2any ? res(window.heic2any) : rej(new Error('heic'));
        s.onerror = () => { heicLib = null; rej(new Error('Para abrir fotos HEIC hace falta internet la primera vez (o cambia la cámara a JPG).')); };
        document.head.appendChild(s);
    }));
    const viaImg = blob => new Promise(res => {
        let u; try { u = URL.createObjectURL(blob); } catch (e) { return res(null); }
        const im = new Image(); im.decoding = 'async';
        im.onload = () => res(im.naturalWidth ? { src: im, w: im.naturalWidth, h: im.naturalHeight, done: () => URL.revokeObjectURL(u) } : (URL.revokeObjectURL(u), null));
        im.onerror = () => { URL.revokeObjectURL(u); res(null); };
        im.src = u;
    });
    const viaBitmap = async (blob, maxSide) => {
        if (typeof createImageBitmap !== 'function') return null;
        try { const b = await createImageBitmap(blob, { imageOrientation: 'from-image', resizeWidth: maxSide, resizeQuality: 'high' }); return { src: b, w: b.width, h: b.height, done: () => b.close && b.close() }; }
        catch (e) { try { const b = await createImageBitmap(blob); return { src: b, w: b.width, h: b.height, done: () => b.close && b.close() }; } catch (e2) { return null; } }
    };
    async function open(file, maxSide = 2048) {
        if (!file || !file.size) throw new Error('La foto llegó vacía: vuelve a tomarla o elígela de la galería.');
        if (/pdf/i.test(file.type || '') || /\.pdf$/i.test(file.name || '')) throw new Error('Aquí va una foto, no un PDF.');
        let o = null;
        if (await isHeic(file)) {
            o = await viaImg(file);                                   // Safari sí abre HEIC
            if (!o) { try { const h = await loadHeic(); const j = await h({ blob: file, toType: 'image/jpeg', quality: 0.85 }); o = await viaImg(Array.isArray(j) ? j[0] : j); } catch (e) { console.warn('[Foto] HEIC', e); if (/internet/.test(e.message || '')) throw e; } }
        } else {
            o = await viaImg(file);
            if (!o) o = await viaBitmap(file, maxSide);
        }
        if (!o) { console.warn('[Foto] no se pudo abrir', file.type, file.size, file.name); throw new Error(`No se pudo abrir la foto (${(file.type || 'formato desconocido').replace('image/', '').toUpperCase()}, ${(file.size / 1048576).toFixed(1)} MB). Tómala de nuevo con la cámara; si es de la galería, prueba con otra o envíatela por WhatsApp y súbela de nuevo.`); }
        return o;
    }
    // Dibuja la foto en un lienzo W×H: 'cover' recorta para llenar (ay = dónde recorta en vertical: 0 arriba, .5 centro)
    function canvas(o, W, H, mode = 'cover', ay = 0.5) {
        const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
        g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
        const s = (mode === 'cover' ? Math.max : Math.min)(W / o.w, H / o.h), w = o.w * s, h = o.h * s;
        if (mode !== 'cover') { g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); }
        g.drawImage(o.src, (W - w) / 2, mode === 'cover' ? (H - h) * ay : (H - h) / 2, w, h);
        return c;
    }
    // JPEG que no pase de maxChars (data URL): baja calidad y, si hace falta, tamaño
    function jpeg(c, maxChars, q = 0.82) {
        let cv = c, out = cv.toDataURL('image/jpeg', q);
        for (let i = 0; out.length > maxChars && i < 8; i++) {
            if (q > 0.5) q -= 0.08; else { const k = document.createElement('canvas'); k.width = Math.round(cv.width * 0.85); k.height = Math.round(cv.height * 0.85); k.getContext('2d').drawImage(cv, 0, 0, k.width, k.height); cv = k; }
            out = cv.toDataURL('image/jpeg', q);
        }
        return { img: out, w: cv.width, h: cv.height };
    }
    return { open, canvas, jpeg, isHeic };
})();

// ----------------------------------------------------------------------------
// DESCARGAS · varios archivos en un solo .zip
// Android/Chrome bloquea en silencio las descargas seguidas (solo baja la primera): por eso "descargar todas" de
// legalizaciones, facturas y cargas administrativas ahora arma un ZIP (sin comprimir; las fotos y PDF ya vienen comprimidos).
// ----------------------------------------------------------------------------
const Zip = (() => {
    const T = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; T[n] = c >>> 0; }
    const crc = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = T[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
    async function build(files) {                                   // files: [{ name, blob }]
        const enc = new TextEncoder(), parts = [], cen = []; let off = 0; const used = new Set();
        const d = new Date(), dt = ((d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1)) & 0xFFFF, dd = (((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()) & 0xFFFF;
        for (const f of files) {
            let name = String(f.name || 'archivo').replace(/[\\/:*?"<>|]+/g, '_'); const [b0, ext] = name.match(/^(.*?)(\.[^.]*)?$/).slice(1); for (let k = 2; used.has(name.toLowerCase()); k++) name = `${b0}_${k}${ext || ''}`; used.add(name.toLowerCase());
            const data = new Uint8Array(await f.blob.arrayBuffer()), nm = enc.encode(name), c = crc(data);
            const h = new DataView(new ArrayBuffer(30)); h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true); h.setUint16(10, dt, true); h.setUint16(12, dd, true); h.setUint32(14, c, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, nm.length, true); h.setUint16(28, 0, true);
            parts.push(h.buffer, nm, data);
            const z = new DataView(new ArrayBuffer(46)); z.setUint32(0, 0x02014b50, true); z.setUint16(4, 20, true); z.setUint16(6, 20, true); z.setUint16(8, 0x0800, true); z.setUint16(10, 0, true); z.setUint16(12, dt, true); z.setUint16(14, dd, true); z.setUint32(16, c, true); z.setUint32(20, data.length, true); z.setUint32(24, data.length, true); z.setUint16(28, nm.length, true); z.setUint32(42, off, true);
            cen.push(z.buffer, nm); off += 30 + nm.length + data.length;
        }
        const cs = cen.reduce((a, x) => a + (x.byteLength || x.length), 0), e = new DataView(new ArrayBuffer(22));
        e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, cs, true); e.setUint32(16, off, true);
        return new Blob([...parts, ...cen, e.buffer], { type: 'application/zip' });
    }
    return { build };
})();
// Descarga varios documentos (fotos o PDF de la nube): uno solo se baja tal cual; varios, en un ZIP
async function downloadDocs(docs, nameOf, zipName, btn) {
    if (!docs.length) { toast('No hay archivos para descargar.', 'warn'); return false; }
    if (btn) busy(btn, true);
    try {
        if (docs.length === 1) return await downloadBlob(await admBlob(docs[0]), nameOf(docs[0], 0));
        const files = [], fallan = [];
        for (let i = 0; i < docs.length; i++) {
            if (btn) btn.textContent = `Preparando ${i + 1}/${docs.length}…`;
            try { files.push({ name: nameOf(docs[i], i), blob: await admBlob(docs[i]) }); } catch (e) { fallan.push(docs[i]); }
        }
        if (!files.length) throw new Error('Ningún archivo terminó de subir a la nube todavía.');
        const ok = await downloadBlob(await Zip.build(files), zipName.replace(/\.zip$/i, '') + '.zip');
        if (fallan.length) toast(`${fallan.length} archivo(s) aún no terminan de subir a la nube y no van en el ZIP.`, 'warn', 6000);
        return ok;
    } catch (e) { toast(e.message || 'No se pudo descargar', 'error'); return false; }
    finally { if (btn) busy(btn, false); }
}

// ----------------------------------------------------------------------------
// MES ANTERIOR · Mi central y calculadora del asesor
// Cuando cierra el mes, la data de zona pasa al mes nuevo y el asesor dejaba de ver sus IMEI sin activar y su
// liquidación. Con el selector de mes se carga la data guardada del mes anterior (sin tocar la del mes en curso que usan
// los demás módulos) y se calcula con el plan comisional de ese mes.
// ----------------------------------------------------------------------------
const prevYM = () => addDays(todayStr().slice(0, 7) + '-01', -1).slice(0, 7);
const _monthDocs = {};
async function monthSnap(zona, ym) {
    const k = zona + '|' + ym;
    if (!_monthDocs[k] || Date.now() - _monthDocs[k].t > 600000) { let d = null; try { d = (await ZoneData.loadMonth([zona], ym))[zona]; } catch (e) { d = null; } _monthDocs[k] = { d, t: Date.now() }; }
    return _monthDocs[k].d;
}
// Corre fn (sincrónica) como si la data de la zona y el plan fueran los de ese mes; después deja todo como estaba
function inMonth(zona, ym, doc, fn) {
    if (!ym || ym === todayStr().slice(0, 7)) return fn();
    State.zoneSnaps = State.zoneSnaps || {};
    const had = Object.prototype.hasOwnProperty.call(State.zoneSnaps, zona), s0 = State.zoneSnaps[zona], v0 = State.viewMonth;
    State.zoneSnaps[zona] = doc || { stores: {}, month: ym, corte: ym + '-' + pad2(daysInMonth(ym)) }; State.viewMonth = ym;
    try { return fn(); } finally { if (had) State.zoneSnaps[zona] = s0; else delete State.zoneSnaps[zona]; State.viewMonth = v0; }
}
const monthPickHTML = (cur, id) => { const a = todayStr().slice(0, 7), b = prevYM(); return `<div class="chips mon-pick" id="${id}"><label class="chip"><input type="radio" name="${id}" value="${a}" ${cur === a ? 'checked' : ''}><span>${esc(mesLargo(a))} · en curso</span></label><label class="chip"><input type="radio" name="${id}" value="${b}" ${cur === b ? 'checked' : ''}><span>${esc(mesLargo(b))} · mes anterior</span></label></div>`; };
