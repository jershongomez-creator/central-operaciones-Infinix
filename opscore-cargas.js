// ============================================================================
// CARGAR DATOS · target del mes, malla de horarios y data plana
// + ESTADO DEL ASESOR EN EL DÍA (malla) Y NOVEDADES (manuales)
//
// Todo queda en el documento de cada tienda (colección stores, que todos escuchan en tiempo real):
//   st.malla      = { desde, hasta, file, at, by, data: JSON { 'Nombre': { 'YYYY-MM-DD': 'código|texto' } } }
//   st.novedades  = [{ id, nombre, tipo, desde, hasta, nota, by, rol, at }]
//   st.targetMes  = 'YYYY-MM' del target cargado (recordatorio del 1 al 5)
// Lo ajustado a mano (✋) se respeta mientras sea el mismo mes; un target de un mes nuevo reemplaza el anterior.
// ============================================================================

// ---------- Lectura de Excel (todas las hojas, valores ya calculados) ----------
const XL = {
    cell(v) {
        if (v == null) return '';
        if (v instanceof Date) return v;
        if (typeof v === 'object') {
            if (v.result !== undefined) return XL.cell(v.result);
            if (v.richText) return v.richText.map(t => t.text).join('');
            if (v.text !== undefined) return String(v.text);
            if (v.error) return '';
            return '';
        }
        return v;
    },
    // Lector rápido de .xlsx grandes (data de cadenas de 100 000+ filas): descomprime por partes y lee fila por fila,
    // sin armar el libro completo en memoria. Solo la hoja más grande. null si el navegador no puede (se usa el lector normal).
    async fast(file, onProgress, opts = {}) {
        if (typeof DecompressionStream === 'undefined' || typeof TextDecoder === 'undefined') return null;
        const buf = new Uint8Array(await file.arrayBuffer()), dv = new DataView(buf.buffer);
        let e = buf.length - 22; while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
        if (e < 0) return null;
        const ents = {}; let p = dv.getUint32(e + 16, true);
        for (let i = 0, n = dv.getUint16(e + 10, true); i < n; i++) {
            if (dv.getUint32(p, true) !== 0x02014b50) return null;
            const fl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true);
            const name = new TextDecoder().decode(buf.subarray(p + 46, p + 46 + fl));
            ents[name] = { method: dv.getUint16(p + 10, true), csize: dv.getUint32(p + 20, true), usize: dv.getUint32(p + 24, true), off: dv.getUint32(p + 42, true) };
            if (ents[name].csize === 0xFFFFFFFF || ents[name].off === 0xFFFFFFFF) return null;       // ZIP64: lector normal
            p += 46 + fl + xl + cl;
        }
        const stream = en => { const o = en.off, s = o + 30 + dv.getUint16(o + 26, true) + dv.getUint16(o + 28, true); const st = new Blob([buf.subarray(s, s + en.csize)]).stream(); return en.method === 8 ? st.pipeThrough(new DecompressionStream('deflate-raw')) : st; };
        const text = async en => en ? new Response(stream(en)).text() : '';
        const ent = s => s.indexOf('&') < 0 ? s : s.replace(/&(lt|gt|amp|quot|apos|#\d+|#x[0-9a-f]+);/gi, (m, k) => k[0] === '#' ? String.fromCodePoint(k[1] === 'x' || k[1] === 'X' ? parseInt(k.slice(2), 16) : +k.slice(1)) : ({ lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" })[k.toLowerCase()]);
        const sheets = Object.keys(ents).filter(k => /^xl\/worksheets\/[^/]+\.xml$/i.test(k)).sort((a, b) => ents[b].usize - ents[a].usize);
        if (!sheets.length) return null;
        // Textos compartidos
        const sst = [], tsst = (await text(ents['xl/sharedStrings.xml'])).replace(/<rPh\b[\s\S]*?<\/rPh>/g, '');
        tsst.replace(/<si>([\s\S]*?)<\/si>|<si\/>/g, (m, inner) => { let s = ''; if (inner) inner.replace(/<t\b[^>]*>([\s\S]*?)<\/t>/g, (x, t) => { s += t; return x; }); sst.push(ent(s)); return m; });
        // Estilos con formato de fecha
        const sty = await text(ents['xl/styles.xml']), fmts = {};
        sty.replace(/<numFmt\b[^>]*numFmtId="(\d+)"[^>]*formatCode="([^"]*)"/g, (m, id, code) => { fmts[id] = ent(code); return m; });
        const isDateFmt = id => { id = +id; if ((id >= 14 && id <= 22) || (id >= 45 && id <= 47) || (id >= 27 && id <= 36) || (id >= 50 && id <= 58)) return true; const c = fmts[id]; return !!c && /[dmyhs]/i.test(c.replace(/"[^"]*"|\[[^\]]*\]|\\./g, '')); };
        const xfs = ((sty.match(/<cellXfs\b[\s\S]*?<\/cellXfs>/) || [''])[0].match(/<xf\b[^>]*>/g) || []).map(x => isDateFmt((x.match(/numFmtId="(\d+)"/) || [0, 0])[1]));
        const colIx = r => { let n = 0; for (let i = 0; i < r.length; i++) { const c = r.charCodeAt(i); if (c < 65) break; n = n * 26 + (c - 64); } return n - 1; };
        const dec = new TextDecoder();
        const CELL = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;
        const rowOf = xml => {
            const out = []; let m, k = 0; CELL.lastIndex = 0;
            while ((m = CELL.exec(xml))) {
                const a = m[1], ra = a.match(/\br="([A-Z]+)/), j = ra ? colIx(ra[1]) : k; k = j + 1;
                const body = m[2]; if (!body) continue;
                const t = (a.match(/\bt="(\w+)"/) || [])[1], vm = body.match(/<v>([\s\S]*?)<\/v>/);
                let v = '';
                if (t === 's') v = vm ? sst[+vm[1]] ?? '' : '';
                else if (t === 'inlineStr') { v = ''; body.replace(/<t\b[^>]*>([\s\S]*?)<\/t>/g, (x, s) => { v += s; return x; }); v = ent(v); }
                else if (t === 'str' || t === 'd') v = vm ? ent(vm[1]) : '';
                else if (t === 'b') v = vm ? vm[1] === '1' : '';
                else if (t === 'e') v = '';
                else if (vm) { v = +vm[1]; const s = (a.match(/\bs="(\d+)"/) || [])[1]; if (s && xfs[+s] && isFinite(v)) v = new Date(Math.round((v - 25569) * 864e5)); }
                out[j] = v;
            }
            for (let i = 0; i < out.length; i++) if (out[i] === undefined) out[i] = '';
            return out;
        };
        const ROW = /<row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g;
        // Por defecto la hoja más grande; con opts.all, todas (archivos que el sistema parte en varias hojas)
        const wbx = await text(ents['xl/workbook.xml']).catch(() => ''), names = [...wbx.matchAll(/<sheet\b[^>]*name="([^"]*)"/g)].map(m => ent(m[1]));
        const num = k => +(k.match(/(\d+)\.xml$/i) || [0, 0])[1];
        const list = opts.all ? sheets.slice().sort((a, b) => num(a) - num(b)) : [sheets[0]], totU = sum(list.map(k => ents[k].usize || 0));
        const outS = []; let done = 0, last = 0;
        for (const en of list) {
        const rows = [], dec = new TextDecoder();
        const reader = stream(ents[en]).getReader(); let rest = '';
        for (; ;) {
            const { done: fin, value } = await reader.read();
            const chunk = fin ? dec.decode() : dec.decode(value, { stream: true });
            if (value) done += value.length;
            let s = rest + chunk, cut = fin ? s.length : s.lastIndexOf('</row>') + 6;
            if (cut < 6 && !fin) { rest = s; continue; }
            const part = s.slice(0, cut); rest = s.slice(cut);
            ROW.lastIndex = 0; let m;
            while ((m = ROW.exec(part))) { const rn = (m[1].match(/\br="(\d+)"/) || [])[1], cells = m[2] ? rowOf(m[2]) : []; if (rn) rows[+rn - 1] = cells; else rows.push(cells); }
            if (onProgress && totU && done - last > 4e6) { last = done; onProgress(Math.min(99, Math.round(done / totU * 100))); await new Promise(r => setTimeout(r, 0)); }
            if (fin) break;
        }
        outS.push({ name: names[num(en) - 1] || names[0] || 'Hoja' + num(en), rows: Array.from(rows, r => r || []) });
        }
        return outS;
    },
    serial: v => typeof v === 'number' && v > 20000 && v < 80000 ? new Date(Math.round((v - 25569) * 864e5)) : v,
    async sheets(file, onProgress) {
        if (!/\.xls$/i.test(file.name || '') && (file.size || 0) > 2.5e6) {
            try { const S = await XL.fast(file, onProgress); if (S && S[0].rows.length) return S; }
            catch (e) { console.warn('[Central] Lector rápido no pudo leer el archivo; se usa el normal', e.message); }
        }
        const buf = await file.arrayBuffer(), out = [];
        if (typeof ExcelJS !== 'undefined' && !/\.xls$/i.test(file.name || '')) {
            try {
                const wb = new ExcelJS.Workbook();
                await wb.xlsx.load(buf.slice(0));
                wb.eachSheet(ws => {
                    const rows = [];
                    ws.eachRow({ includeEmpty: true }, (row, i) => { const vals = []; row.eachCell({ includeEmpty: true }, (c, j) => { vals[j - 1] = XL.cell(c.value); }); rows[i - 1] = vals; });
                    out.push({ name: ws.name, rows: Array.from(rows, r => r || []) });
                });
            } catch (e) { console.warn('[Central] ExcelJS no pudo leer el archivo; se usa el lector alterno', e.message); }
        }
        if (out.some(s => s.rows.length)) return out;
        return XL.sheetsAlt(buf);
    },
    // Lector alterno (SheetJS): archivos que exportan sistemas como el del Éxito (hoja "worksheet1.xml") o Excel 97 (.xls)
    async sheetsAlt(buf) {
        if (typeof XLSX === 'undefined') await new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js'; sc.onload = res; sc.onerror = () => rej(new Error('No se pudo cargar el lector de Excel. Revisa la conexión.')); document.head.appendChild(sc); });
        const wb = XLSX.read(new Uint8Array(buf), { type: 'array', cellDates: true });
        return wb.SheetNames.map(n => ({ name: n, rows: XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: '' }) }));
    },
    iso(v) {
        if (v instanceof Date && !isNaN(v)) return v.toISOString().slice(0, 10);
        const s = String(v || '').trim(); let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/); if (m) return `${m[1]}-${m[2]}-${m[3]}`;
        m = s.match(/^(\d{4})[\/.](\d{1,2})[\/.](\d{1,2})/); if (m) return `${m[1]}-${pad2(+m[2])}-${pad2(+m[3])}`;
        m = s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})(?:\s|$)/);
        if (m) return +m[1] > 12 ? `${m[3]}-${pad2(+m[2])}-${pad2(+m[1])}` : `${m[3]}-${pad2(+m[1])}-${pad2(+m[2])}`;       // malla: mes/día/año; si el primero pasa de 12, es día/mes/año
        return '';
    },
    num: v => typeof v === 'number' ? v : (parseFloat(String(v || '').replace(/[^0-9.,-]/g, '').replace(',', '.')) || 0)
};

