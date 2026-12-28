// ============================================================================
// MÓDULO · PREPARACIÓN DE VISITA (solo Administrador y el usuario TRC0002 · Formación Santander)
// Programa de capacitación (24 e-cards) convertido en checklist y evaluación por asesor:
//   · Por tienda y asesor: cada tema con sus preguntas / chulitos (✓ / ✗), nota, evidencia y "no revisar".
//   · Seguimiento: qué está listo, qué falta y la próxima fecha de trabajo con cada asesor.
//   · Mesa del PDV: checklist de exhibición, samples y mapeo de la competencia.
//   · Registro: cada sesión queda con fecha, hora, responsable, temas, notas y firma del asesor (soporte),
//     y se puede sacar la constancia en imagen para WhatsApp.
// Datos en Firestore → opscore_config (ya permitida en las reglas): prep_<tienda> (estado), prep_<tienda>_<AAAA-MM> (registro),
// prep_idx (resumen de todas las tiendas) y prep_cfg (fecha de la visita).
// ============================================================================

const Prep = (() => {
    const OK_MIN = 80;                                                   // nota mínima para dar un tema por listo
    const GRUPOS = [
        { id: 'portafolio', nombre: 'Conocimiento de marca', icon: '📱', desc: 'Ficha y argumento de cada equipo' },
        { id: 'duelos', nombre: 'Conocimiento de la competencia', icon: '⚔️', desc: 'Qué responder cuando prefieren otra marca' },
        { id: 'ejecucion', nombre: 'Venta y ejecución', icon: '🤝', desc: 'Mesa, venta en 5 pasos, mapeo y evaluación' },
        { id: 'mercado', nombre: 'Mercado y tecnología', icon: '📰', desc: 'IVA, tecnologías, IA y lanzamientos' }
    ];
    const Q = (id, txt, ans) => ({ id, t: 'q', txt, ans });               // pregunta verbal: respondió bien / no
    const C = (id, txt) => ({ id, t: 'c', txt });                         // chulito de ejecución: cumple / no cumple
    const ficha = (n, nombre, seg, puntos, ofreces, demo, preg) => ({
        id: 't' + pad2(n), n, g: 'portafolio', tipo: 'Informativa', titulo: nombre, sub: seg, puntos, ofreces, demo,
        items: preg.map((p, i) => Q('q' + (i + 1), p[0], p[1])),
        tarea: `Video de 30 segundos presentando el ${nombre} a un cliente`
    });
    const duelo = (n, titulo, infinix, rival, tarea) => ({
        id: 't' + pad2(n), n, g: 'duelos', tipo: 'Duelo', titulo, sub: 'Cara a cara', puntos: infinix.map(x => '✔ ' + x).concat(rival.map(x => '• Rival: ' + x)),
        ofreces: 'Reconoce lo que el rival tiene, conecta con lo que el cliente necesita y deja que pruebe el Infinix.',
        items: [
            Q('q1', `¿Qué destaca el Infinix frente al rival?`, infinix.join(' · ')),
            Q('q2', `¿Qué tiene a favor el rival? (hay que reconocerlo)`, rival.join(' · ')),
            Q('q3', `Cliente: "me gusta más el otro". ¿Qué le responde?`, 'Reconoce lo del rival, conecta con lo que el cliente necesita y deja que pruebe el Infinix')
        ],
        tarea: 'Audio respondiendo "me gusta más el otro" (antes confirma la ficha del rival en el PDV)'
    });
    const TEMAS = [
        ficha(1, 'SMART 20', 'Entrada', ['Pantalla 6,78" HD+ 120 Hz', 'Helio G81 Ultimate', '5.200 mAh · IP64', 'Selfie 8 MP con Video Dual', 'Android 16 + Folax'],
            'Para el primer celular o el de trabajo: pantalla grande y fluida, con resistencia a salpicaduras.', 'Abrir Video Dual y mostrar la fluidez de 120 Hz. Verificar en la caja la versión del PDV.',
            [['¿Qué pantalla y procesador tiene?', '6,78" HD+ 120 Hz · Helio G81 Ultimate'], ['¿Batería y resistencia?', '5.200 mAh · IP64'], ['¿A quién se lo ofrece y qué le demuestra?', 'Primer celular o de trabajo; Video Dual y la fluidez de 120 Hz']]),
        ficha(2, 'HOT 70', 'Entrada / Media', ['6,78" HD+ 120 Hz', 'Helio G100 Ultimate', '5.600 mAh · carga 45 W', 'NFC e infrarrojo · IP65', 'Delgado: 7,49 mm y 195 g'],
            'Paga con el celular, controla el televisor y es delgado y liviano.', 'Mostrar NFC, control infrarrojo y el grosor en la mano. Verificar en la caja la versión del PDV.',
            [['¿Qué procesador y pantalla tiene?', 'Helio G100 Ultimate · 6,78" HD+ 120 Hz'], ['¿Batería, carga y resistencia?', '5.600 mAh · 45 W · IP65'], ['¿Qué le demuestra al cliente?', 'NFC (pagar con el celular), infrarrojo (controlar el TV) y lo delgado: 7,49 mm y 195 g']]),
        ficha(3, 'HOT 70 PRO 5G', 'Media', ['6,76" FHD+ 144 Hz', 'Dimensity 7100 5G', 'IP68 agua y polvo', 'Cámara 50 MP Sony IMX882', 'Carga 45 W · NFC'],
            '5G y protección IP68 para quien trabaja en la calle o vive donde llueve.', 'Mostrar 144 Hz y explicar qué cubre IP68 (sin mojar el equipo). Verificar en la caja la versión del PDV.',
            [['¿Pantalla y procesador?', '6,76" FHD+ 144 Hz · Dimensity 7100 5G'], ['¿Qué resistencia tiene y qué cubre?', 'IP68: agua y polvo (se explica, no se moja el equipo)'], ['¿Cámara y carga?', '50 MP Sony IMX882 · 45 W · NFC']]),
        ficha(4, 'NOTE EDGE 5G', 'Media · la más vendida', ['AMOLED curva 1.5K 120 Hz', 'Dimensity 7100 5G', '6.150 mAh · 45 W', '50 MP con Live Photo · IP65', '3 años de Android + 5 de seguridad'],
            'Pantalla curva y diseño premium con batería grande.', 'Video en la pantalla curva, sonido y una foto Live Photo. Verificar en la caja la versión del PDV.',
            [['¿Qué pantalla tiene?', 'AMOLED curva 1.5K 120 Hz'], ['¿Batería, carga y resistencia?', '6.150 mAh · 45 W · IP65'], ['¿Qué actualizaciones ofrece?', '3 años de Android + 5 de seguridad']]),
        ficha(5, 'NOTE 60 5G', 'Media', ['AMOLED 1.5K 144 Hz', 'Dimensity 7400', 'Carga 45 W + inalámbrica 30 W', 'Audio JBL · infrarrojo', 'XOS 16 con Infinix IA'],
            'Carga inalámbrica y pantalla 1.5K en gama media.', 'Poner el equipo en la base inalámbrica y mostrar el botón de IA. Verificar en la caja la versión del PDV.',
            [['¿Pantalla y procesador?', 'AMOLED 1.5K 144 Hz · Dimensity 7400'], ['¿Cómo carga?', '45 W cableada + inalámbrica 30 W'], ['¿Qué demuestra en la mano?', 'Carga en la base inalámbrica y el botón de IA']]),
        ficha(6, 'NOTE 60 PRO 5G', 'Media alta', ['AMOLED 1.5K 144 Hz', 'Snapdragon 7s Gen 4', '6.000 mAh · 90 W + inalámbrica', '50 MP con OIS + 8 MP', 'Cámara de vapor (VC)'],
            'Carga muy rápida, fotos estables y buen manejo del calor.', 'Foto de noche y video caminando para mostrar el OIS. Verificar en la caja la versión del PDV.',
            [['¿Procesador y batería?', 'Snapdragon 7s Gen 4 · 6.000 mAh'], ['¿Cómo carga?', '90 W + inalámbrica'], ['¿Qué demuestra de la cámara?', '50 MP con OIS: foto de noche y video caminando (fotos estables); cámara de vapor para el calor']]),
        ficha(7, 'GT 50 PRO', 'Gamer', ['AMOLED 1.5K 144 Hz', 'Dimensity 8400 Ultimate', 'Gatillos GT Trigger', 'Refrigeración HydroFlow', 'Carga 45 W + inalámbrica 30 W'],
            'Para quien juega: gatillos físicos, potencia y refrigeración.', 'Abrir un juego y usar los gatillos. Verificar en la caja la versión del PDV.',
            [['¿Qué procesador y refrigeración tiene?', 'Dimensity 8400 Ultimate · HydroFlow'], ['¿Qué lo hace "gamer"?', 'Gatillos físicos GT Trigger, potencia y refrigeración'], ['¿Pantalla y carga?', 'AMOLED 1.5K 144 Hz · 45 W + inalámbrica 30 W']]),
        ficha(8, 'NOTE 60 ULTRA 5G', 'Premium', ['Cámara 200 MP', 'Dimensity 8400 Ultimate', '7.000 mAh · 100 W', 'AMOLED 1.5K 144 Hz', 'Diseño Pininfarina'],
            'Lo máximo de la marca: cámara, batería y diseño.', 'Zoom sobre un detalle lejano y mostrar el diseño. Verificar en la caja la versión del PDV.',
            [['¿Cámara y procesador?', '200 MP · Dimensity 8400 Ultimate'], ['¿Batería y carga?', '7.000 mAh · 100 W'], ['¿Qué lo hace premium en diseño?', 'Diseño Pininfarina, pantalla AMOLED 1.5K 144 Hz']]),
        duelo(9, 'SMART 20 vs OPPO A6c', ['Selfie 8 MP vs 5 MP', 'Android 16 con Folax', 'IP64', 'microSD hasta 2 TB'], ['Batería 6.600 mAh']),
        duelo(10, 'HOT 70 vs OPPO A6', ['Helio G100 Ultimate', 'NFC e infrarrojo', 'Video 2K', 'Más delgado'], ['Batería 6.550 mAh']),
        duelo(11, 'HOT 70 PRO 5G vs OPPO A6 Pro 5G', ['Dimensity 7100', '144 Hz', 'IP68'], ['Pantalla AMOLED', 'Carga 80 W']),
        duelo(12, 'NOTE EDGE vs OPPO Reno14 F', ['Pantalla curva 1.5K', 'Más delgado (7,2 mm)', 'JBL', 'Infrarrojo'], ['12 GB RAM', 'Almacenamiento UFS 3.1']),
        duelo(13, 'NOTE 60 vs OPPO Reno14 F', ['1.5K 144 Hz', 'Carga inalámbrica', 'Dimensity 7400'], ['12 GB RAM', 'Almacenamiento UFS 3.1']),
        duelo(14, 'NOTE 60 PRO vs OPPO Reno16 F', ['1.5K 144 Hz', '90 W', 'Carga inalámbrica', 'JBL'], ['Batería 7.000 mAh', 'Lente telefoto']),
        duelo(15, 'GT 50 PRO vs OPPO Reno14', ['Dimensity 8400 Ultimate', '144 Hz', 'Gatillos', 'Carga inalámbrica'], ['Telefoto', 'Carga 80 W', 'Selfie 50 MP']),
        duelo(16, 'NOTE 60 ULTRA vs Galaxy S26 FE', ['200 MP', '7.000 mAh', '100 W', '512 GB'], ['Zoom óptico 3x', 'Ecosistema Samsung']),
        {
            id: 't17', n: 17, g: 'ejecucion', tipo: 'Ejecución', titulo: 'Tu mesa lista para la visita', sub: 'Samples, exhibición y presentación',
            puntos: ['Samples encendidos, cargados y limpios; sin cuentas ni claves personales', 'Precio correcto en cada equipo; material vigente, sin promos vencidas', 'Orden por gama, sin equipos ajenos', 'Uniforme e identificación; conoce su meta y su avance'],
            items: [Q('q1', '¿Qué revisa en su mesa antes de la visita?', 'Samples encendidos, cargados y limpios, sin cuentas ni claves personales · precio correcto en cada equipo · material vigente sin promos vencidas · orden por gama sin equipos ajenos'), C('c1', 'Uniforme e identificación'), Q('q2', '¿Cuál es su meta y cuánto lleva de avance?', 'Debe saber su meta y su avance del mes')],
            tarea: 'Enviar 3 fotos de hoy: mesa completa, precios y samples encendidos'
        },
        {
            id: 't18', n: 18, g: 'ejecucion', tipo: 'Ejecución', titulo: 'La venta en 5 pasos', sub: 'Ruta de venta',
            puntos: ['Saluda y abre conversación', 'Pregunta uso, presupuesto y molestia actual', 'Demuestra 2 funciones en la mano del cliente', 'Resuelve con datos ciertos, sin hablar mal del rival', 'Cierra: forma de pago, accesorio y decisión'],
            items: [Q('q1', 'Nombra los 5 pasos de la venta', 'Saluda y abre conversación · pregunta uso, presupuesto y molestia · demuestra 2 funciones en la mano · resuelve con datos ciertos sin hablar mal del rival · cierra (pago, accesorio, decisión)'), C('c1', 'Hizo un cierre completo practicando con un compañero (ofrece forma de pago y accesorio)')],
            tarea: 'Practicar con un compañero y enviar un video corto de su cierre'
        },
        {
            id: 't19', n: 19, g: 'ejecucion', tipo: 'Ejecución', titulo: 'Mapea la competencia', sub: 'Stands y precios de las otras marcas',
            puntos: ['Por cada marca: ubicación de su stand', 'Modelos exhibidos y precios', 'Obsequios y si hay promotor', 'Su referencia más vendida', 'Con respeto: solo lo que está a la vista del público y según las reglas de la tienda'],
            items: [C('c1', 'Tiene el formato de mapeo lleno (stand, modelos y precios, obsequios, promotor, más vendida)'), C('c2', 'Mapeó solo lo visible al público y respetando las reglas de la tienda'), Q('q1', '¿Dónde está cada marca y cuál es su referencia más vendida?', 'Debe ubicar cada stand y nombrar la más vendida de cada marca')],
            tarea: 'Enviar el formato de mapeo lleno y un video de 60 segundos si la tienda lo permite'
        },
        {
            id: 't24', n: 24, g: 'ejecucion', tipo: 'Ejecución', titulo: 'Así te pueden evaluar', sub: 'Lo que la gerencia puede preguntar',
            puntos: ['Ficha y argumento de cada Infinix', 'Qué rival compite con cada uno', 'Tus 3 más vendidos y los de la competencia', 'Dónde está cada marca', '1 tecnología y 1 función de IA', 'Qué pasa con el IVA'],
            items: [Q('q1', 'Dice la ficha y el argumento de cada Infinix', 'Al azar: pide 2 equipos'), Q('q2', 'Dice qué rival compite con cada Infinix', 'Los 8 duelos'), Q('q3', 'Dice sus 3 más vendidos y los de la competencia', 'Referencias más vendidas'), Q('q4', 'Sabe dónde está cada marca en la tienda', 'Mapa de stands'), Q('q5', 'Explica 1 tecnología y 1 función de IA', 'Ej. OIS y Folax'), Q('q6', 'Sabe qué pasa con el IVA', 'Celulares de hasta 22 UVT pierden la exclusión')],
            tarea: 'Autoevaluarse y escribir el punto en el que necesita refuerzo (se anota en "Observación")'
        },
        {
            id: 't20', n: 20, g: 'mercado', tipo: 'Informativa', titulo: 'IVA en celulares desde el 1 de enero', sub: 'Qué cambia y qué decir',
            puntos: ['Celulares de hasta 22 UVT (cerca de $1.224.806) pierden la exclusión de IVA (19%)', 'Sí decir: "Cambia el IVA de varios celulares; el precio de hoy es este."', 'No decir: "Todos suben 19%" ni precios de enero no confirmados'],
            items: [Q('q1', '¿Qué cambia con el IVA el 1 de enero?', 'Celulares de hasta 22 UVT (cerca de $1.224.806) pierden la exclusión de IVA (19%)'), Q('q2', '¿Qué sí y qué no le dice al cliente?', 'Sí: "Cambia el IVA de varios celulares; el precio de hoy es este." · No: "Todos suben 19%" ni precios de enero sin confirmar'), Q('q3', '¿Qué referencias de su mesa están por debajo de ese valor?', 'Debe identificarlas en su mesa')],
            tarea: 'Responder qué referencias de su mesa están por debajo de ese valor'
        },
        {
            id: 't21', n: 21, g: 'mercado', tipo: 'Informativa', titulo: 'Tecnología en palabras sencillas', sub: 'Glosario para el cliente',
            puntos: ['Hz: la imagen se mueve más suave', 'mAh: tamaño de la batería', 'W: velocidad de carga', 'AMOLED: negros profundos', 'IP: resistencia a polvo y agua', 'NFC: pagar acercando', 'OIS: fotos menos movidas', 'RAM virtual: apoyo, no es igual a la física'],
            items: [Q('q1', 'Explica Hz, mAh y W en palabras sencillas', 'Hz: la imagen se mueve más suave · mAh: tamaño de la batería · W: velocidad de carga'), Q('q2', 'Explica AMOLED, IP, NFC, OIS y RAM virtual', 'AMOLED: negros profundos · IP: polvo y agua · NFC: pagar acercando · OIS: fotos menos movidas · RAM virtual: apoyo, no igual a la física')],
            tarea: 'Escoger 2 tecnologías y explicarlas en un audio como si hablara con su abuela'
        },
        {
            id: 't22', n: 22, g: 'mercado', tipo: 'Informativa', titulo: 'La IA que sí se demuestra', sub: 'Folax, FlashMemo y edición de fotos',
            puntos: ['Folax: asistente de IA', 'FlashMemo: guarda ideas con un toque', 'Edición de fotos con IA', 'Habla del uso, no solo de la palabra "IA"', 'Prueba antes en el sample: cambia según modelo y versión'],
            items: [Q('q1', '¿Qué funciones de IA tiene Infinix?', 'Folax (asistente), FlashMemo (guarda ideas con un toque) y edición de fotos con IA'), Q('q2', '¿Cómo vende la IA?', 'Hablando del uso, no solo de la palabra "IA"; probando antes en el sample (cambia según modelo y versión)'), C('c1', 'Hizo la demo de una función de IA en un sample de su mesa')],
            tarea: 'Grabar una demo de una función de IA en un sample de su mesa'
        },
        {
            id: 't23', n: 23, g: 'mercado', tipo: 'Informativa', titulo: 'Lo que viene en 2027', sub: 'Oficial vs rumores',
            puntos: ['Confirmado por la marca: Honor Magic 9, enero en Europa, sin fecha para Colombia', 'Rumores (no oficiales): Galaxy S27 (febrero), iPhone 18 y 18e (primer semestre), iPhone Air 2 y vivo X500 Ultra sin fecha', 'Al cliente: "Aún no es oficial." No frenes la venta de hoy'],
            items: [Q('q1', '¿Qué es oficial y qué es rumor?', 'Oficial: Honor Magic 9 en enero en Europa, sin fecha para Colombia. Rumores: Galaxy S27, iPhone 18 y 18e, iPhone Air 2, vivo X500 Ultra'), Q('q2', '¿Qué le dice a quien quiere esperar el nuevo modelo?', '"Aún no es oficial." Sin frenar la venta de hoy')],
            tarea: 'Responder qué le dice a quien quiere esperar el nuevo modelo'
        }
    ].sort((a, b) => a.n - b.n);
    const TEMA = Object.fromEntries(TEMAS.map(t => [t.id, t]));
    // Checklist de la mesa y la competencia del PDV (e-cards 17 y 19): se marca por tienda
    const PDV = [
        { g: 'Presentación', items: [['p1', 'Uniforme completo y limpio'], ['p2', 'Carné / identificación visible'], ['p3', 'Presentación personal y puesto de trabajo en orden']] },
        { g: 'Mesa', items: [['m3', 'Marcación y precio correctos en cada equipo'], ['m8', 'Fichas técnicas de todos los equipos'], ['m4', 'Material vigente, sin promos vencidas'], ['m5', 'Orden por gama, sin equipos ajenos'], ['m11', 'Mesa limpia y despejada (sin objetos personales)'], ['m7', 'Recibí las 3 fotos de hoy (mesa, precios y samples)']] },
        { g: 'Samples y demos', items: [['m1', 'Samples encendidos'], ['m12', 'Samples con la batería cargada'], ['m13', 'Cargadores y cables de exhibición funcionando'], ['m10', 'Samples limpios (pantalla y cuerpo)'], ['m2', 'Sin cuentas ni claves personales'], ['d1', 'Demos listos en cada equipo (video, cámara, juego o función)']] },
        { g: 'Competencia', items: [['k1', 'Formato de mapeo recibido (stand, modelos y precios, obsequios, promotor, más vendida)'], ['k2', 'Video de 60 s recibido (si la tienda lo permite)'], ['k3', 'Sé dónde está cada marca en la tienda'], ['k4', 'Precios de la competencia anotados']] }
    ];
    const PDV_IDS = PDV.flatMap(x => x.items.map(i => i[0]));

    // ---- Cálculos ---------------------------------------------------------------
    const digits = s => String(s ?? '').replace(/\D+/g, '');
    const advKey = a => digits(a.cedula).length >= 5 ? digits(a.cedula) : slug(a.nombre);
    // Estado de un tema para un asesor: sin revisar · en trabajo · listo · no revisar
    function topicStat(T, d) {
        d = d || {};
        if (d.na) return { s: 'na', nota: null, ans: 0, tot: T.items.length };
        const ans = T.items.filter(i => d.it && typeof d.it[i.id] === 'number' && d.it[i.id] >= 0);
        if (!ans.length) return { s: d.ev ? 'trab' : 'sin', nota: null, ans: 0, tot: T.items.length };
        const ok = ans.reduce((x, i) => x + d.it[i.id], 0), nota = Math.round(100 * ok / ans.length);   // Sí = 1 · Regular = 0,5 · No = 0
        return { s: ans.length === T.items.length && nota >= OK_MIN ? 'ok' : 'trab', nota, ans: ans.length, tot: T.items.length };
    }
    function advStat(A) {
        const t = (A && A.t) || {}, c = { ok: 0, trab: 0, sin: 0, na: 0 }, notas = [], pend = [];
        TEMAS.forEach(T => { const r = topicStat(T, t[T.id]); c[r.s]++; if (r.nota != null) notas.push(r.nota); if (r.s !== 'ok' && r.s !== 'na') pend.push({ T, r }); });
        const base = TEMAS.length - c.na;
        return { ...c, base, prep: base ? Math.round(100 * c.ok / base) : 100, nota: notas.length ? Math.round(notas.reduce((x, y) => x + y, 0) / notas.length) : null, pend, ev: TEMAS.filter(T => t[T.id] && t[T.id].ev).length };
    }
    const pdvPct = P => { const c = (P && P.c) || {}; let sum = 0, n = 0; PDV_IDS.forEach(i => { const v = c[i]; if (v === -1) return; n++; if (typeof v === 'number' && v > 0) sum += v; }); return n ? Math.round(100 * sum / n) : 100; };
    const tone = p => p == null ? '' : p >= 80 ? 'g' : p >= 50 ? 'a' : 'r';
    const hhmm = () => { const d = new Date(); return pad2(d.getHours()) + ':' + pad2(d.getMinutes()); };
    const addDays = (s, n) => { const d = parseD(s); d.setDate(d.getDate() + n); return dstr(d); };
    const daysTo = s => Math.round((parseD(s) - parseD(todayStr())) / 864e5);
    const STAT_LBL = { ok: '✅ Listo', trab: '🟡 En trabajo', sin: '⚪ Por revisar', na: '➖ No revisar' };

    // ---- Estado de la pantalla -------------------------------------------------
    let scr = 'home', storeId = '', tab = 'pdv', advK = '', topicId = '', qi = 0, pdvSub = 0, filtro = 'todos', q = '', ym = '';
    let ST = null, IDX = { stores: {} }, CFG = {}, LOG = null, view = null, saveT = null, busyLoad = false;
    const me = () => State.session;
    const store = () => storeById(storeId);
    const stDoc = id => ({ storeId: id, advisors: {}, pdv: {} });

    async function loadHome() {
        try { IDX = (await Data.get(COL.config, 'prep_idx')) || { stores: {} }; } catch (e) { IDX = { stores: {} }; }
        try { CFG = (await Data.get(COL.config, 'prep_cfg')) || {}; } catch (e) { CFG = {}; }
        IDX.stores = IDX.stores || {};
    }
    async function loadStore(id) {
        let d = null; try { d = await Data.get(COL.config, 'prep_' + id); } catch (e) { }
        ST = d && d.advisors ? d : { ...stDoc(id), ...(d || {}) };
        ST.advisors = ST.advisors || {}; ST.pdv = ST.pdv || {}; ST.storeId = id;
    }
    // Asesores de la tienda: los activos de la app + los que se agregaron a mano en este panel
    function advList(st) {
        const out = [], seen = new Set();
        const add = (nombre, cedula, extra) => { const k = advKey({ nombre, cedula }); if (seen.has(k) || !nombre) return; seen.add(k); out.push({ k, nombre, cedula: cedula || '', extra: !!extra }); };
        try { activeAdvisors(st).forEach(a => add(a.nombre, a.cedula)); } catch (e) { }
        Object.values((ST && ST.advisors) || {}).forEach(a => { if (a.extra && !a.baja) add(a.nombre, a.cedula, true); });
        return out;
    }
    const A_of = a => { ST.advisors[a.k] = ST.advisors[a.k] || { nombre: a.nombre, cedula: a.cedula, t: {} }; const A = ST.advisors[a.k]; A.nombre = A.nombre || a.nombre; if (a.cedula) A.cedula = a.cedula; A.t = A.t || {}; if (a.extra) A.extra = true; return A; };
    function summary(st) {
        const L = advList(st), rows = L.map(a => ({ a, A: A_of(a), S: advStat(ST.advisors[a.k]) }));
        const prep = rows.length ? Math.round(rows.reduce((x, r) => x + r.S.prep, 0) / rows.length) : null;
        const notas = rows.filter(r => r.S.nota != null).map(r => r.S.nota);
        const ult = rows.map(r => r.A.ult || '').sort().pop() || '';
        const hoy = todayStr();
        return {
            n: st.tienda, z: st.zona, as: rows.length, ok: rows.filter(r => r.S.prep >= 100 && r.S.base).length, pr: prep, nota: notas.length ? Math.round(notas.reduce((x, y) => x + y, 0) / notas.length) : null,
            ult, pdv: pdvPct(ST.pdv), pend: rows.reduce((x, r) => x + r.S.pend.length, 0),
            due: rows.filter(r => r.A.prox && r.A.prox <= hoy && r.S.pend.length).slice(0, 8).map(r => ({ k: r.a.k, n: r.a.nombre, p: r.S.pend.length, d: r.A.prox }))
        };
    }
    // Guardado: el estado de la tienda y su resumen (con un pequeño retraso para no escribir en cada toque)
    function saveSoon() {
        ST.updatedAt = Date.now(); ST.updatedBy = me().nombre; clearTimeout(saveT);
        saveT = setTimeout(saveNow, 700);
    }
    async function saveNow() {
        clearTimeout(saveT); saveT = null; const st = store(); if (!st || !ST) return;
        const sum = summary(st); IDX.stores[st.id] = sum;
        ST.tienda = st.tienda; ST.zona = st.zona;
        try { await Data.set(COL.config, 'prep_' + st.id, { ...ST, id: undefined }, true); await Data.set(COL.config, 'prep_idx', { stores: { [st.id]: sum }, updatedAt: Date.now() }, true); }
        catch (e) { console.error(e); toast('No se pudo guardar en la nube; queda en el equipo y se sube solo.', 'warn'); }
    }

    // ---- Pantalla principal -------------------------------------------------------
    const ring = (p, big) => `<div class="pv-ring ${tone(p)} ${big === true ? 'big' : big || ''}" style="--p:${p == null ? 0 : p}"><b>${p == null ? '—' : p + '%'}</b></div>`;
    function homeHTML() {
        const stores = scopedStores(), hoy = todayStr(), rows = stores.map(s => ({ s, x: IDX.stores[s.id] || null }));
        const withData = rows.filter(r => r.x), prepAvg = withData.length ? Math.round(withData.reduce((a, r) => a + (r.x.pr || 0), 0) / withData.length) : null;
        const listos = withData.filter(r => r.x.pr >= 100).length, trab = withData.filter(r => r.x.pr < 100 && r.x.pr > 0 || (r.x.pr === 0 && r.x.ult)).length;
        const nuevos = rows.length - withData.length;
        const due = withData.flatMap(r => (r.x.due || []).map(d => ({ ...d, sid: r.s.id, tienda: r.s.tienda }))).sort((a, b) => (a.d || '').localeCompare(b.d || '')).slice(0, 8);
        const f = slug(q), flt = r => (filtro === 'todos' || (filtro === 'listos' && r.x && r.x.pr >= 100) || (filtro === 'trabajo' && r.x && r.x.pr < 100 && (r.x.ult || r.x.pr > 0)) || (filtro === 'pend' && (!r.x || (!r.x.ult && !r.x.pr)))) && (!f || slug(r.s.tienda + ' ' + (r.s.ciudad || '')).includes(f));
        const list = rows.filter(flt).sort((a, b) => ((a.x && a.x.pr != null ? a.x.pr : -1) - (b.x && b.x.pr != null ? b.x.pr : -1)) || a.s.tienda.localeCompare(b.s.tienda, 'es'));
        const fecha = CFG.fecha, dd = fecha ? daysTo(fecha) : null;
        return `<section class="card pv-head">
            <div class="row between wrap" style="gap:10px"><div><h2 class="h2">🎯 Preparación de visita</h2><p class="mute">Checklist, evaluación y registro de lo trabajado con cada asesor. Solo lo ves tú y el Administrador.</p></div>
            <div class="pv-date"><label>Fecha de la visita</label><input type="date" class="input" id="pv-fecha" value="${esc(fecha || '')}"><small class="${dd != null && dd <= 3 ? 'r' : ''}">${dd == null ? 'Sin fecha' : dd > 0 ? `Faltan ${dd} día${dd === 1 ? '' : 's'}` : dd === 0 ? '¡Es hoy!' : `Fue hace ${-dd} día${dd === -1 ? '' : 's'}`}</small></div></div>
            <div class="pv-kpis"><div class="pv-kpi">${ring(prepAvg, true)}<span>Preparación promedio</span></div>
                <div class="pv-kpi n g"><b>${listos}</b><span>PDV 100% listos</span></div><div class="pv-kpi n a"><b>${trab}</b><span>En trabajo</span></div><div class="pv-kpi n r"><b>${nuevos}</b><span>Sin empezar</span></div></div>
        </section>
        ${due.length ? `<section class="card pv-due"><h3 class="h3">📌 Toca trabajar con ellos</h3><div class="pv-duel">${due.map(d => `<button class="pv-dueit" data-a="adv" data-sid="${esc(d.sid)}" data-k="${esc(d.k)}"><b>${esc(d.n)}</b><small>${esc(d.tienda)} · ${d.p} tema(s) por trabajar · desde ${esc(fechaCorta(d.d))}</small></button>`).join('')}</div></section>` : ''}
        <section class="card"><div class="row between wrap" style="gap:8px"><div class="pv-chips">${[['todos', 'Todos'], ['pend', 'Sin empezar'], ['trabajo', 'En trabajo'], ['listos', 'Listos']].map(([k, l]) => `<button class="pv-chip ${filtro === k ? 'on' : ''}" data-a="filtro" data-v="${k}">${l}</button>`).join('')}</div>
            <input class="input pv-q" id="pv-q" placeholder="Buscar tienda…" value="${esc(q)}"></div>
            <div class="pv-list">${list.length ? list.map(r => `<button class="pv-store" data-a="store" data-sid="${esc(r.s.id)}">${storeLogo(r.s, 'xs')}<div class="pv-sm"><b>${esc(r.s.tienda)}</b><small>${esc(r.s.ciudad || r.s.zona || '')} · ${r.x ? `${r.x.as} asesor(es) · ${r.x.pend} tema(s) por trabajar${r.x.ult ? ' · trabajado ' + esc(fechaCorta(r.x.ult)) : ''}` : 'Sin empezar'}</small></div>${ring(r.x ? r.x.pr : null)}</button>`).join('') : '<p class="empty">No hay tiendas con ese filtro.</p>'}</div></section>`;
    }
    const fechaCorta = s => { if (!s) return ''; const d = parseD(s); return `${d.getDate()} ${MESES[d.getMonth()].slice(0, 3)}`; };

    // ---- Pantallas de la tienda: un panel por tema, sin listas largas ------------------------
    const PANELES = [
        { id: 'pdv', icon: '🏬', lbl: 'Tienda' }, { id: 'portafolio', icon: '📱', lbl: 'Marca' }, { id: 'duelos', icon: '⚔️', lbl: 'Competencia' },
        { id: 'ejecucion', icon: '🤝', lbl: 'Venta' }, { id: 'mercado', icon: '📰', lbl: 'Mercado' }, { id: 'resumen', icon: '📊', lbl: 'Resumen' }
    ];
    const short = n => { const w = String(n || '').trim().split(/\s+/); return w.length >= 3 ? w[0] + ' ' + w[w.length - 2] : w.join(' '); };
    const cur = () => { const st = store(); if (!st || !ST) return null; const L = advList(st), a = L.find(x => x.k === advK) || L[0]; if (a) advK = a.k; return a ? { a, A: A_of(a) } : null; };
    const gNota = (g, A) => { const ns = TEMAS.filter(T => T.g === g).map(T => topicStat(T, (A.t || {})[T.id]).nota).filter(n => n != null); return ns.length ? Math.round(ns.reduce((x, y) => x + y, 0) / ns.length) : null; };
    const pdvNota = P => { const c = (P && P.c) || {}; return PDV_IDS.some(i => typeof c[i] === 'number' && c[i] >= 0) ? pdvPct(P) : null; };
    const firstOpen = (T, A) => { const d = A.t[T.id] || {}, i = T.items.findIndex(x => !(d.it && typeof d.it[x.id] === 'number')); return i < 0 ? T.items.length : i; };
    const openTopic = (id, A) => { topicId = id; qi = firstOpen(TEMA[id], A); };

    function storeHTML() {
        const st = store(); if (!st) return '<div class="card empty">Tienda no encontrada.</div>';
        const c = cur(), A = c && c.A, S = A ? advStat(A) : null, P = ST.pdv;
        const tabs = PANELES.map(p => { const v = p.id === 'pdv' ? pdvNota(P) : p.id === 'resumen' ? (S ? S.prep : null) : (A ? gNota(p.id, A) : null);
            return `<button class="pv-tab ${tab === p.id ? 'on' : ''}" data-a="tab" data-v="${p.id}"><span class="pv-ti">${p.icon}</span><span class="pv-tl">${p.lbl}</span><i class="pv-mini ${tone(v)}">${v == null ? '—' : v + '%'}</i></button>`; }).join('');
        let who = '', body = '';
        if (tab === 'pdv') body = pdvHTML();
        else {
            const L = advList(st);
            who = `<div class="pv-who"><div class="pv-ach-row">${L.map(a => { const s2 = advStat(ST.advisors[a.k] || { t: {} }); return `<button class="pv-ach ${a.k === advK ? 'on' : ''}" data-a="pick" data-k="${esc(a.k)}">${esc(short(a.nombre))}<i>${s2.nota == null ? '—' : s2.nota}</i></button>`; }).join('')}<button class="pv-ach add" data-a="addadv" title="Agregar asesor">＋</button></div>
                ${S ? `<div class="pv-who2"><span>Nota <b class="${tone(S.nota)}">${S.nota == null ? '—' : S.nota}</b> · Preparado <b>${S.prep}%</b></span><button class="btn btn-primary sm" data-a="reg">📝 Registrar sesión${A.pendLog && A.pendLog.length ? ` (${A.pendLog.length})` : ''}</button></div>` : ''}</div>`;
            body = !c ? '<section class="card empty">Esta tienda no tiene asesores. Toca ＋ para agregar uno.</section>' : tab === 'resumen' ? resumenHTML(c, S) : panelHTML(tab, c);
        }
        return `<section class="card pv-head"><div class="row" style="gap:10px"><button class="btn btn-ghost sm" data-a="home">← Tiendas</button>${storeLogo(st)}<div class="pv-sm"><b style="font-size:16px">${esc(st.tienda)}</b><small>${esc(st.ciudad || st.zona || '')}</small></div></div>
            <div class="pv-tabs">${tabs}</div>${who}</section>${body}`;
    }
    // Checklist de la tienda: filas con Sí / Regular / No / No revisar
    function pdvHTML() {
        const P = ST.pdv, c = P.c || {}, G = PDV[pdvSub] || PDV[0], vieja = P.f && P.f !== todayStr() && PDV_IDS.some(i => typeof c[i] === 'number');
        const cnt = g => g.items.filter(i => typeof c[i[0]] === 'number').length + '/' + g.items.length;
        return `<section class="card">${vieja ? `<div class="pv-banner"><span>⚠️ Este checklist es de la visita del <b>${esc(fechaLarga(P.f))}</b>.</span><button class="btn btn-primary sm" data-a="nueva">🔄 Empezar el de hoy</button></div>` : ''}
            <div class="row between" style="gap:10px"><div class="pv-sub">${PDV.map((g, i) => `<button class="pv-chip ${pdvSub === i ? 'on' : ''}" data-a="sub" data-v="${i}">${esc(g.g)} <small>${cnt(g)}</small></button>`).join('')}</div>${ring(pdvNota(P), 'sm')}</div>
            <p class="pv-leg">✓ Sí · ½ Regular · ✗ No · ➖ No revisar</p>
            <div class="pv-chk">${G.items.map(([id, txt]) => `<div class="pv-row"><span>${esc(txt)}</span>${tri4(id, c[id])}</div>`).join('')}</div>
            <textarea class="input" id="pv-pobs" rows="2" placeholder="Observaciones de la tienda: qué falta corregir antes de la visita…">${esc(P.obs || '')}</textarea>
            <div class="pv-acts"><button class="btn btn-primary" data-a="repv">📄 Reporte de la visita (con firma)</button><button class="btn btn-ghost" data-a="nueva">🔄 Nueva visita</button></div>
            <p class="hint">${P.f ? 'Última revisión: ' + esc(fechaLarga(P.f)) + (P.por ? ' · ' + esc(P.por) : '') : 'Aún no se ha revisado esta tienda.'}${P.arch ? ' · ✔ reporte guardado' : ''}</p></section>`;
    }
    const tri4 = (id, v) => `<span class="pv-tri">${[[1, '✓', 'g', 'Sí'], [0.5, '½', 'a', 'Regular'], [0, '✗', 'r', 'No'], [-1, '➖', 'n', 'No revisar']].map(([n, l, k, t]) => `<button class="${k} ${v === n ? 'on' : ''}" data-a="pc" data-i="${esc(id)}" data-v="${n}" title="${t}">${l}</button>`).join('')}</span>`;

    // Panel de temas: fichas para tocar (no listas que se abren y se cierran)
    function panelHTML(g, c) {
        const { A } = c, G = GRUPOS.find(x => x.id === g), ts = TEMAS.filter(T => T.g === g);
        if (topicId && TEMA[topicId] && TEMA[topicId].g === g) return topicHTML(TEMA[topicId], A);
        const ok = ts.filter(T => topicStat(T, A.t[T.id]).s === 'ok').length;
        return `<section class="card"><div class="row between" style="gap:10px"><div class="pv-sm"><h3 class="h3" style="margin:0">${G.icon} ${esc(G.nombre)}</h3><small>${ok} de ${ts.length} listos · toca un tema y hazle las preguntas</small></div>${ring(gNota(g, A), 'sm')}</div>
            <div class="pv-acts" style="margin-top:10px"><button class="btn btn-ghost" data-a="rep" data-g="${g}">📄 Reporte de avance con firma</button></div>
            <div class="pv-tiles">${ts.map(T => { const d = A.t[T.id] || {}, r = topicStat(T, d);
                return `<button class="pv-tile ${r.s}" data-a="topic" data-id="${T.id}"><span class="pv-tt"><span class="pv-n">${pad2(T.n)}</span>${ring(r.nota, 'xs')}</span><b>${esc(T.titulo)}</b><small>${esc(T.sub || T.tipo)}</small><span class="pv-st ${r.s}">${STAT_LBL[r.s]}</span>${d.ev ? '<i class="pv-clip">📎</i>' : ''}</button>`; }).join('')}</div></section>`;
    }
    // Un tema, una pregunta a la vez: pregunta → respuesta esperada → Sí / Regular / No
    function topicHTML(T, A) {
        const d = A.t[T.id] || {}, r = topicStat(T, d), n = T.items.length, G = GRUPOS.find(x => x.id === T.g);
        qi = Math.max(0, Math.min(qi, n));
        const dots = T.items.map((it, i) => { const v = d.it && d.it[it.id]; return `<button class="pv-dot ${typeof v === 'number' ? (v === 1 ? 'g' : v === 0 ? 'r' : 'a') : ''} ${qi === i ? 'cur' : ''}" data-a="dot" data-i="${i}">${i + 1}</button>`; }).join('') + `<button class="pv-dot fin ${qi === n ? 'cur' : ''}" data-a="dot" data-i="${n}">🏁</button>`;
        let body;
        if (qi < n) {
            const it = T.items[qi], v = d.it && d.it[it.id], lb = it.t === 'q' ? ['Sí', 'Regular', 'No'] : ['Cumple', 'Regular', 'No cumple'];
            body = `<div class="pv-qc"><small class="pv-qt">${it.t === 'q' ? '❓ Pregúntale' : '☑️ Verifica'} · ${qi + 1} de ${n}</small><h3 class="pv-qq">${esc(it.txt)}</h3>
                ${it.ans ? `<div class="pv-ans2"><b>Respuesta esperada</b><p>${esc(it.ans)}</p></div>` : ''}
                <div class="pv-big">${[[1, '✓', lb[0], 'g'], [0.5, '◐', lb[1], 'a'], [0, '✗', lb[2], 'r']].map(([val, ic, t, k]) => `<button class="${k} ${v === val ? 'on' : ''}" data-a="it" data-i="${it.id}" data-v="${val}"><b>${ic}</b><span>${t}</span></button>`).join('')}</div>
                <div class="row between"><button class="btn btn-ghost sm" data-a="prev" ${qi === 0 ? 'disabled' : ''}>← Anterior</button><button class="btn btn-ghost sm" data-a="skip">Saltar →</button></div></div>`;
        } else {
            const falla = T.items.filter(i => d.it && typeof d.it[i.id] === 'number' && d.it[i.id] < 1), faltan = n - r.ans;
            const sig = TEMAS.filter(x => x.g === T.g), hay = sig.findIndex(x => x.id === T.id) < sig.length - 1;
            body = `<div class="pv-res"><div class="center">${ring(r.nota, true)}</div>
                <p class="pv-rs ${r.s}">${r.s === 'ok' ? '✅ Tema dominado' : r.s === 'na' ? '➖ No se revisa este tema' : !r.ans ? '⚪ Aún sin preguntas' : '🟡 Hay que reforzar'}</p>
                ${faltan > 0 && r.ans && r.s !== 'na' ? `<p class="hint" style="text-align:center">Faltan ${faltan} pregunta(s) sin responder.</p>` : ''}
                ${falla.length ? `<div class="pv-ref"><b>🔧 Por reforzar</b><ul>${falla.map(i => `<li>${esc(i.txt)}${i.ans ? `<small>${esc(i.ans)}</small>` : ''}</li>`).join('')}</ul></div>` : ''}
                <div class="pv-flags"><label class="pv-ck"><input type="checkbox" data-a="ev" data-id="${T.id}" ${d.ev ? 'checked' : ''}> 📎 Entregó la tarea: <i>${esc(T.tarea)}</i></label>
                    <label class="pv-ck"><input type="checkbox" data-a="rl" data-id="${T.id}" ${d.rl ? 'checked' : ''}> 👁️ Confirmó "Recibido y leído"</label>
                    <label class="pv-ck"><input type="checkbox" data-a="na" data-id="${T.id}" ${d.na ? 'checked' : ''}> ➖ No revisar este tema</label></div>
                <textarea class="input pv-obs" data-id="${T.id}" rows="2" placeholder="Observación / punto de refuerzo…">${esc(d.obs || '')}</textarea>
                ${d.f ? `<small class="mute">Último trabajo: ${esc(fechaLarga(d.f))}${d.h ? ' · ' + esc(d.h) : ''}</small>` : ''}
                <div class="row between wrap" style="gap:8px;margin-top:10px"><button class="btn btn-ghost" data-a="redo">🔁 Repetir preguntas</button><button class="btn btn-primary" data-a="${hay ? 'next' : 'back'}">${hay ? 'Siguiente tema →' : '✔ Volver a los temas'}</button></div></div>`;
        }
        return `<section class="card"><div class="row between" style="gap:8px"><button class="btn btn-ghost sm" data-a="back">← ${esc(G.nombre.split(' ').slice(-1)[0])}</button><button class="btn btn-ghost sm" data-a="ficha" data-id="${T.id}">ℹ️ Ficha</button></div>
            <div class="pv-ttl"><span class="pv-n">${pad2(T.n)}</span><div class="pv-sm"><b>${esc(T.titulo)}</b><small>${esc(T.tipo)} · ${esc(T.sub || '')}</small></div>${ring(r.nota, 'sm')}</div><div class="pv-dots">${dots}</div>${body}</section>`;
    }
    function verFicha(T) {
        const m = openModal(`<h3 class="modal-title">${pad2(T.n)} · ${esc(T.titulo)}</h3><div class="pv-pts"><b>Qué se explica</b><ul>${T.puntos.map(p => `<li>${esc(p)}</li>`).join('')}</ul>${T.ofreces ? `<p><b>Cómo lo ofrece:</b> ${esc(T.ofreces)}</p>` : ''}${T.demo ? `<p><b>Demuéstralo:</b> ${esc(T.demo)}</p>` : ''}<p><b>Tarea del asesor:</b> ${esc(T.tarea)}</p></div><div class="row end" style="margin-top:12px"><button class="btn btn-primary" data-no>Cerrar</button></div>`);
        $('[data-no]', m).onclick = () => closeModal(m);
    }
    // Resumen del asesor: nota, qué trabajar, próximo trabajo y registro
    function resumenHTML(c, S) {
        const { a, A } = c, pend = S.pend, started = pend.filter(p => p.r.nota != null).sort((x, y) => x.r.nota - y.r.nota), fresh = pend.filter(p => p.r.nota == null);
        return `<section class="card"><div class="pv-kpis"><div class="pv-kpi">${ring(S.prep, true)}<span>Preparado</span></div><div class="pv-kpi n g"><b>${S.ok}</b><span>Listos</span></div><div class="pv-kpi n a"><b>${S.trab}</b><span>En trabajo</span></div><div class="pv-kpi n ${tone(S.nota)}"><b>${S.nota == null ? '—' : S.nota}</b><span>Nota promedio</span></div></div>
            <h3 class="h3" style="margin-top:14px">🔧 Qué debo trabajar</h3>
            ${started.length || fresh.length ? `<div class="pv-prl">${started.slice(0, 6).map(p => `<button class="pv-pr" data-a="goto" data-id="${p.T.id}"><span class="pv-n">${pad2(p.T.n)}</span><b>${esc(p.T.titulo)}</b><span class="pv-st trab">${p.r.nota}</span></button>`).join('')}
                ${started.length > 6 ? `<small class="mute">+ ${started.length - 6} más en trabajo</small>` : ''}
                ${fresh.length ? `<button class="pv-pr fresh" data-a="goto" data-id="${fresh[0].T.id}"><span class="pv-n">▶</span><b>${fresh.length} tema(s) por revisar</b><small>Empezar con ${esc(fresh[0].T.titulo)}</small></button>` : ''}</div>` : '<p class="pv-rs ok">🎉 Todo listo con este asesor</p>'}
            <div class="pv-prox"><label>📌 Próximo trabajo con ${esc(short(a.nombre))}</label><input type="date" class="input" id="pv-prox" value="${esc(A.prox || '')}"><small>${S.pend.length ? `Quedan ${S.pend.length} tema(s).` : 'No hace falta volver a trabajarlo.'}</small></div>
            <div class="row wrap" style="gap:8px;margin-top:10px"><button class="btn btn-ghost" data-a="sim">🎲 Simulacro de la visita</button><button class="btn btn-ghost" data-a="constancia">📲 Constancia</button></div>
            ${A.sim ? `<p class="hint">🎲 Último simulacro: <b>${A.sim.nota}</b> (${A.sim.ok}/${A.sim.tot}) el ${esc(fechaCorta(A.sim.f))}</p>` : ''}</section>
            <section class="card" id="pv-log"><p class="empty">Cargando registro…</p></section>`;
    }

    // Marcar algo en un tema: queda en el estado y en la lista de "trabajado hoy" para el próximo registro
    function touch(A, tid, work = true) {
        const d = A.t[tid] = A.t[tid] || { it: {} }; d.it = d.it || {};
        if (!work) return d;                                   // «No revisar» es una decisión, no un tema trabajado con el asesor
        d.f = todayStr(); d.h = hhmm(); d.por = me().nombre;
        A.pendLog = Array.from(new Set([...(A.pendLog || []), tid])); A.ult = todayStr();
        return d;
    }
    function reprogram(A) {
        const S = advStat(A);
        if (!S.pend.length) A.prox = ''; else if (!A.prox || A.prox < todayStr()) A.prox = addDays(todayStr(), 2);
    }

    // ---- Registro (soporte) ---------------------------------------------------------------
    async function loadLog(ymm) {
        try { LOG = (await Data.get(COL.config, `prep_${storeId}_${ymm}`)) || { sessions: {} }; } catch (e) { LOG = { sessions: {} }; }
        LOG.sessions = LOG.sessions || {};
    }
    const sessList = () => Object.values((LOG && LOG.sessions) || {}).sort((a, b) => (b.f + b.h).localeCompare(a.f + a.h));
    const tipoLbl = s => s.tipo === 'simulacro' ? '🎲 Simulacro' : s.tipo === 'rep' ? '📄 Reporte ' + ((s.rep && s.rep.lbl) || '') : s.tipo === 'visita' ? '🏬 Visita' : '📝 Sesión';
    function logHTML() {
        const base = todayStr().slice(0, 7), meses = [0, 1, 2].map(i => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i); return dstr(d).slice(0, 7); });
        const L = sessList();
        return `<div class="row between wrap" style="gap:8px"><h3 class="h3">📜 Registro de lo trabajado</h3><div class="pv-chips">${meses.map(m => `<button class="pv-chip ${ym === m ? 'on' : ''}" data-a="ym" data-v="${m}">${esc(mesLargo(m).split(' ')[0])}</button>`).join('')}</div></div>
            <p class="hint">Cada sesión queda con fecha, hora, quién la hizo, los temas, la nota y la firma del asesor. Es tu soporte si alguien dice que no lo capacitaron.</p>
            ${L.length ? `<div class="pv-logl">${L.map(s => `<div class="pv-ls"><div class="row between wrap" style="gap:6px"><b>${esc(s.adv)}${s.sinFirma && s.tipo !== 'sesion' ? ' <small class="mute">(sin firma)</small>' : ''}</b><span class="pv-st ${s.tipo === 'simulacro' ? 'trab' : 'ok'}">${tipoLbl(s)} · ${s.tipo === 'visita' ? 'cumple' : 'nota'} ${s.nota == null ? '—' : s.nota}${s.tipo === 'visita' ? '%' : ''}</span></div>
                <small>${esc(fechaLarga(s.f))} · ${esc(s.h)} · ${esc(s.via || '')} · por ${esc(s.por || '')}</small>
                <small>${s.temas && s.temas.length ? esc(s.temas.map(t => `${pad2(t.n)} ${t.t}${t.nota != null ? ' (' + t.nota + ')' : ''}${t.ev ? ' 📎' : ''}`).join(' · ')) : ''}</small>
                ${s.tipo === 'visita' ? `<small>${esc(s.tienda || '')}</small>` : ''}${s.obs ? `<small class="pv-obsl">“${esc(s.obs)}”</small>` : ''}
                <div class="row wrap" style="gap:8px;align-items:center">${s.firma ? `<img class="pv-firma" src="${s.firma}" alt="Firma">` : '<small class="mute">Sin firma</small>'}<button class="btn btn-ghost sm" data-a="constS" data-id="${esc(s.id)}">${s.tipo === 'rep' || s.tipo === 'visita' ? '📄 Ver reporte' : '📲 Constancia'}</button></div></div>`).join('')}</div>` : `<p class="empty">No hay sesiones registradas en ${esc(mesLargo(ym))}.</p>`}`;
    }
    function sigPad(m) {
        const cv = $('#pv-sig', m), cx = cv.getContext('2d'); let drawing = false, inked = false;
        const blank = () => { cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height); cx.strokeStyle = '#0F172A'; cx.lineWidth = 3; cx.lineCap = 'round'; cx.lineJoin = 'round'; };
        blank();
        const pt = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; };
        cv.addEventListener('pointerdown', e => { drawing = true; inked = true; const [x, y] = pt(e); cx.beginPath(); cx.moveTo(x, y); cv.setPointerCapture && cv.setPointerCapture(e.pointerId); e.preventDefault(); });
        cv.addEventListener('pointermove', e => { if (!drawing) return; const [x, y] = pt(e); cx.lineTo(x, y); cx.stroke(); e.preventDefault(); });
        ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => cv.addEventListener(ev, () => { drawing = false; }));
        const clr = $('#pv-clr', m); if (clr) clr.onclick = () => { blank(); inked = false; };
        return { inked: () => inked, data() { if (!inked) return ''; const t = document.createElement('canvas'); t.width = 320; t.height = 113; const c2 = t.getContext('2d'); c2.fillStyle = '#fff'; c2.fillRect(0, 0, 320, 113); c2.drawImage(cv, 0, 0, 320, 113); return t.toDataURL('image/jpeg', 0.65); } };
    }
    async function registrar(A, a) {
        const pend = (A.pendLog || []).filter(id => TEMA[id]);
        if (!pend.length) { toast('Primero trabaja algún tema con el asesor (marca ✓ o ✗).', 'warn'); return; }
        const temas = pend.map(id => { const T = TEMA[id], r = topicStat(T, A.t[id]); return { id, n: T.n, t: T.titulo, nota: r.nota, s: r.s, ev: !!(A.t[id] || {}).ev }; });
        const notas = temas.filter(t => t.nota != null).map(t => t.nota), nota = notas.length ? Math.round(notas.reduce((x, y) => x + y, 0) / notas.length) : null;
        const m = openModal(`<h3 class="modal-title">📝 Registrar sesión</h3><p class="mute"><b>${esc(a.nombre)}</b> · ${temas.length} tema(s) · nota de la sesión <b>${nota == null ? '—' : nota}</b></p>
            <div class="pv-tsum">${temas.map(t => `<span class="pv-st ${t.s}">${pad2(t.n)} ${esc(t.t)}${t.nota != null ? ' · ' + t.nota : ''}</span>`).join('')}</div>
            <label class="pv-lbl">¿Cómo se hizo?</label><select class="input" id="pv-via"><option>Presencial en el PDV</option><option>Videollamada</option><option>Llamada</option><option>WhatsApp (audio / video)</option></select>
            <label class="pv-lbl">Notas de la sesión</label><textarea class="input" id="pv-sobs" rows="3" placeholder="Qué se trabajó, qué quedó pendiente, compromisos del asesor…"></textarea>
            <label class="pv-lbl">Firma del asesor <small class="mute">(opcional, con el dedo)</small></label><canvas id="pv-sig" class="pv-sig" width="480" height="170"></canvas>
            <div class="row between" style="margin-top:6px"><button class="btn btn-ghost sm" id="pv-clr">Borrar firma</button><span class="mute" style="font-size:12px">Quedan guardados la fecha, la hora y tu nombre</span></div>
            <div class="row end wrap" style="gap:8px;margin-top:12px"><button class="btn btn-ghost" data-no>Cancelar</button><button class="btn btn-primary" data-ok>✅ Guardar registro</button></div>`);
        const sig = sigPad(m);
        $('[data-no]', m).onclick = () => closeModal(m);
        $('[data-ok]', m).onclick = async () => {
            const f = todayStr(), h = hhmm(), id = 's' + Date.now().toString(36);
            const firma = sig.data();
            const rec = { id, f, h, por: me().nombre, porId: me().userId || '', adv: a.nombre, cedula: a.cedula || '', k: a.k, via: $('#pv-via', m).value, obs: $('#pv-sobs', m).value.trim(), nota, temas, firma, tipo: 'sesion', storeId, tienda: store().tienda };
            const ymm = f.slice(0, 7); await loadLog(ymm); LOG.sessions[id] = rec; LOG.storeId = storeId; LOG.mes = ymm;
            try { await Data.set(COL.config, `prep_${storeId}_${ymm}`, { storeId, mes: ymm, sessions: { [id]: rec } }, true); } catch (e) { toast('Guardado en el equipo; se sube cuando haya conexión.', 'warn'); }
            A.pendLog = []; A.ult = f; A.last = { f, h, nota }; reprogram(A); ST.pdv = ST.pdv || {}; await saveNow();
            closeModal(m); toast('Sesión registrada ✔', 'ok'); ym = ymm; paint();
            if (await confirmBox('¿Quieres sacar la constancia de esta sesión para enviarla por WhatsApp?', 'Sí, generar')) constancia(a, [rec], `Sesión del ${fechaLarga(f)}`);
        };
    }

    // Simulacro: preguntas al azar de todo el programa (sin tocar el estado de los temas); queda en el registro
    function simulacro(A, a) {
        const pool = []; TEMAS.forEach(T => { if (topicStat(T, A.t[T.id]).s === 'na') return; T.items.filter(i => i.t === 'q').forEach(i => pool.push({ T, i })); });
        for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
        const Qs = pool.slice(0, 10), res = []; let k = 0;
        const m = openModal(`<div id="pv-simb"></div>`, { locked: true });
        const paintQ = () => {
            const box = $('#pv-simb', m);
            if (k >= Qs.length) {
                const ok = res.filter(Boolean).length, nota = Math.round(100 * ok / Qs.length);
                box.innerHTML = `<h3 class="modal-title">🎲 Simulacro terminado</h3><div class="center">${ring(nota, true)}</div><p class="mute" style="text-align:center">${ok} de ${Qs.length} respuestas correctas</p>
                    <div class="row end wrap" style="gap:8px"><button class="btn btn-ghost" data-no>Descartar</button><button class="btn btn-primary" data-ok>💾 Guardar en el registro</button></div>`;
                $('[data-no]', box).onclick = () => closeModal(m);
                $('[data-ok]', box).onclick = async () => {
                    const f = todayStr(), h = hhmm(), id = 's' + Date.now().toString(36);
                    const rec = { id, f, h, por: me().nombre, porId: me().userId || '', adv: a.nombre, cedula: a.cedula || '', k: a.k, via: 'Simulacro', obs: Qs.map((x, i) => `${res[i] ? '✓' : '✗'} ${x.T.titulo}: ${x.i.txt}`).join(' | '), nota, temas: [], firma: '', tipo: 'simulacro', storeId, tienda: store().tienda };
                    const ymm = f.slice(0, 7);
                    try { await Data.set(COL.config, `prep_${storeId}_${ymm}`, { storeId, mes: ymm, sessions: { [id]: rec } }, true); } catch (e) { }
                    A.sim = { f, nota, ok, tot: Qs.length }; A.ult = f; await saveNow(); closeModal(m); toast('Simulacro guardado ✔', 'ok'); paint();
                };
                return;
            }
            const { T, i } = Qs[k];
            box.innerHTML = `<div class="row between"><span class="pv-st trab">Pregunta ${k + 1} de ${Qs.length}</span><button class="btn btn-ghost sm" data-no>Salir</button></div>
                <p class="mute" style="margin-top:10px">${esc(T.titulo)}</p><h3 class="pv-simq">${esc(i.txt)}</h3>
                <details class="pv-ans"><summary>Ver respuesta esperada</summary><p>${esc(i.ans || '')}</p></details>
                <div class="row" style="gap:10px;margin-top:14px"><button class="btn pv-bad" data-r="0">✗ No supo</button><button class="btn pv-good" data-r="1">✓ Respondió bien</button></div>`;
            $('[data-no]', box).onclick = () => closeModal(m);
            $$('[data-r]', box).forEach(b => b.onclick = () => { res[k] = b.dataset.r === '1'; k++; paintQ(); });
        };
        paintQ();
    }

    // ---- Reportes con firma y fecha del asesor (constancia de preparación) ---------------------
    const REP_LBL = { portafolio: 'Marca', duelos: 'Competencia', ejecucion: 'Venta', mercado: 'Mercado' };
    const mkRec = (a, extra) => ({ id: 's' + Date.now().toString(36) + Math.floor(Math.random() * 99), f: todayStr(), h: hhmm(), por: me().nombre, porId: me().userId || '', adv: a ? a.nombre : '(sin firma)', cedula: a ? a.cedula || '' : '', k: a ? a.k : '', storeId, tienda: store().tienda, via: 'Reporte', ...extra });
    async function guardarRec(rec) {
        const ymm = rec.f.slice(0, 7);
        try { await Data.set(COL.config, `prep_${storeId}_${ymm}`, { storeId, mes: ymm, sessions: { [rec.id]: rec } }, true); } catch (e) { toast('Guardado en el equipo; se sube cuando haya conexión.', 'warn'); }
        ym = ymm;
    }
    // Pide la firma del asesor (o marca "sin firma" para el trabajo a distancia) y entrega el resultado
    function pedirFirma({ titulo, fijo, elegir, onOk }) {
        const st = store(), L = advList(st);
        if (!L.length) return toast('Agrega un asesor para firmar la constancia.', 'warn');
        const m = openModal(`<h3 class="modal-title">✍️ Constancia de preparación</h3><p class="mute">${esc(titulo)}</p>
            ${elegir ? `<label class="pv-lbl">Asesor que firma</label><select class="input" id="pv-fa">${L.map(a => `<option value="${esc(a.k)}" ${a.k === advK ? 'selected' : ''}>${esc(a.nombre)}</option>`).join('')}</select>` : `<p><b>${esc(fijo.nombre)}</b></p>`}
            <label class="pv-lbl">Firma del asesor <small class="mute">(con el dedo)</small></label><canvas id="pv-sig" class="pv-sig" width="480" height="170"></canvas>
            <div class="row between" style="margin-top:6px"><button class="btn btn-ghost sm" id="pv-clr">Borrar firma</button><span class="mute" style="font-size:12px">Queda la fecha y la hora de hoy</span></div>
            <label class="pv-ck" style="margin-top:10px"><input type="checkbox" id="pv-nosig"> Sin firma (trabajo a distancia): queda registrado como no firmado</label>
            <label class="pv-lbl">Notas (opcional)</label><textarea class="input" id="pv-fobs" rows="2" placeholder="Compromisos del asesor, observaciones…"></textarea>
            <div class="row end wrap" style="gap:8px;margin-top:12px"><button class="btn btn-ghost" data-no>Cancelar</button><button class="btn btn-primary" data-ok>📄 Generar reporte</button></div>`);
        const sig = sigPad(m);
        $('[data-no]', m).onclick = () => closeModal(m);
        $('[data-ok]', m).onclick = async () => {
            const firma = sig.data(), sin = $('#pv-nosig', m).checked;
            if (!firma && !sin) return toast('Pide la firma del asesor o marca "Sin firma".', 'warn');
            const a = elegir ? L.find(x => x.k === $('#pv-fa', m).value) : fijo;
            const obs = $('#pv-fobs', m).value.trim(); closeModal(m);
            await onOk({ a, firma, obs });
        };
    }
    function reportePanel(g, c) {
        const G = GRUPOS.find(x => x.id === g);
        pedirFirma({ titulo: `Reporte de avance · ${G.nombre}`, fijo: c.a, onOk: async ({ a, firma, obs }) => {
            const A = A_of(a), ts = TEMAS.filter(T => T.g === g), ref = [];
            const rows = ts.map(T => { const d = A.t[T.id] || {}, r = topicStat(T, d); T.items.forEach(i => { const v = d.it && d.it[i.id]; if (typeof v === 'number' && v < 1) ref.push({ t: T.titulo, q: i.txt, a: i.ans || '', v }); }); return { n: T.n, t: T.titulo, s: r.s, nota: r.nota, f: d.f || '', ev: !!d.ev }; });
            const base = rows.filter(r => r.s !== 'na'), notas = rows.filter(r => r.nota != null).map(r => r.nota), nota = notas.length ? Math.round(notas.reduce((x, y) => x + y, 0) / notas.length) : null;
            const rec = mkRec(a, { tipo: 'rep', nota, temas: [], firma, sinFirma: !firma, obs, rep: { g, lbl: REP_LBL[g], nombre: G.nombre, rows, listos: base.filter(r => r.s === 'ok').length, base: base.length, nota, ev: rows.filter(r => r.ev).length, ref: ref.slice(0, 10) } });
            await guardarRec(rec); toast('Reporte guardado en el registro ✔', 'ok'); mostrarReporte(rec);
        } });
    }
    function visitaRec(a, firma, obs, sin) {
        const P = ST.pdv, c = P.c || {}, vals = PDV.flatMap(g => g.items.map(i => c[i[0]]));
        return mkRec(a, { tipo: 'visita', via: 'Visita al PDV', nota: pdvPct(P), temas: [], firma, sinFirma: sin || !firma, obs,
            chk: { pct: pdvPct(P), si: vals.filter(v => v === 1).length, reg: vals.filter(v => v === 0.5).length, no: vals.filter(v => v === 0).length, na: vals.filter(v => v === -1).length, sin: vals.filter(v => typeof v !== 'number').length, vobs: P.obs || '', groups: PDV.map(g => ({ g: g.g, items: g.items.map(([id, txt]) => [txt, typeof c[id] === 'number' ? c[id] : null]) })) } });
    }
    function reporteVisita() {
        pedirFirma({ titulo: 'Reporte del checklist de la visita', elegir: true, onOk: async ({ a, firma, obs }) => {
            const rec = visitaRec(a, firma, obs, false); await guardarRec(rec); ST.pdv.arch = true; ST.pdv.lastRep = rec.id; saveSoon();
            toast('Reporte guardado en el registro ✔', 'ok'); mostrarReporte(rec); paint();
        } });
    }
    async function nuevaVisita(silencio) {
        const P = ST.pdv, hay = PDV_IDS.some(i => typeof (P.c || {})[i] === 'number');
        if (!silencio && !(await confirmBox(hay && !P.arch ? 'Se guarda en el registro el checklist actual (sin firma) y se empieza uno nuevo para hoy.' : 'Se empieza un checklist nuevo para la visita de hoy.', 'Sí, nueva visita'))) return;
        if (hay && !P.arch) await guardarRec(visitaRec(null, '', '', true));
        ST.pdv = { c: {}, obs: '' }; saveSoon(); paint();
    }
    function mostrarReporte(rec) {
        const nom = rec.tipo === 'visita' ? 'Checklist de visita' : 'Reporte de avance · ' + ((rec.rep && rec.rep.nombre) || '');
        const m = openModal(`<h3 class="modal-title">📄 ${esc(nom)}</h3><p class="mute">${esc(rec.tipo === 'visita' ? rec.tienda : rec.adv)} · ${esc(fechaLarga(rec.f))}${rec.sinFirma ? ' · sin firma' : ' · firmado'}</p>${actionBarHTML()}`, { wide: true });
        ReportActions.bind(m, {
            title: nom + ' · Central de Operaciones', noStore: true, validate: () => null,
            filename: () => `${rec.tipo === 'visita' ? 'Checklist_visita_' + slug(rec.tienda) : 'Avance_' + ((rec.rep && rec.rep.lbl) || '') + '_' + slug(rec.adv)}_${rec.f}.png`,
            build: stage => buildReporteCanvas(stage, rec)
        });
    }

    // ---- Constancia en imagen -----------------------------------------------------------------
    async function constancia(a, sesiones, titulo) {
        const st = store(), A = A_of(a), S = advStat(A), autor = me();
        const m = openModal(`<h3 class="modal-title">📲 Constancia de capacitación</h3><p class="mute">${esc(a.nombre)} · ${esc(titulo || '')}</p>${actionBarHTML()}`, { wide: true });
        ReportActions.bind(m, {
            title: 'Constancia de capacitación · Central de Operaciones', noStore: true,
            validate: () => null,
            filename: () => `Constancia_${slug(a.nombre)}_${todayStr()}.png`,
            build: stage => { const el = buildConstanciaCanvas(stage, { st, a, A, S, sesiones, autor, titulo }); return el; }
        });
    }
    async function constanciaMes(a) {
        await loadLog(ym); const L = sessList().filter(s => s.k === a.k).reverse();
        if (!L.length) { toast('No hay sesiones de este asesor en ' + mesLargo(ym), 'warn'); return; }
        constancia(a, L, mesLargo(ym));
    }

    function paint() {
        if (!view) return;
        const keepY = window.scrollY;
        view.innerHTML = scr === 'home' ? homeHTML() : storeHTML();
        if (scr === 'store' && tab === 'resumen') loadLog(ym).then(() => { const b = $('#pv-log', view); if (b) b.innerHTML = logHTML(); });
        window.scrollTo(0, keepY);
    }
    async function openStore(id) {
        storeId = id; scr = 'store'; tab = 'pdv'; topicId = ''; pdvSub = 0; ym = todayStr().slice(0, 7);
        try { localStorage.setItem('prep_last', id); } catch (e) { }
        view.innerHTML = '<div class="card empty">Cargando tienda…</div>'; await loadStore(id); paint(); window.scrollTo(0, 0);
    }

    // ---- Eventos -------------------------------------------------------------------------------
    async function onClick(e) {
        const b = e.target.closest('[data-a]'); if (!b || !view.contains(b)) return;
        const a = b.dataset.a, st = store();
        if (a === 'filtro') { filtro = b.dataset.v; return paint(); }
        if (a === 'store') return openStore(b.dataset.sid);
        if (a === 'home') { await saveNow(); scr = 'home'; topicId = ''; await loadHome(); return paint(); }
        if (a === 'adv') { await openStore(b.dataset.sid); advK = b.dataset.k; tab = 'resumen'; return paint(); }
        if (a === 'tab') { tab = b.dataset.v; topicId = ''; paint(); return window.scrollTo(0, 0); }
        if (a === 'sub') { pdvSub = +b.dataset.v; return paint(); }
        if (a === 'ym') { ym = b.dataset.v; return paint(); }
        if (!st || !ST) return;
        if (a === 'pick') { advK = b.dataset.k; topicId = ''; return paint(); }
        if (a === 'addadv') {
            const m = openModal(`<h3 class="modal-title">➕ Agregar asesor</h3><p class="mute">Solo para este panel (no cambia la malla ni los asesores de la tienda).</p><label class="pv-lbl">Nombre completo</label><input class="input" id="pv-an"><label class="pv-lbl">Cédula (opcional)</label><input class="input" id="pv-ac" inputmode="numeric"><div class="row end" style="margin-top:12px"><button class="btn btn-ghost" data-no>Cancelar</button><button class="btn btn-primary" data-ok>Agregar</button></div>`);
            $('[data-no]', m).onclick = () => closeModal(m);
            $('[data-ok]', m).onclick = () => { const n = $('#pv-an', m).value.trim(), c = $('#pv-ac', m).value.trim(); if (!n) return toast('Escribe el nombre.', 'warn'); const k = advKey({ nombre: n, cedula: c }); ST.advisors[k] = { nombre: n, cedula: c, t: {}, extra: true }; advK = k; saveSoon(); closeModal(m); paint(); };
            return;
        }
        if (a === 'pc') {
            const P = ST.pdv; P.c = P.c || {}; const i = b.dataset.i, v = +b.dataset.v;
            if (P.c[i] === v) delete P.c[i]; else P.c[i] = v; P.f = todayStr(); P.por = me().nombre; P.arch = false; saveSoon(); return paint();
        }
        if (a === 'repv') return reporteVisita();
        if (a === 'nueva') return nuevaVisita();
        if (a === 'rep') { const c0 = cur(); return c0 && reportePanel(b.dataset.g, c0); }
        if (a === 'constS') { const s = (LOG.sessions || {})[b.dataset.id]; if (!s) return; if (s.tipo === 'rep' || s.tipo === 'visita') return mostrarReporte(s); const a2 = advList(st).find(x => x.k === s.k) || { k: s.k, nombre: s.adv, cedula: s.cedula }; return constancia(a2, [s], `${s.tipo === 'simulacro' ? 'Simulacro' : 'Sesión'} del ${fechaLarga(s.f)}`); }
        const c = cur(); if (!c) return; const { a: ad, A } = c;
        if (a === 'topic') { openTopic(b.dataset.id, A); paint(); return window.scrollTo(0, 0); }
        if (a === 'goto') { tab = TEMA[b.dataset.id].g; openTopic(b.dataset.id, A); paint(); return window.scrollTo(0, 0); }
        if (a === 'back') { topicId = ''; paint(); return window.scrollTo(0, 0); }
        if (a === 'dot') { qi = +b.dataset.i; return paint(); }
        if (a === 'prev') { qi--; return paint(); }
        if (a === 'skip') { qi++; return paint(); }
        if (a === 'ficha') return verFicha(TEMA[b.dataset.id]);
        if (a === 'it') {
            const T = TEMA[topicId]; if (!T) return;
            const d = touch(A, topicId); d.it[b.dataset.i] = +b.dataset.v; d.nota = topicStat(T, d).nota; reprogram(A); saveSoon();
            qi = Math.min(qi + 1, T.items.length); return paint();
        }
        if (a === 'redo') { const d = touch(A, topicId); d.it = {}; d.nota = null; reprogram(A); saveSoon(); qi = 0; return paint(); }
        if (a === 'next') { const L = TEMAS.filter(x => x.g === TEMA[topicId].g), i = L.findIndex(x => x.id === topicId); if (L[i + 1]) openTopic(L[i + 1].id, A); else topicId = ''; paint(); return window.scrollTo(0, 0); }
        if (a === 'reg') return registrar(A, ad);
        if (a === 'sim') return simulacro(A, ad);
        if (a === 'constancia') return constanciaMes(ad);
    }
    function onInput(e) {
        const t = e.target;
        if (t.id === 'pv-q') { q = t.value; const pos = t.selectionStart; paint(); const n = $('#pv-q', view); if (n) { n.focus(); n.setSelectionRange(pos, pos); } return; }
        if (!ST) return;
        if (t.id === 'pv-pobs') { ST.pdv.obs = t.value; ST.pdv.f = todayStr(); ST.pdv.por = me().nombre; ST.pdv.arch = false; saveSoon(); return; }
        if (t.classList.contains('pv-obs')) { const c = cur(); if (!c) return; const d = touch(c.A, t.dataset.id); d.obs = t.value; saveSoon(); }
    }
    async function onChange(e) {
        const t = e.target;
        if (t.id === 'pv-fecha') { CFG.fecha = t.value; try { await Data.set(COL.config, 'prep_cfg', { fecha: t.value, updatedAt: Date.now(), updatedBy: me().nombre }, true); } catch (er) { } return paint(); }
        if (t.id === 'pv-prox') { const c = cur(); if (c) { c.A.prox = t.value; saveSoon(); } return; }
        if (t.dataset && ['ev', 'rl', 'na'].includes(t.dataset.a)) { const c = cur(); if (!c) return; const d = touch(c.A, t.dataset.id, t.dataset.a !== 'na'); d[t.dataset.a] = t.checked; reprogram(c.A); saveSoon(); paint(); }
    }

    async function render(v) {
        if (!canPrep()) { v.innerHTML = '<div class="card empty">No tienes acceso a este panel.</div>'; return; }
        view = v; scr = 'home'; storeId = ''; ST = null; topicId = ''; v.innerHTML = '<div class="card empty">Cargando preparación de visita…</div>';
        await loadHome();
        // Abre directo la última tienda trabajada: lo primero que se ve es el checklist de la tienda
        let last = ''; try { last = localStorage.getItem('prep_last') || ''; } catch (e) { }
        if (last && scopedStores().some(s => s.id === last)) await openStore(last); else paint();
        if (!v._pv) {
            v._pv = 1;
            v.addEventListener('click', e => { if (e.target.closest('input[type=checkbox][data-a]')) return; onClick(e); });
            v.addEventListener('input', onInput); v.addEventListener('change', onChange);
        }
    }
    return { render, TEMAS, GRUPOS, PDV, topicStat, advStat, pdvPct };
})();
registerModule('prep', Prep);

