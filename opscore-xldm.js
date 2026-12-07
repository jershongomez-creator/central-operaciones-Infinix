// Lector del modelo de datos de Power Pivot (xl/model/item.data) dentro de un .xlsx/.xlsm.
// Algunos reportes (ej. WOM "Reporte_Equipos_PRE_CIERRE") traen la data fila por fila solo en el modelo de datos
// y en las hojas solo tablas dinámicas. Esto lee las columnas pedidas de una tabla del modelo, sin servidor.
// Formato: [MS-XLDM] — copia de seguridad ABF; cada archivo comprimido con Xpress (LZ77 "Direct2") en bloques de 64 KB;
// columnas VertiPaq: diccionario (.dictionary) + índices RLE / bit-packed (.idf) + metadatos XML (.tbl.xml).
const XLDM = (() => {
    const u16 = (b, o) => b[o] | (b[o + 1] << 8);
    const u32 = (b, o) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;
    const u64 = (b, o) => u32(b, o) + u32(b, o + 4) * 4294967296;
    const s32 = (b, o) => b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24);
    const utf16 = b => new TextDecoder('utf-16le').decode(b);
    const xmlText = b => (b[0] === 0xFF && b[1] === 0xFE) ? utf16(b.subarray(2)) : (b[1] === 0 ? utf16(b) : new TextDecoder().decode(b));
    const tag = (x, t) => { const m = x.match(new RegExp(`<${t}>([^<]*)</${t}>`)); return m ? m[1] : ''; };

    // Xpress "Direct2" (LZ77 sin Huffman): banderas de 32 bits (1 = copia), copia = 13 bits de distancia + 3 de largo
    function xpressBlock(src, outSize) {
        const dst = new Uint8Array(outSize);
        let s = 0, d = 0, flags = 0, nflags = 0, half = -1;
        while (d < outSize) {
            if (!nflags) { flags = u32(src, s); s += 4; nflags = 32; }
            nflags--;
            if (!((flags >>> nflags) & 1)) { dst[d++] = src[s++]; continue; }
            const w = u16(src, s); s += 2;
            const ofs = (w >>> 3) + 1; let len = w & 7;
            if (len === 7) {
                if (half < 0) { half = s; len = src[s++] & 15; } else { len = src[half] >> 4; half = -1; }
                if (len === 15) {
                    len = src[s++];
                    if (len === 255) { len = u16(src, s); s += 2; len -= 15 + 7; }
                    len += 15;
                }
                len += 7;
            }
            len += 3;
            if (ofs > d) throw new Error('Modelo de datos dañado (Xpress).');
            for (let k = 0; k < len && d < outSize; k++, d++) dst[d] = dst[d - ofs];
        }
        return dst;
    }
    function xpressChunked(src) {
        const parts = []; let p = 0, total = 0;
        while (p + 4 <= src.length) {
            const us = u16(src, p), cs = u16(src, p + 2); p += 4;
            if (p + cs > src.length) break;
            const out = us === cs ? src.subarray(p, p + cs) : xpressBlock(src.subarray(p, p + cs), us);
            parts.push(out); total += out.length; p += cs;
        }
        const o = new Uint8Array(total); let q = 0; parts.forEach(x => { o.set(x, q); q += x.length; });
        return o;
    }

    // Copia ABF: encabezado → directorio virtual → bitácora con los nombres de archivo
    function openAbf(buf) {
        const head = xmlText(buf.subarray(72, 4096)).replace(/\0+$/, '');
        const hOff = +tag(head, 'm_cbOffsetHeader'), hSize = +tag(head, 'DataSize'), err = tag(head, 'ErrorCode') === 'true', comp = tag(head, 'ApplyCompression') === 'true';
        const vd = xmlText(buf.subarray(hOff, hOff + hSize));
        const vfiles = [...vd.matchAll(/<BackupFile>([\s\S]*?)<\/BackupFile>/g)].map(m => ({ path: tag(m[1], 'Path'), size: +tag(m[1], 'Size'), off: +tag(m[1], 'm_cbOffsetHeader') }));
        const last = vfiles[vfiles.length - 1];
        const log = xmlText(buf.subarray(last.off, last.off + last.size - (err ? 4 : 0)));
        const byPath = Object.fromEntries(vfiles.map(f => [f.path, f])), files = {};
        [...log.matchAll(/<BackupFile>([\s\S]*?)<\/BackupFile>/g)].forEach(m => {
            const v = byPath[tag(m[1], 'StoragePath')]; if (!v) return;
            const name = tag(m[1], 'Path').split('\\').pop();
            files[name] = { off: v.off, size: v.size, usize: +tag(m[1], 'Size') };
        });
        const read = name => { const f = files[name]; if (!f) return null; const raw = buf.subarray(f.off, f.off + f.size - (err ? 4 : 0)); return comp ? xpressChunked(raw) : raw; };
        return { files, read };
    }

    // Diccionario de una columna: textos (páginas sin comprimir o con Huffman) o números
    function readDictionary(b, minId) {
        const type = s32(b, 0); let p = 4 + 24;      // tipo + 6 enteros de hash
        const out = new Map();
        if (type === 2) {
            const nPages = u64(b, p + 17); p += 25;
            const pages = [];
            for (let i = 0; i < nPages; i++) {
                const pg = { compressed: b[p + 25] }; p += 26;
                if (u32(b, p) !== 0xAABBCCDD) throw new Error('Diccionario no reconocido.'); p += 4;
                if (!pg.compressed) {
                    const used = u64(b, p + 8), alloc = u64(b, p + 16); p += 24;
                    pg.text = utf16(b.subarray(p, p + used * 2)); p += alloc;
                } else {
                    pg.bits = u32(b, p); pg.cs = u32(b, p + 4); const len = u64(b, p + 8); p += 16;
                    if (pg.cs === 0xABA91) pg.charset = b[p++];
                    p += 4; pg.enc = b.subarray(p, p + 128); p += 128; p += 8;
                    pg.data = b.subarray(p, p + len); p += len;
                }
                if (u32(b, p) !== 0xABCDABCD) throw new Error('Diccionario no reconocido.'); p += 4;
                pages.push(pg);
            }
            const nH = u64(b, p); p += 12;
            const handles = {}; for (let i = 0; i < nH; i++) { const o = u32(b, p + i * 8), pid = u32(b, p + i * 8 + 4); (handles[pid] = handles[pid] || []).push(o); }
            let id = minId;
            pages.forEach((pg, pid) => {
                if (!pg.compressed) { const L = pg.text.split('\0'); L.pop(); L.forEach(s => out.set(id++, s)); return; }
                (huffPage(pg, handles[pid] || [])).forEach(s => out.set(id++, s));
            });
        } else {
            const n = u64(b, p), size = u32(b, p + 8); p += 12;
            const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
            for (let i = 0; i < n; i++, p += size) out.set(minId + i, size === 4 ? dv.getInt32(p, true) : type === 1 ? dv.getFloat64(p, true) : Number(dv.getBigInt64(p, true)));
        }
        return out;
    }
    // Huffman canónico de [MS-XLDM] (largos de 4 bits para 256 símbolos; flujo con bytes intercambiados de a pares)
    function huffPage(pg, offs) {
        const lens = new Uint8Array(256); for (let i = 0; i < 128; i++) { lens[2 * i] = pg.enc[i] & 15; lens[2 * i + 1] = pg.enc[i] >> 4; }
        let max = 0; const count = new Array(17).fill(0); lens.forEach(L => { if (L) { count[L]++; if (L > max) max = L; } });
        const first = new Array(17).fill(0); let code = 0; for (let L = 1; L <= max; L++) { code = (code + count[L - 1]) << 1; first[L] = code; }
        const next = first.slice(), table = new Uint16Array(1 << max);
        for (let s = 0; s < 256; s++) { const L = lens[s]; if (!L) continue; const c = next[L]++, pad = max - L; for (let k = 0; k < (1 << pad); k++) table[(c << pad) + k] = (s << 8) | L; }
        const d = pg.data, sw = new Uint8Array(d.length + 8); for (let i = 0; i + 1 < d.length; i += 2) { sw[i] = d[i + 1]; sw[i + 1] = d[i]; } if (d.length & 1) sw[d.length - 1] = d[d.length - 1];
        const bitAt = (bit) => { let v = 0; for (let k = 0; k < max; k++) { const bb = bit + k; v = (v << 1) | ((sw[bb >> 3] >> (7 - (bb & 7))) & 1); } return v; };
        const general = pg.cs === 0xABA92, res = [];
        offs.forEach((st, i) => {
            const end = i + 1 < offs.length ? offs[i + 1] : pg.bits; const bytes = [];
            for (let bit = st; bit < end;) { const e = table[bitAt(bit)], L = e & 255; if (!L) throw new Error('Diccionario dañado.'); bytes.push(e >> 8); if (!general) bytes.push(pg.charset || 0); bit += L; }
            const u = new Uint8Array(bytes.length & ~1); u.set(bytes.slice(0, u.length)); res.push(utf16(u));
        });
        return res;
    }

    // Índices de la columna: tramos RLE; los marcados 0xFFFFFFFF salen del vector bit-packed
    function readIdf(b, segs) {
        const out = []; let p = 0;
        segs.forEach(sg => {
            const n = u64(b, p); p += 8; const ents = []; for (let i = 0; i < n; i++) ents.push([u32(b, p + i * 8), u32(b, p + i * 8 + 4)]); p += n * 8;
            const nw = u64(b, p); p += 8; const words = b.subarray(p, p + nw * 8); p += nw * 8;
            const bp = [];
            if (sg.packed > 0 && sg.bits > 0) {
                const per = Math.floor(64 / sg.bits), mask = (1n << BigInt(sg.bits)) - 1n, dv = new DataView(words.buffer, words.byteOffset, words.byteLength);
                for (let w = 0; w < nw && bp.length < sg.packed; w++) { const x = dv.getBigUint64(w * 8, true); for (let k = 0; k < per && bp.length < sg.packed; k++) bp.push(Number((x >> BigInt(k * sg.bits)) & mask) + sg.min); }
            }
            let acc = 0, bo = 0;
            ents.forEach(([v, rep]) => {
                if (acc >= sg.records) return; if (acc + rep > sg.records) rep = sg.records - acc;
                if (v + bo === 0xFFFFFFFF) { for (let k = 0; k < rep; k++) out.push(bp[bo++]); } else for (let k = 0; k < rep; k++) out.push(v);
                acc += rep;
            });
        });
        return out;
    }

    // Lee columnas de una tabla del modelo → { rows: [{col: valor}], n }
    function readTable(itemData, table, cols) {
        const abf = openAbf(itemData), names = Object.keys(abf.files);
        const tblName = names.find(n => n.startsWith(table + '_') && /\.\d+\.tbl\.xml$/.test(n) && !/^[HR]\$/.test(n));
        if (!tblName) throw new Error(`El modelo no tiene la tabla ${table}.`);
        const meta = new TextDecoder().decode(abf.read(tblName)), guid = tblName.replace(/\.\d+\.tbl\.xml$/, '');
        const data = {}; let n = 0;
        cols.forEach(c => {
            const i = meta.indexOf(`class="XMRawColumn" name="${c}"`); if (i < 0) { data[c] = null; return; }
            const j = meta.indexOf('class="XMRawColumn"', i + 20), blk = meta.slice(i, j < 0 ? undefined : j);
            const minId = +((blk.match(/<MinDataID[^>]*>(\d+)</) || [])[1] || 3);
            const segXml = blk.slice(blk.indexOf('<Name>Segments</Name>'));
            const segs = [...segXml.matchAll(/<XMObject class="XMColumnSegment"[^>]*><Properties><Records[^>]*>(\d+)<\/Records><Mask[^>]*>1<\/Mask>[\s\S]*?<Name>SubSegment<\/Name><XMObject class="XMColumnSegment"[^>]*><Properties><Records[^>]*>(\d+)<[\s\S]*?XMRENoSplitCompressionInfo&lt;(\d+)>"[^>]*><Properties><Min[^>]*>(-?\d+)</g)]
                .map(m => ({ records: +m[1], packed: +m[2], bits: +m[3], min: +m[4] }));
            const idfName = names.find(x => x.startsWith('') && x.endsWith(`.${guid}.${c}.0.idf`) && !x.includes('$'));
            const dicName = names.find(x => x.endsWith(`.${guid}.${c}.dictionary`));
            if (!idfName || !segs.length) { data[c] = null; return; }
            const ids = readIdf(abf.read(idfName), segs), dict = dicName ? readDictionary(abf.read(dicName), 3) : new Map();
            data[c] = ids.map(id => id === 2 ? null : dict.has(id) ? dict.get(id) : null); n = Math.max(n, ids.length);
            void minId;
        });
        const rows = []; for (let r = 0; r < n; r++) { const o = {}; cols.forEach(c => { o[c] = data[c] ? data[c][r] : null; }); rows.push(o); }
        return { rows, n, tables: names.filter(x => /\.tbl\.xml$/.test(x) && !/^[HR]\$/.test(x)).map(x => x.replace(/_[0-9a-f-]{36}\.\d+\.tbl\.xml$/, '')) };
    }
    // Saca xl/model/item.data de un .xlsx/.xlsm (null si el libro no tiene modelo de datos)
    async function itemDataOf(file) {
        const buf = new Uint8Array(await file.arrayBuffer()), dv = new DataView(buf.buffer);
        let e = buf.length - 22; while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) return null;
        let p = dv.getUint32(e + 16, true);
        for (let i = 0, n = dv.getUint16(e + 10, true); i < n; i++) {
            const fl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true);
            const name = new TextDecoder().decode(buf.subarray(p + 46, p + 46 + fl));
            if (name === 'xl/model/item.data') {
                const method = dv.getUint16(p + 10, true), cs = dv.getUint32(p + 20, true), o = dv.getUint32(p + 42, true);
                const s = o + 30 + dv.getUint16(o + 26, true) + dv.getUint16(o + 28, true), raw = buf.subarray(s, s + cs);
                if (method === 0) return raw;
                return new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
            }
            p += 46 + fl + xl + cl;
        }
        return null;
    }
    return { readTable, itemDataOf, openAbf };
})();
if (typeof module !== 'undefined') module.exports = XLDM;