// ---------- Cruce de nombres de tienda (archivo → PDV de la app) ----------
const Match = (() => {
    const N = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
    const STOP = new Set(['TIENDA', 'ALMACEN', 'PDV', 'DE', 'LA', 'EL', 'LOS', 'LAS', 'DEL', 'CC', 'Y', 'CV', 'B', 'CENTRO', 'COMERCIAL']);
    const toks = s => N(s).split(' ').filter(t => t.length > 1 && !STOP.has(t));
    function chainHint(cad, tienda) {
        const c = N(cad) + ' ' + N(tienda);
        if (/EXITO/.test(c)) return ['exito'];
        if (/FALABELLA/.test(c)) return ['falabella'];
        if (/CENCOSUD|JUMBO|METRO/.test(c)) return ['cencosud'];
        if (/\bWOM\b/.test(c)) return ['wom'];
        if (/OLIMPICA/.test(c)) return ['olimpica'];
        if (/KTRONIX/.test(N(tienda))) return ['ktronix', 'alkosto'];
        if (/ALKOSTO|ALKSOTO|KTRONIX/.test(c)) return ['alkosto', 'ktronix'];
        return null;
    }
    function score(name, st) {
        const n = N(name), nt = toks(name); let best = 0;
        [st.tienda, st.usuario, ...((typeof STORE_ALIASES !== 'undefined' && STORE_ALIASES[st.id]) || []), ...(st.aliases || [])].filter(Boolean).forEach(c => {
            const cn = N(c), ct = toks(c);
            let sc = 0;
            if (cn === n) sc = 100;
            else if (n.length > 4 && (cn.includes(n) || n.includes(cn))) sc = 85;
            else {
                const hit = nt.filter(t => ct.some(x => x === t || (t.length >= 4 && x.length >= 4 && (x.startsWith(t) || t.startsWith(x))))).length;
                if (hit) sc = 40 + hit * 15 - Math.abs(ct.length - nt.length) * 3;
            }
            best = Math.max(best, sc);
        });
        return best;
    }
    // Busca primero en la zona del archivo y en la cadena indicada
    function store(name, { cadena, zona, stores }) {
        if (zona && typeof zonaInactiva === 'function' && zonaInactiva(zona)) return null;          // fila de Bogotá, Centro o Costa
        const hint = chainHint(cadena, name);
        let pool = stores.filter(s => !hint || hint.includes(normLogoKey(s.logoKey)));
        const z = N(zona); const inZone = z ? pool.filter(s => N(s.zona) === z || z.startsWith(N(s.zona)) || N(s.zona).startsWith(z)) : [];
        for (const P of [inZone, pool]) {
            let b = null, bs = 0; P.forEach(s => { const sc = score(name, s); if (sc > bs) { bs = sc; b = s; } });
            if (bs >= 55) return ghost(name, hint, bs) ? null : b;
        }
        return null;
    }
    // ¿Se parece más (o igual) a una tienda de las regionales depuradas? Entonces es esa, no una de las activas
    const ghost = (name, hint, bs) => typeof INACTIVE_STORES !== 'undefined' && INACTIVE_STORES.some(g => (!hint || hint.includes(normLogoKey(g.logoKey))) && score(name, g) >= Math.max(bs, 55));
    const person = (a, b) => sameAdvisor({ nombre: a }, { nombre: b }) || nameSubset(a, b);
    return { N, store, score, chainHint, person, ghost };
})();

