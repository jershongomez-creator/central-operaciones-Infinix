// ============================================================================
// COMPARATIVO MES A MES (Análisis de zona › 📈 Mes a mes) e HISTORIAL DE VENTA (Cargar datos)
//
// Cada carga de data plana deja un resumen pequeño por zona y mes (zone_data/zsum_<zona>_<mes>: total, venta por día,
// por PDV y por referencia). Con esos resúmenes se compara mes contra mes, la semana 1 de cada mes, las semanas ISO
// contra el año pasado (W49 de 2025 vs. W49 de 2026), cada PDV y cada referencia, sin bajar la data completa de cada mes.
// Los meses anteriores se cargan una vez en Cargar datos › Historial (coordinador, gerente o admin) y ya no se tocan;
// el día a día del mes en curso lo siguen cargando supervisor, formador o coordinador como siempre.
// ============================================================================

const ZC = { n: 13 };
const zcPct = (a, b) => b > 0 ? (a - b) / b : null;
const zcVar = v => v == null ? '<span class="mute">—</span>' : `<b class="${v >= 0 ? 'zc-up' : 'zc-dn'}">${v >= 0 ? '▲' : '▼'} ${Math.abs(Math.round(v * 100))}%</b>`;
const zcMes = m => { const [y, mm] = m.split('-'); return `${MESES[+mm - 1].slice(0, 3)} ${y.slice(2)}`; };
const zcPrev = m => { const d = parseD(m + '-01'); d.setMonth(d.getMonth() - 1); return dstr(d).slice(0, 7); };
const zcYoy = m => `${+m.slice(0, 4) - 1}${m.slice(4)}`;
// Semana ISO con su año (la semana es del año de su jueves)
const zcIsoKey = f => { const d = parseD(f), t = new Date(d.getFullYear(), d.getMonth(), d.getDate()); t.setDate(t.getDate() + 4 - (t.getDay() || 7)); return `${t.getFullYear()}-W${pad2(isoWeek(f))}`; };
const ZC_SEM = [[1, 7], [8, 14], [15, 21], [22, 28], [29, 31]];

