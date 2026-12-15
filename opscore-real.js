// ============================================================================
// DATA REAL POR CADENA (sell-out de cada cadena: lo vendido por marca y referencia en cada tienda)
// La carga el coordinador (y gerente/admin) en Cargar datos. Alkosto y Ktronix son la misma cadena (Corbeta):
// se cargan en un solo archivo y la app reparte cada fila a su tienda (en la app siguen siendo dos cadenas).
// Solo la ven los líderes (supervisor, formador, coordinador, gerente, admin); las tiendas nunca.
// Con ella sale:
//   · Share real, participación y puesto de Infinix por tienda, cadena, zona y regional (con filtros y tarjeta).
//   · Infinix vs. competencia: referencias más vendidas por marca y por tienda, y focos de ataque para los planes.
//   · Alertas cuando el reporte del asesor (cierre diario) no coincide con la venta real.
// Guardado: colección zone_data, documento real_<cadena>_<AAAA-MM> (nacional, igual para todos).
// ============================================================================

const REAL_CHAINS = [['exito', 'Éxito'], ['corbeta', 'Alkosto + Ktronix'], ['falabella', 'Falabella'], ['cencosud', 'Cencosud'], ['wom', 'WOM'], ['olimpica', 'Olímpica']];
const REAL_POOL = { corbeta: ['alkosto', 'ktronix'] };
// Marcas que la data real muestra aparte (en cierres van en "Otros")
const REAL_EXTRA_BRANDS = ['KALLEY', 'TCL', 'HUAWEI', 'NOKIA', 'LENOVO'];
// Proveedor → marca (archivo de Corbeta, columna "Nom 1")
const REAL_SUPPLIERS = [[/SKY FRIEND/, 'OPPO'], [/REAL TECH/, 'REALME'], [/V V TECH/, 'VIVO'], [/IMPRESISTEM/, 'TECNO'], [/SAGETEL|CHINA ELECTRONICS|KOOBEE|KALLEY/, 'KALLEY'], [/NEXSYS|HUAWEI/, 'HUAWEI'], [/\bTCL\b/, 'TCL']];
// Código de tienda de Corbeta (columna "UN") → nombre de la tienda en la app. AK = Alkosto, KT = Ktronix (AL = Alkomprar, no está en la app)
const CORBETA_UN = {
    AKFLO: 'ALKOSTO FLORIDA', AKPER: 'ALKOSTO PEREIRA', AKCAL: 'ALKOSTO CALI', AKCAN: 'ALKOSTO CALI NORTE', AKBOL: 'ALKOSTO BOLIVAR', AKPAS: 'ALKOSTO CENTRO',
    AKIPI: 'ALKOSTO 20 DE JULIO', AKIGP: 'ALKOSTO GRAN PLAZA', AKTUQ: 'ALKOSTO TUQUERRES', AK170: 'ALKOSTO 170', AKB68: 'ALKOSTO AV 68', AKB30: 'ALKOSTO CR 30',
    AKEDE: 'ALKOSTO EDEN', AKMOS: 'ALKOSTO MOSQUERA', AKVEN: 'ALKOSTO VENECIA', AKVIL: 'ALKOSTO VILLAVICENCIO', AKYOP: 'ALKOSTO YOPAL', AKBAR: 'ALKOSTO BARRANQUILLA', AKSIN: 'ALKOSTO SINCELEJO',
    KTARK: 'KTRONIX ARKADIA', KTPOB: 'KTRONIX POBLADO', KTTES: 'KTRONIX TESORO', KTMAN: 'KTRONIX MANIZALES', KTBUC: 'KTRONIX BUCARAMANGA', KTCAL: 'KTRONIX CHIPICHAPE',
    KTJUL: 'KTRONIX 20 DE JULIO', KTB94: 'KTRONIX 94', KTAME: 'KTRONIX AMERICAS', KTMAY: 'KTRONIX CENTRO MAYOR', KTCHI: 'KTRONIX FONTANAR', KTFUS: 'KTRONIX FUSAGASUGA', KTGIR: 'KTRONIX GIRARDOT',
    KTMOS: 'KTRONIX MOSQUERA', KTNQS: 'KTRONIX NQS', KTSAL: 'KTRONIX SALITRE', KTSOA: 'KTRONIX SOACHA', KTSBA: 'KTRONIX SUBA', KTTIT: 'KTRONIX TITAN', KTTUN: 'KTRONIX TUNJA', KTUNO: 'KTRONIX UNICENTRO',
    KTVIL: 'KTRONIX VILLAVICENCIO', KTBAR: 'KTRONIX BARRANQUILLA', KTCTG: 'KTRONIX CARTAGENA'
};
// Cencosud (archivo "VENTA CENCO SEMANA N"): el proveedor es el DISTRIBUIDOR, no la marca (Impresistem tiene dos códigos: Xiaomi y Tecno).
// Código de tienda de Cencosud (columna "Tienda Grupo ID") → nombre de la tienda en la app. J. = Jumbo, M. = Metro.
const CENCO_COD = { 23: 'JUMBO DE LA 65', 84: 'JUMBO MEGA MALL', 81: 'METRO VENTURA', 13: 'JUMBO VALLE DE LILI' };
// Marca por código de proveedor, solo como respaldo cuando la descripción no nombra la marca
const CENCO_PROV = { 109593: 'MOTOROLA', 116792: 'REALME', 117652: 'INFINIX', 114308: 'XIAOMI', 114615: 'TECNO', 109602: 'SAMSUNG', 115753: 'VIVO', 117365: 'APPLE' };
const realChainLogo = (k, l, cls) => k === 'corbeta' ? `<span class="row" style="gap:4px;flex-wrap:nowrap">${chainLogo('alkosto', 'Alkosto', cls)}${chainLogo('ktronix', 'Ktronix', cls)}</span>` : chainLogo(k, l, cls);