// ---------- Estado del asesor en un día: novedad manual > malla ----------
// Quién carga qué: target y data real = coordinador (gerente, admin); malla = supervisor, formador, coordinador, gerente, admin
const canMalla = () => !!(State.session && ['supervisor', 'formador', 'coordinador', 'gerente', 'admin'].includes(State.session.rol));
const DayStatus = (() => {
    const CODES = {
        comp: { label: 'Compensando', ico: '⛔', off: true }, desc: { label: 'Descanso', ico: '⛔', off: true },
        incap: { label: 'Incapacidad', ico: '🔴', off: true }, vac: { label: 'Vacaciones', ico: '🟠', off: true },
        permiso: { label: 'Permiso / licencia', ico: '🟡', off: true }, retiro: { label: 'Vacío laboral', ico: '⚫', off: true },
        vacante: { label: 'Vacante / en contratación', ico: '⚫', off: true }, apoyo: { label: 'Apoyo en otra tienda', ico: '🔵', off: true },
        cap: { label: 'Capacitación', ico: '🔵', off: true }, turno: { label: 'En turno', ico: '🟢', off: false }
    };
    const NOV_TIPOS = [
        ['incap', 'Incapacidad'], ['comp', 'Compensatorio'], ['desc', 'Descanso'], ['vac', 'Vacaciones'], ['permiso', 'Permiso / licencia'],
        ['calamidad', 'Calamidad doméstica'], ['cap', 'Capacitación'], ['apoyo', 'Apoyo en otra tienda'], ['retiro', 'Retiro / renuncia'],
        ['tarde', 'Llegada tarde'], ['otro', 'Otra novedad']
    ];
    const NOV_OFF = new Set(['incap', 'comp', 'desc', 'vac', 'permiso', 'calamidad', 'cap', 'apoyo', 'retiro']);
    const tipoLabel = t => (NOV_TIPOS.find(x => x[0] === t) || [, t])[1];
    // Texto de la celda de la malla → código
    function classify(v) {
        const t = Match.N(v); if (!t) return null;
        if (/COMPENSA/.test(t)) return 'comp';
        if (/DESCANS/.test(t)) return 'desc';
        if (/INCAPACI/.test(t)) return 'incap';
        if (/VACACION/.test(t)) return 'vac';
        if (/VACANTE|CONTRATACI|CONTATACI|PDTE/.test(t)) return 'vacante';
        if (/RUTA|OTRA TIENDA|APOYO/.test(t)) return 'apoyo';
        if (/VACIO|RETIR|RENUNCI/.test(t)) return 'retiro';
        if (/PERMISO|LICENCIA|CALAMIDAD/.test(t)) return 'permiso';
        if (/CAPACITA|FORMACION/.test(t)) return 'cap';
        if (/\d/.test(t)) return /^[0-9]/.test(t) || /^(AM|PM)/.test(t) ? 'turno' : 'apoyo';      // "PASEO 10-6" = apoyo en otra tienda
        return null;
    }
    const mallaOf = st => { if (!st || !st.malla || !st.malla.data) return null; if (st.__mallaRaw !== st.malla.data) { try { st.__malla = JSON.parse(st.malla.data); } catch (e) { st.__malla = {}; } st.__mallaRaw = st.malla.data; } return st.__malla; };
    function ofAdvisor(st, nombre, fecha = todayStr()) {
        if (!st) return null;
        const nv = (st.novedades || []).filter(n => n.desde <= fecha && (n.hasta || n.desde) >= fecha && Match.person(n.nombre, nombre)).sort((a, b) => b.at - a.at)[0];
        if (nv) return { src: 'novedad', code: nv.tipo, label: tipoLabel(nv.tipo), off: NOV_OFF.has(nv.tipo), ico: nv.tipo === 'tarde' || nv.tipo === 'otro' ? '🟡' : (CODES[nv.tipo] || { ico: '🔴' }).ico, nota: nv.nota || '', by: nv.by || '', nov: nv };
        const M = mallaOf(st); if (!M) return null;
        let k = Object.keys(M).find(n => Match.person(n, nombre));
        if (!k && st.malla.ced) {               // por cédula: el nombre de la malla puede venir distinto al de la data
            let C = {}; try { C = JSON.parse(st.malla.ced); } catch (e) { }
            const a = (typeof storeAdvisors === 'function' ? storeAdvisors(st) : []).find(x => x.alias.some(n => Match.person(n, nombre)));
            const ced = a && advDigits(a.cedula); if (ced && ced.length >= 5) k = Object.keys(C).find(n => advDigits(C[n]) === ced);
        }
        if (!k) return null;
        const raw = M[k][fecha]; if (!raw) return null;
        const [code, txt] = String(raw).split('|'); const C = CODES[code]; if (!C) return null;
        return { src: 'malla', code, label: code === 'apoyo' ? 'Apoyo · ' + (txt || '') : C.label, off: C.off, ico: C.ico, nota: code === 'turno' ? (txt || '') : '', turno: code === 'turno' ? txt : '' };
    }
    // Asesores asignados de las tiendas que no están en el PDV ese día o tienen novedad
    function zoneDay(stores, fecha = todayStr()) {
        const out = [];
        stores.forEach(st => activeAdvisors(st).forEach(a => { const s = ofAdvisor(st, a.nombre, fecha); if (s && (s.off || s.src === 'novedad')) out.push({ st, nombre: a.nombre, s }); }));
        return out.sort((a, b) => (b.s.off - a.s.off) || a.st.tienda.localeCompare(b.st.tienda, 'es'));
    }
    const chip = s => s ? `<i class="ds-chip ${s.off ? 'off' : 'on'} ds-${esc(s.code)}" title="${esc(s.label + (s.nota ? ' · ' + s.nota : '') + (s.by ? ' · registró ' + s.by : ''))}">${s.ico} ${esc(s.label)}</i>` : '';
    // Novedad: formulario (supervisor, formador, coordinador, gerente, admin)
    function novForm(st, nombre, after) {
        if (!st) return;
        const L = (st.novedades || []).filter(n => Match.person(n.nombre, nombre)).sort((a, b) => b.desde.localeCompare(a.desde));
        const m = openModal(`<h3 class="modal-title">⚑ Novedad · ${esc(nombre)}</h3>
            <p class="mute">${esc(st.tienda)}. La ven todos los que consultan esta zona y sale en los reportes.</p>
            <div class="grid2"><div><label class="lbl">Tipo</label><select class="input" id="nv-t">${NOV_TIPOS.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select></div>
            <div class="grid2"><div><label class="lbl">Desde</label><input class="input" type="date" id="nv-d" value="${todayStr()}"></div><div><label class="lbl">Hasta</label><input class="input" type="date" id="nv-h" value="${todayStr()}"></div></div></div>
            <label class="lbl">Detalle (opcional)</label><input class="input" id="nv-n" placeholder="Ej. incapacidad 3 días, regresa el lunes">
            ${L.length ? `<h4 class="sec">Novedades registradas</h4><table class="tbl compact"><tbody>${L.map(n => `<tr><td class="l"><b>${esc(tipoLabel(n.tipo))}</b> <small class="mute">${esc(n.desde.slice(5))}${n.hasta && n.hasta !== n.desde ? ' a ' + esc(n.hasta.slice(5)) : ''}${n.nota ? ' · ' + esc(n.nota) : ''} · ${esc(n.by || '')}</small></td><td class="acts"><button class="icon-btn" title="Quitar" data-nvdel="${esc(n.id)}">🗑️</button></td></tr>`).join('')}</tbody></table>` : ''}
            <div class="row end" style="margin-top:14px"><button class="btn btn-ghost" data-x>Cerrar</button><button class="btn btn-primary" data-ok>Guardar novedad</button></div>`);
        const save = async list => { if (!canWrite()) return false; const upd = { novedades: list, updatedAt: Date.now() }; Object.assign(st, upd); await Data.set(COL.stores, st.id, upd, true); return true; };
        $('[data-x]', m).onclick = () => closeModal(m);
        m.addEventListener('click', async e => { const b = e.target.closest('[data-nvdel]'); if (!b) return; if (await save((st.novedades || []).filter(n => n.id !== b.dataset.nvdel))) { closeModal(m); toast('Novedad quitada', 'ok'); if (after) after(); } });
        $('[data-ok]', m).onclick = async () => {
            const d = $('#nv-d', m).value, h = $('#nv-h', m).value || d; if (!d) return toast('Indica desde cuándo.', 'warn');
            const s = State.session, nv = { id: 'nv' + Date.now().toString(36), nombre, tipo: $('#nv-t', m).value, desde: d, hasta: h < d ? d : h, nota: $('#nv-n', m).value.trim(), by: s.nombre || '', rol: s.rol || '', at: Date.now() };
            // Se guardan las de los últimos 60 días: el documento no crece sin límite
            const keep = (st.novedades || []).filter(n => (n.hasta || n.desde) >= addDays(todayStr(), -60));
            if (await save(keep.concat(nv))) { closeModal(m); toast(`Novedad registrada: ${nombre} · ${tipoLabel(nv.tipo)}`, 'ok'); if (after) after(); }
        };
    }
    // Bloque para los lienzos de reporte (zona, plan, visita)
    function reportBlock(stores, fecha = todayStr(), title, opts = {}) {
        const L = zoneDay(stores, fecha); if (!L.length) return '';
        if (opts.cards) {           // tarjetas agrupadas por estado (más visual para el reporte de zona)
            const G = {}; L.forEach(x => { (G[x.s.label] = G[x.s.label] || { s: x.s, L: [] }).L.push(x); });
            return `<div class="rp-sec">${esc(title || 'NOVEDADES Y ASESORES FUERA DEL PDV')} · ${esc(fechaLarga(fecha).toUpperCase())} · ${L.length}</div>
            <div class="nov-cards">${Object.values(G).sort((a, b) => b.L.length - a.L.length).map(g => `<div class="nov-c ${g.s.off ? 'off' : 'warn'}"><div class="nov-h">${g.s.ico} ${esc(g.s.label)}<b>${g.L.length}</b></div>${g.L.map(x => `<div class="nov-i"><b>${esc(x.nombre.split(' ').slice(0, 2).join(' '))}</b><span>${esc(x.st.tienda)}${x.s.nota ? ' · ' + esc(x.s.nota) : ''}</span></div>`).join('')}</div>`).join('')}</div>`;
        }
        return `<div class="rp-sec">${esc(title || 'NOVEDADES Y ASESORES FUERA DEL PDV')} · ${esc(fechaLarga(fecha).toUpperCase())}</div>
            <table class="rp-tbl rp-nov"><thead><tr><th class="l">ASESOR</th><th class="l">TIENDA</th><th class="l">ESTADO</th><th class="l">DETALLE</th></tr></thead><tbody>
            ${L.map(x => `<tr><td class="l">${esc(x.nombre)}</td><td class="l">${esc(x.st.tienda)}</td><td class="l">${x.s.ico} ${esc(x.s.label)}</td><td class="l">${esc(x.s.nota || (x.s.src === 'malla' ? 'Según malla de horarios' : ''))}${x.s.by ? ' · ' + esc(x.s.by) : ''}</td></tr>`).join('')}</tbody></table>`;
    }
    // ¿La zona cargó malla para ese día? Si ninguna tienda tiene datos de esa fecha: "sin información de malla"
    const zoneHasMalla = (zona, fecha = todayStr()) => State.stores.filter(s => s.zona === zona).some(st => { const M = mallaOf(st); return M && Object.values(M).some(d => d && d[fecha]); });
    const noMallaZones = (zonas, fecha = todayStr()) => zonas.filter(z => !zoneHasMalla(z, fecha));
    return { CODES, NOV_TIPOS, classify, ofAdvisor, zoneDay, chip, novForm, reportBlock, tipoLabel, mallaOf, zoneHasMalla, noMallaZones };
})();