async function paintZoneComp(box, stores, label) {
    if (!box) return;
    box.innerHTML = '<p class="hint">Leyendo el historial de meses…</p>';
    const zonas = [...new Set(stores.map(s => s.zona))], ids = new Set(stores.map(s => s.id));
    const S = await ZoneData.loadSums(zonas).catch(e => { console.warn(e); return []; });
    if (!box.isConnected) return;
    const M = {};
    S.forEach(z => {
        const m = M[z.month] = M[z.month] || { total: 0, days: {}, stores: {}, refs: {}, corte: '' };
        if ((z.corte || '') > m.corte) m.corte = z.corte || '';
        Object.entries(z.stores || {}).forEach(([id, x]) => {
            if (!ids.has(id)) return;
            m.total += x.t || 0; m.stores[id] = (m.stores[id] || 0) + (x.t || 0);
            Object.entries(x.d || {}).forEach(([dd, q]) => { const f = `${z.month}-${dd}`; m.days[f] = (m.days[f] || 0) + q; });
            Object.entries(x.v || {}).forEach(([k, q]) => { m.refs[k] = (m.refs[k] || 0) + q; });
        });
    });
    const months = Object.keys(M).filter(m => M[m].total > 0).sort();
    if (!months.length) { box.innerHTML = `<div class="card empty">Aún no hay meses guardados para ${esc(label)}. Cada carga de data plana guarda su mes; los meses anteriores (incluso del año pasado) se cargan una vez en <b>Cargar datos › Historial de venta</b>.</div>`; return; }
    const lastDay = m => { const ds = Object.keys(M[m].days).map(f => int(f.slice(8))); return ds.length ? Math.max(...ds) : (M[m].corte ? int(M[m].corte.slice(8)) : daysInMonth(m)); };
    const toDate = (m, D) => M[m] ? sum(Object.entries(M[m].days).filter(([f]) => int(f.slice(8)) <= D).map(([, q]) => q)) : null;
    const has = m => !!(M[m] && M[m].total);
    const cur = months[months.length - 1], D = lastDay(cur), full = D >= daysInMonth(cur), pm = zcPrev(cur), ym = zcYoy(cur);
    const vCur = full ? M[cur].total : toDate(cur, D), vPm = has(pm) ? (full ? M[pm].total : toDate(pm, D)) : null, vYm = has(ym) ? (full ? M[ym].total : toDate(ym, D)) : null;
    const corteTxt = full ? 'mes completo' : `del 1 al ${D}`;
    // Mes a mes
    const rowsM = months.slice(-ZC.n).reverse().map(m => {
        const d = lastDay(m), cmp = d < daysInMonth(m);           // mes en curso: contra el anterior al mismo día
        const p = zcPrev(m), y = zcYoy(m);
        const vp = has(p) ? (cmp ? toDate(p, d) : M[p].total) : null, vy = has(y) ? (cmp ? toDate(y, d) : M[y].total) : null;
        const v = cmp ? toDate(m, d) || M[m].total : M[m].total;
        return { m, v: M[m].total, dias: d, prom: M[m].total / Math.max(1, d), vsP: vp != null ? zcPct(v, vp) : null, vsY: vy != null ? zcPct(v, vy) : null, parcial: cmp };
    });
    const maxV = Math.max(...rowsM.map(r => r.v), 1);
    // Semana del mes (1 al 7, 8 al 14…)
    const semOf = m => ZC_SEM.map(([a, b]) => sum(Object.entries(M[m].days).filter(([f]) => { const n = int(f.slice(8)); return n >= a && n <= b; }).map(([, q]) => q)));
    const mSem = months.slice(-4);
    const semRows = mSem.map(m => ({ m, s: semOf(m), p: has(zcPrev(m)) ? semOf(zcPrev(m)) : null }));
    // Semanas ISO contra el año pasado
    const W = {};
    months.forEach(m => Object.entries(M[m].days).forEach(([f, q]) => { const k = zcIsoKey(f); W[k] = (W[k] || 0) + q; }));
    const wk = Object.keys(W).sort(), yNow = +(wk[wk.length - 1] || '0').slice(0, 4);
    const wRows = wk.filter(k => +k.slice(0, 4) === yNow).slice(-10).reverse().map(k => { const n = k.slice(5), prevY = `${yNow - 1}-${n}`, i = wk.indexOf(k), pw = wk[i - 1]; return { n, v: W[k], ly: W[prevY] != null ? W[prevY] : null, vsLy: W[prevY] ? zcPct(W[k], W[prevY]) : null, vsP: pw ? zcPct(W[k], W[pw]) : null }; });
    // Por PDV y por referencia (últimos 4 meses)
    const m4 = months.slice(-4), lastFull = !full && m4.length > 1;
    const stRows = stores.map(st => ({ st, v: m4.map(m => M[m].stores[st.id] || 0) })).filter(r => r.v.some(Boolean)).sort((a, b) => b.v[b.v.length - 1] - a.v[a.v.length - 1]);
    const refRows = INFINIX_MODELS.map(x => ({ x, v: m4.map(m => int(M[m].refs[x.key])) })).filter(r => r.v.some(Boolean)).sort((a, b) => b.v[b.v.length - 1] - a.v[a.v.length - 1]);
    const vr = r => r.v.length > 1 ? zcVar(zcPct(r.v[r.v.length - 1], r.v[r.v.length - 2])) : '—';
    box.innerHTML = `
        <div class="zg-kpis">
            <div class="hl"><span>${esc(mesLargo(cur))} · ${esc(corteTxt)}</span><b>${vCur}</b><em>uds · ${(vCur / Math.max(1, D)).toFixed(1)} por día</em></div>
            <div><span>${esc(mesLargo(pm))} · ${esc(corteTxt)}</span><b>${vPm == null ? '—' : vPm}</b><em>${vPm == null ? 'sin data cargada' : zcVar(zcPct(vCur, vPm)) + ' vs. mes anterior'}</em></div>
            <div><span>${esc(mesLargo(ym))} · ${esc(corteTxt)}</span><b>${vYm == null ? '—' : vYm}</b><em>${vYm == null ? 'carga el año pasado en Historial' : zcVar(zcPct(vCur, vYm)) + ' vs. año pasado'}</em></div>
            <div><span>Meses guardados</span><b>${months.length}</b><em>${esc(zcMes(months[0]))} a ${esc(zcMes(cur))}</em></div>
        </div>
        <details class="card acc" open><summary><span>📅 Mes a mes · ${esc(label)}</span></summary>
            <div class="tbl-scroll"><table class="tbl compact"><thead><tr><th class="l">Mes</th><th>Uds</th><th class="l zc-bar-h"></th><th>Días</th><th>Por día</th><th>vs. mes ant.</th><th>vs. año ant.</th></tr></thead><tbody>
            ${rowsM.map(r => `<tr><td class="l"><b>${esc(mesLargo(r.m))}</b>${r.parcial ? ' <small class="mute">(al día ' + r.dias + ')</small>' : ''}</td><td><b>${r.v}</b></td><td class="l"><div class="zc-bar"><i style="width:${Math.round(r.v / maxV * 100)}%"></i></div></td><td>${r.dias}</td><td>${r.prom.toFixed(1)}</td><td>${zcVar(r.vsP)}</td><td>${zcVar(r.vsY)}</td></tr>`).join('')}
            </tbody></table></div>
            <p class="hint">El mes en curso se compara con los mismos días del mes anterior y del año pasado (del 1 al ${D}).</p></details>
        <details class="card acc" open><summary><span>🗓️ Semana del mes · la 1.ª semana de cada mes contra la 1.ª del anterior</span></summary>
            <div class="tbl-scroll"><table class="tbl compact"><thead><tr><th class="l">Mes</th>${ZC_SEM.map(([a, b], i) => `<th>S${i + 1}<br><small>${a}–${b}</small></th>`).join('')}<th>Total</th></tr></thead><tbody>
            ${semRows.map(r => `<tr><td class="l"><b>${esc(mesLargo(r.m))}</b></td>${r.s.map((v, i) => `<td><b>${v || (r.m === cur && ZC_SEM[i][0] > D ? '·' : 0)}</b>${r.p && r.p[i] && v ? '<br>' + zcVar(zcPct(v, r.p[i])) : ''}</td>`).join('')}<td><b>${M[r.m].total}</b></td></tr>`).join('')}
            </tbody></table></div></details>
        <details class="card acc"><summary><span>📆 Semanas ${yNow} · contra la misma semana de ${yNow - 1}</span></summary>
            <div class="tbl-scroll"><table class="tbl compact"><thead><tr><th class="l">Semana</th><th>${yNow}</th><th>${yNow - 1}</th><th>vs. año ant.</th><th>vs. sem. ant.</th></tr></thead><tbody>
            ${wRows.map(r => `<tr><td class="l"><b>${esc(r.n)}</b></td><td><b>${r.v}</b></td><td>${r.ly == null ? '<span class="mute">—</span>' : r.ly}</td><td>${zcVar(r.vsLy)}</td><td>${zcVar(r.vsP)}</td></tr>`).join('')}
            </tbody></table></div>${wRows.some(r => r.ly != null) ? '' : `<p class="hint">Para comparar contra ${yNow - 1}, carga los meses del año pasado en Cargar datos › Historial de venta.</p>`}</details>
        <details class="card acc"><summary><span>🏬 PDV · últimos ${m4.length} meses</span></summary>
            <div class="tbl-scroll"><table class="tbl compact"><thead><tr><th class="l">PDV</th>${m4.map(m => `<th>${esc(zcMes(m))}</th>`).join('')}<th>Var.</th></tr></thead><tbody>
            ${stRows.map(r => `<tr><td class="l">${storeLogo(r.st, 'xs')} <b>${esc(r.st.tienda)}</b></td>${r.v.map(v => `<td>${v}</td>`).join('')}<td>${vr(r)}</td></tr>`).join('')}
            </tbody></table></div>${lastFull ? `<p class="hint">${esc(mesLargo(cur))} va al día ${D}: la variación del último mes es parcial.</p>` : ''}</details>
        <details class="card acc"><summary><span>📦 Referencias · últimos ${m4.length} meses</span></summary>
            <div class="tbl-scroll"><table class="tbl compact"><thead><tr><th class="l">Referencia</th>${m4.map(m => `<th>${esc(zcMes(m))}</th>`).join('')}<th>Var.</th></tr></thead><tbody>
            ${refRows.map(r => `<tr><td class="l"><b>${esc(r.x.name)}</b></td>${r.v.map(v => `<td>${v}</td>`).join('')}<td>${vr(r)}</td></tr>`).join('')}
            </tbody></table></div></details>`;
}