// Imagen de la constancia (para WhatsApp): sesiones, estado por tema y firmas del asesor
function buildConstanciaCanvas(stage, d) {
    const { st, a, A, S, sesiones, autor } = d, dash = '—';
    const el = document.createElement('div'); el.className = 'rp rp-m3 rp-cons';
    const T = Prep.TEMAS, tt = A.t || {};
    const filas = sesiones.map(s => `<tr><td class="l"><b>${esc(fechaCorta2(s.f))}</b><br><small>${esc(s.h || '')}</small></td><td class="l">${esc(s.via || '')}<br><small>por ${esc(s.por || '')}</small></td><td class="l">${s.tipo === 'simulacro' ? 'Simulacro de preguntas al azar' : s.tipo === 'rep' ? 'Reporte de avance · ' + esc((s.rep || {}).nombre || '') : s.tipo === 'visita' ? 'Checklist de la visita · cumple ' + s.nota + '%' : esc((s.temas || []).map(t => `${String(t.n).padStart(2, '0')} ${t.t}`).join(' · '))}</td><td class="c-tot">${s.nota == null ? dash : s.nota}</td><td>${s.firma ? `<img src="${s.firma}" style="height:46px">` : dash}</td></tr>`).join('');
    const estado = T.map(t => { const r = Prep.topicStat(t, tt[t.id]), x = tt[t.id] || {}; return `<tr><td class="l">${String(t.n).padStart(2, '0')} · ${esc(t.titulo)}</td><td class="${r.s === 'ok' ? 'g' : r.s === 'na' ? '' : r.s === 'trab' ? 'a' : 'r'}">${r.s === 'ok' ? 'Listo' : r.s === 'trab' ? 'En trabajo' : r.s === 'na' ? 'No aplica' : 'Por revisar'}</td><td>${r.nota == null ? dash : r.nota}</td><td>${x.f ? esc(fechaCorta2(x.f)) : dash}</td><td>${x.ev ? '📎 Sí' : dash}</td></tr>`; }).join('');
    el.innerHTML = `
    <div class="rp-bar"></div>
    <header class="rp-head"><img class="rp-logo" src="${LOGO_INFINIX}" alt="Infinix">
        <div class="rp-head-mid"><div class="rp-kicker">CONSTANCIA DE CAPACITACIÓN · FORMACIÓN</div><div class="rp-title">${esc(a.nombre.toUpperCase())}</div>
        <div class="rp-sub">${a.cedula ? 'CC ' + esc(a.cedula) + ' · ' : ''}${esc(st.tienda)} · ${esc(d.titulo || '')}</div></div>
        <div class="rp-chain z-stamp"><b>${S.prep}%</b><span>PREPARADO</span></div></header>
    <section class="rp-dash four">
        <div class="dcard"><div class="dcard-t">TEMAS LISTOS</div><div class="center big-num" style="color:${THEME.green}">${S.ok}/${S.base}</div><div class="dfoot">Programa de 24 temas</div></div>
        <div class="dcard"><div class="dcard-t">NOTA PROMEDIO</div><div class="center big-num">${S.nota == null ? dash : S.nota}</div><div class="dfoot">Escala 0–100</div></div>
        <div class="dcard"><div class="dcard-t">SESIONES</div><div class="center big-num">${sesiones.length}</div><div class="dfoot">En este documento</div></div>
        <div class="dcard"><div class="dcard-t">CON EVIDENCIA 📎</div><div class="center big-num">${S.ev}</div><div class="dfoot">Tareas entregadas</div></div>
    </section>
    <div class="rp-sec">SESIONES DE TRABAJO (FECHA, HORA Y RESPONSABLE)</div>
    <table class="rp-tbl"><thead><tr><th class="l">FECHA</th><th class="l">VÍA</th><th class="l">TEMAS TRABAJADOS</th><th>NOTA</th><th>FIRMA</th></tr></thead><tbody>${filas}</tbody></table>
    <div class="rp-sec">ESTADO POR TEMA A LA FECHA</div>
    <table class="rp-tbl"><thead><tr><th class="l">TEMA</th><th>ESTADO</th><th>NOTA</th><th>ÚLTIMO TRABAJO</th><th>TAREA</th></tr></thead><tbody>${estado}</tbody></table>
    <footer class="rp-foot"><span>Registro generado el ${esc(fechaLarga(todayStr()))} por <b>${esc(autor.nombre)}</b> · ${esc(ROLES[autor.rol].label)}. Cada sesión conserva su fecha, hora, responsable, notas y la firma del asesor cuando la dio.</span><b>Infinix · Central de Operaciones</b></footer>
    <div class="rp-bar"></div>`;
    stage.appendChild(el); return el;
}
// Imagen del reporte con firma y fecha del asesor: avance por panel de conocimiento o checklist de la visita
function buildReporteCanvas(stage, s) {
    const dash = '—', el = document.createElement('div'); el.className = 'rp rp-m3 rp-cons';
    const kp = (t, v, f, col) => `<div class="dcard"><div class="dcard-t">${t}</div><div class="center big-num" ${col ? `style="color:${col}"` : ''}>${v}</div><div class="dfoot">${f}</div></div>`;
    const cc = s.cedula ? 'CC ' + esc(s.cedula) + ' · ' : '';
    const firma = `<div class="rp-sec">CONSTANCIA DE PREPARACIÓN · FIRMA DEL ASESOR</div>
        <div style="display:flex;gap:18px;align-items:flex-end;padding:10px 8px 6px;flex-wrap:wrap">
            <div style="flex:1.3;min-width:220px;text-align:center">${s.firma ? `<img src="${s.firma}" style="height:78px;max-width:100%">` : '<div style="height:78px;display:flex;align-items:center;justify-content:center;color:#94A3B8;font-style:italic">Sin firma (trabajo a distancia)</div>'}
                <div style="border-top:2px solid #0F172A;margin-top:4px;padding-top:4px"><b>${esc(s.adv)}</b><br><small>${cc}Asesor · ${esc(s.tienda || '')}</small></div></div>
            <div style="flex:1;min-width:170px"><small style="color:#64748B;font-weight:800">FECHA Y HORA</small><br><b style="font-size:17px">${esc(fechaLarga(s.f))}</b><br><b>${esc(s.h || '')}</b></div>
            <div style="flex:1;min-width:170px"><small style="color:#64748B;font-weight:800">FORMADOR RESPONSABLE</small><br><b>${esc(s.por || '')}</b><br><small>Formación · Infinix</small></div></div>`;
    const pie = `<footer class="rp-foot"><span>Constancia generada el ${esc(fechaLarga(s.f))} a las ${esc(s.h || '')} por <b>${esc(s.por || '')}</b>. ${s.sinFirma ? 'Trabajo a distancia: sin firma del asesor.' : 'Firmada por el asesor en el momento de la preparación.'}</span><b>Infinix · Central de Operaciones</b></footer>`;
    const obs = t => t ? `<div class="rp-sec">OBSERVACIONES</div><p style="margin:6px 10px 10px;font-size:14px;line-height:1.4">${esc(t)}</p>` : '';
    if (s.tipo === 'visita') {
        const C = s.chk || {}, col = { 1: ['g', '✓ Sí'], 0.5: ['a', '½ Regular'], 0: ['r', '✗ No'], '-1': ['', '➖ No aplica'] };
        el.innerHTML = `<div class="rp-bar"></div>
        <header class="rp-head"><img class="rp-logo" src="${LOGO_INFINIX}" alt="Infinix"><div class="rp-head-mid"><div class="rp-kicker">CHECKLIST DE VISITA · PUNTO DE VENTA</div><div class="rp-title">${esc((s.tienda || '').toUpperCase())}</div>
            <div class="rp-sub">${esc(fechaLarga(s.f))} · ${esc(s.h || '')} · Formador: ${esc(s.por || '')}</div></div><div class="rp-chain z-stamp"><b>${C.pct == null ? dash : C.pct + '%'}</b><span>CUMPLE</span></div></header>
        <section class="rp-dash four">${kp('CUMPLIMIENTO', (C.pct == null ? dash : C.pct + '%'), 'Del checklist', '#047857')}${kp('EN ORDEN', C.si || 0, 'Puntos con Sí', '#047857')}${kp('POR MEJORAR', C.reg || 0, 'Puntos en Regular', '#B45309')}${kp('A CORREGIR', C.no || 0, 'Puntos con No', '#DC2626')}</section>
        ${(C.groups || []).map(g => `<div class="rp-sec">${esc(g.g.toUpperCase())}</div><table class="rp-tbl"><tbody>${g.items.map(([t, v]) => { const x = v == null ? ['', dash + ' Sin revisar'] : col[String(v)]; return `<tr><td class="l">${esc(t)}</td><td class="${x[0]}" style="width:130px"><b>${x[1]}</b></td></tr>`; }).join('')}</tbody></table>`).join('')}
        ${obs([C.vobs, s.obs].filter(Boolean).join(' · '))}${firma}${pie}<div class="rp-bar"></div>`;
    } else {
        const R = s.rep || { rows: [], ref: [] }, nm = { ok: ['g', 'Listo'], trab: ['a', 'En trabajo'], sin: ['r', 'Por revisar'], na: ['', 'No aplica'] };
        el.innerHTML = `<div class="rp-bar"></div>
        <header class="rp-head"><img class="rp-logo" src="${LOGO_INFINIX}" alt="Infinix"><div class="rp-head-mid"><div class="rp-kicker">REPORTE DE AVANCE · ${esc((R.nombre || '').toUpperCase())}</div><div class="rp-title">${esc((s.adv || '').toUpperCase())}</div>
            <div class="rp-sub">${cc}${esc(s.tienda || '')} · ${esc(fechaLarga(s.f))}</div></div><div class="rp-chain z-stamp"><b>${R.nota == null ? dash : R.nota}</b><span>NOTA</span></div></header>
        <section class="rp-dash four">${kp('TEMAS LISTOS', `${R.listos}/${R.base}`, 'Nota de 80 o más', '#047857')}${kp('NOTA DEL PANEL', R.nota == null ? dash : R.nota, 'Sí 100 · Regular 50 · No 0')}${kp('REVISADOS', R.rows.filter(r => r.nota != null).length, 'Con preguntas hechas')}${kp('CON EVIDENCIA 📎', R.ev, 'Tareas entregadas')}</section>
        <div class="rp-sec">AVANCE POR TEMA</div>
        <table class="rp-tbl"><thead><tr><th class="l">TEMA</th><th>ESTADO</th><th>NOTA</th><th>ÚLTIMO TRABAJO</th><th>TAREA</th></tr></thead><tbody>${R.rows.map(r => `<tr><td class="l">${String(r.n).padStart(2, '0')} · ${esc(r.t)}</td><td class="${nm[r.s][0]}"><b>${nm[r.s][1]}</b></td><td>${r.nota == null ? dash : r.nota}</td><td>${r.f ? esc(fechaCorta2(r.f)) : dash}</td><td>${r.ev ? '📎 Sí' : dash}</td></tr>`).join('')}</tbody></table>
        ${R.ref && R.ref.length ? `<div class="rp-sec">POR REFORZAR</div><table class="rp-tbl"><tbody>${R.ref.map(x => `<tr><td class="l"><b>${esc(x.t)}</b><br>${esc(x.q)}</td><td class="${x.v === 0 ? 'r' : 'a'}" style="width:90px"><b>${x.v === 0 ? '✗ No' : '½ Regular'}</b></td></tr>`).join('')}</tbody></table>` : ''}
        ${obs(s.obs)}${firma}${pie}<div class="rp-bar"></div>`;
    }
    stage.appendChild(el); return el;
}
const fechaCorta2 = s => { if (!s) return ''; const d = parseD(s); return `${d.getDate()} ${MESES[d.getMonth()].slice(0, 3)} ${d.getFullYear()}`; };