// ---------- Archivo de target del mes ----------
const TargetFile = (() => {
    // Encuentra la tabla: fila con ZONA y TIENDA y una columna TARGET
    function parse(sheets, fileName) {
        for (const sh of sheets) {
            const hi = sh.rows.findIndex(r => r.some(c => Match.N(c) === 'ZONA') && r.some(c => Match.N(c) === 'TIENDA') && r.some(c => /^TARGET/.test(Match.N(c))));
            if (hi < 0) continue;
            const H = sh.rows[hi].map(c => Match.N(c));
            const col = f => H.findIndex(f);
            const C = {
                zona: col(h => h === 'ZONA'), cadena: col(h => h === 'CADENA'), tienda: col(h => h === 'TIENDA'), hc: col(h => /^HC\b/.test(h)),
                base: col(h => /BASE ROI|ROI BASE/.test(h)), k400: col(h => /400/.test(h)), k700: col(h => /700/.test(h)), capa: col(h => /^CAPA/.test(h)), target: col(h => /^TARGET/.test(h))
            };
            const models = H.map((h, i) => i > C.target && !/SHARE|SUMA|TOTAL/.test(h) ? [i, ZoneData.matchModelName(sh.rows[hi][i])] : null).filter(x => x && x[1]);
            const rows = [];
            for (let i = hi + 1; i < sh.rows.length; i++) {
                const r = sh.rows[i], tienda = String(r[C.tienda] ?? '').trim();
                if (!tienda || /TOTAL/.test(Match.N(tienda)) || /TOTAL/.test(Match.N(r[C.zona]))) continue;
                const metas = {}; models.forEach(([j, k]) => { metas[k] = (metas[k] || 0) + Math.round(XL.num(r[j])); });
                const target = C.target >= 0 ? XL.num(r[C.target]) : sum(Object.values(metas));
                if (!target && !sum(Object.values(metas))) continue;
                rows.push({
                    zona: String(r[C.zona] || '').trim(), cadena: String(r[C.cadena] || '').trim(), tienda, target, metas,
                    hc: C.hc >= 0 ? XL.num(r[C.hc]) : null, kpi: C.base >= 0 ? { base: Math.round(XL.num(r[C.base])), k400: Math.round(XL.num(r[C.k400])), k700: Math.round(XL.num(r[C.k700])) } : null,
                    capa: C.capa >= 0 ? Math.round(XL.num(r[C.capa])) : 0
                });
            }
            if (rows.length) return { sheet: sh.name, rows, models: models.length, mes: detectMonth(sh, hi, fileName) };
        }
        throw new Error('No encontré la tabla de target: debe tener columnas ZONA, CADENA, TIENDA, HC y TARGET.');
    }
    // ---- ¿De qué mes es el archivo? Se busca el nombre del mes (diciembre, dic 2026, 2026-12…) en lo que identifica al archivo:
    // 1) títulos de columnas de TARGET/META, 2) nombre de la hoja y del archivo, 3) el resto del encabezado (filas sobre la tabla).
    // Devuelve { tier, meses: ['2026-12' | '--12' (sin año)], texto } o null si no se encuentra ninguno.
    const MESES_RX = [['01', 'ENERO'], ['02', 'FEBRERO'], ['03', 'MARZO'], ['04', 'ABRIL'], ['05', 'MAYO'], ['06', 'JUNIO'], ['07', 'JULIO'], ['08', 'AGOSTO'], ['09', 'SEPTIEMBRE|SETIEMBRE'], ['10', 'OCTUBRE'], ['11', 'NOVIEMBRE'], ['12', 'DICIEMBRE']];
    const ABR = { ENE: '01', FEB: '02', MAR: '03', ABR: '04', MAY: '05', JUN: '06', JUL: '07', AGO: '08', SEP: '09', SEPT: '09', OCT: '10', NOV: '11', DIC: '12' };
    function monthsIn(v) {
        const out = new Set();
        if (v instanceof Date && !isNaN(v)) { out.add(`${v.getFullYear()}-${pad2(v.getMonth() + 1)}`); return out; }
        const t = String(v ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase(); if (!t) return out;
        MESES_RX.forEach(([mm, rx]) => { const re = new RegExp('(?:^|[^A-Z])(?:' + rx + ')(?![A-Z])[\\s._\\-/]*(?:DE\\s+)?(20\\d{2}|\\d{2}(?!\\d))?', 'g'); let m; while ((m = re.exec(t))) { const y = m[1] ? (m[1].length === 2 ? '20' + m[1] : m[1]) : '-'; out.add(`${y}-${mm}`); } });
        const re2 = /(?:^|[^A-Z])(ENE|FEB|MAR|ABR|MAY|JUN|JUL|AGO|SEPT|SEP|OCT|NOV|DIC)[\s._\-/]*(20\d{2}|\d{2})(?!\d)/g; let m2; while ((m2 = re2.exec(t))) out.add(`${m2[2].length === 2 ? '20' + m2[2] : m2[2]}-${ABR[m2[1]]}`);
        const re4 = /(?:^|[^A-Z])(ENE|FEB|ABR|JUN|JUL|AGO|SEPT|SEP|OCT|NOV|DIC)(?![A-Z])/g; let m4; while ((m4 = re4.exec(t))) if (!/-(0[1-9]|1[0-2])$/.test([...out].find(x => x.endsWith('-' + ABR[m4[1]])) || '')) out.add(`--${ABR[m4[1]]}`);
        const re3 = /(?:^|\D)(20\d{2})[-/.](0?[1-9]|1[0-2])(?!\d)/g; let m3; while ((m3 = re3.exec(t))) out.add(`${m3[1]}-${pad2(+m3[2])}`);
        return out;
    }
    function detectMonth(sh, hi, fileName) {
        const tiers = [new Set(), new Set(), new Set()], seen = [[], [], []];
        const add = (i, v) => monthsIn(v).forEach(x => { tiers[i].add(x); if (seen[i].length < 4) seen[i].push(String(v instanceof Date ? v.toISOString().slice(0, 10) : v).trim().slice(0, 60)); });
        for (let r = 0; r <= Math.min(hi, sh.rows.length - 1); r++) (sh.rows[r] || []).forEach(c => { if (c === '' || c == null) return; if (/TARGET|META/.test(Match.N(c)) && !(c instanceof Date)) add(0, c); else add(2, c); });
        add(1, sh.name); add(1, String(fileName || '').replace(/\.[a-z0-9]+$/i, ''));
        const i = tiers.findIndex(t => t.size); if (i < 0) return null;
        return { tier: i, meses: [...tiers[i]], texto: seen[i][0] || '' };
    }
    const mesCoincide = (det, ym) => !!det && det.meses.some(x => x === ym || x === '--' + ym.slice(4));
    // Valida el archivo contra el mes en curso: { ok, msg, sinMes }
    function checkMonth(P, ym) {
        const nom = x => { if (x.startsWith('--')) return MESES[+x.slice(2) - 1] || x; const [y, m] = x.split('-'); return `${MESES[+m - 1] || m} ${y}`; };
        if (!P.mes) return { ok: false, sinMes: true, msg: `No encontré el nombre del mes en el archivo (ni en los títulos de TARGET, ni en la hoja o el nombre del archivo). Debe decir ${mesLargo(ym)}.` };
        if (mesCoincide(P.mes, ym)) return { ok: true, msg: `Archivo de ${mesLargo(ym)} ✔ (dice «${P.mes.texto}»)` };
        return { ok: false, msg: `Este archivo es de ${P.mes.meses.map(nom).join(' / ')} («${P.mes.texto}») y estamos cargando ${mesLargo(ym)}. No se puede aplicar.` };
    }
    // Cruza cada fila con un PDV. Las tiendas inhabilitadas que pasaron su target a otra suman en esa otra.
    function match(P) {
        const all = State.stores.concat(State.storesDeleted || []);
        P.rows.forEach(r => {
            let st = Match.store(r.tienda, { cadena: r.cadena, zona: r.zona, stores: all });
            r.disabled = null;
            if (st && st.deleted) { r.disabled = st; st = st.mergedInto ? storeById(st.mergedInto) : null; }
            r.st = st || null;
        });
        return P;
    }
    // Aplica el target del mes en curso. Solo el administrador. El archivo deja la BASE del mes en cada tienda (targetBase);
    // lo que el coordinador de la zona ajustó este mes se respeta siempre, también si el archivo se vuelve a cargar.
    async function apply(P, fileName, opts = {}) {
        if (!canTargetLoad()) throw new Error('Solo el administrador o el coordinador cargan el target del mes.');
        const ym = opMonth(), chk = checkMonth(P, ym);
        if (!chk.ok && !(chk.sinMes && opts.confirmo)) throw new Error(chk.msg);
        const by = {}, me = State.session;
        // Cada coordinador carga solo lo de su regional: las filas de otras regionales se ignoran por completo (el administrador carga todo)
        const ajenas = P.rows.filter(r => r.st && !inScope(r.st.zona));
        P.rows.filter(r => r.st && inScope(r.st.zona)).forEach(r => {
            const g = by[r.st.id] = by[r.st.id] || { st: r.st, target: 0, metas: {}, hc: 0, hcSet: false, kpi: null, capa: 0, n: 0 };
            g.target += r.target; Object.entries(r.metas).forEach(([k, v]) => { g.metas[k] = (g.metas[k] || 0) + v; });
            if (r.hc != null) { g.hc += r.hc; g.hcSet = true; }
            if (r.kpi) g.kpi = g.kpi ? { base: g.kpi.base + r.kpi.base, k400: g.kpi.k400 + r.kpi.k400, k700: g.kpi.k700 + r.kpi.k700 } : { ...r.kpi };
            g.capa += r.capa; g.n++;
        });
        const ops = []; let kept = 0; const at = Date.now();
        Object.values(by).forEach(g => {
            const st = g.st, metaMes = Math.round(g.target) || sum(Object.values(g.metas));
            const baseDoc = { mes: ym, metas: g.metas, metaMes, file: fileName, at, by: me.nombre };
            const upd = { metas: g.metas, metaMes, targetMes: ym, targetFile: fileName, targetAt: at, targetBy: me.nombre, isConfigured: true, metaRetenida: null, updatedAt: at };
            if (g.hcSet) { upd.hc = { ...(st.hc || {}), INFINIX: Math.round(g.hc * 10) / 10 }; baseDoc.hc = upd.hc; }
            if (g.kpi) { upd.kpi = g.kpi; baseDoc.kpi = g.kpi; }
            if (g.capa) { upd.capa = g.capa; baseDoc.capa = g.capa; }
            upd.targetBase = baseDoc;
            if (manualMesOf(st) === ym) {
                // Ajustes de este mes: el coordinador manda. El archivo solo actualiza lo que no se ajustó a mano.
                (st.manualFields || []).forEach(f => { if (f in upd && f !== 'targetBase') { delete upd[f]; kept++; } if (f === 'metas') delete upd.metaMes; });
            } else {
                upd.manualFields = []; upd.manualMes = null;       // ajustes de un mes anterior: se empieza de cero
                if (storeTargetMonth(st) !== ym) { upd.metasAsesor = null; upd.targetsAsesor = null; }   // mes nuevo: la meta de cada asesor sale del reparto
            }
            Object.assign(st, upd); ops.push({ op: 'set', col: COL.stores, id: st.id, data: upd, merge: true });
        });
        if (!ops.length) throw new Error(ajenas.length ? 'Ninguna fila del archivo es de tu regional: no se cargó nada.' : 'Ninguna fila del archivo se cruzó con una tienda.');
        // Registro de la última carga por regional (cada una es independiente de la otra)
        const nT = ops.length, porReg = {};
        Object.values(by).forEach(g => { const reg = zoneRegional(g.st.zona) || g.st.zona || 'SIN REGIONAL'; porReg[reg] = (porReg[reg] || 0) + 1; });
        const targets = Object.fromEntries(Object.entries(porReg).map(([reg, n]) => [slug(reg), { regional: reg, month: ym, file: fileName, at, by: me.nombre, tiendas: n }]));
        ops.push({ op: 'set', col: COL.config, id: 'cargas', data: { target: { month: ym, file: fileName, at, by: me.nombre, tiendas: nT }, targets }, merge: true });
        const r = await Data.batch(ops);
        return { tiendas: nT, kept, synced: r.synced, month: ym, ajenas: ajenas.length, regionales: Object.keys(porReg) };
    }
    return { parse, match, apply, checkMonth };
})();

// ---------- Malla de horarios ----------
const MallaFile = (() => {
    // Lee los dos formatos de malla: la de promotores nacional (CADENA, ZONA, PUNTO DE VENTA, CÉDULA, NOMBRE DCR y un día
    // por columna con la fecha en el encabezado) y la de zona (PROMOTOR, PUNTO DE VENTA, fila de fechas arriba).
    function parse(sheets) {
        const lo = addDays(todayStr(), -35), hi = addDays(todayStr(), 45);
        const out = [], zonas = {};
        sheets.forEach(sh => {
            const isProm = h => h === 'PROMOTOR' || h === 'NOMBRE' || /^NOMBRE DCR/.test(h) || /^NOMBRE (DEL )?(PROMOTOR|ASESOR)/.test(h);   // "NOMBRE DCR CON CEDULA" (malla nacional)
            const hiRow = sh.rows.findIndex(r => r.some(c => isProm(Match.N(c))) && r.some(c => /^PUNTO DE VENTA|^TIENDA$|^PDV$/.test(Match.N(c))));
            if (hiRow < 0) return;
            // Fechas: en la misma fila de encabezados o en la fila de arriba con más fechas
            let dRow = hiRow, best = (sh.rows[hiRow] || []).filter(c => XL.iso(c)).length;
            for (let i = Math.max(0, hiRow - 4); i < hiRow; i++) { const n = (sh.rows[i] || []).filter(c => XL.iso(c)).length; if (n > best) { best = n; dRow = i; } }
            if (best < 5) return;
            const dates = (sh.rows[dRow] || []).map(c => XL.iso(c));
            if (!dates.some(d => d && d >= lo && d <= hi)) return;                      // hoja de otro mes o año
            const H = sh.rows[hiRow].map(c => Match.N(c));
            const cP = H.findIndex(isProm), cT = H.findIndex(h => /^PUNTO DE VENTA|^TIENDA$|^PDV$/.test(h));
            const cC = H.indexOf('CADENA'), cZ = H.indexOf('ZONA'), cD = H.findIndex(h => /^CEDULA/.test(h));
            if (cP < 0 || cT < 0) return;
            for (let i = hiRow + 1; i < sh.rows.length; i++) {
                const r = sh.rows[i] || [];
                if (/^TOTAL/.test(Match.N(r[0]))) break;
                let prom = String(r[cP] || '').trim(); const pdv = String(r[cT] || '').trim();
                if (!prom || !pdv || /VACANTE/.test(Match.N(prom))) continue;
                let ced = cD >= 0 ? advDigits(r[cD]) : '';
                const m = prom.match(/^(\d{5,})\s+(.+)$/); if (m) { prom = m[2]; if (!ced) ced = m[1]; }
                const zona = cZ >= 0 ? String(r[cZ] || '').trim() : '';
                const dias = {};
                dates.forEach((d, j) => { if (!d || d < lo || d > hi || j === cP || j === cT) return; const v = String(r[j] ?? '').trim(); const code = DayStatus.classify(v); if (code) dias[d] = code + '|' + v.replace(/\s+/g, ' ').slice(0, 28); });
                if (zona) { const Z = zonas[Match.N(zona)] = zonas[Match.N(zona)] || { zona, filas: 0, conDatos: 0 }; Z.filas++; if (Object.keys(dias).length) Z.conDatos++; }
                // Fila de un cupo que quedó en VACANTE o RETIRADO desde cierto día hasta el final: esa persona ya no está (el nombre quedó escrito de antes)
                const ds = Object.keys(dias).sort(); let salida = null;
                for (let k = ds.length - 1; k >= 0; k--) { if (/^(vacante|retiro)\|/.test(dias[ds[k]])) salida = ds[k]; else break; }
                if (Object.keys(dias).length) out.push({ sheet: sh.name, pdv, cadena: cC >= 0 ? String(r[cC] || '').trim() : '', zona, ced, promotor: ZoneData.titleCase(prom), dias, salida, fuera: !!(salida && salida <= todayStr()) });
            }
        });
        if (!out.length) throw new Error('No encontré la malla: debe tener las columnas PUNTO DE VENTA y PROMOTOR (o NOMBRE DCR) y un día por columna con fechas de este mes.');
        out.zonas = zonas;
        return out;
    }
    function match(rows) {
        rows.forEach(r => { const st = Match.store(r.pdv, { cadena: r.cadena, zona: r.zona, stores: State.stores }); r.st = st && !st.deleted ? st : null; });
        return rows;
    }
    // Una persona sale de la malla si TODAS sus filas de esa tienda quedaron en vacante / retirado
    const groupRows = rows => { const by = {}; rows.filter(r => r.st && inScope(r.st.zona)).forEach(r => { const g = by[r.st.id] = by[r.st.id] || { st: r.st, data: {}, ced: {}, vig: {} }; g.data[r.promotor] = { ...(g.data[r.promotor] || {}), ...r.dias }; if (r.ced) g.ced[r.promotor] = r.ced; g.vig[r.promotor] = g.vig[r.promotor] || !r.fuera; }); return by; };
    // Personas de filas cuya tienda no se reconoció (y siguen vigentes): la malla no puede decir nada de ellas, así que no se les toca nada
    const sinCruzarOf = rows => rows.filter(r => !r.st && !r.fuera).map(r => ({ nombre: r.promotor, cedula: r.ced || '' }));
    // Venta del mes del asesor en la tienda (data DCR cargada): define si se le guardan las 60 uds al salir
    const ventasMes = (o, n, ced) => { const Z = typeof ZoneData !== 'undefined' ? ZoneData.forStore(o.id) : null; if (!Z || (Z.month && Z.month !== todayStr().slice(0, 7))) return 0; return sum(Object.values((Z && Z.asesores) || {}).filter(x => sameAdvisor({ nombre: n, cedula: ced }, x) || nameSubset(n, x.nombre) || nameClose(n, x.nombre)).map(x => int(x.total))); };
    // Altas, reingresos, traslados y salidas de asesores que deja la malla (dry = solo para mostrar antes de aplicar)
    function syncAdv(by, { dry = false, sinCruzar = [] } = {}) {
        const mes = todayStr().slice(0, 7), cover = new Map(), items = [], zonasMalla = new Set();
        Object.values(by).forEach(g => {
            const L = Object.entries(g.data).filter(([, d]) => Object.keys(d).some(f => f.slice(0, 7) === mes)).map(([n]) => n); if (!L.length) return;
            cover.set(g.st.id, L.filter(n => g.vig[n])); zonasMalla.add(g.st.zona);          // la tienda viene en el archivo; solo cuentan los vigentes
            L.filter(n => g.vig[n]).forEach(n => items.push({ st: g.st, nombre: n, cedula: g.ced[n] || '', src: 'malla' }));
        });
        return typeof advSyncOps === 'function' ? advSyncOps(items, { mallaCover: cover, zonasMalla, sinCruzar, ventasMes, dry }) : { ops: [], log: null };
    }
    const plan = rows => syncAdv(groupRows(rows), { dry: true, sinCruzar: sinCruzarOf(rows) }).log;
    async function apply(rows, fileName) {
        const by = groupRows(rows), me = State.session;
        const ops = [];
        // Solo se actualizan las tiendas que trae el archivo. Las demás tiendas y zonas conservan su malla y sus asesores tal cual.
        Object.values(by).forEach(g => {
            const ds = Object.values(g.data).flatMap(o => Object.keys(o)).sort();
            const malla = { desde: ds[0], hasta: ds[ds.length - 1], file: fileName, at: Date.now(), by: me.nombre, data: JSON.stringify(g.data), ced: JSON.stringify(g.ced), fuera: JSON.stringify(Object.keys(g.vig).filter(n => !g.vig[n])) };
            g.st.malla = malla; ops.push({ op: 'set', col: COL.stores, id: g.st.id, data: { malla, updatedAt: Date.now() }, merge: true });
        });
        // Asesores de la malla del mes: los nuevos quedan asignados a su PDV, los que reingresan se reactivan, los que cambiaron
        // de tienda se mueven y los que ya no están en la malla de su tienda salen de la app (sus ventas siguen sumando).
        const sync = syncAdv(by, { sinCruzar: sinCruzarOf(rows) });
        // Las tiendas que se actualizan por la malla y por los asesores van en una sola escritura
        sync.ops.forEach(o => { const prev = ops.find(x => x.col === COL.stores && x.id === o.id); if (prev) Object.assign(prev.data, o.data); else ops.push(o); });
        ops.push({ op: 'set', col: COL.config, id: 'cargas', data: { malla: { file: fileName, at: Date.now(), by: me.nombre, tiendas: Object.keys(by).length } }, merge: true });
        const r = await Data.batch(ops);
        return { tiendas: Object.keys(by).length, synced: r.synced, asesores: sync.log };
    }
    return { parse, match, apply, plan };
})();

// ---------- Módulo: Cargar datos ----------
registerModule('datos', (() => {
    let cargas = null, tgt = null, tgtFile = '', mal = null, malFile = '', view = null, malSheets = null;
    const me = () => State.session;
    const lastTxt = c => c ? `Última carga: <b>${esc(c.file || '')}</b> · ${esc(c.by || '')} · ${c.at ? fechaHora(c.at) : ''}${c.month ? ' · mes ' + esc(mesLargo(c.month)) : ''}` : 'Aún no se ha cargado.';

    async function render(v) {
        view = v;
        if (canTarget() && typeof RealData !== 'undefined') { await RealData.load().catch(() => { }); if (typeof RU_MONTH !== 'undefined' && RU_MONTH) await RealData.ensure(RU_MONTH); }
        v.innerHTML = `
        <section class="card">
            <h2 class="h2">Cargar datos</h2>
            <p class="mute">Aquí se carga lo que alimenta la app mes a mes y semana a semana: target y malla de horarios. Lo que se cargue lo ven al instante todos los usuarios de la zona. La venta (data plana DCR) se carga en el <b>Análisis de zona</b>.</p>
        </section>
        ${canTargetLoad() ? `        <section class="card up-card">
            <div class="up-h"><span class="up-ico">🎯</span><div><h3 class="h3">Target del mes · ${isAllZones() ? 'todas las regionales' : 'solo tu regional: ' + esc(scopedRegionales().join(' · ') || myRegional() || 'tus zonas')}</h3><p class="mute">El Excel de target (ZONA, CADENA, TIENDA, HC, ROI, TARGET y una columna por referencia). Debe ser del <b>mes en curso (${esc(mesLargo(opMonth()))})</b>: la app lee el nombre del mes dentro del archivo y no deja cargar uno de otro mes. Los ajustes que haga cada coordinador en su zona se conservan todo el mes, aunque el archivo se vuelva a cargar.</p><p class="hint" id="up-tgt-last"></p></div></div>
            <div class="row wrap end" style="gap:8px"><span class="pill plan">Mes: ${esc(mesLargo(opMonth()))}</span>
                <label class="btn btn-dark">📂 Elegir Excel de target<input type="file" id="up-tgt" accept=".xlsx" hidden></label></div>
            <div id="up-tgt-out"></div>
        </section>` : ''}
        ${canMalla() ? `        <section class="card up-card">
            <div class="up-h"><span class="up-ico">🗓️</span><div><h3 class="h3">Malla de horarios · cada semana</h3><p class="mute">El Excel de la malla (todas las hojas de zona). La app toma los días de este mes: turnos, <b>compensatorios</b>, descansos, incapacidades, vacaciones y apoyos en otra tienda.</p><p class="hint" id="up-mal-last"></p></div></div>
            <div class="row end"><label class="btn btn-dark">📂 Elegir Excel de malla<input type="file" id="up-mal" accept=".xlsx" hidden></label></div>
            <div id="up-mal-out"></div>
        </section>` : ''}
        ${canTarget() && typeof realUploadHTML === 'function' ? realUploadHTML() : ''}
        ${canTarget() && typeof histUploadHTML === 'function' ? histUploadHTML() : ''}
        <section class="card" id="up-hoy"></section>`;
        if ($('#up-tgt', v)) $('#up-tgt', v).onchange = e => onTarget(e.target.files[0]);
        if ($('#up-mal', v)) $('#up-mal', v).onchange = e => onMalla(e.target.files[0]);
        if (typeof bindRealUpload === 'function') bindRealUpload(v, () => render(view));
        if (typeof bindHistUpload === 'function') bindHistUpload(v);
        paintHoy();
        try { cargas = await Data.get(COL.config, 'cargas'); } catch (e) { cargas = null; }
        if ($('#up-tgt-last')) {      // última carga de cada regional (independientes entre sí)
            const regs = isAllZones() ? regionales() : scopedRegionales(), T = (cargas && cargas.targets) || {};
            $('#up-tgt-last').innerHTML = (regs.length ? regs : ['']).map(reg => { const c = reg ? T[slug(reg)] : (cargas && cargas.target); return `${reg ? `<b>${esc(reg)}</b>: ` : ''}${lastTxt(c)}${c && c.month && c.month !== opMonth() ? ' · <b class="warn-t">falta cargar el de ' + esc(mesLargo(opMonth())) + '</b>' : !c ? ' · <b class="warn-t">falta cargar el de ' + esc(mesLargo(opMonth())) + '</b>' : ''}`; }).join('<br>');
        }
        if ($('#up-mal-last')) $('#up-mal-last').innerHTML = lastTxt(cargas && cargas.malla);
    }

    // ---- Target
    async function onTarget(file) {
        if (!file) return; const out = $('#up-tgt-out'); out.innerHTML = '<p class="hint">Leyendo el archivo…</p>';
        try { tgt = TargetFile.match(TargetFile.parse(await XL.sheets(file), file.name)); tgtFile = file.name; paintTarget(); }
        catch (e) { console.error(e); out.innerHTML = `<p class="err">${esc(e.message || e)}</p>`; }
    }
    function paintTarget() {
        const out = $('#up-tgt-out'); if (!out || !tgt) return;
        const month = opMonth(), chk = TargetFile.checkMonth(tgt, month);
        const zoneOfRow = r => State.zones.find(z => Match.N(z.nombre) === Match.N(r.zona));
        const inMine = r => r.st ? inScope(r.st.zona) : (zoneOfRow(r) ? inScope(zoneOfRow(r).nombre) : true);
        const mine = tgt.rows.filter(inMine), ajenas = tgt.rows.filter(r => !inMine(r));
        const unm = mine.filter(r => !r.st && !r.disabled);
        const byZ = {}; mine.filter(r => r.st).forEach(r => { const z = byZ[r.st.zona] = byZ[r.st.zona] || { file: 0, now: 0, n: 0, ids: new Set() }; z.file += r.target; z.n++; if (!z.ids.has(r.st.id)) { z.ids.add(r.st.id); z.now += storeMetaMes(r.st); } });
        const manualIds = new Set(mine.filter(r => r.st && manualMesOf(r.st) === month && (r.st.manualFields || []).some(f => ['metas', 'metaMes', 'hc', 'kpi'].includes(f))).map(r => r.st.id));
        out.innerHTML = `<div class="${chk.ok ? 'manual-note ok' : 'manual-note'}" style="${chk.ok ? '' : 'background:#FEE2E2;border-color:#DC2626;color:#7F1D1D'}">${chk.ok ? '✅' : '⛔'} ${esc(chk.msg)}</div>
            ${chk.sinMes ? `<label class="remember"><input type="checkbox" id="up-tgt-ok-mes"><span>Confirmo que este archivo es de <b>${esc(mesLargo(month))}</b></span></label>` : ''}
            <div class="up-sum"><b>${tgt.rows.length}</b> filas en «${esc(tgt.sheet)}» · <b>${mine.filter(r => r.st).length}</b> cruzadas con una tienda · ${unm.length ? `<b class="warn-t">${unm.length} sin cruzar</b>` : 'todas cruzadas'}</div>
            ${ajenas.length ? `<div class="manual-note">🔒 <b>${ajenas.length}</b> filas del archivo son de otras regionales (${[...new Set(ajenas.map(r => r.st ? zoneRegional(r.st.zona) || r.st.zona : r.zona))].filter(Boolean).map(esc).join(', ')}). <b>No se tocan</b>: cada coordinador carga solo lo suyo.</div>` : ''}
            <div class="tbl-scroll"><table class="tbl compact"><thead><tr><th>Zona</th><th>PDV</th><th>Target archivo</th><th>Target actual</th></tr></thead><tbody>
            ${Object.entries(byZ).sort().map(([z, x]) => `<tr><td class="l"><b>${esc(z)}</b></td><td>${x.n}</td><td><b>${Math.round(x.file)}</b> <small class="mute">(${fmt1(x.file)})</small></td><td>${x.now}</td></tr>`).join('') || '<tr><td colspan="4">Ninguna fila del archivo se cruzó con una tienda.</td></tr>'}</tbody></table></div>
            <details class="up-det"><summary>Ver tienda por tienda</summary><div class="tbl-scroll"><table class="tbl compact"><thead><tr><th>Archivo</th><th>PDV en la app</th><th>HC</th><th>Target</th></tr></thead><tbody>
            ${mine.map(r => `<tr><td class="l">${esc(r.tienda)} <small class="mute">· ${esc(r.cadena)}</small></td><td class="l">${r.st ? esc(r.st.tienda) + (r.disabled ? ` <small class="mute">(recibe a ${esc(r.disabled.tienda)})</small>` : '') + (manualIds.has(r.st.id) ? ' <i class="pill man">✋ ajuste del coordinador se conserva</i>' : '') : r.disabled ? `<i class="pill off">inhabilitada · se descuenta</i>` : '<i class="pill warn">sin cruzar</i>'}</td><td>${r.hc ?? '—'}</td><td>${Math.round(r.target)}</td></tr>`).join('')}</tbody></table></div></details>
            ${unm.length ? `<p class="hint">Sin cruzar: ${unm.slice(0, 12).map(r => esc(r.tienda + ' (' + r.zona + ')')).join(', ')}${unm.length > 12 ? '…' : ''}. Revisa que la tienda exista en Gestión.</p>` : ''}
            ${manualIds.size ? `<p class="hint">✋ <b>${manualIds.size}</b> PDV tienen ajustes del coordinador de este mes: el target, HC o ROI que ajustó se conserva; el resto se actualiza con el archivo.</p>` : ''}
            <div class="row end" style="margin-top:10px"><button class="btn btn-primary" id="up-tgt-ok" ${chk.ok ? '' : 'disabled'}>✅ Aplicar target de ${esc(mesLargo(month))}</button></div>`;
        const okMes = $('#up-tgt-ok-mes'); if (okMes) okMes.onchange = () => { $('#up-tgt-ok').disabled = !okMes.checked; };
        $('#up-tgt-ok').onclick = async e => {
            if (!canWrite()) return;
            if (!await confirmBox(`Se carga el target de ${mesLargo(month)} en ${new Set(mine.filter(r => r.st).map(r => r.st.id)).size} PDV. ${Object.entries(byZ).map(([z, x]) => `${z}: ${Math.round(x.file)}`).join(' · ')}.${manualIds.size ? ` Los ajustes de los coordinadores (${manualIds.size} PDV) se conservan.` : ''} ¿Aplicar?`, 'Aplicar')) return;
            busy(e.currentTarget, true);
            try { const r = await TargetFile.apply(tgt, tgtFile, { confirmo: !!(okMes && okMes.checked) }); toast(`Target de ${mesLargo(r.month)} aplicado a ${r.tiendas} PDV${r.regionales && r.regionales.length ? ' (' + r.regionales.join(', ') + ')' : ''}${r.kept ? ` · ${r.kept} ajustes del coordinador respetados` : ''}${r.ajenas ? ` · ${r.ajenas} filas de otras regionales ignoradas` : ''}`, 'ok', 6000); tgt = null; render(view); renderHeader(); }
            catch (err) { toast(err.message || 'No se pudo aplicar el target', 'error', 7000); }
            finally { busy(e.currentTarget, false); }
        };
    }

    // ---- Malla
    async function onMalla(file) {
        if (!file) return; const out = $('#up-mal-out'); out.innerHTML = '<p class="hint">Leyendo la malla…</p>';
        try { const sh = await XL.sheets(file); malSheets = sh; mal = MallaFile.match(MallaFile.parse(sh)); malFile = file.name; paintMalla(); }
        catch (e) { console.error(e); out.innerHTML = `<p class="err">${esc(e.message || e)}</p>`; }
    }
    function paintMalla() {
        const out = $('#up-mal-out'); if (!out || !mal) return;
        const mine = mal.filter(r => r.st && inScope(r.st.zona)), unm = mal.filter(r => !r.st);
        const hoy = todayStr(), off = mine.filter(r => { const c = (r.dias[hoy] || '').split('|')[0]; return c && c !== 'turno'; });
        const Z = Object.values(mal.zonas || {}), sinInfo = Z.filter(z => !z.conDatos);
        out.innerHTML = `<div class="up-sum"><b>${mal.length}</b> asesores con malla (${[...new Set(mal.map(r => r.sheet))].map(esc).join(', ')}) · <b>${mine.length}</b> de tu alcance en ${new Set(mine.map(r => r.st.id)).size} PDV${unm.length ? ` · <b class="warn-t">${unm.length} sin cruzar</b>` : ''}</div>
            ${Z.length ? `<p class="hint">Zonas en el archivo: ${Z.map(z => `${esc(z.zona)} (${z.conDatos}/${z.filas})`).join(' · ')}${sinInfo.length ? `<br><b class="warn-t">Sin información de malla:</b> ${sinInfo.map(z => esc(z.zona)).join(', ')}` : ''}</p>` : ''}
            ${off.length ? `<p><b>Hoy no están en el PDV:</b> ${off.map(r => `${esc(r.promotor)} <small class="mute">(${esc(r.st.tienda)} · ${esc(DayStatus.CODES[r.dias[hoy].split('|')[0]].label)})</small>`).join(' · ')}</p>` : '<p class="hint">Hoy todos los asesores de tu alcance tienen turno.</p>'}
            ${unm.length ? `<p class="hint">Sin cruzar (no se reconoce la tienda): ${unm.slice(0, 10).map(r => esc(r.pdv + ' · ' + r.promotor)).join(', ')}${unm.length > 10 ? '…' : ''}</p>` : ''}
            <div id="up-mal-plan"></div>
            <div class="row end" style="margin-top:10px"><button class="btn btn-primary" id="up-mal-ok">✅ Aplicar malla</button></div>`;
        const paintPlan = () => {
            const box = $('#up-mal-plan'); if (!box) return; let L = null; try { L = MallaFile.plan(mal); } catch (e) { console.warn(e); }
            if (!L) { box.innerHTML = ''; return; }
            const li = (t, arr) => arr.length ? `<p><b>${t} (${arr.length}):</b> ${arr.map(x => esc(typeof x === 'string' ? x : `${x.nombre} (${x.tienda}${x.vend ? ` · ${x.vend} uds este mes siguen sumando` : ''})`)).join(' · ')}</p>` : '';
            const nFuera = mal.filter(r => r.fuera && r.st && inScope(r.st.zona)).length;
            box.innerHTML = `<div class="mal-plan"><h4 class="sec">👥 Asesores que quedan con esta malla</h4>
                ${li('🆕 Nuevos', L.nuevos)}${li('↩️ Reingresan', L.reingresos)}${li('🔀 Cambian de tienda', L.movidos)}${li('✏️ Nombre corregido', L.renombrados)}
                ${L.salen.length ? li('🚪 Salen (ya no están en la malla de su tienda)', L.salen) + '<p class="hint">Dejan de verse en toda la app; lo que vendieron sigue sumando a la tienda y la zona. El target de la tienda no cambia. Si alguno sí sigue, después de aplicar lo restauras en Gestión › Asesores › Eliminados.</p>' : ''}
                ${nFuera ? `<p class="hint">ℹ️ ${nFuera} fila(s) de la malla están en <b>VACANTE</b> o <b>RETIRADO</b> hasta hoy: no se cuentan como asesores.</p>` : ''}
                ${L.protegidos.length ? `<p class="hint">🛡️ No se tocó a ${L.protegidos.length} asesor(es) que aparecen en filas cuya tienda no se reconoció: ${L.protegidos.slice(0, 5).map(esc).join(', ')}${L.protegidos.length > 5 ? '…' : ''}.</p>` : ''}
                ${L.tiendasFuera.length ? `<p class="hint">📌 ${L.tiendasFuera.length} tienda(s) de estas zonas no vienen en el archivo y se dejan como están: ${L.tiendasFuera.slice(0, 6).map(esc).join(', ')}${L.tiendasFuera.length > 6 ? '…' : ''}.</p>` : ''}
                ${!L.nuevos.length && !L.reingresos.length && !L.movidos.length && !L.salen.length && !L.renombrados.length ? '<p class="hint">Las tiendas ya tienen los mismos asesores de la malla.</p>' : ''}</div>`;
        };
        paintPlan();
        $('#up-mal-ok').onclick = async e => {
            if (!canWrite()) return;
            busy(e.currentTarget, true);
            try { const r = await MallaFile.apply(mal, malFile); let dn = ''; if (typeof Evals !== 'undefined' && malSheets) { try { const rows = Evals.parseDir(malSheets); if (rows.length) { const d = await Evals.saveDir(rows, malFile); dn = ` · directorio de cédulas: ${d.total} asesores de todas las zonas`; } } catch (e2) { console.warn('directorio', e2); } } const L = r.asesores, an = L ? [L.nuevos.length ? `${L.nuevos.length} asesor(es) nuevo(s)` : '', L.reingresos.length ? `${L.reingresos.length} reingreso(s)` : '', L.movidos.length ? `${L.movidos.length} cambio(s) de tienda` : '', L.salen.length ? `${L.salen.length} salen` : ''].filter(Boolean).join(', ') : ''; toast(`Malla aplicada en ${r.tiendas} PDV${an ? ' · ' + an : ''}${dn}`, 'ok', 8000); if (L && (L.nuevos.length || L.reingresos.length || L.movidos.length)) console.info('[Central] malla › asesores', L); mal = null; malSheets = null; render(view); }
            finally { busy(e.currentTarget, false); }
        };
    }

    // ---- Hoy y mañana: quién no está en el PDV + novedades
    function paintHoy() {
        const box = $('#up-hoy'); if (!box) return;
        const S = scopedStores(), hoy = todayStr(), man = addDays(hoy, 1);
        const H = DayStatus.zoneDay(S, hoy), M = DayStatus.zoneDay(S, man);
        const list = (L, f) => L.length ? `<div class="ds-list">${L.map(x => `<div class="ds-row"><span><b>${esc(x.nombre)}</b> <small class="mute">${esc(x.st.tienda)}</small></span>${DayStatus.chip(x.s)}<button class="icon-btn" title="Registrar novedad" data-nv="${esc(x.st.id)}|${esc(x.nombre)}">⚑</button></div>`).join('')}</div>` : `<p class="hint">Todos en el PDV ${f}.</p>`;
        const sinMalla = DayStatus.noMallaZones(scopedZones(), hoy);
        box.innerHTML = `<h3 class="h3">👥 Asesores fuera del PDV y novedades</h3>
            ${sinMalla.length ? `<p class="ds-nomalla">⚠️ Sin información de malla hoy: <b>${sinMalla.map(esc).join(', ')}</b></p>` : ''}
            <div class="grid2"><div><h4 class="sec">Hoy · ${esc(fechaLarga(hoy))}</h4>${list(H, 'hoy')}</div><div><h4 class="sec">Mañana · ${esc(fechaLarga(man))}</h4>${list(M, 'mañana')}</div></div>
            <div class="row end" style="margin-top:8px"><button class="btn btn-ghost" id="up-nv-new">⚑ Registrar novedad de un asesor</button></div>`;
        box.onclick = e => {
            const b = e.target.closest('[data-nv]'); if (b) { const [sid, n] = b.dataset.nv.split('|'); return DayStatus.novForm(storeById(sid), n, paintHoy); }
            if (e.target.closest('#up-nv-new')) pickAdvisor(paintHoy);
        };
    }
    return { render, onData: () => paintHoy() };
})());

// Elegir asesor (tienda → asesor) para registrar una novedad desde cualquier pantalla
function pickAdvisor(after) {
    const S = scopedStores().filter(st => activeAdvisors(st).length);
    const m = openModal(`<h3 class="modal-title">⚑ Registrar novedad</h3>
        <input class="input" id="pa-q" placeholder="Buscar asesor o tienda…" style="margin-bottom:8px">
        <div class="ds-list" id="pa-l" style="max-height:55vh;overflow:auto">${S.flatMap(st => activeAdvisors(st).map(a => `<div class="ds-row" data-q="${esc(slug(a.nombre + ' ' + st.tienda))}"><span><b>${esc(a.nombre)}</b> <small class="mute">${esc(st.tienda)}</small></span>${DayStatus.chip(DayStatus.ofAdvisor(st, a.nombre))}<button class="btn btn-ghost sm" data-pk="${esc(st.id)}|${esc(a.nombre)}">Elegir</button></div>`)).join('')}</div>
        <div class="row end" style="margin-top:10px"><button class="btn btn-ghost" data-x>Cerrar</button></div>`);
    $('[data-x]', m).onclick = () => closeModal(m);
    $('#pa-q', m).oninput = e => { const q = slug(e.target.value); $$('#pa-l .ds-row', m).forEach(r => { r.hidden = !!q && !r.dataset.q.includes(q); }); };
    $('#pa-l', m).onclick = e => { const b = e.target.closest('[data-pk]'); if (!b) return; const [sid, n] = b.dataset.pk.split('|'); closeModal(m); DayStatus.novForm(storeById(sid), n, after); };
}

// ⚑ en cualquier lista de asesores: registra una novedad y repinta la pantalla actual
document.addEventListener('click', e => {
    const b = e.target.closest('[data-nvd], [data-nvnew]'); if (!b) return;
    e.preventDefault(); e.stopPropagation();
    const after = () => { if (State.tab && !$('#modal-root').children.length) navigate(State.tab); };
    if (b.dataset.nvnew !== undefined) return pickAdvisor(after);
    const [sid, n] = b.dataset.nvd.split('|'); DayStatus.novForm(storeById(sid), n, after);
}, true);