const RealData = (() => {
    const N = s => Match.N(s);
    const brandOf = v => {
        const n = N(v); if (!n) return '';
        if (/IPHONE|APPLE/.test(n)) return 'APPLE';
        if (/REDMI|POCO|XIAOMI/.test(n)) return 'XIAOMI';
        if (/GALAXY|SAMSUNG/.test(n)) return 'SAMSUNG';
        if (/INFINIX|\bHOT \d+|\bSMART \d+|\bNOTE \d+|\bNOTE EDGE|\bGT \d+|\bZERO \d+/.test(n)) return 'INFINIX';
        if (/\bMOTO\b|MOTOROLA|MOTO G|MOTO E|\bEDGE \d+/.test(n)) return 'MOTOROLA';
        if (/CAMON|SPARK|POVA|TECNO/.test(n)) return 'TECNO';
        if (/\bNUBIA\b/.test(n)) return 'ZTE';
        if (/HUAWEI|\bHW\b/.test(n)) return 'HUAWEI';
        return BRANDS.concat(REAL_EXTRA_BRANDS).find(b => n.includes(b)) || 'OTROS';
    };
    // Marca escrita en la descripción ("Cel5G Infinix Hot70Pro…", "Cl4G Hw novaY74…"); '' si no la nombra
    const brandWord = v => { const m = N(v).match(/\b(INFINIX|XIAOMI|REDMI|POCO|SAMSUNG|GALAXY|MOTOROLA|MOTO|OPPO|HONOR|REALME|TECNO|VIVO|ZTE|NUBIA|IPHONE|APPLE|HUAWEI|HW|KALLEY|TCL|NOKIA|LENOVO)\b/); return m ? brandOf(m[1] === 'MOTO' ? 'MOTOROLA' : m[1]) : ''; };
    // Marca por el proveedor (Corbeta: "Nom 1"), cuando la descripción no la dice ("Cel5G Note 17 Pro" es Xiaomi)
    const supplierBrand = v => { const n = N(v); if (!n) return ''; const hit = REAL_SUPPLIERS.find(([re]) => re.test(n)); return hit ? hit[1] : brandOf(n); };
    // Nombre corto de la referencia: sin marca, memoria, color ni palabras de relleno ("GALAXY A16 128GB NEGRO" → "GALAXY A16")
    const COLORS = /\b(NEGRO|NEGRA|BLANCO|BLANCA|AZUL|VERDE|ROJO|ROJA|GRIS|DORADO|DORADA|PLATEADO|PLATEADA|MORADO|LILA|ROSADO|ROSA|PURPURA|VIOLETA|CELESTE|PLATA|ORO|GRAFITO|TITANIO|NARANJA|AMARILLO|BLACK|WHITE|BLUE|GREEN|GOLD|SILVER|PURPLE|GRAY|GREY|MINT|CYAN|OCEAN|SKY|MIDNIGHT|STARLIGHT|BEIGE|COBRE)\b.*$/;
    function refName(t, marca) {
        // Corbeta: "Cel5G Infinix Hot70Pro256GB\"Az" → "HOT 70 PRO"; el color va después de las comillas
        t = String(t ?? '').replace(/^\s*C(?:E)?L\s*[45]G\b\s*/i, '').replace(/\s*".*$/, '').replace(/(\s\d{1,2}\s*[+\/]\s*)?\d+\s*(GB|TB)\b.*$/i, '')
            .replace(/\s\d{1,2}\s*\/\s*\d{2,4}\b.*$/, '').replace(/\s(32|64|128|256|512|1024)\s*$/, '');
        if (marca === 'INFINIX') t = t.replace(/notedge/i, 'Note Edge').replace(/([A-Za-z])(\d)/g, '$1 $2').replace(/(\d)P\b/g, '$1 Pro').replace(/(\d)U\b/g, '$1 Ultra');
        t = t.replace(/([A-Za-z]{3,})(\d)/g, '$1 $2').replace(/(\d)([A-Za-z]{3,})/g, '$1 $2');
        // "Redmi 15C 8+256GB Negro" → "REDMI 15C" (RAM + memoria fuera); 4G/5G fuera para juntar variantes
        t = t.replace(/\s\d{1,2}\s*\+\s*\d{2,4}.*$/, '').replace(/\b[45]G\b/gi, ' ');
        let n = N(t).replace(/\b(CELULAR|CELULARES|SMARTPHONE|TELEFONO|MOVIL|EQUIPO|LIBRE|DUAL SIM|DUALSIM|DS|CEL|KIT|PREPAGO|POSPAGO)\b/g, ' ');
        n = n.replace(/\b\d+\s*(GB|TB|G|MB|RAM|ROM)\b.*$/, '').replace(/\b\d+\s*\+\s*\d+.*$/, '').replace(/\b\d+\s*\/\s*\d+.*$/, '').replace(COLORS, '');
        n = n.replace(new RegExp('\\b(' + BRANDS.concat(REAL_EXTRA_BRANDS, ['APPLE', 'MOTOROLA', 'HW']).join('|') + ')\\b', 'g'), ' ').replace(/\s+/g, ' ').trim();
        n = n.split(' ').filter(Boolean).slice(0, 4).join(' ');
        return !n ? (marca || 'OTROS') : /^\d/.test(n) && marca && marca !== 'OTROS' ? `${marca} ${n}` : n;     // "Xiaomi 17T" → "XIAOMI 17T
    };
    const isBrandHeader = h => { const n = N(h); return !!n && (BRANDS.some(b => n === b || n.startsWith(b + ' ')) || /^IPHONE|^APPLE|^REDMI|^OTROS|^OTRAS/.test(n)); };
    // Lee el archivo: formato largo (tienda, marca y/o modelo, unidades) o ancho (tienda + una columna por marca).
    // Formato Éxito (VENTAS MOBILE CAT): títulos y filtro arriba; el encabezado está en la fila 6 y varias columnas vienen
    // en pareja código + nombre bajo un solo título (Marca: 6986 | MOTOROLA; Plu: 3499946 | "Moto G34 256Gb Azul";
    // Dependencia: 71 | EXITO BUCARAMANGA; Categoría: 501 | 50115 | CELULARES). La app toma siempre la columna con el texto.
    // Unidades = "# Unidades Totales" (las devoluciones vienen negativas y se restan). Día = columna "Dia".
    // Se suman todos los tipos de transacción (tienda, kioscos, app, Exito.com, Rappi…): todo es venta de la tienda.
    const STORE_RE = /NOMBRE TIENDA|DEPENDENCIA|TIENDA|ALMACEN|PDV|PUNTO DE VENTA|PUNTO|SUCURSAL|LOCAL|STORE|^UN$/;
    // ---------- Cencosud ----------
    const cN = v => String(v ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim();
    const ACC_STOP = new Set('USB TIPO BT LED SPEAKER AUDIFONO AUDIFONOS CABLE LIGHTNING TYPE MIC SMART WIFI BLACK WHITE PRO MAX MINI LITE PLUS NEO PARA CON SIN TABLET'.split(' '));
    // Marca de un accesorio: la palabra en MAYÚSCULAS de la descripción ("Speaker JALTECH bt 16w"); si no hay, el proveedor
    function accBrand(d, prov) {
        const m = String(d).match(/^\s*(Tablet|Ipad|Macbook)\s+(\S+)/i);
        if (m) return /^(IPAD|MACBOOK)$/i.test(m[1]) ? 'APPLE' : cN(m[2]);
        const t = (String(d).match(/[A-ZÁÉÍÓÚÑ][A-ZÁÉÍÓÚÑ0-9]{2,}/g) || []).map(cN).find(w => w && !ACC_STOP.has(w) && !/^[A-Z]{1,3}\d/.test(w));
        return t || cN(prov).replace(/\b(S A S|S A|SAS|LTDA|COLOMBIA|SOLUCIONES|IMPORTACION|SUCURSAL|CO)\b/g, ' ').trim().split(' ')[0] || 'OTROS';
    }
    const accRef = (d, marca) => cN(String(d).replace(/^\s*(Tablet|Ipad|Macbook)\s+/i, '').replace(/(\s\d{1,2}\s*[+\/]\s*)?\d+\s*(GB|TB)\b.*$/i, '')).split(' ').filter(w => w && w !== marca).join(' ').replace(COLORS, '').replace(/\s+/g, ' ').trim().slice(0, 40);
    const titulo = v => String(v || '').toLowerCase().replace(/(^|\s)\S/g, c => c.toUpperCase());
    const accCat = (d, fam) => /^\s*(TABLET|IPAD)\b/i.test(d) ? 'Tablets' : /^\s*MACBOOK/i.test(d) ? 'Computadores' : /PROTECTOR|ESTUCHE|FUNDA/.test(cN(fam)) ? 'Protectores y estuches' : /SONIDO|AUDIO|AUDIFON|PARLANTE/.test(cN(fam)) ? 'Audio y sonido' : titulo(fam) || 'Otros accesorios';
    const cencoStore = (cod, nombre) => CENCO_COD[+cod] || String(nombre ?? '').replace(/^\s*\d+\s*-\s*/, '').replace(/^J\.\s*/i, 'JUMBO ').replace(/^M\.\s*/i, 'METRO ').trim().toUpperCase();
    const isWebStore = nombre => /E-?COMMERCE|\.COM\b|\bWEB\b|VIRTUAL/i.test(String(nombre ?? ''));
    // "SEMANA 49" → '2026-12|W49' (la semana cuenta en el mes de su jueves; el año es el más cercano a hoy)
    function cencoWeek(txt) {
        const n = +(String(txt ?? '').match(/\d+/) || [0])[0]; if (!n || n > 53) return '';
        const hoy = todayStr(), thu = y => { const j4 = parseD(`${y}-01-04`); return addDays(addDays(`${y}-01-04`, -((j4.getDay() + 6) % 7)), (n - 1) * 7 + 3); };
        let t = thu(+hoy.slice(0, 4)); if (t > addDays(hoy, 45)) t = thu(+hoy.slice(0, 4) - 1);
        return `${t.slice(0, 7)}|W${pad2(n)}`;
    }
    // Una fila por tienda × proveedor × producto. Celulares = Telefonía con descripción "Cel…" (reacondicionados incluidos);
    // accesorios y tablets van aparte (acc); lo vendido por e-commerce se marca web (no pertenece a ninguna tienda).
    function parseCenco(sheets) {
        for (const sh of sheets.slice().sort((a, b) => b.rows.length - a.rows.length)) {
            let hi = -1;
            for (let i = 0; i < Math.min(30, sh.rows.length); i++) { const H = (sh.rows[i] || []).map(cN); if (H.some(h => /^TIENDA GRUPO ID/.test(h)) && H.some(h => /^PRODUCTO DESC/.test(h)) && H.some(h => /^VENTA UNIDADES/.test(h))) { hi = i; break; } }
            if (hi < 0) continue;
            const H = sh.rows[hi].map(cN), ix = re => H.findIndex(h => re.test(h));
            const c = { sem: ix(/^SEMANA$/), cod: ix(/^TIENDA GRUPO ID/), tn: ix(/^TIENDA GRUPO DESC/), sec: ix(/^SECCION/), pcod: ix(/^PROVEEDOR COD/), prov: ix(/^PROVEEDOR DESC/), fam: ix(/^FAMILIA DESC/), desc: ix(/^PRODUCTO DESC/), q: ix(/^VENTA UNIDADES/) };
            if (c.cod < 0 || c.desc < 0 || c.q < 0 || c.sec < 0) continue;
            const rows = [], acc = [], memo = new Map(); let reac = 0, devol = 0, fueraGar = 0, fileWk = '';
            for (let i = hi + 1; i < sh.rows.length; i++) {
                const r = sh.rows[i] || [], cod = r[c.cod]; if (cod === '' || cod == null || /^TOTAL/i.test(String(cod))) continue;
                const q = Math.round(XL.num(r[c.q])); if (!q) continue;
                const sec = cN(r[c.sec]), d = String(r[c.desc] ?? '').trim(), fam = String(r[c.fam] ?? ''), prov = String(r[c.prov] ?? '');
                const nombre = c.tn >= 0 ? r[c.tn] : '', web = isWebStore(nombre), tienda = web ? 'E-COMMERCE' : cencoStore(cod, nombre);
                if (!fileWk && c.sem >= 0) fileWk = cencoWeek(r[c.sem]);
                const wk = (c.sem >= 0 && cencoWeek(r[c.sem])) || fileWk;
                const esTel = /TELEFON/.test(sec), esCel = esTel && /^\s*CEL(ULAR)?\b/i.test(d);
                if (esCel) {
                    const reacond = /REACOND/i.test(d); if (reacond) reac += q; if (q < 0) devol++;
                    const mk = d + '|' + r[c.pcod]; let x = memo.get(mk);
                    if (!x) { const marca = brandWord(d) || CENCO_PROV[+r[c.pcod]] || (prov && supplierBrand(prov)) || brandOf(d); x = { marca, ref: refName(d.replace(/[-\s]*reacond\w*/i, ''), marca) + (reacond ? ' (REAC.)' : '') }; memo.set(mk, x); }
                    rows.push({ tienda, marca: x.marca, q, fecha: '', ref: x.ref, web, wk });
                    continue;
                }
                const tablet = /^\s*(TABLET|IPAD)\b/i.test(d);
                if (/GARANTIA/.test(cN(fam))) { if (esTel) fueraGar += q; continue; }                     // las garantías extendidas son servicios, no accesorios
                if (!(esTel || (/OFIMATICA/.test(sec) && tablet))) continue;
                const marca = accBrand(d, prov);
                acc.push({ tienda, marca, cat: accCat(d, fam), ref: accRef(d, marca) || accCat(d, fam), q, web, wk });
            }
            if (!rows.length && !acc.length) throw new Error('No encontré celulares ni accesorios en el archivo de Cencosud.');
            const cols = { tienda: 'Tienda Grupo ID + nombre (J. = Jumbo, M. = Metro)', marca: 'descripción del producto (el proveedor es el distribuidor, no la marca)', modelo: 'Producto DESC_LARGA', unidades: 'Venta Unidades Q' };
            return { chain: 'cencosud', sheet: sh.name, rows, acc, tx: {}, cols, devol, desde: '', hasta: '', formato: 'filas por producto (Cencosud)', conRef: true, fileWk, reac, fueraGar, cenco: true };
        }
        return null;
    }
    function parse(sheets, chainKey) {
        if (chainKey === 'cencosud') { const C = parseCenco(sheets); if (C) return C; }
        const sh = sheets.slice().sort((a, b) => b.rows.length - a.rows.length)[0]; if (!sh) throw new Error('El archivo no tiene datos.');
        let hi = -1;
        for (let i = 0; i < Math.min(30, sh.rows.length); i++) {
            const H = (sh.rows[i] || []).map(N), filled = H.filter(Boolean).length;
            if (filled < 3) continue;
            const store = H.some(h => STORE_RE.test(h) && !/^TIPO /.test(h));
            if (store && (H.some(h => /MARCA|BRAND|FABRICANTE|MODELO|REFERENCIA|DESCRIPCION|PRODUCTO|ARTICULO|MATERIAL|PLU/.test(h)) || H.filter((h, j) => isBrandHeader(sh.rows[i][j])).length >= 3)) { hi = i; break; }
        }
        if (hi < 0) throw new Error('No encontré la tabla: debe tener una columna de tienda (o dependencia) y una de marca o modelo (o una columna por marca) con las unidades.');
        const raw = sh.rows[hi], H = raw.map(N), data = sh.rows.slice(hi + 1, hi + 200).filter(r => r && r.length);
        const isNum = v => v instanceof Date || (v !== '' && v != null && !isNaN(+String(v).replace(/[ ,.]/g, '')));
        // Título que cubre varias columnas (código | nombre): se usa la primera columna con texto
        const textCol = j => {
            if (j < 0) return j;
            for (let k = j; k < Math.min(raw.length + 3, j + 4); k++) {
                if (k > j && H[k]) break;
                const vals = data.map(r => r[k]).filter(v => v !== '' && v != null);
                if (vals.length && vals.filter(v => !isNum(v)).length >= vals.length * .6) return k;
            }
            return j;
        };
        const col = re => H.findIndex(h => re.test(h));
        const first = res => { for (const re of res) { const j = col(re); if (j >= 0) return j; } return -1; };
        const cS = textCol(first([/^NOMBRE TIENDA/, /^DEPENDENCIA$/, /^DEPENDENCIA/, /TIENDA|ALMACEN|PDV|PUNTO DE VENTA|SUCURSAL|LOCAL|STORE/, /^UN$/].map(re => new RegExp(re.source)))), cB = textCol(col(/^MARCA$|^MARCA |BRAND|FABRICANTE/));
        const cM = textCol(first([/DESCRIPCION|DESC ARTICULO/, /^PLU$/, /MODELO/, /PRODUCTO/, /REFERENCIA/, /ARTICULO|MATERIAL|SKU|ITEM/]));
        const cQ = first([/UNIDADES|CANTIDAD/, /^UND|^UDS|QTY|PIEZAS|VENTA UN|SELL OUT|SELLOUT/]);
        // Día de la venta (Corbeta: "F Contable"; nunca "F Alta", que es la fecha de creación del artículo)
        let cD = first([/FECHA VENTA|FECHA FACT|FECHA CONTABLE|^F CONTABLE|^F VENTA|^F FACT|^F DOC/]); if (cD < 0) cD = H.findIndex(h => /FECHA|DATE|^DIA$/.test(h) && !/ALTA|CREACION|NACIM|INGRESO/.test(h));
        const cP = textCol(first([/^NOM 1$|^NOMBRE PROVEEDOR|^PROVEEDOR NOMBRE|^NOM PROVEEDOR|RAZON SOCIAL/, /^PROVEEDOR/]));
        const cC = textCol(first([/^CATEGORIA$/, /CATEGORIA|CATEGORY|FAMILIA/, /^LINEA$/])), cT = col(/TIPO TRANSACCION|CANAL|^TIPO VENTA$/);
        const wide = cB < 0 && cM < 0 ? raw.map((h, j) => isBrandHeader(h) ? [j, brandOf(h)] : null).filter(Boolean) : [];
        const rows = [], tx = {}, okCat = new Map(), memo = new Map();
        const catOk = v => { if (!okCat.has(v)) { const n = N(v); okCat.set(v, /CEL|SMART|MOVIL|TELEF|PHONE/.test(n) && !/FIJA|ACCESORIO|AUDIO|REACONDICION|TV\b|TELEVIS|WATCH|RELOJ|TABLET/.test(n)); } return okCat.get(v); };
        for (let i = hi + 1; i < sh.rows.length; i++) {
            const r = sh.rows[i] || []; let tienda = String(r[cS] ?? '').trim();
            if (!tienda || /^TOTAL|GRAN TOTAL/i.test(tienda)) continue;
            if (CORBETA_UN[tienda.toUpperCase()]) tienda = CORBETA_UN[tienda.toUpperCase()];
            if (cC >= 0 && r[cC] && !isNum(r[cC]) && !catOk(r[cC])) continue;      // solo celulares
            const fecha = cD >= 0 ? XL.iso(XL.serial(r[cD])) : '';
            if (wide.length) wide.forEach(([j, b]) => { const q = Math.round(XL.num(r[j])); if (q) rows.push({ tienda, marca: b, q, fecha }); });
            else {
                const q = cQ >= 0 ? Math.round(XL.num(r[cQ])) : 1; if (!q) continue;
                const mod = cM >= 0 ? String(r[cM] ?? '').trim() : '', bc = cB >= 0 ? String(r[cB] ?? '').trim() : '', sp = cP >= 0 ? String(r[cP] ?? '').trim() : '';
                if (/SIM ?CARD|KIT MADRES|RECARGA|TARJETA PREPAGO/i.test(mod)) continue;      // sim cards y kits no son equipos
                const mk = bc + '|' + sp + '|' + mod;
                let x = memo.get(mk);
                if (!x) { const marca = bc ? brandOf(bc) : (brandWord(mod) || (sp && supplierBrand(sp)) || brandOf(mod)); x = { marca, ref: mod ? refName(mod, marca) : '' }; memo.set(mk, x); }
                rows.push({ tienda, marca: x.marca, q, fecha, ref: x.ref });
                if (cT >= 0) { const t = String(r[cT] ?? '').trim() || 'Sin tipo'; tx[t] = (tx[t] || 0) + q; }
            }
        }
        if (!rows.length) throw new Error('No encontré unidades en el archivo.');
        const fechas = rows.map(r => r.fecha).filter(Boolean).sort();
        const cols = { tienda: (raw[first([/^NOMBRE TIENDA/, /^DEPENDENCIA/, /TIENDA|ALMACEN|PDV|PUNTO|SUCURSAL|LOCAL|STORE/, /^UN$/])] || '') + (cS >= 0 && N(raw[cS]) === 'UN' ? ' (código Corbeta)' : ''), marca: cB >= 0 ? (raw[cB] || raw[col(/^MARCA/)] || 'Marca') : cP >= 0 ? `modelo + proveedor (${raw[cP] || raw[col(/PROVEEDOR/)] || 'proveedor'})` : '', modelo: cM >= 0 ? (raw[cM] || raw[first([/DESCRIPCION|DESC ARTICULO/, /^PLU$/, /MODELO/, /PRODUCTO/, /REFERENCIA/])] || 'Modelo') : '', unidades: cQ >= 0 ? raw[cQ] : '', fecha: cD >= 0 ? raw[cD] : '' };
        return { chain: chainKey, sheet: sh.name, rows, tx, cols, devol: rows.filter(r => r.q < 0).length, desde: fechas[0] || '', hasta: fechas[fechas.length - 1] || '', formato: wide.length ? 'columnas por marca' : cM >= 0 ? 'filas por modelo' : 'filas por marca', conRef: rows.some(r => r.ref) };
    }
    // Cruce de tiendas: primero el nombre exacto; luego parecido (≥ 80) solo con tiendas de la app que no cruzaron exacto.
    // Así "EXITO BUCARAMANGA CABECERA" no cae en "EXITO BUCARAMANGA". Las tiendas de la cadena que no están en la app se ignoran.
    // Semana ISO (lunes a domingo); la semana cuenta en el mes de su jueves, como las evaluaciones (W49 = 30 nov–6 dic es de diciembre)
    const wkKey = f => { if (!f || isNaN(parseD(f))) return 'MES'; const d = parseD(f), th = new Date(d); th.setDate(d.getDate() + 3 - (d.getDay() + 6) % 7); return `${dstr(th).slice(0, 7)}|W${pad2(isoWeek(f))}`; };
    // Lunes y domingo de una semana (ym = mes de su jueves, w = 'W48')
    function weekDates(ym, w) {
        const n = +String(w).replace(/\D/g, '');
        for (let i = 1; i <= daysInMonth(ym); i++) { const f = `${ym}-${pad2(i)}`; if (parseD(f).getDay() === 4 && isoWeek(f) === n) return { desde: addDays(f, -3), hasta: addDays(f, 3) }; }
        return { desde: `${ym}-01`, hasta: `${ym}-${pad2(daysInMonth(ym))}` };
    }
    // Semanas del mes (las de su jueves): W45…W48 en noviembre
    const monthWeeks = ym => evalWeeksOfMonth(ym).map(n => 'W' + pad2(n));
    // Deja solo una semana del archivo (botón de esa semana). Sin fechas: todo el archivo es de esa semana.
    // Botón de una semana: TODO el archivo queda en esa semana, diga lo que diga su nombre o sus fechas
    // (si el coordinador lo carga en W49, es W49). Se avisa qué fechas traía el archivo.
    function forWeek(P, ym, w) {
        const R = weekDates(ym, w), fechas = P.rows.map(r => r.fecha).filter(Boolean).sort();
        const fileWks = [...new Set(fechas.map(wkKey))].filter(k => k !== 'MES').sort();
        return { ...P, rows: P.rows.map(r => ({ ...r, wk: `${ym}|${w}` })), acc: (P.acc || []).map(r => ({ ...r, wk: `${ym}|${w}` })), slot: { ym, w, ...R, dated: !!fechas.length, fdesde: fechas[0] || '', fhasta: fechas[fechas.length - 1] || '', fileWks, otras: [] } };
    }
    function match(P) {
        const keys = REAL_POOL[P.chain] || (['alkosto', 'ktronix'].includes(P.chain) ? REAL_POOL.corbeta : [P.chain]);
        const pool = State.stores.filter(s => keys.includes(normLogoKey(s.logoKey)));
        const names = [...new Set(P.rows.concat(P.acc || []).filter(r => !r.web).map(r => r.tienda))], cache = {}, taken = new Set();
        names.forEach(n => { const st = pool.find(s => N(s.tienda) === N(n) || (s.usuario && N(s.usuario) === N(n))); if (st) { cache[n] = st; taken.add(st.id); } });
        names.forEach(n => {
            if (cache[n]) return;
            let b = null, bs = 0; pool.filter(s => !taken.has(s.id)).forEach(s => { const sc = Match.score ? Match.score(n, s) : 0; if (sc > bs) { bs = sc; b = s; } });
            cache[n] = bs >= 80 && !(Match.ghost && INACTIVE_STORES.some(g => keys.includes(normLogoKey(g.logoKey)) && Match.score(n, g) >= bs)) ? b : null; if (cache[n]) taken.add(cache[n].id);
        });
        const stores = {}, refs = {}, unm = {}, weeks = {};
        const wkOf = r => {
            const k = r.wk || wkKey(r.fecha), rg = r.wk ? weekDates(r.wk.slice(0, 7), r.wk.slice(8)) : null;
            const W = weeks[k] = weeks[k] || { desde: rg ? rg.desde : r.fecha, hasta: rg ? rg.hasta : r.fecha, stores: {}, refs: {} };
            if (!rg && r.fecha && (!W.desde || r.fecha < W.desde)) W.desde = r.fecha; if (!rg && r.fecha && r.fecha > W.hasta) W.hasta = r.fecha;
            return W;
        };
        const webOf = W => W.web = W.web || { marcas: {}, refs: {}, acc: {}, accRefs: {} };
        const put = (o, k, q) => { o[k] = (o[k] || 0) + q; };
        P.rows.forEach(r => {
            if (r.web) { const X = webOf(wkOf(r)); put(X.marcas, r.marca, r.q); if (r.ref) put(X.refs, `${r.marca}|${r.ref}`, r.q); return; }       // e-commerce: no pertenece a ninguna tienda
            const st = cache[r.tienda];
            if (!st) { unm[r.tienda] = (unm[r.tienda] || 0) + r.q; return; }
            const S = stores[st.id] = stores[st.id] || {}; S[r.marca] = (S[r.marca] || 0) + r.q;
            const W = wkOf(r);
            const WS = W.stores[st.id] = W.stores[st.id] || {}; WS[r.marca] = (WS[r.marca] || 0) + r.q;
            if (r.ref) {
                const rk = `${r.marca}|${r.ref}`, R = refs[st.id] = refs[st.id] || {}; R[rk] = (R[rk] || 0) + r.q;
                const WR = W.refs[st.id] = W.refs[st.id] || {}; WR[rk] = (WR[rk] || 0) + r.q;
            }
        });
        // Accesorios y tablets: aparte de los celulares (no entran al share)
        let accFuera = 0;
        (P.acc || []).forEach(r => {
            const W = wkOf(r);
            if (r.web) { const X = webOf(W); put(X.acc, `${r.marca}|${r.cat}`, r.q); put(X.accRefs, `${r.marca}|${r.cat}|${r.ref}`, r.q); return; }
            const st = cache[r.tienda]; if (!st) { accFuera += r.q; return; }
            const A = W.acc = W.acc || { stores: {}, refs: {} };
            put(A.stores[st.id] = A.stores[st.id] || {}, `${r.marca}|${r.cat}`, r.q); put(A.refs[st.id] = A.refs[st.id] || {}, `${r.marca}|${r.cat}|${r.ref}`, r.q);
        });
        P.accFuera = accFuera;
        P.accUds = sum(Object.values(weeks).flatMap(W => W.acc ? Object.values(W.acc.stores).map(m => sum(Object.values(m))) : []));
        P.webUds = sum(Object.values(weeks).map(W => W.web ? sum(Object.values(W.web.marcas)) : 0));
        P.webAcc = sum(Object.values(weeks).map(W => W.web ? sum(Object.values(W.web.acc)) : 0));
        P.stores = stores; P.refs = refs; P.unmatched = unm; P.weeks = weeks;
        P.fuera = Object.keys(unm).length; P.sumFuera = sum(Object.values(unm));
        return P;
    }
    const docId = (chain, ym) => `real_${chain}_${ym}`;
    let cache = {}, loaded = {};
    const trimRefs = (R, n) => { const o = {}; Object.entries(R || {}).forEach(([id, M]) => { o[id] = Object.fromEntries(Object.entries(M).filter(([, q]) => q > 0).sort((a, b) => b[1] - a[1]).slice(0, n)); }); return o; };
    const topN = (m, n) => Object.fromEntries(Object.entries(m || {}).filter(([, q]) => q > 0).sort((a, b) => b[1] - a[1]).slice(0, n));
    const addMap = (a, b) => { Object.entries(b || {}).forEach(([k, v]) => { a[k] = (a[k] || 0) + v; }); return a; };
    // Suma de las semanas guardadas del mes (lo que se ve con "Mes completo")
    function rollup(doc) {
        const stores = {}, refs = {}; let desde = '', hasta = '';
        Object.values(doc.weeks || {}).forEach(W => {
            Object.entries(W.stores || {}).forEach(([id, M]) => { stores[id] = addMap(stores[id] || {}, M); });
            Object.entries(W.refs || {}).forEach(([id, M]) => { refs[id] = addMap(refs[id] || {}, M); });
            if (W.desde && (!desde || W.desde < desde)) desde = W.desde; if (W.hasta && W.hasta > hasta) hasta = W.hasta;
        });
        doc.stores = stores; doc.refs = trimRefs(refs, 60); doc.desde = desde || doc.desde; doc.hasta = hasta || doc.hasta;
        // Accesorios y e-commerce: se suman igual que las marcas, pero quedan aparte
        const acc = { stores: {}, refs: {} }, web = { marcas: {}, refs: {}, acc: {}, accRefs: {} }; let hAcc = false, hWeb = false;
        Object.values(doc.weeks || {}).forEach(W => {
            if (W.acc) { hAcc = true; Object.entries(W.acc.stores || {}).forEach(([id, M]) => { acc.stores[id] = addMap(acc.stores[id] || {}, M); }); Object.entries(W.acc.refs || {}).forEach(([id, M]) => { acc.refs[id] = addMap(acc.refs[id] || {}, M); }); }
            if (W.web) { hWeb = true; ['marcas', 'refs', 'acc', 'accRefs'].forEach(k => addMap(web[k], W.web[k])); }
        });
        if (hAcc) doc.acc = { stores: acc.stores, refs: trimRefs(acc.refs, 40) }; else delete doc.acc;
        if (hWeb) doc.web = { ...web, refs: topN(web.refs, 40), accRefs: topN(web.accRefs, 40) }; else delete doc.web;
        return doc;
    }
    // Guardar: la data se acumula por semana. Cargar la semana 16 al 22 no borra la del 9 al 15; recargar una semana la reemplaza.
    async function save(P, monthDef, desde, hasta, fileName) {
        const s = State.session || {}, by = s.nombre || '', at = Date.now();
        const W = P.weeks && Object.keys(P.weeks).length ? P.weeks : { MES: { desde, hasta, stores: P.stores, refs: P.refs } };
        const byMonth = {};
        Object.entries(W).forEach(([k, w]) => { const m = k === 'MES' ? monthDef : k.slice(0, 7); (byMonth[m] = byMonth[m] || {})[k === 'MES' ? 'MES' : k.slice(8)] = { ...w, refs: trimRefs(w.refs, 40), ...(w.acc ? { acc: { stores: w.acc.stores, refs: trimRefs(w.acc.refs, 25) } } : {}), ...(w.web ? { web: { ...w.web, refs: topN(w.web.refs, 40), accRefs: topN(w.web.accRefs, 40) } } : {}), file: fileName, by, at }; });
        const ids = [];
        for (const [month, weeks] of Object.entries(byMonth)) {
            const id = docId(P.chain, month);
            let old = cache[id] || await Data.get(COL.zoneData, id).catch(() => null);
            const prevW = old && old.weeks ? { ...old.weeks } : {};
            if (!weeks.MES) delete prevW.MES;                           // una carga por semanas reemplaza una carga vieja sin fechas
            const doc = rollup({ id, kind: 'real', chain: P.chain, month, file: fileName, by, at, weeks: { ...prevW, ...weeks }, unmatched: Object.fromEntries(Object.entries(P.unmatched || {}).slice(0, 40)) });
            let n = 40; while (JSON.stringify(doc).length > 900000 && n > 10) { n -= 10; Object.values(doc.weeks).forEach(w => { w.refs = trimRefs(w.refs, n); }); doc.refs = trimRefs(doc.refs, n + 20); }
            cache[id] = doc; ids.push(id);
            // La carga unificada de Corbeta reemplaza las que se hubieran hecho por separado (Alkosto o Ktronix) ese mes
            if (P.chain === 'corbeta') ['alkosto', 'ktronix'].forEach(k => { const x = docId(k, month); if (cache[x]) { delete cache[x]; Data.del(COL.zoneData, x).catch(() => { }); } });
            const r = await Data.set(COL.zoneData, id, doc, false);
            if (r && r.error) throw new Error('La nube no aceptó la data (' + r.error + ').');
        }
        return ids;
    }
    // Quita una semana cargada de una cadena (se recalcula el mes con las que quedan)
    async function removeWeek(chain, month, wk) {
        const id = docId(chain, month), d = cache[id] || await Data.get(COL.zoneData, id).catch(() => null);
        if (!d || !d.weeks || !d.weeks[wk]) return;
        const weeks = { ...d.weeks }; delete weeks[wk];
        if (!Object.keys(weeks).length) { delete cache[id]; return Data.del(COL.zoneData, id); }
        const doc = rollup({ ...d, weeks, at: Date.now() }); cache[id] = doc;
        return Data.set(COL.zoneData, id, doc, false);
    }
    async function load(month) {
        month = month || todayStr().slice(0, 7);
        const docs = (await Data.list(COL.zoneData, [['kind', '==', 'real'], ['month', '==', month]]).catch(() => [])) || [];
        docs.forEach(d => { cache[d.id] = d; }); loaded[month] = Date.now();
        return docs;
    }
    const ensure = async month => { month = month || todayStr().slice(0, 7); if (!loaded[month] || Date.now() - loaded[month] > 120000) await load(month).catch(() => { }); };
    const docsFor = month => Object.values(cache).filter(d => d.kind === 'real' && d.month === month);
    // Semanas con data real en el mes (W46, W47…), para elegir el periodo
    const weeksOf = month => [...new Set(docsFor(month).flatMap(d => Object.keys(d.weeks || {}).filter(k => k !== 'MES')))].sort();
    const weekRange = (month, w) => { const L = docsFor(month).map(d => (d.weeks || {})[w]).filter(Boolean); return L.length ? { desde: L.map(x => x.desde).sort()[0], hasta: L.map(x => x.hasta).sort().pop() } : null; };
    // Venta real de una tienda (por marca y referencia) en el mes o en una semana, o null si no hay data real de su cadena
    function forStore(st, month, wk) {
        month = month || todayStr().slice(0, 7);
        const D = docsFor(month).filter(d => wk ? d.weeks && d.weeks[wk] && d.weeks[wk].stores[st.id] : d.stores && d.stores[st.id]).sort((a, b) => (b.at || 0) - (a.at || 0))[0];
        if (!D) return null;
        if (wk) { const w = D.weeks[wk]; return { marcas: w.stores[st.id], refs: (w.refs || {})[st.id] || {}, desde: w.desde, hasta: w.hasta, file: w.file, by: w.by, at: w.at, chain: D.chain }; }
        return { marcas: D.stores[st.id], refs: (D.refs || {})[st.id] || {}, desde: D.desde, hasta: D.hasta, file: D.file, by: D.by, at: D.at, chain: D.chain };
    }
    // Accesorios y tablets de una tienda (aparte de los celulares): { 'MARCA|Categoría': uds } y referencias
    function accOf(st, month, wk) {
        month = month || todayStr().slice(0, 7);
        const D = docsFor(month).filter(d => wk ? d.weeks && d.weeks[wk] && d.weeks[wk].acc && d.weeks[wk].acc.stores[st.id] : d.acc && d.acc.stores && d.acc.stores[st.id]).sort((a, b) => (b.at || 0) - (a.at || 0))[0];
        if (!D) return null; const A = wk ? D.weeks[wk].acc : D.acc;
        return { items: A.stores[st.id], refs: (A.refs || {})[st.id] || {}, chain: D.chain };
    }
    // Ventas por e-commerce (.com) del mes o de una semana: no pertenecen a ninguna tienda
    function webOf(month, wk) {
        month = month || todayStr().slice(0, 7);
        const D = docsFor(month).filter(d => wk ? d.weeks && d.weeks[wk] && d.weeks[wk].web : d.web); if (!D.length) return null;
        const out = { marcas: {}, refs: {}, acc: {}, accRefs: {}, chains: [], files: [] };
        D.forEach(d => { const X = wk ? d.weeks[wk].web : d.web; ['marcas', 'refs', 'acc', 'accRefs'].forEach(k => addMap(out[k], X[k])); out.chains.push(d.chain); out.files.push(wk ? d.weeks[wk].file : d.file); });
        out.tot = sum(Object.values(out.marcas)); out.accTot = sum(Object.values(out.acc));
        return out.tot || out.accTot ? out : null;
    }
    // Share, participación y puesto: data real primero; si no hay, el reporte de los asesores (cierres)
    function shareOf(marcas) {
        const tot = sum(Object.values(marcas || {})), inf = int((marcas || {}).INFINIX);
        const rank = Object.entries(marcas || {}).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
        const pos = inf > 0 ? rank.findIndex(([b]) => b === 'INFINIX') + 1 : null;
        return { tot, inf, share: tot ? inf / tot : null, pos, rank };
    }
    // Reporte con la data en el modelo de datos de Power Pivot (WOM "Reporte_Equipos_PRE_CIERRE": las hojas solo traen
    // tablas dinámicas; cada venta está en la tabla DEVICES). Se lee el modelo y se arma una hoja plana para parse().
    // Equipos = SMARTPHONE + BUNDLE (celular con obsequio); fuera accesorios, ventas no exitosas y canceladas.
    const MODEL_COLS = ['CONSULTOR_ALMACEN_NOMBRE', 'MODELO_MARCA', 'MARCA', 'MODELO_TIPO', 'PRODUCTO', 'MODELO', 'FECHA_FACTURA', 'FECHA_VENTA', 'TIPO_VENTA', 'ESTADO_ORDEN'];
    async function fromModel(file) {
        if (typeof XLDM === 'undefined' || !/\.xls[xmb]$/i.test(file.name || '')) return null;
        const item = await XLDM.itemDataOf(file); if (!item) return null;
        const T = XLDM.readTable(item, 'DEVICES', MODEL_COLS); if (!T.n) return null;
        const has = c => T.rows.some(r => r[c] != null);
        if (!has('CONSULTOR_ALMACEN_NOMBRE')) return null;
        const fc = has('FECHA_FACTURA') ? 'FECHA_FACTURA' : 'FECHA_VENTA', bc = has('MODELO_MARCA') ? 'MODELO_MARCA' : 'MARCA', pc = has('PRODUCTO') ? 'PRODUCTO' : 'MODELO';
        const rows = [[`TIENDA (CONSULTOR_ALMACEN_NOMBRE)`, `MARCA (${bc})`, `DESCRIPCION (${pc})`, `FECHA VENTA (${fc})`]];
        let fuera = 0; const conTipo = has('MODELO_TIPO');
        T.rows.forEach(r => {
            const tipo = String(r.MODELO_TIPO || '').toUpperCase();
            if ((conTipo && !/SMARTPHONE|BUNDLE|CELULAR|EQUIPO/.test(tipo)) || /NO EXITOSA/i.test(r.TIPO_VENTA || '') || /CANCELAD/i.test(r.ESTADO_ORDEN || '')) { fuera++; return; }
            const f = r[fc]; rows.push([r.CONSULTOR_ALMACEN_NOMBRE || '', r[bc] || '', r[pc] || r.MODELO || '', f]);
        });
        return [{ name: `Modelo de datos · DEVICES (${T.n} ventas, ${fuera} accesorios/no exitosas fuera)`, rows, model: true }];
    }
    return { parse, match, save, removeWeek, load, ensure, forStore, accOf, webOf, shareOf, docsFor, weeksOf, weekRange, brandOf, refName, weekDates, monthWeeks, forWeek, wkKey, fromModel };
})();

// Lo que más vende cada marca en una tienda (data real): para comparativos, role play y focos de ataque
function versusFor(st, month) {
    if (!st || typeof RealData === 'undefined') return null;
    const R = RealData.forStore(st, month); if (!R) return null;
    const refs = Object.entries(R.refs || {}).map(([k, q]) => { const [marca, ref] = k.split('|'); return { marca, ref, q }; }).sort((a, b) => b.q - a.q);
    const S = RealData.shareOf(R.marcas);
    return { comp: refs.filter(r => r.marca !== 'INFINIX'), inf: refs.filter(r => r.marca === 'INFINIX'), lider: S.rank[0] ? S.rank[0][0] : '', S, desde: R.desde, hasta: R.hasta };
}

// Compara la data real con lo que reportaron los asesores en los cierres del mismo periodo
async function realVsReporte(stores, month, wk) {
    await RealData.load(month);
    const keys = [...new Set(stores.map(s => `${s.id}_${month}`))];
    let cl = [];
    for (let i = 0; i < keys.length; i += 10) cl = cl.concat(await Data.list(COL.closures, [['storeMonth', 'in', keys.slice(i, i + 10)]]).catch(() => []));
    return stores.map(st => {
        const R = RealData.forStore(st, month, wk);
        const mine = cl.filter(c => c.storeId === st.id && (!R || ((!R.desde || c.fecha >= R.desde) && (!R.hasta || c.fecha <= R.hasta))));
        const rep = {}; mine.forEach(c => { rep.INFINIX = (rep.INFINIX || 0) + closureInfinix(c); Object.entries(c.competencia || {}).forEach(([b, v]) => { rep[b] = (rep[b] || 0) + int(v); }); });
        const real = R ? RealData.shareOf(R.marcas) : null, rp = mine.length ? RealData.shareOf(rep) : null;
        let alerta = '';
        if (real && !rp) alerta = 'Sin reporte de cierres en el periodo';
        else if (real && rp) {
            const dInf = rp.inf - real.inf, dShare = real.share != null && rp.share != null ? (rp.share - real.share) * 100 : 0, dTot = rp.tot - real.tot;
            if (Math.abs(dInf) >= 3 && Math.abs(dInf) / Math.max(1, real.inf) >= .15) alerta = `Infinix reportado ${rp.inf} vs. real ${real.inf} (${dInf > 0 ? '+' : ''}${dInf})`;
            else if (Math.abs(dShare) >= 10) alerta = `Share reportado ${Math.round(rp.share * 100)}% vs. real ${Math.round(real.share * 100)}%`;
            else if (Math.abs(dTot) >= 10 && Math.abs(dTot) / Math.max(1, real.tot) >= .3) alerta = `Venta de la tienda reportada ${rp.tot} vs. real ${real.tot}`;
        }
        return { st, R, real, rep: rp, cierres: mine.length, alerta, fuente: real ? 'real' : rp ? 'cierres' : '' };
    });
}

// ---------- Sección en Cargar datos (coordinador, gerente, admin) ----------
// Una fila por semana del mes (W45, W46, W47, W48…) con su propio botón: cada semana se carga, se reemplaza o se quita sola.
let RU_MONTH = '';
const ruMonths = () => [0, -1].map(k => { const d = parseD(todayStr()); d.setDate(1); d.setMonth(d.getMonth() + k); return dstr(d).slice(0, 7); });
function realUploadHTML() {
    const month = RU_MONTH && RU_MONTH <= todayStr().slice(0, 7) ? RU_MONTH : todayStr().slice(0, 7), docs = RealData.docsFor(month), hoy = todayStr();
    const docOf = k => docs.find(x => x.chain === k) || (k === 'corbeta' ? docs.find(x => x.chain === 'alkosto' || x.chain === 'ktronix') : null);
    const fm = f => `${int(f.slice(8))} ${MESES[+f.slice(5, 7) - 1].slice(0, 3)}`;
    return `<section class="card up-card" id="up-real">
        <div class="up-h"><span class="up-ico">🏬</span><div><h3 class="h3">Data real por cadena · sell-out</h3><p class="mute">Cada semana tiene su botón: <b>W45, W46, W47, W48…</b> Se carga, se reemplaza o se quita sola, sin tocar las demás, y con eso salen el mes completo y el crecimiento semana a semana. Lo que vendió cada marca (y cada referencia) en cada tienda según la cadena: share real, puesto de Infinix, lo que más vende la competencia y alertas cuando el cierre del asesor no coincide. <b>Alkosto y Ktronix van en un solo archivo (Corbeta)</b>, con el código de tienda (UN) o el nombre. Solo la ven los líderes.</p></div></div>
        <div class="row wrap" style="gap:8px;align-items:center"><label class="lbl" style="margin:0">Mes</label><input type="month" class="input" id="ru-m" style="max-width:200px" value="${month}" max="${todayStr().slice(0, 7)}"><small class="mute">Elige cualquier mes (también del año pasado) y carga sus semanas.</small></div>
        <div class="up-real-grid">${REAL_CHAINS.map(([k, l]) => {
            const d = docOf(k), wks = [...new Set(RealData.monthWeeks(month).concat(Object.keys((d && d.weeks) || {}).filter(x => x !== 'MES')))].sort();
            const nOk = wks.filter(w => d && d.weeks && d.weeks[w]).length;
            return `<div class="up-real ${d ? 'on' : ''}"><div class="row between"><span>${realChainLogo(k, l, 'sm')}</span>${d ? `<i class="pill ok">✓ ${nOk} sem · ${Object.keys(d.stores || {}).length} PDV</i>` : '<i class="pill">Sin cargar</i>'}</div>
            <div class="rw-list">${wks.map(w => {
                const W = d && d.weeks && d.weeks[w], R = RealData.weekDates(month, w), fut = R.desde > hoy;
                return `<div class="rw-row ${W ? 'on' : ''}"><b>${w}</b><small>${fm(R.desde)} – ${fm(R.hasta)}</small>
                    <span class="rw-st">${W ? `✓ ${sum(Object.values(W.stores || {}).map(x => sum(Object.values(x))))} uds · ${esc((W.by || '').split(' ')[0])}` : fut ? '<em>aún no</em>' : '<em class="r">falta</em>'}</span>
                    ${fut ? '' : `<label class="btn ${W ? 'btn-ghost' : 'btn-dark'} xs" title="${W ? 'Reemplazar ' + w : 'Cargar ' + w}">${W ? '🔄' : '📂 Cargar'}<input type="file" data-real="${k}" data-rw="${w}" accept=".xlsx,.xlsm,.xls,.csv" hidden></label>`}
                    ${W ? `<button type="button" class="rl-wx" data-rwx="${k}|${w}" title="Quitar ${w}">✕</button>` : ''}</div>`;
            }).join('')}</div>
            ${d && d.weeks && d.weeks.MES ? `<small class="hint">Hay una carga sin fechas (${esc(d.weeks.MES.file || '')}) que cuenta en el mes.</small>` : ''}
            <label class="btn btn-ghost xs" title="Un archivo con varias semanas: cada fila cae en su semana por la fecha">📂 Archivo con varias semanas<input type="file" data-real="${k}" accept=".xlsx,.xlsm,.xls,.csv" hidden></label></div>`;
        }).join('')}</div>
        <div id="up-real-out"></div></section>`;
}
function bindRealUpload(root, after) {
    const sec = $('#up-real', root); if (!sec) return;
    const month = () => ($('#ru-m', sec) || {}).value || todayStr().slice(0, 7);
    const sel = $('#ru-m', sec);
    if (sel) sel.onchange = async () => { if (!sel.value) return; RU_MONTH = sel.value; await RealData.ensure(RU_MONTH); sec.outerHTML = realUploadHTML(); bindRealUpload(root, after); };
    $$('[data-real]', sec).forEach(inp => inp.onchange = e => { const f = e.target.files[0]; e.target.value = ''; onRealFile(inp.dataset.real, f, after, inp.dataset.rw ? { ym: month(), w: inp.dataset.rw } : null); });
    $$('[data-rwx]', sec).forEach(b => b.onclick = async () => {
        const [k, w] = b.dataset.rwx.split('|'); if (!await confirmBox(`¿Quitar la semana ${w} de la data real? Las demás semanas se conservan.`, 'Quitar')) return;
        const docs = RealData.docsFor(month()), d = docs.find(x => x.chain === k) || (k === 'corbeta' ? docs.find(x => x.chain === 'alkosto' || x.chain === 'ktronix') : null);
        await RealData.removeWeek(d ? d.chain : k, month(), w); toast(`${w} quitada`, 'ok'); if (after) after();
    });
}
async function onRealFile(chain, file, after, slot) {
    const out = $('#up-real-out'); if (!out || !file) return;
    out.innerHTML = `<p class="hint" id="rl-prog">⏳ Leyendo ${esc(file.name)} (${(file.size / 1048576).toFixed(1)} MB)…</p>`;
    out.scrollIntoView({ behavior: 'smooth', block: 'center' });
    const prog = pc => { const p = $('#rl-prog'); if (p) p.textContent = `⏳ Leyendo ${file.name}… ${pc}%`; };
    try {
        let sheets;
        if (/\.(csv|txt)$/i.test(file.name)) { const P0 = await ZoneData.readFile(file); sheets = [{ name: 'csv', rows: [P0.headers].concat(P0.rows) }]; }
        else sheets = (await RealData.fromModel(file).catch(e => { console.warn('modelo de datos', e); return null; })) || await XL.sheets(file, prog);
        const P0 = RealData.parse(sheets, chain);
        const month = slot ? slot.ym : todayStr().slice(0, 7);
        const P = RealData.match(slot ? RealData.forWeek(P0, slot.ym, slot.w) : P0);
        const lbl = esc((REAL_CHAINS.find(c => c[0] === chain) || [])[1]);
        const wkTxt = k => { const [ym, w] = k.split('|'), R = RealData.weekDates(ym, w); return `<b>${esc(w)}</b> (${int(R.desde.slice(8))} ${MESES[+R.desde.slice(5, 7) - 1].slice(0, 3)} al ${int(R.hasta.slice(8))} ${MESES[+R.hasta.slice(5, 7) - 1].slice(0, 3)})`; };
        const allWks = [...new Set(P0.rows.map(r => r.fecha).filter(Boolean).map(RealData.wkKey))].sort();
        onRealParsed(out, chain, P, file, after, slot, month, P0, allWks, lbl);
    } catch (e) { console.error(e); out.innerHTML = `<p class="err">${esc(e.message || e)}</p>`; }
}
function onRealParsed(out, chain, P, file, after, slot, month, P0, allWks) {
    if (!P.stores) P = RealData.match(P);
    const tot = sum(P.rows.filter(r => !r.web).map(r => r.q)), unm = Object.entries(P.unmatched || {});
    const inf = sum(Object.values(P.stores).map(s => int(s.INFINIX))), all = sum(Object.values(P.stores).map(s => sum(Object.values(s))));
    const porCadena = chain === 'corbeta' ? ['alkosto', 'ktronix'].map(k => `${CHAINS[k].name} ${Object.keys(P.stores).filter(id => normLogoKey((storeById(id) || {}).logoKey) === k).length}`).join(' · ') : '';
    const wks = Object.entries(P.weeks || {}).filter(([k]) => k !== 'MES').sort();
    const mine = Object.keys(P.stores).map(storeById).filter(st => st && inScope(st.zona));
    const mineA = RealData.shareOf(mine.reduce((m, st) => { Object.entries(P.stores[st.id]).forEach(([b, v]) => { m[b] = (m[b] || 0) + v; }); return m; }, {}));
    const otras = slot && P.slot ? P.slot.otras : [];
    const wkLbl = ([k, w]) => `<b>${esc(k.slice(8))}</b> (${int(w.desde.slice(8))} al ${int(w.hasta.slice(8))} ${MESES[+w.hasta.slice(5, 7) - 1]})`;
    out.innerHTML = `<div class="up-sum"><b>${esc((REAL_CHAINS.find(c => c[0] === chain) || [])[1])}</b>${slot ? ` · <b class="rl-slot">${esc(slot.w)}</b>` : ''} · ${P.rows.filter(x => !x.web).length} filas de celulares (${esc(P.formato)}) · ${tot} uds
        <div class="rl-cols"><span>🏬 Tienda: <b>${esc(P.cols.tienda || '—')}</b></span><span>🏷️ Marca: <b>${esc(P.cols.marca || 'por nombre del modelo')}</b></span><span>📱 Modelo: <b>${esc(P.cols.modelo || '—')}</b></span><span>🔢 Unidades: <b>${esc(P.cols.unidades || '1 por fila')}</b></span><span>📅 Día: <b>${esc(P.cols.fecha || '—')}</b></span></div>
        <p>✅ <b>${Object.keys(P.stores).length}</b> tiendas de la app cruzadas${porCadena ? ` (${esc(porCadena)})` : ''}${P.conRef ? ' · con referencias por modelo' : ''} · ${all} uds · share Infinix <b>${all ? Math.round(inf / all * 100) : 0}%</b>${mine.length && mine.length < Object.keys(P.stores).length ? ` · tu alcance: ${mine.length} tiendas, share <b>${mineA.share == null ? '—' : Math.round(mineA.share * 100) + '%'}</b>` : ''}</p>
        ${P.cenco ? `<p class="hint">♻️ ${P.reac ? `Incluye <b>${P.reac}</b> celulares reacondicionados (se ven como "(REAC.)").` : 'Sin celulares reacondicionados.'} Marca por la descripción del producto (el proveedor es el distribuidor).</p>
        ${P.accUds || P.accFuera ? `<p>📦 <b>Accesorios y tablets</b>: ${P.accUds} uds en tus tiendas${P.accFuera ? ` (${P.accFuera} más en tiendas que no están en la app)` : ''}. Se guardan <b>aparte</b>, no entran al share de celulares.</p>` : ''}
        ${P.webUds || P.webAcc ? `<p>🌐 <b>E-commerce (.com)</b>: ${P.webUds} celulares y ${P.webAcc} accesorios despachados por la página. No pertenecen a ninguna tienda: se guardan <b>aparte</b> y no entran al share por tienda.</p>` : ''}
        ${slot && P.fileWk && P.fileWk !== `${slot.ym}|${slot.w}` ? `<p class="err">⚠️ El archivo dice <b>${esc(P.fileWk.slice(8))}</b> pero lo estás cargando en <b>${esc(slot.w)}</b>. Si es la semana equivocada, cierra esto y usa el botón de ${esc(P.fileWk.slice(8))}.</p>` : ''}` : ''}
        ${wks.length ? `<p>📅 ${slot ? 'Se guarda en' : 'Semanas en el archivo'}: ${wks.map(wkLbl).join(', ')}.${slot && P.slot && !P.slot.dated ? ' El archivo no trae fechas: todo cuenta en esta semana.' : ' Cada semana se guarda aparte: cargar otra no borra esta.'}</p>` : ''}
        ${slot && P.slot && P.slot.dated && (P.slot.fileWks.length !== 1 || P.slot.fileWks[0] !== `${slot.ym}|${slot.w}`) ? `<p class="hint">ℹ️ El archivo trae ventas del ${int(P.slot.fdesde.slice(8))} ${MESES[+P.slot.fdesde.slice(5, 7) - 1].slice(0, 3)} al ${int(P.slot.fhasta.slice(8))} ${MESES[+P.slot.fhasta.slice(5, 7) - 1].slice(0, 3)} (${P.slot.fileWks.map(k => esc(k.slice(8))).join(', ')}); como lo cargaste en <b>${esc(slot.w)}</b>, todo queda en ${esc(slot.w)}.${P.slot.fileWks.length > 1 ? ' Si prefieres repartirlo por fecha, usa “Guardar por fechas”.' : ''}</p>` : ''}
        ${otras.length ? `<p class="hint">El archivo también trae ${otras.map(k => esc(k.slice(8))).join(', ')}: aquí solo se guarda ${esc(slot.w)}. Para guardarlas todas usa el botón de abajo.</p>` : ''}
        ${Object.keys(P.tx || {}).length ? `<p class="hint">Se suman todos los tipos de venta: ${Object.entries(P.tx).sort((a, b) => b[1] - a[1]).map(([t, q]) => `${esc(t)} ${q}`).join(' · ')}${P.devol ? ` · ${P.devol} devoluciones y anulaciones restadas` : ''}.</p>` : ''}
        ${unm.length ? `<p class="hint">${unm.length} tiendas de la cadena no están en la app y se ignoran (${sum(unm.map(x => x[1]))} uds): ${unm.slice(0, 8).map(([t]) => esc(t)).join(', ')}${unm.length > 8 ? '…' : ''}</p>` : ''}</div>
        <div class="row wrap end" style="gap:8px">${wks.length ? '' : `<label class="lbl" style="margin:0">Periodo</label><input type="date" class="input" id="rl-d" value="${P.desde || month + '-01'}"><span>a</span><input type="date" class="input" id="rl-h" value="${P.hasta || todayStr()}">`}
        ${slot && P0 && allWks && allWks.length > 1 ? `<button class="btn btn-ghost" id="rl-all">📅 Guardar por fechas (${allWks.map(k => esc(k.slice(8))).join(', ')})</button>` : ''}
        <button class="btn btn-primary" id="rl-ok">✅ Guardar${slot ? ' ' + esc(slot.w) : ' data real'}</button></div>`;
    const go = async (btn, PP) => {
        if (!canWrite()) return; busy(btn, true);
        try { await RealData.save(PP, month, ($('#rl-d') || {}).value, ($('#rl-h') || {}).value, file.name); toast('Data real guardada: ya la ven todos los líderes', 'ok'); if (after) after(); }
        catch (err) { toast(err.message || 'No se pudo guardar', 'error'); out.insertAdjacentHTML('beforeend', `<p class="err">No se guardó: ${esc(err.message || err)}. Revisa la conexión e inténtalo otra vez.</p>`); }
        finally { if (btn.isConnected) busy(btn, false); }
    };
    $('#rl-ok').onclick = e => go(e.currentTarget, P);
    if ($('#rl-all')) $('#rl-all').onclick = e => go(e.currentTarget, RealData.match(P0));
}

// ---------- Explorador de share real y de Infinix vs. competencia (Análisis de zona) ----------
// Filtros en cascada (regional → zona → cadena → tienda) y nivel de agrupación (tienda, cadena, zona, regional).
const RS = { regional: '', zona: '', cadena: '', tienda: '', nivel: 'tienda', cache: null, src: 'real', wk: '', rwk: '' };
const rsPc = v => v == null ? '—' : Math.round(v * 100) + '%';
function rsScope(L) {
    return L.filter(x => (!RS.regional || zoneRegional(x.st.zona) === RS.regional) && (!RS.zona || x.st.zona === RS.zona) && (!RS.cadena || chainGroup(x.st).key === RS.cadena) && (!RS.tienda || x.st.id === RS.tienda));
}
const rsLabel = (base) => [RS.tienda ? (storeById(RS.tienda) || {}).tienda : '', RS.cadena && !RS.tienda ? chainGroupLabel(RS.cadena) : '', RS.zona ? 'Zona ' + RS.zona : '', RS.regional && !RS.zona ? 'Regional ' + RS.regional : ''].filter(Boolean).join(' · ') || base;
function rsFiltersHTML(L) {
    const regs = [...new Set(L.map(x => zoneRegional(x.st.zona)).filter(Boolean))].sort();
    const zs = [...new Set(L.filter(x => !RS.regional || zoneRegional(x.st.zona) === RS.regional).map(x => x.st.zona))].sort();
    const L2 = L.filter(x => (!RS.regional || zoneRegional(x.st.zona) === RS.regional) && (!RS.zona || x.st.zona === RS.zona));
    const cads = [...new Map(L2.map(x => [chainGroup(x.st).key, chainGroup(x.st).label])).entries()].sort((a, b) => a[1].localeCompare(b[1]));
    const tds = L2.filter(x => !RS.cadena || chainGroup(x.st).key === RS.cadena).map(x => x.st).sort((a, b) => a.tienda.localeCompare(b.tienda));
    const sel = (id, all, opts, v) => `<select class="input" data-rs="${id}"><option value="">${all}</option>${opts.map(([k, l]) => `<option value="${esc(k)}" ${k === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
    return `<div class="rs-filters">${regs.length > 1 ? sel('regional', 'Todas las regionales', regs.map(r => [r, r]), RS.regional) : ''}${zs.length > 1 ? sel('zona', 'Todas las zonas', zs.map(z => [z, z]), RS.zona) : ''}${sel('cadena', 'Todas las cadenas', cads, RS.cadena)}${sel('tienda', 'Todas las tiendas', tds.map(s => [s.id, s.tienda]), RS.tienda)}</div>`;
}
function rsBind(box, again) {
    $$('[data-rs]', box).forEach(s => s.onchange = () => {
        const k = s.dataset.rs; RS[k] = s.value;
        if (k === 'regional') { RS.zona = ''; RS.cadena = ''; RS.tienda = ''; } if (k === 'zona') { RS.cadena = ''; RS.tienda = ''; } if (k === 'cadena') RS.tienda = '';
        again();
    });
    $$('[data-rsn]', box).forEach(b => b.onclick = () => { RS.nivel = b.dataset.rsn; again(); });
}
// Suma marcas de un grupo de tiendas (data real o, si no hay, cierres)
// RS.src: 'real' = solo data real de las cadenas (Share real) · 'cierres' = solo lo que reportan los asesores (Infinix vs. competencia)
function rsAgg(L) {
    const m = {}; let real = 0;
    L.forEach(x => { const S = RS.src === 'cierres' ? x.rep : RS.src === 'real' ? x.real : (x.real || x.rep); if (!S) return; real++; S.rank.forEach(([b, v]) => { m[b] = (m[b] || 0) + v; }); });
    return { ...RealData.shareOf(m), marcas: m, real, n: L.length };
}
function rsGroups(L, nivel) {
    const keyOf = x => nivel === 'tienda' ? x.st.id : nivel === 'cadena' ? chainGroup(x.st).key : nivel === 'zona' ? x.st.zona : (zoneRegional(x.st.zona) || 'SIN REGIONAL');
    const nameOf = x => nivel === 'tienda' ? x.st.tienda : nivel === 'cadena' ? chainGroup(x.st).label : nivel === 'zona' ? x.st.zona : (zoneRegional(x.st.zona) || 'Sin regional');
    const G = {}; L.forEach(x => { const k = keyOf(x); (G[k] = G[k] || { k, nombre: nameOf(x), st: x.st, L: [] }).L.push(x); });
    return Object.values(G).map(g => ({ ...g, A: rsAgg(g.L) })).filter(g => g.A.tot).sort((a, b) => (b.A.share || 0) - (a.A.share || 0));
}
const BRAND_COL = { INFINIX: '#00C853', SAMSUNG: '#1428A0', XIAOMI: '#FF6900', MOTOROLA: '#5C6BC0', OPPO: '#1BA784', HONOR: '#0EA5E9', REALME: '#EAB308', TECNO: '#2563EB', VIVO: '#4F46E5', ZTE: '#64748B', APPLE: '#111827', OTROS: '#94A3B8' };
const brandBars = (rank, tot, n = 8) => `<div class="rs-bars">${rank.slice(0, n).map(([b, v], i) => `<div class="${b === 'INFINIX' ? 'inf' : ''}"><em>#${i + 1}</em><span>${esc(b)}</span><div class="rs-tr"><i style="width:${rank[0] ? v / rank[0][1] * 100 : 0}%;background:${BRAND_COL[b] || '#94A3B8'}"></i></div><b>${tot ? Math.round(v / tot * 100) : 0}%</b><small>${v} uds</small></div>`).join('')}</div>`;

async function paintRealShare(box, stores, label) {
    if (!box) return;
    box.innerHTML = '<p class="hint">Leyendo la data real de las cadenas…</p>';
    const shiftM = (m, k) => { const d = parseD(m + '-01'); d.setMonth(d.getMonth() + k); return dstr(d).slice(0, 7); };
    let month = RS.month || todayStr().slice(0, 7);
    await RealData.load(month);
    // Inicio de mes sin data real todavía: se muestra el mes anterior
    if (!RS.month && !RealData.docsFor(month).length && int(todayStr().slice(8)) <= 10) { const pm = shiftM(month, -1); await RealData.load(pm); if (RealData.docsFor(pm).length) month = pm; }
    // Para el semana a semana: los dos meses anteriores y los mismos meses del año pasado
    const evoMonths = [shiftM(month, -2), shiftM(month, -1), month];
    await Promise.all(evoMonths.concat(evoMonths.map(m => shiftM(m, -12))).filter(m => m !== month).map(m => RealData.ensure(m)));
    const weeks = RealData.weeksOf(month); if (RS.rwk && !weeks.includes(RS.rwk)) RS.rwk = '';
    const L = await realVsReporte(stores, month, RS.rwk);
    if (!box.isConnected) return;
    if (!RS.cache || RS.cache.label !== label) Object.assign(RS, { regional: '', zona: '', cadena: '', tienda: '' });
    RS.cache = { L, label, month };
    const wTxt = w => { const r = RealData.weekRange(month, w); return `${w} · ${r ? int(r.desde.slice(8)) + '–' + int(r.hasta.slice(8)) : ''}`; };
    const perTxt = RS.rwk ? wTxt(RS.rwk) + ' ' + mesLargo(month).split(' ')[0].toLowerCase() : 'Mes de ' + mesLargo(month);
    const mSel = `<label class="vs-month"><span class="lbl">Mes</span><input type="month" class="input" data-rsm value="${month}" max="${todayStr().slice(0, 7)}"></label>`;
    const wkSel0 = weeks.length ? `<div class="vs-wk"><span class="lbl">Periodo</span><div class="seg sm">${[['', 'Mes completo']].concat(weeks.map(w => [w, wTxt(w)])).map(([k, l]) => `<button class="seg-btn ${(RS.rwk || '') === k ? 'active' : ''}" data-rswr="${k}">${esc(l)}</button>`).join('')}</div></div>` : '';
    const wkSel = mSel + wkSel0;
    const bindWk = () => { $$('[data-rswr]', box).forEach(b => b.onclick = () => { RS.rwk = b.dataset.rswr; paintRealShare(box, stores, label); }); $$('[data-rsm]', box).forEach(i => i.onchange = () => { if (!i.value) return; RS.month = i.value === todayStr().slice(0, 7) ? '' : i.value; RS.rwk = ''; paintRealShare(box, stores, label); }); };
    const paint = () => {
        RS.src = 'real';
        const Ls = rsScope(L), A = rsAgg(Ls), alertas = Ls.filter(x => x.alerta && x.real), G = rsGroups(Ls, RS.nivel), lider = A.rank[0], lbl = rsLabel(label);
        const V = refsOf(Ls), infRank = V.all.findIndex(r => r.marca === 'INFINIX'), atk = ataques(V, RS.tienda ? storeById(RS.tienda) : null);
        const porCadena = rsGroups(Ls, 'cadena').map(g => ({ g, V: refsOf(g.L) })).filter(x => x.V.all.length);
        // Semana a semana del alcance filtrado (crecimiento de Infinix y del share)
        const aggW = (m, w) => rsAgg(rsScope(stores.map(st => { const Rw = RealData.forStore(st, m, w); return { st, real: Rw ? RealData.shareOf(Rw.marcas) : null }; })));
        const evo = evoMonths.flatMap(m => RealData.weeksOf(m).map(w => ({ m, w, A: aggW(m, w) }))).filter(e => e.A.tot);
        evo.forEach((e, i) => { const p = evo[i - 1]; e.dShare = p && e.A.share != null && p.A.share != null ? Math.round((e.A.share - p.A.share) * 1000) / 10 : null; e.dInf = p && p.A.inf ? (e.A.inf - p.A.inf) / p.A.inf : null; const L = aggW(shiftM(e.m, -12), e.w); e.ly = L.tot ? L : null; e.dLy = e.ly && e.ly.inf ? (e.A.inf - e.ly.inf) / e.ly.inf : null; });
        const evSel = RS.rwk ? evo.find(e => e.w === RS.rwk && e.m === month) : null;
        const AC = accAgg(Ls.map(x => x.st), month, RS.rwk), WB = !RS.tienda && (!RS.cadena || RS.cadena === 'cencosud') ? RealData.webOf(month, RS.rwk) : null;
        if (!A.tot) { box.innerHTML = rsFiltersHTML(L) + wkSel + `<div class="card empty" style="margin-top:10px">${RealData.docsFor(month).length ? 'No hay data real para este filtro.' : 'Aún no hay data real este mes. La carga el coordinador en <b>Cargar datos › Data real por cadena</b>.'} Lo que reportan los asesores en sus cierres está en <b>⚔️ Infinix vs competencia</b>.</div>`; rsBind(box, paint); bindWk(); return; }
        box.innerHTML = `
        ${rsFiltersHTML(L)}${wkSel}
        <div class="seg sm" style="margin:8px 0">${[['tienda', 'Por tienda'], ['cadena', 'Por cadena'], ['zona', 'Por zona'], ['regional', 'Por regional']].map(([k, l]) => `<button class="seg-btn ${RS.nivel === k ? 'active' : ''}" data-rsn="${k}">${l}</button>`).join('')}</div>
        <p class="hint" style="margin:0 0 6px">📅 ${esc(perTxt)}</p>
        <div class="zg-kpis">
            <div class="hl"><span>Share real Infinix · ${esc(lbl)}</span><b>${rsPc(A.share)}</b><em>${A.inf} de ${A.tot} uds${evSel && evSel.dShare != null ? ` · <b class="${evSel.dShare >= 0 ? 'g' : 'r'}">${evSel.dShare >= 0 ? '▲' : '▼'} ${Math.abs(evSel.dShare)} pts</b> vs sem. ant.` : ''}</em></div>
            <div><span>Puesto de Infinix</span><b>${A.pos ? '#' + A.pos : '—'}</b><em>de ${A.rank.length} marcas</em></div>
            <div><span>Marca #1</span><b style="font-size:20px">${lider ? esc(lider[0]) : '—'}</b><em>${lider ? `${lider[1]} uds · ${rsPc(lider[1] / A.tot)}` : ''}</em></div>
            <div><span>Ref. #1 del mercado</span><b style="font-size:17px">${V.all[0] ? esc(V.all[0].ref) : '—'}</b><em>${V.all[0] ? `${esc(V.all[0].marca)} · ${V.all[0].q} uds` : 'el archivo no trae modelo'}</em></div>
            <div><span>Mejor Infinix</span><b style="font-size:17px">${infRank >= 0 ? esc(V.all[infRank].ref) : '—'}</b><em>${infRank >= 0 ? `puesto #${infRank + 1} · ${V.all[infRank].q} uds` : ''}</em></div>
            <div><span>PDV con data real</span><b>${A.real}<small>/${Ls.length}</small></b><em>${RealData.docsFor(month).length} cadena(s) cargada(s)</em></div>
        </div>
        <details class="card acc" open><summary><span>🏁 Ranking de marcas · ${esc(lbl)}</span></summary>${brandBars(A.rank, A.tot, 11)}</details>
        ${evo.length ? `<details class="card acc" open><summary><span>📈 Semana a semana · crecimiento</span></summary>
            <div class="tbl-scroll"><table class="tbl compact"><thead><tr><th class="l">Semana</th><th>Infinix</th><th>Crec. Infinix</th><th>Total</th><th>Share</th><th>Var. share</th><th>Puesto</th><th>Marca #1</th><th>Año ant.</th></tr></thead><tbody>
            ${evo.map(e => `<tr class="${RS.rwk === e.w && e.m === month ? 'cur' : ''}"><td class="l"><b>${e.w}</b> <small class="mute">${(r => r ? int(r.desde.slice(8)) + '–' + int(r.hasta.slice(8)) + ' ' + MESES[+r.hasta.slice(5, 7) - 1].slice(0, 3) : '')(RealData.weekRange(e.m, e.w))}</small></td><td><b>${e.A.inf}</b></td><td class="${e.dInf == null ? '' : e.dInf >= 0 ? 'g' : 'r'}">${e.dInf == null ? '—' : (e.dInf >= 0 ? '▲ ' : '▼ ') + Math.abs(Math.round(e.dInf * 100)) + '%'}</td><td>${e.A.tot}</td><td><b>${rsPc(e.A.share)}</b></td><td class="${e.dShare == null ? '' : e.dShare >= 0 ? 'g' : 'r'}">${e.dShare == null ? '—' : (e.dShare >= 0 ? '▲ ' : '▼ ') + Math.abs(e.dShare) + ' pts'}</td><td>${e.A.pos ? '#' + e.A.pos : '—'}</td><td>${e.A.rank[0] ? esc(e.A.rank[0][0]) : '—'}</td><td>${e.ly ? `${e.ly.inf} uds · ${rsPc(e.ly.share)}${e.dLy != null ? ` <b class="${e.dLy >= 0 ? 'g' : 'r'}">${e.dLy >= 0 ? '▲' : '▼'} ${Math.abs(Math.round(e.dLy * 100))}%</b>` : ''}` : '<span class="mute">—</span>'}</td></tr>`).join('')}</tbody></table></div>
            <p class="hint">Las semanas de los dos meses anteriores también salen. Crecimiento = unidades Infinix contra la semana anterior; Var. share = puntos ganados o perdidos; Año ant. = la misma semana del año pasado (si se cargó su data real).</p></details>` : ''}
        <details class="card acc" open><summary><span>📊 Share real ${RS.nivel === 'tienda' ? 'por tienda' : RS.nivel === 'cadena' ? 'por cadena' : RS.nivel === 'zona' ? 'por zona' : 'por regional'} (${G.length})</span></summary>
            <div class="tbl-scroll"><table class="tbl compact"><thead><tr><th>${RS.nivel === 'tienda' ? 'PDV' : RS.nivel === 'cadena' ? 'Cadena' : RS.nivel === 'zona' ? 'Zona' : 'Regional'}</th>${RS.nivel !== 'tienda' ? '<th>PDV</th>' : ''}<th>Infinix</th><th>Total</th><th>Share</th><th>Puesto</th><th>Marca #1</th><th>Ref. #1</th><th>Top marcas</th></tr></thead><tbody>
            ${G.map(g => { const v = refsOf(g.L).all[0]; return `<tr><td class="l">${RS.nivel === 'tienda' ? storeLogo(g.st, 'xs') + ' ' : RS.nivel === 'cadena' ? chainGroupLogo(chainGroup(g.st).key, 'xs') + ' ' : ''}<b>${esc(g.nombre)}</b></td>${RS.nivel !== 'tienda' ? `<td>${g.A.real}</td>` : ''}<td><b>${g.A.inf}</b></td><td>${g.A.tot}</td><td><b>${rsPc(g.A.share)}</b></td><td>${g.A.pos ? '#' + g.A.pos : '—'}</td><td>${g.A.rank[0] ? esc(g.A.rank[0][0]) : '—'}</td><td class="l"><small>${v ? `${esc(v.ref)} (${esc(v.marca)}) ${v.q}` : '—'}</small></td><td class="l"><small>${g.A.rank.slice(0, 4).map(([b, q]) => `${esc(b)} ${rsPc(q / g.A.tot)}`).join(' · ')}</small></td></tr>`; }).join('')}</tbody></table></div>
            <div class="actions" id="rs-act" style="margin-top:10px"><button class="btn btn-ghost" data-act="preview">👁️ Vista previa</button><button class="btn btn-wa" data-act="share">📲 WhatsApp</button><button class="btn btn-primary" data-act="save">⬇️ Descargar</button></div></details>
        ${V.all.length ? `
        <details class="card acc" open><summary><span>🏆 Referencias más vendidas · ${esc(lbl)}</span></summary>
            <div class="tbl-scroll"><table class="tbl compact"><thead><tr><th>#</th><th>Referencia</th><th>Marca</th><th>Uds</th><th>% del total</th><th>PDV</th></tr></thead><tbody>
            ${V.all.slice(0, 20).map((r, i) => `<tr class="${r.marca === 'INFINIX' ? 'vs-inf' : ''}"><td>${i + 1}</td><td class="l"><b>${esc(r.ref)}</b></td><td>${esc(r.marca)}</td><td><b>${r.q}</b></td><td>${rsPc(r.q / V.tot)}</td><td>${r.pdv}</td></tr>`).join('')}</tbody></table></div></details>
        <details class="card acc"><summary><span>🏷️ Lo más vendido de cada cadena (${porCadena.length})</span></summary>
            <div class="vs-brands">${porCadena.map(({ g, V: W }) => { const i1 = W.all.find(r => r.marca === 'INFINIX'); return `<div><b>${chainGroupLogo(chainGroup(g.st).key, 'xs')} ${esc(g.nombre)} <small>${W.tot} uds</small></b>${W.all.slice(0, 5).map((r, i) => `<span class="${r.marca === 'INFINIX' ? 'inf' : ''}">${i + 1}. ${esc(r.ref)} <small>${esc(r.marca)}</small> <em>${r.q}</em></span>`).join('')}${i1 && W.all.indexOf(i1) >= 5 ? `<span class="inf">${W.all.indexOf(i1) + 1}. ${esc(i1.ref)} <small>INFINIX</small> <em>${i1.q}</em></span>` : ''}</div>`; }).join('')}</div></details>
        <details class="card acc"><summary><span>🏬 Lo más vendido en cada tienda (${V.porTienda.length})</span></summary>
            <div class="tbl-scroll"><table class="tbl compact"><thead><tr><th>PDV</th><th>Ref. #1 de la tienda</th><th>Ref. #1 competencia</th><th>Uds</th><th>Ref. #1 Infinix</th><th>Uds</th></tr></thead><tbody>
            ${V.porTienda.sort((a, b) => b.tot - a.tot).map(t => { const top = t.comp.concat(t.inf).sort((a, b) => b.q - a.q)[0]; return `<tr><td class="l">${storeLogo(t.st, 'xs')} <b>${esc(t.st.tienda)}</b></td><td class="l"><small>${top ? `${esc(top.ref)} (${esc(top.marca)}) ${top.q}` : '—'}</small></td><td class="l">${t.comp[0] ? `<b>${esc(t.comp[0].ref)}</b> <small>${esc(t.comp[0].marca)}</small>` : '—'}</td><td>${t.comp[0] ? t.comp[0].q : '—'}</td><td class="l">${t.inf[0] ? `<b>${esc(t.inf[0].ref)}</b>` : '<small class="r">sin venta</small>'}</td><td>${t.inf[0] ? t.inf[0].q : '—'}</td></tr>`; }).join('')}</tbody></table></div></details>
        <details class="card acc"><summary><span>🎯 Focos de ataque para tus visitas</span></summary>
            <ol class="vs-atk">${atk.map(a => `<li><b>${esc(a.ref)}</b> <small>${esc(a.marca)} · ${a.q} uds</small><br>${esc(a.txt)}</li>`).join('')}</ol>
            <p class="hint">Estos focos salen solos en el plan de trabajo de cada tienda.</p></details>` : `<p class="hint">El archivo de data real cargado no trae la columna de modelo o referencia: cuando la traiga, aquí verás las referencias más vendidas por cadena y por tienda.</p>`}
        ${accPanelHTML(AC, lbl)}${webPanelHTML(WB)}
        <details class="card acc" ${alertas.length ? 'open' : ''}><summary><span>⚠️ Inconsistencias: reporte del asesor vs. venta real (${alertas.length})</span></summary>
            ${alertas.length ? `<div class="ds-list">${alertas.map(x => `<div class="ds-row"><span>${storeLogo(x.st, 'xs')} <b>${esc(x.st.tienda)}</b> <small class="mute">${x.cierres} cierres</small></span><em class="rv-dias r">${esc(x.alerta)}</em></div>`).join('')}</div>` : '<p class="mute">✅ Sin inconsistencias para este filtro.</p>'}
            <p class="hint">Alerta: Infinix reportado distinto en 3 uds y 15% o más, share con 10 puntos de diferencia, venta de la tienda muy distinta, o tienda sin cierres en el periodo de la data real.</p></details>
        <p class="hint">Share real = unidades Infinix ÷ unidades de la tienda según el sell-out de cada cadena (lo carga el coordinador). Solo la ven los líderes.</p>`;
        rsBind(box, paint); bindWk();
        ReportActions.bind($('#rs-act', box), {
            title: 'Market share real · Central de Operaciones', noStore: true,
            validate: () => A.tot ? null : 'No hay data para este filtro.',
            filename: () => `Share_real_${slug(lbl)}_${RS.rwk || month}.png`,
            build: stage => buildShareCanvas(stage, { lbl, A, G, nivel: RS.nivel, alertas, month, autor: State.session, V, per: perTxt, evo, AC, WB })
        });
    };
    paint();
}

function buildShareCanvas(stage, d) {
    const nivelTxt = { tienda: 'POR TIENDA', cadena: 'POR CADENA', zona: 'POR ZONA', regional: 'POR REGIONAL' }[d.nivel];
    const docs = RealData.docsFor(d.month), per = d.per || (docs.length ? `${docs.map(x => x.desde).sort()[0]} a ${docs.map(x => x.hasta).sort().pop()}` : '');
    const el = document.createElement('div'); el.className = 'rp sp rs-rep';
    el.innerHTML = `<div class="rp-bar"></div>
    <header class="rp-head"><img class="rp-logo" src="${LOGO_INFINIX}" alt="Infinix">
        <div class="rp-head-mid"><div class="rp-kicker">MARKET SHARE REAL · SELL-OUT DE LAS CADENAS</div><div class="rp-title">${esc(d.lbl.toUpperCase())}</div><div class="rp-sub">${esc(per || mesLargo(d.month))}</div></div>
        <div class="pl-who"><b>${esc((d.autor || {}).nombre || '')}</b><small>${ROLES[(d.autor || {}).rol] ? ROLES[d.autor.rol].label : ''}</small></div></header>
    <div class="sp-band">
        <div class="hero"><span>SHARE INFINIX</span><b>${rsPc(d.A.share)}</b><em>${d.A.inf} de ${d.A.tot} uds vendidas</em></div>
        <div><span>Puesto Infinix</span><b>${d.A.pos ? '#' + d.A.pos : '—'}</b><em>de ${d.A.rank.length} marcas</em></div>
        <div><span>Marca #1</span><b style="font-size:28px">${d.A.rank[0] ? esc(d.A.rank[0][0]) : '—'}</b><em>${d.A.rank[0] ? rsPc(d.A.rank[0][1] / d.A.tot) + ' de share' : ''}</em></div>
        <div><span>Uds Infinix</span><b>${d.A.inf}</b><em>${d.A.real} PDV con data real</em></div>
        <div><span>Grupos</span><b>${d.G.length}</b><em>${nivelTxt.toLowerCase()}</em></div>
        <div class="${d.alertas.length ? 'bad' : 'ok'}"><span>Alertas de reporte</span><b>${d.alertas.length}</b><em>reporte asesor ≠ real</em></div>
    </div>
    <div class="rp-sec">RANKING DE MARCAS</div>${brandBars(d.A.rank, d.A.tot, 11)}
    ${d.evo && d.evo.length > 1 ? `<div class="rp-sec">SEMANA A SEMANA</div><table class="rp-tbl sp-tbl"><thead><tr><th class="l">SEMANA</th><th>INFINIX</th><th>CREC.</th><th>TOTAL</th><th class="c-tot">SHARE</th><th>VAR.</th><th class="l">MARCA #1</th></tr></thead><tbody>${d.evo.map(e => `<tr><td class="l"><b>${e.w}</b></td><td>${e.A.inf}</td><td class="${e.dInf == null ? '' : e.dInf >= 0 ? 'g' : 'r'}">${e.dInf == null ? '—' : (e.dInf >= 0 ? '▲' : '▼') + Math.abs(Math.round(e.dInf * 100)) + '%'}</td><td>${e.A.tot}</td><td class="c-tot"><b>${rsPc(e.A.share)}</b></td><td class="${e.dShare == null ? '' : e.dShare >= 0 ? 'g' : 'r'}">${e.dShare == null ? '—' : (e.dShare >= 0 ? '▲' : '▼') + Math.abs(e.dShare) + ' pts'}</td><td class="l">${e.A.rank[0] ? esc(e.A.rank[0][0]) : '—'}</td></tr>`).join('')}</tbody></table>` : ''}
    <div class="rp-sec">SHARE ${nivelTxt}</div>
    <table class="rp-tbl sp-tbl"><thead><tr><th class="l">#</th><th class="l">${nivelTxt.replace('POR ', '')}</th><th>INFINIX</th><th>TOTAL</th><th class="c-tot">SHARE</th><th>PUESTO</th><th class="l">MARCA #1</th><th class="l">TOP MARCAS</th></tr></thead><tbody>
    ${d.G.map((g, i) => `<tr><td class="l">${i + 1}</td><td class="l"><div class="sp-pdv">${d.nivel === 'tienda' ? storeLogo(g.st, 'xs') : d.nivel === 'cadena' ? chainGroupLogo(chainGroup(g.st).key, 'xs') : ''}<b>${esc(g.nombre)}</b></div></td><td><b>${g.A.inf}</b></td><td>${g.A.tot}</td><td class="c-tot"><b>${rsPc(g.A.share)}</b></td><td>${g.A.pos ? '#' + g.A.pos : '—'}</td><td class="l">${g.A.rank[0] ? esc(g.A.rank[0][0]) : '—'}</td><td class="l small">${g.A.rank.slice(0, 4).map(([b, v]) => `${b === 'INFINIX' ? '<b>INFINIX</b>' : esc(b)} ${v}`).join(' · ')}</td></tr>`).join('')}</tbody></table>
    ${d.V && d.V.all.length ? `<div class="rp-sec">REFERENCIAS MÁS VENDIDAS</div><table class="rp-tbl sp-tbl"><thead><tr><th class="l">#</th><th class="l">REFERENCIA</th><th class="l">MARCA</th><th>UDS</th><th class="c-tot">% TOTAL</th><th>PDV</th></tr></thead><tbody>${d.V.all.slice(0, 12).map((r, i) => `<tr class="${r.marca === 'INFINIX' ? 'vs-inf' : ''}"><td class="l">${i + 1}</td><td class="l"><b>${esc(r.ref)}</b></td><td class="l">${esc(r.marca)}</td><td><b>${r.q}</b></td><td class="c-tot">${rsPc(r.q / d.V.tot)}</td><td>${r.pdv}</td></tr>`).join('')}</tbody></table>` : ''}
    ${d.AC && d.AC.tot ? `<div class="rp-sec">ACCESORIOS Y TABLETS · VENTA REAL (APARTE DE LOS CELULARES)</div>${accTableHTML(d.AC, true, 10)}` : ''}
    ${d.alertas.length ? `<div class="rp-sec">ALERTAS: EL REPORTE DEL ASESOR NO COINCIDE CON LA VENTA REAL</div><table class="rp-tbl sp-tbl"><tbody>${d.alertas.map(x => `<tr><td class="l"><div class="sp-pdv">${storeLogo(x.st, 'xs')}<b>${esc(x.st.tienda)}</b></div></td><td class="l r">${esc(x.alerta)}</td></tr>`).join('')}</tbody></table>` : ''}
    ${d.WB ? `<div class="rp-webnote">${esc(webNote(d.WB))}${d.WB.marcas && d.WB.marcas.INFINIX ? ` Infinix: ${d.WB.marcas.INFINIX} por e-commerce.` : ''}</div>` : ''}
    <footer class="rp-foot"><span>Share real = unidades Infinix ÷ unidades de la tienda según la data de la cadena (sell-out).</span><b>Infinix · Central de Operaciones</b></footer><div class="rp-bar"></div>`;
    stage.appendChild(el); return el;
}

// ---------- Accesorios y tablets (aparte de los celulares) · E-commerce (.com) ----------
// Los accesorios (tablets, audio, protectores…) y lo vendido por e-commerce se guardan y se muestran APARTE:
// no entran al share de celulares, al ranking de marcas ni a las referencias.
function accAgg(stores, month, wk) {
    const cats = {}, marcas = {}, mc = {}, refs = {}, porTienda = [], add = (o, k, q) => { o[k] = (o[k] || 0) + q; };
    stores.forEach(st => {
        const A = RealData.accOf(st, month, wk); if (!A) return; let t = 0, inf = 0;
        Object.entries(A.items).forEach(([k, q]) => { const [m, c] = k.split('|'); add(cats, c, q); add(marcas, m, q); add(mc[m] = mc[m] || {}, c, q); t += q; if (m === 'INFINIX') inf += q; });
        Object.entries(A.refs).forEach(([k, q]) => { const [m, c, r] = k.split('|'); const x = refs[k] = refs[k] || { marca: m, cat: c, ref: r, q: 0, pdv: 0 }; x.q += q; x.pdv++; });
        porTienda.push({ st, tot: t, inf, items: A.items });
    });
    const catList = Object.entries(cats).sort((a, b) => b[1] - a[1]).map(x => x[0]);
    return { tot: sum(Object.values(cats)), cats, catList, marcas, mc, refs: Object.values(refs).sort((a, b) => b.q - a.q), porTienda: porTienda.sort((a, b) => b.tot - a.tot), n: porTienda.length };
}
// Marcas × categorías (Infinix resaltada, como en todos los comparativos)
function accTableHTML(A, rp, n = 12) {
    const cls = rp ? 'rp-tbl sp-tbl' : 'tbl compact', ms = Object.entries(A.marcas).sort((a, b) => b[1] - a[1]).slice(0, n);
    return `<table class="${cls}"><thead><tr><th class="l">MARCA</th>${A.catList.map(c => `<th>${esc(c.toUpperCase())}</th>`).join('')}<th class="c-tot">TOTAL</th></tr></thead><tbody>
        ${ms.map(([m, v]) => `<tr class="${m === 'INFINIX' ? 'vs-inf' : ''}"><td class="l"><b>${esc(m)}</b></td>${A.catList.map(c => `<td>${(A.mc[m] || {})[c] || '—'}</td>`).join('')}<td class="c-tot"><b>${v}</b></td></tr>`).join('')}
        <tr class="tot"><td class="l"><b>TOTAL</b></td>${A.catList.map(c => `<td><b>${A.cats[c]}</b></td>`).join('')}<td class="c-tot"><b>${A.tot}</b></td></tr></tbody></table>`;
}
function accPanelHTML(A, lbl) {
    if (!A || !A.tot) return '';
    return `<details class="card acc" open><summary><span>📦 Accesorios y tablets · venta real · ${esc(lbl)}</span></summary>
        <p class="hint">Aparte de los celulares: <b>no entran</b> al share, al ranking de marcas ni a las referencias de arriba. ${A.n} PDV · <b>${A.tot} uds</b>${A.marcas.INFINIX ? ` · Infinix <b>${A.marcas.INFINIX}</b> (${rsPc(A.marcas.INFINIX / A.tot)})` : ''}.</p>
        <div class="tbl-scroll">${accTableHTML(A)}</div>
        ${A.refs.length ? `<h4 class="h4" style="margin:12px 0 4px">Referencias más vendidas</h4><div class="tbl-scroll"><table class="tbl compact"><thead><tr><th>#</th><th class="l">Referencia</th><th>Marca</th><th>Categoría</th><th>Uds</th><th>PDV</th></tr></thead><tbody>
        ${A.refs.slice(0, 15).map((r, i) => `<tr class="${r.marca === 'INFINIX' ? 'vs-inf' : ''}"><td>${i + 1}</td><td class="l"><b>${esc(r.ref)}</b></td><td>${esc(r.marca)}</td><td>${esc(r.cat)}</td><td><b>${r.q}</b></td><td>${r.pdv}</td></tr>`).join('')}</tbody></table></div>` : ''}
        <h4 class="h4" style="margin:12px 0 4px">Por tienda</h4><div class="tbl-scroll"><table class="tbl compact"><thead><tr><th class="l">PDV</th><th>Total</th><th>Infinix</th><th class="l">Detalle</th></tr></thead><tbody>
        ${A.porTienda.map(t => `<tr><td class="l">${storeLogo(t.st, 'xs')} <b>${esc(t.st.tienda)}</b></td><td><b>${t.tot}</b></td><td>${t.inf || '—'}</td><td class="l"><small>${Object.entries(t.items).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, q]) => `${esc(k.split('|')[0])} ${esc(k.split('|')[1].toLowerCase())} ${q}`).join(' · ')}</small></td></tr>`).join('')}</tbody></table></div>
        <p class="hint">Incluye tablets (ej. XPAD 30E), audio y protectores. Las garantías extendidas no cuentan: son servicios.</p></details>`;
}
// E-commerce: ventas por la página de la cadena (.com); no pertenecen a ninguna tienda
function webSummary(W) {
    if (!W) return null;
    const rank = Object.entries(W.marcas).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]), inf = int(W.marcas.INFINIX);
    const refs = Object.entries(W.refs).map(([k, q]) => { const [marca, ref] = k.split('|'); return { marca, ref, q }; }).sort((a, b) => b.q - a.q);
    const acc = Object.entries(W.acc).map(([k, q]) => { const [marca, cat] = k.split('|'); return { marca, cat, q }; }).sort((a, b) => b.q - a.q);
    return { ...W, rank, inf, refs, acc };
}
const webNote = W => W ? `🌐 Nota: ${W.tot} celulares${W.accTot ? ` y ${W.accTot} accesorios` : ''} fueron despachados por e-commerce (.com). No pertenecen a ninguna tienda y no están incluidos en el share por tienda, cadena, zona ni regional.` : '';
function webPanelHTML(W0) {
    const W = webSummary(W0); if (!W) return '';
    return `<details class="card acc" open><summary><span>🌐 E-commerce (.com) · fuera de tiendas</span></summary>
        <p class="hint">${esc(webNote(W))}</p>
        <div class="zg-kpis"><div class="hl"><span>Celulares por e-commerce</span><b>${W.tot}</b><em>${W.inf ? `Infinix <b>${W.inf}</b> · ${rsPc(W.inf / W.tot)}` : 'sin Infinix'}</em></div><div><span>Marca #1</span><b style="font-size:20px">${W.rank[0] ? esc(W.rank[0][0]) : '—'}</b><em>${W.rank[0] ? `${W.rank[0][1]} uds · ${rsPc(W.rank[0][1] / W.tot)}` : ''}</em></div><div><span>Accesorios por e-commerce</span><b>${W.accTot}</b><em>aparte de los celulares</em></div></div>
        ${W.rank.length ? brandBars(W.rank, W.tot, 11) : ''}
        ${W.refs.length ? `<h4 class="h4" style="margin:12px 0 4px">Referencias más vendidas por e-commerce</h4><div class="tbl-scroll"><table class="tbl compact"><thead><tr><th>#</th><th class="l">Referencia</th><th>Marca</th><th>Uds</th></tr></thead><tbody>${W.refs.slice(0, 10).map((r, i) => `<tr class="${r.marca === 'INFINIX' ? 'vs-inf' : ''}"><td>${i + 1}</td><td class="l"><b>${esc(r.ref)}</b></td><td>${esc(r.marca)}</td><td><b>${r.q}</b></td></tr>`).join('')}</tbody></table></div>` : ''}
        ${W.acc.length ? `<h4 class="h4" style="margin:12px 0 4px">Accesorios por e-commerce</h4><div class="tbl-scroll"><table class="tbl compact"><thead><tr><th class="l">Marca</th><th class="l">Categoría</th><th>Uds</th></tr></thead><tbody>${W.acc.map(a => `<tr class="${a.marca === 'INFINIX' ? 'vs-inf' : ''}"><td class="l"><b>${esc(a.marca)}</b></td><td class="l">${esc(a.cat)}</td><td><b>${a.q}</b></td></tr>`).join('')}</tbody></table></div>` : ''}
    </details>`;
}

// ---------- Infinix vs. competencia: referencias ----------
function refsOf(Ls) {
    const T = {}, porMarca = {}, porTienda = [];
    Ls.forEach(x => {
        if (!x.R || !x.R.refs) return;
        const V = Object.entries(x.R.refs).map(([k, q]) => { const [marca, ref] = k.split('|'); return { k, marca, ref, q }; }).sort((a, b) => b.q - a.q);
        V.forEach(r => { const t = T[r.k] = T[r.k] || { marca: r.marca, ref: r.ref, q: 0, pdv: 0 }; t.q += r.q; t.pdv++; });
        if (V.length) porTienda.push({ st: x.st, comp: V.filter(r => r.marca !== 'INFINIX'), inf: V.filter(r => r.marca === 'INFINIX'), tot: sum(V.map(r => r.q)) });
    });
    const all = Object.values(T).sort((a, b) => b.q - a.q), tot = sum(all.map(r => r.q));
    all.forEach(r => { if (!porMarca[r.marca]) porMarca[r.marca] = []; porMarca[r.marca].push(r); });
    return { all, tot, porMarca, porTienda };
}
// Contra qué referencia Infinix atacar: la Infinix que más vende en el mismo alcance (o la referencia foco del PDV)
function ataques(V, st) {
    const infTop = V.all.filter(r => r.marca === 'INFINIX');
    const foco = st && st.foco && st.foco.ref ? (INFINIX_MODELS.find(m => m.key === st.foco.ref) || {}).name : '';
    return V.all.filter(r => r.marca !== 'INFINIX').slice(0, 5).map((r, i) => {
        const arma = foco || (infTop[i % Math.max(1, Math.min(3, infTop.length))] || {}).ref || (INFINIX_MODELS[0] || {}).name;
        return { ...r, arma, txt: `${r.ref} (${r.marca}) vende ${r.q} uds en ${r.pdv} PDV: comparativo y role play de ${arma} contra ${r.ref}; argumentos de cámara, batería y carga rápida, y precio en piso.` };
    });
}
// ---------- Infinix vs. competencia: lo que reportan los asesores en sus cierres (por semana o mes) ----------
// Cada cierre trae la venta del día de Infinix y de cada marca de la competencia. El cierre semanal cuenta en su semana.
const closureWeek = c => 'W' + isoWeek(c.fecha);
async function closureShare(stores, month) {
    const keys = [...new Set(stores.map(s => `${s.id}_${month}`))];
    let cl = [];
    for (let i = 0; i < keys.length; i += 10) cl = cl.concat(await Data.list(COL.closures, [['storeMonth', 'in', keys.slice(i, i + 10)]]).catch(() => []));
    return cl;
}
function closureL(stores, cl, wk) {
    return stores.map(st => {
        const mine = cl.filter(c => c.storeId === st.id && (!wk || closureWeek(c) === wk));
        const rep = {}; mine.forEach(c => { rep.INFINIX = (rep.INFINIX || 0) + closureInfinix(c); Object.entries(c.competencia || {}).forEach(([b, v]) => { rep[b] = (rep[b] || 0) + int(v); }); });
        return { st, rep: mine.length ? RealData.shareOf(rep) : null, cierres: mine.length };
    });
}
async function paintVersus(box, stores, label) {
    if (!box) return;
    box.innerHTML = '<p class="hint">Sumando los cierres de los asesores…</p>';
    const month = todayStr().slice(0, 7), cl = await closureShare(stores, month);
    if (!box.isConnected) return;
    if (!RS.cache || RS.cache.label !== label) Object.assign(RS, { regional: '', zona: '', cadena: '', tienda: '' });
    const weeks = [...new Set(cl.map(closureWeek))].sort((a, b) => int(a.slice(1)) - int(b.slice(1)));
    if (RS.wk && !weeks.includes(RS.wk)) RS.wk = '';
    const rangeOf = w => { const D = cl.filter(c => closureWeek(c) === w).map(c => c.semana ? [c.semana.desde, c.semana.hasta] : [c.fecha, c.fecha]).flat().sort(); return D.length ? `${int(D[0].slice(8))}–${int(D[D.length - 1].slice(8))}` : ''; };
    const paint = () => {
        RS.src = 'cierres';
        const L = closureL(stores, cl, RS.wk), Ls = rsScope(L), A = rsAgg(Ls), G = rsGroups(Ls, RS.nivel), lider = A.rank[0], lbl = rsLabel(label);
        const per = RS.wk ? `${RS.wk} (${rangeOf(RS.wk)} ${mesLargo(month).split(' ')[0].toLowerCase()})` : `Mes de ${mesLargo(month)}`;
        // Evolución semana a semana del alcance filtrado
        const evo = weeks.map(w => { const Lw = rsScope(closureL(stores, cl, w)), Aw = rsAgg(Lw); return { w, A: Aw }; });
        box.innerHTML = `${rsFiltersHTML(L)}
        <div class="vs-wk"><span class="lbl">Periodo</span><div class="seg sm">${[['', 'Mes completo']].concat(weeks.map(w => [w, `${w} · ${rangeOf(w)}`])).map(([k, l]) => `<button class="seg-btn ${RS.wk === k ? 'active' : ''}" data-rswk="${k}">${esc(l)}</button>`).join('')}</div></div>
        <div class="seg sm" style="margin:8px 0">${[['tienda', 'Por tienda'], ['cadena', 'Por cadena'], ['zona', 'Por zona'], ['regional', 'Por regional']].map(([k, l]) => `<button class="seg-btn ${RS.nivel === k ? 'active' : ''}" data-rsn="${k}">${l}</button>`).join('')}</div>
        ${!A.tot ? `<div class="card empty">No hay cierres con venta de competencia para este filtro y periodo.</div>` : `
        <div class="zg-kpis">
            <div class="hl"><span>Share Infinix · ${esc(per)}</span><b>${rsPc(A.share)}</b><em>${A.inf} de ${A.tot} uds reportadas</em></div>
            <div><span>Puesto de Infinix</span><b>${A.pos ? '#' + A.pos : '—'}</b><em>de ${A.rank.length} marcas</em></div>
            <div><span>Marca #1</span><b style="font-size:20px">${lider ? esc(lider[0]) : '—'}</b><em>${lider ? `${lider[1]} uds · ${rsPc(lider[1] / A.tot)}` : ''}</em></div>
            <div><span>PDV que reportan</span><b>${A.real}<small>/${Ls.length}</small></b><em>${sum(Ls.map(x => x.cierres))} cierres</em></div>
        </div>
        <details class="card acc" open><summary><span>🏁 Ranking de marcas · ${esc(lbl)} · ${esc(per)}</span></summary>${brandBars(A.rank, A.tot, 11)}</details>
        <details class="card acc" open><summary><span>📊 Share ${RS.nivel === 'tienda' ? 'por tienda' : RS.nivel === 'cadena' ? 'por cadena' : RS.nivel === 'zona' ? 'por zona' : 'por regional'} (${G.length})</span></summary>
            <div class="tbl-scroll"><table class="tbl compact"><thead><tr><th>${RS.nivel === 'tienda' ? 'PDV' : RS.nivel === 'cadena' ? 'Cadena' : RS.nivel === 'zona' ? 'Zona' : 'Regional'}</th>${RS.nivel !== 'tienda' ? '<th>PDV</th>' : '<th>Cierres</th>'}<th>Infinix</th><th>Total</th><th>Share</th><th>Puesto</th><th>Marca #1</th><th>Top marcas</th></tr></thead><tbody>
            ${G.map(g => `<tr><td class="l">${RS.nivel === 'tienda' ? storeLogo(g.st, 'xs') + ' ' : RS.nivel === 'cadena' ? chainGroupLogo(chainGroup(g.st).key, 'xs') + ' ' : ''}<b>${esc(g.nombre)}</b></td><td>${RS.nivel !== 'tienda' ? g.A.real : g.L[0].cierres}</td><td><b>${g.A.inf}</b></td><td>${g.A.tot}</td><td><b>${rsPc(g.A.share)}</b></td><td>${g.A.pos ? '#' + g.A.pos : '—'}</td><td>${g.A.rank[0] ? esc(g.A.rank[0][0]) : '—'}</td><td class="l"><small>${g.A.rank.slice(0, 4).map(([b, q]) => `${esc(b)} ${rsPc(q / g.A.tot)}`).join(' · ')}</small></td></tr>`).join('')}</tbody></table></div></details>`}
        ${evo.length ? `<details class="card acc" open><summary><span>📈 Share semana a semana · ${esc(lbl)}</span></summary>
            <div class="tbl-scroll"><table class="tbl compact"><thead><tr><th>Semana</th><th>Infinix</th><th>Total tienda</th><th>Share</th><th>Var.</th><th>Puesto</th><th>Marca #1</th></tr></thead><tbody>
            ${evo.map((e, i) => { const p = i ? evo[i - 1].A.share : null, dv = e.A.share != null && p != null ? Math.round((e.A.share - p) * 100) : null; return `<tr class="${RS.wk === e.w ? 'cur' : ''}"><td class="l"><b>${e.w}</b> <small class="mute">${rangeOf(e.w)}</small></td><td><b>${e.A.inf}</b></td><td>${e.A.tot}</td><td><b>${rsPc(e.A.share)}</b></td><td class="${dv == null ? '' : dv >= 0 ? 'g' : 'r'}">${dv == null ? '—' : (dv >= 0 ? '▲ ' : '▼ ') + Math.abs(dv) + ' pts'}</td><td>${e.A.pos ? '#' + e.A.pos : '—'}</td><td>${e.A.rank[0] ? esc(e.A.rank[0][0]) : '—'}</td></tr>`; }).join('')}</tbody></table></div></details>` : ''}
        ${A.tot ? `<div class="actions" id="vs-act"><button class="btn btn-ghost" data-act="preview">👁️ Vista previa</button><button class="btn btn-wa" data-act="share">📲 WhatsApp</button><button class="btn btn-primary" data-act="save">⬇️ Descargar</button></div>` : ''}
        <p class="hint">Sale de los cierres que llenan los asesores cada noche (venta de Infinix y de cada marca de la competencia). El cierre semanal cuenta en su semana. La venta según las cadenas está en <b>📊 Share real</b>.</p>`;
        rsBind(box, paint);
        $$('[data-rswk]', box).forEach(b => b.onclick = () => { RS.wk = b.dataset.rswk; paint(); });
        if ($('#vs-act', box)) ReportActions.bind($('#vs-act', box), {
            title: 'Infinix vs. competencia · Central de Operaciones', noStore: true,
            filename: () => `Infinix_vs_competencia_${slug(lbl)}_${RS.wk || month}.png`,
            build: stage => buildVersusCanvas(stage, { lbl, per, A, G, evo, nivel: RS.nivel, month, autor: State.session })
        });
    };
    paint();
}
function buildVersusCanvas(stage, d) {
    const nivelTxt = { tienda: 'POR TIENDA', cadena: 'POR CADENA', zona: 'POR ZONA', regional: 'POR REGIONAL' }[d.nivel];
    const el = document.createElement('div'); el.className = 'rp sp rs-rep';
    el.innerHTML = `<div class="rp-bar"></div>
    <header class="rp-head"><img class="rp-logo" src="${LOGO_INFINIX}" alt="Infinix">
        <div class="rp-head-mid"><div class="rp-kicker">INFINIX VS. COMPETENCIA · REPORTE DE CIERRES DE LOS ASESORES</div><div class="rp-title">${esc(d.lbl.toUpperCase())}</div><div class="rp-sub">${esc(d.per)} · ${d.A.tot} uds reportadas · ${d.A.real} PDV</div></div>
        <div class="pl-who"><b>${esc((d.autor || {}).nombre || '')}</b><small>${ROLES[(d.autor || {}).rol] ? ROLES[d.autor.rol].label : ''}</small></div></header>
    <div class="sp-band">
        <div class="hero"><span>SHARE INFINIX</span><b>${rsPc(d.A.share)}</b><em>${d.A.inf} de ${d.A.tot} uds</em></div>
        <div><span>Puesto Infinix</span><b>${d.A.pos ? '#' + d.A.pos : '—'}</b><em>de ${d.A.rank.length} marcas</em></div>
        <div><span>Marca #1</span><b style="font-size:28px">${d.A.rank[0] ? esc(d.A.rank[0][0]) : '—'}</b><em>${d.A.rank[0] ? rsPc(d.A.rank[0][1] / d.A.tot) + ' de share' : ''}</em></div>
        <div><span>PDV que reportan</span><b>${d.A.real}</b><em>${nivelTxt.toLowerCase()}</em></div>
    </div>
    <div class="rp-sec">RANKING DE MARCAS</div>${brandBars(d.A.rank, d.A.tot, 11)}
    <div class="rp-sec">SHARE ${nivelTxt}</div>
    <table class="rp-tbl sp-tbl"><thead><tr><th class="l">#</th><th class="l">${nivelTxt.replace('POR ', '')}</th><th>INFINIX</th><th>TOTAL</th><th class="c-tot">SHARE</th><th>PUESTO</th><th class="l">MARCA #1</th></tr></thead><tbody>
    ${d.G.map((g, i) => `<tr><td class="l">${i + 1}</td><td class="l"><div class="sp-pdv">${d.nivel === 'tienda' ? storeLogo(g.st, 'xs') : d.nivel === 'cadena' ? chainGroupLogo(chainGroup(g.st).key, 'xs') : ''}<b>${esc(g.nombre)}</b></div></td><td><b>${g.A.inf}</b></td><td>${g.A.tot}</td><td class="c-tot"><b>${rsPc(g.A.share)}</b></td><td>${g.A.pos ? '#' + g.A.pos : '—'}</td><td class="l">${g.A.rank[0] ? esc(g.A.rank[0][0]) : '—'}</td></tr>`).join('')}</tbody></table>
    ${d.evo.length > 1 ? `<div class="rp-sec">SHARE SEMANA A SEMANA</div><table class="rp-tbl sp-tbl"><thead><tr><th class="l">SEMANA</th><th>INFINIX</th><th>TOTAL</th><th class="c-tot">SHARE</th><th>PUESTO</th><th class="l">MARCA #1</th></tr></thead><tbody>${d.evo.map(e => `<tr><td class="l"><b>${e.w}</b></td><td>${e.A.inf}</td><td>${e.A.tot}</td><td class="c-tot"><b>${rsPc(e.A.share)}</b></td><td>${e.A.pos ? '#' + e.A.pos : '—'}</td><td class="l">${e.A.rank[0] ? esc(e.A.rank[0][0]) : '—'}</td></tr>`).join('')}</tbody></table>` : ''}
    <footer class="rp-foot"><span>Fuente: cierres diarios de los asesores (venta de Infinix y de la competencia en cada tienda). Share = unidades Infinix ÷ unidades reportadas de la tienda.</span><b>Infinix · Central de Operaciones</b></footer><div class="rp-bar"></div>`;
    stage.appendChild(el); return el;
}