// ---------- Cargar datos › Historial de venta (meses anteriores) ----------
function histUploadHTML() {
    return `<section class="card up-card" id="up-hist">
        <div class="up-h"><span class="up-ico">📚</span><div><h3 class="h3">Historial de venta DCR · meses anteriores</h3><p class="mute">Sube la data plana DCR de meses pasados (6, 8 o 12 meses, incluso del año pasado), en uno o varios archivos. La app la reparte por mes y por zona de tu alcance y la deja en la nube para todos: con ella salen el <b>📈 Mes a mes</b> del Análisis de zona (mes contra mes, semana contra semana y contra el año pasado) y el selector de mes. Estos meses no los cambia la carga del día a día; si vuelves a subir un mes, se reemplaza.</p><p class="hint" id="up-hist-last"></p></div></div>
        <div class="row end"><label class="btn btn-dark">📂 Elegir archivos de meses anteriores<input type="file" id="up-hist-f" accept=".xlsx,.xls,.csv,.txt" multiple hidden></label></div>
        <div id="up-hist-out"></div></section>`;
}
async function bindHistUpload(root) {
    const inp = $('#up-hist-f', root); if (!inp) return;
    const last = $('#up-hist-last', root);
    ZoneData.monthsFor(scopedZones()).then(ms => { if (last) last.innerHTML = ms.length ? `Meses guardados de tu alcance: ${ms.slice().sort().map(m => esc(zcMes(m))).join(' · ')}` : 'Aún no hay meses guardados.'; }).catch(() => { });
    inp.onchange = async e => {
        const files = [...e.target.files]; e.target.value = ''; if (!files.length || !canWrite()) return;
        const out = $('#up-hist-out'), log = [];
        const paint = () => { out.innerHTML = `<div class="up-sum"><ul class="zc-log">${log.map(l => `<li>${l}</li>`).join('')}</ul></div>`; };
        const curM = todayStr().slice(0, 7), zonas = scopedZones(), me = State.session;
        for (const f of files) {
            log.push(`⏳ Leyendo <b>${esc(f.name)}</b> (${(f.size / 1048576).toFixed(1)} MB)…`); paint();
            try {
                const parsed = await ZoneData.readFile(f), map = ZoneData.guessMapping(parsed.headers);
                if (map.store === undefined || map.ref === undefined) throw new Error('no encontré las columnas de tienda y referencia');
                const MS = ZoneData.monthsIn(parsed, map), ms = Object.keys(MS).filter(m => m < curM).sort(), DI = ZoneData.datesInfo(parsed, map);
                log[log.length - 1] = `📄 <b>${esc(f.name)}</b>: ${parsed.rows.length} filas${parsed.sheets > 1 ? ` en ${parsed.sheets} hojas` : ''} · fechas (${esc(DI.col || '—')}) del ${esc(DI.min || '—')} al ${esc(DI.max || '—')} · ${Object.entries(DI.per).sort().map(([m, n]) => `${zcMes(m)}: ${n}`).join(' · ')}${DI.sinFecha ? ` · <b class="r">${DI.sinFecha} filas sin fecha reconocible</b> (ej.: ${DI.ej.map(esc).join(', ')})` : ''}${Object.keys(MS).includes(curM) ? ` · ${esc(mesLargo(curM))} se carga en el Análisis de zona` : ''}`; paint();
                for (const m of ms) {
                    const r = ZoneData.build(parsed, map, { zonas, stores: scopedStores(), month: m });
                    Object.values(r.snaps).forEach(sn => { sn.corte = r.tot.maxDate || (MS[m].endsWith('-00') ? m + '-01' : MS[m]); sn.fileName = f.name; sn.uploadedBy = me.nombre; sn.uploadedById = me.userId; sn.hist = true; });
                    const n = Object.values(r.snaps).filter(sn => Object.keys(sn.stores || {}).length), uds = sum(n.map(sn => sum(Object.values(sn.stores).map(x => x.total || 0))));
                    if (!n.length) { log.push(`· ${esc(mesLargo(m))}: sin venta de tu alcance`); paint(); continue; }
                    log.push(`⏳ ${esc(mesLargo(m))}: ${n.length} zona(s) · ${uds} uds · subiendo…`); paint();
                    const res = await ZoneData.saveAll(r.snaps, { fileName: f.name }, { hist: true });
                    log[log.length - 1] = `${res.synced ? '✅' : res.error ? '❌' : '⏳'} ${esc(mesLargo(m))}: ${n.map(sn => `${esc(sn.zona)} ${sum(Object.values(sn.stores).map(x => x.total || 0))}`).join(' · ')}${res.error ? ' · la nube no aceptó: ' + esc(res.error) : res.synced ? '' : ' · terminando de subir'}`; paint();
                }
            } catch (err) { console.error(err); log[log.length - 1] = `❌ <b>${esc(f.name)}</b>: ${esc(err.message || err)}`; paint(); }
        }
        log.push('Listo. Abre <b>Análisis de zona › 📈 Mes a mes</b> o elige el mes arriba del análisis.'); paint();
        toast('Historial cargado', 'ok');
    };
}
