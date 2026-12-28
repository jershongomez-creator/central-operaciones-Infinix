# Infinix · Central de Operaciones v1.9

Aplicación web (PWA) de ejecución retail de Infinix para tiendas, supervisores, formadores, coordinadores y gerencia. Funciona en computador y en celular, en el navegador o instalada como app.

Trae **13 zonas y 238 puntos de venta** de las 7 cadenas (Éxito, Alkosto, Ktronix, Falabella, Cencosud, WOM y Olímpica) con el **target de noviembre** (HC, meta por referencia, ROI base y KPI de comisión), los **asesores con su meta individual** (Valle, Eje Cafetero y Santander), el **inventario al 17 de noviembre** y la **venta DCR del 1 al 17 de noviembre** ya cargada.

> **Regla de oro:** la app solo trabaja con las 7 cadenas. Al cargar cualquier data plana, las filas de IR u otros canales se ignoran solas.

## 1. Usuarios

Todos los usuarios de staff entran con **código DCR + contraseña** (pestaña "Acceso Administrativo"). Para cambiar la contraseña: "Registrarme / Cambiar contraseña", escribir el código DCR, la contraseña actual y la nueva.

### Usuarios base (fijos: no se borran al restaurar los datos de prueba)

| Código DCR | Contraseña | Cargo | Alcance |
|---|---|---|---|
| `ADMIN` | `Admin2026*` | Administrador (único) | Todo el país |
| `SUPERVISOR` | `Supervisor2026` | Supervisor genérico | Zona SANTANDER |
| `FORMADOR` | `Formador2026` | Formador genérico | Zona SANTANDER |
| `COORDINADOR` | `Coordinador2026` | Coordinador genérico | Regional SUROCCIDENTE |
| `GERENTE` | `Gerente2026` | Gerente genérico | Nacional |

**Lo primero al pasar a producción: entrar con `ADMIN` y cambiar su contraseña.** El Administrador no aparece en la lista de cargos del registro.

### Tiendas

Cada PDV entra eligiendo su nombre y con la clave de tiendas `Infinix2026` (o la clave propia que le ponga el supervisor).

### Registro de personas nuevas

La persona escribe su código DCR y la clave inicial de su cargo; la app pasa al registro (cargo, nombre, zona o regional, contraseña personal).

| Cargo | Clave inicial |
|---|---|
| Supervisor | `Super2026` |
| Formador | `Forma2026` |
| Coordinador | `Coord2026` |
| Gerente | `Geren2026` |

El Administrador las cambia en Gestión › Configuración.

## 2. Qué ve cada cargo

| Cargo | Módulos | Alcance |
|---|---|---|
| Tienda (PDV) | Cierre diario, Calculadora, Simulador | Su tienda |
| Supervisor | Análisis de zona (**solo venta**: sin evaluaciones ni fichas), Plan de trabajo, Visita PDV, Central de reportes, Simulador, Gestión | Su zona |
| Formador | Análisis de zona (completo: venta + evaluaciones + tarjetas de asesor), Evaluaciones, Plan de trabajo, Visita PDV, Central de reportes, Simulador, Gestión | Su zona |
| Coordinador | Análisis de zona (estatus completo de asesores con foco), Central de reportes (incluye avance de supervisores y formadores), Evaluaciones, Simulador, Gestión. **No hace plan de trabajo ni visita.** | Su regional (todas sus zonas) |
| Gerente | Central de reportes, Análisis de zona, Simulador, Gestión | Nacional o su regional |
| Administrador | Todo | Nacional |

**Gestión (todos los cargos menos la tienda), dentro de su alcance:** crear, editar y eliminar tiendas; asesores (agregar, quitar/retirar, reactivar, mover de tienda, meta del mes de cada uno); HC, target por referencia, competencia y accesorios; inventario y foco; contraseña de cada tienda (asignar una nueva o volver a la clave inicial). Coordinador y Gerente además zonas, equipo y Configuración (claves iniciales, cadenas, radar, tasas, plan comisional). Solo el Administrador cambia la clave del Administrador y maneja los datos de demostración.

La tienda solo configura lo básico de su PDV (asesores, targets e inventario en ⚙️ Ajustes).

## 3. Data del mes (v1.6) y actualización

La primera vez que cualquier usuario abre la v1.6, la app actualiza sola todas las tiendas con la data de noviembre (targets, HC, KPI, asesores, inventario) y **borra la data de demostración** (cierres, planes, visitas y usuarios demo). Lo propio de cada tienda (asesores retirados, foco, contraseña) se respeta. Se hace una sola vez por versión de data (`SEED_VERSION` en `opscore-seed.js`).

- La venta precargada (`opscore-snap.js`, DCR al 17-nov) se usa mientras la zona no tenga una data más nueva. Al cargar una DCR nueva en Análisis de zona, **queda guardada de una vez** para todos los usuarios de la zona.
- La venta de la competencia queda en cero: se digita a mano en los cierres diarios.
- Las cédulas no van en el código (es público): llegan con la DCR que se carga.
- Para regenerar la data de otro mes: `build/build_seed.py` con el target, el seguimiento y el inventario nuevos.

## 4. Análisis de zona

1. Descarga el **Shop Sales Query** (DCR) completo del país y súbelo con "Cargar data plana". La app reconoce las columnas solas (Shop ID, Shop Name, Uploader, Market Name, Sales Qty, Sales Date, Supervisor Name, Sales Region 3, Product Category, Position…).
2. Cada persona ve solo lo suyo: el supervisor su zona, el coordinador su regional (con selector "Regional" o cada zona), el Administrador todo el país.
3. Las tiendas se cruzan por **Shop ID** (exacto). Archivos de otro formato también sirven: se cruzan por nombre y lo que no cruce se asigna a mano.
4. **Configuración inicial:** target del mes, HC y **foco de la semana** por PDV (referencia + nota). El foco en blanco se calcula solo (mayor brecha frente al target).
5. Sale el reporte de zona (imagen), la lectura, las recomendaciones y los PDV a visitar; al elegirlos, "Crear plan de trabajo" abre el plan ya lleno.

Al compartir o guardar el reporte, la data queda guardada por zona y mes: la usan el plan de trabajo, la calculadora y las evaluaciones.

### Cadenas de trabajo (v1.4)

La data nacional trae retail, IR, WOM e independientes. Con el botón **🏷️ Cadenas** del análisis eliges cuáles se trabajan:

- **Administrador:** la selección es global. Las cadenas que desmarques (por ejemplo IR o las independientes) salen del análisis de zona, la central de reportes, la selección de tiendas del plan y la visita, y las evaluaciones, **en toda la app**. Su data **queda guardada**: si las vuelves a marcar, regresan sin recargar el archivo. También se cambia en Gestión › Configuración › Cadenas de trabajo. En Gestión › Tiendas las tiendas excluidas siguen apareciendo con la etiqueta *fuera de trabajo*.
- **Supervisor, formador, coordinador y gerente:** el botón solo cambia **su vista** (dentro de lo que el administrador dejó activo) y queda recordado en su equipo.
- "Solo las 7 oficiales" deja Éxito, Alkosto, Ktronix, Falabella, Cencosud, WOM y Olímpica. Cada cadena muestra sus PDV y las unidades que trae la data.

### Asesores activos y retirados (v1.4)

En **🎯 Configuración inicial › 👥 Asesores activos** (supervisor, formador, coordinador y administrador) aparece, por tienda, la lista de asesores que trae la data. Si alguien renuncia, **desmárcalo**:

- **Sus unidades siguen contando** en la venta de la tienda y de la zona (tienda con 50 uds = 30 de un asesor activo + 20 del retirado: sigue en 50 y el cumplimiento no cambia).
- Deja de aparecer como asesor en el ranking, el HC (cuando no está fijado a mano), la calculadora (el target ya no se reparte con él), las evaluaciones pendientes y el plan de trabajo.
- En el ranking se muestra "+20 de retirados" y bajo los indicadores una nota con el total de unidades de retirados.
- Se puede **volver a marcar** en cualquier momento. Al cargar data nueva, el retirado sigue retirado aunque siga apareciendo en el archivo; un asesor nuevo en la data aparece activo.
- El retirado se identifica por cédula (si la data la trae) o por nombre, sin importar el orden de nombres y apellidos.

## 5. Evaluaciones (formador)

Hasta 5 semanas (W45, W46…), un archivo por semana (Excel o CSV de Google Forms u otro). La app busca nombre, cédula, nota y fecha, y coteja con los asesores de la zona:

- primero por cédula exacta, luego por cédula con un dígito errado o dos invertidos, luego por nombre completo y por nombre parcial;
- notas tipo `8/10`, `80 %`, `4,5` sobre 5 o `8` sobre 10 se pasan a escala de 100.

Resultado: quién presentó, quién falta, quién repitió y con qué notas, promedio por semana y por PDV, e imagen del informe. Los pendientes aparecen en el plan de trabajo de cada tienda y en el análisis de zona del formador.

## 5b. Radar de asesores, ficha ejecutiva y plan por asesor (v1.5)

**Motor de diagnóstico por asesor** (`Advisor` en `opscore-calc.js`). Para cada asesor activo calcula un único objeto, `AdvisorDiagnostic`, que alimenta el radar, la ficha, el plan de trabajo y el Excel:

| Bloque | Qué trae |
|---|---|
| `pacing` | meta del asesor (la guardada en la calculadora o el reparto del target de la tienda entre asesores activos), venta, % cumplimiento, días transcurridos/del mes, % esperado, índice de ritmo (cumplimiento ÷ esperado), proyección de cierre, brecha en unidades y comisión en juego |
| `inventario` | modelo por modelo en su PDV: vendidas, inventario y estado (rotando, rezago, impulsar, sin stock, stock bajo); producto estrella, mayor oportunidad y stock foco sin rotar |
| `evaluacion` | última nota, semana, y temas débiles (columnas por módulo del archivo; si no hay, nombre de la evaluación) |
| `prescripcion` | prioridad (crítica/alta/media/baja), semáforo, razones, acciones, impactos, compromiso del día |

**Reglas de la prescripción** (configurables en *Gestión › Configuración › Radar de asesores*):

- Ritmo por debajo del **85 %** de lo esperado → prioridad alta o crítica + *cierre comercial y manejo de objeciones*.
- Referencia foco con **≥ 2 uds** en el PDV y **0** ventas del asesor (rezago crítico) → *refuerzo técnico y pitch* de esa referencia, con sus unidades.
- Nota menor a **80** → *re-entrenamiento* en el tema débil.
- Compromiso del día = stock foco sin rotar ÷ 7 días (mínimo 1, máximo 3).
- Referencias foco por defecto: Note EDGE, Note 60, Note 60 Pro, Hot 70 Pro 5G, GT 50 Pro (más la referencia foco de la tienda).

**Radar de prioridad** (Análisis de zona): tarjetas del peor al mejor con semáforo, PDV, cadena, % cumplimiento, stock foco sin rotar y nota. Respeta el filtro de cadenas y los asesores retirados. Cada tarjeta tiene *Ver ficha / Generar reporte* y la casilla *Enviar a Plan de trabajo* (máximo 5 tiendas por día).

**Ficha ejecutiva del asesor** (también desde la calculadora): KPIs, barra de ritmo, tabla Referencia | Vendidas | Inventario | Estado, y *Foco de refuerzo en visita*. Botones: vista previa, **compartir por WhatsApp** y **descargar PNG**, con el mismo motor de imagen del reporte de zona.

**Plan de trabajo:** al enviar asesores desde el radar, el plan se abre con la tienda, los asesores marcados y todo pre-llenado (foco, 3 acciones, impactos, compromiso en unidades). Lo escrito a mano se respeta: al quitar un asesor solo se borra lo generado automáticamente. La imagen del plan muestra una línea por asesor.

**Excel gerencial:** *Detalle Planes* suma la columna "Asesores a trabajar" y hay una hoja nueva, **Plan por Asesor** (Anexo C), con meta, venta, % cumplimiento, esperado, prioridad, stock foco, referencias en rezago, nota, semana, temas débiles, temas a trabajar y compromisos.

## 5c. Novedades v1.6

- **Selector de asesor** en Análisis de zona: eliges un asesor y ves todo su estatus (venta, meta, cumplimiento, lo que debería llevar a hoy, proyección, comisión, evaluaciones, referencias e inventario). El supervisor ve solo la parte de venta.
- **Lista de asesores** clara: nombre, tienda, meta, venta, cumplimiento, proyección y evaluación (o "faltan" y uds/día para el supervisor; foco para el coordinador), del peor al mejor.
- **Dos tarjetas por asesor:** «Para el asesor» (su estatus en segunda persona: comisión con los 3 escalones, evaluaciones de las semanas del mes con dona, referencias, estrella, oportunidad y oportunidades de mejora con tips de venta) y «Para jefes» (diagnóstico y foco de refuerzo en visita).
- **Comisión** según el plan de noviembre: el ROI base de la tienda abre incentivos; KPI 1 ($400.000) y KPI 2 ($700.000) por unidades del asesor, no acumulables. El asesor de apoyo que vende en otra tienda suma esas unidades en su tienda de origen.
- **Evaluaciones:** cada semana queda guardada al adjuntarla y muestra "Última data cargada: fecha y hora".
- **Reportes rápidos** (zona, cadena o tienda) para enviar a cada grupo.
- **Visita PDV → Cierre de actividades:** el botón "Guardar visita" deja la visita (con miniaturas de las fotos, lo ejecutado y la gestión) lista en el cierre de la noche; si la tienda no estaba en el plan, se agrega sola.
- **Informe gerencial visual** (imagen con tortas y barras) en la Central de reportes, además del Excel plano. Cuando el rango arranca el día 1, la venta Infinix sale de la data DCR.

## 5d. Plan de incentivos, Mi central y fotos (v1.6.1)

**Plan de incentivos promotores · noviembre 2026** (`DEFAULT_COMISIONES` y `PLAN_TERMINOS` en `opscore-config.js`; editable en Gestión › Configuración):

| Modelo | Speed por unidad | | Accesorio | Por unidad |
|---|---|---|---|---|
| SMART 20 | $2.000 | | XPAD 30 | $10.000 |
| HOT 70 | $7.000 | | GT5 Pro (reloj) | $10.000 |
| HOT 70 Pro 5G | $16.000 | | XBUDS H5 | $10.000 |
| NOTE EDGE | $16.000 | | | |
| NOTE 60 | $15.000 | | | |
| NOTE 60 PRO | $20.000 | | | |
| GT 50 PRO | $50.000 | | | |
| NOTE 60 ULTRA | $80.000 | | | |

- **ROI 1** (ROI base de la tienda, del target): abre la llave de los speeds; desde ahí se paga el speed de **todas** las unidades vendidas.
- **ROI 2:** $400.000 · **ROI 3:** $700.000 (no acumulables). Umbrales por tienda según el target (Éxito/Alkosto 100 y 140; Ktronix, Falabella, Cencosud y WOM 90 y 120).
- Accesorios: pagan desde la primera unidad y no suman al ROI.
- La calculadora, la tarjeta del asesor y Mi central muestran: lo que gana hoy, lo que ganaría con su proyección y si cumple su meta, cuánto le falta para cada ROI y por día, y los términos y condiciones completos.

**Mi central (pestaña de la tienda):** selector Tienda / cada asesor (con su foto).
- Tienda: venta del mes, lo que debería llevar a hoy, proyección, ROI; semana contra semana con variación; capa vs. venta (share actual y objetivo); el equipo semana a semana con 🏆 al que más vendió y la variación; qué marca va punteando (de los cierres diarios); referencias y la que más está afectando.
- Asesor: su puesto en la tienda y su aporte, su venta semana a semana, él frente a sus compañeros, sus referencias con el speed de cada una, oportunidades de mejora y su tarjeta.

**Fotos del equipo:** en Mi central (o Ajustes de tienda) cada asesor se toma la foto con la guía (medio cuerpo, uniforme, buena luz, fondo limpio). Se recorta y comprime en el teléfono y sale en su tarjeta, en la ficha para jefes y en la lista de asesores del análisis de zona. Sin foto aparecen sus iniciales.

## 5e. Novedades v1.7

- **Análisis de zona en pestañas:** Resumen (los 4 asesores y las 4 tiendas más críticos, estado de PDV, evaluaciones; lectura y recomendaciones plegadas), Asesores, Tiendas, Plan de trabajo (por asesor o por tienda, 4 críticos y "ver más") y Reportes (reporte de zona, reportes rápidos por zona/cadena/tienda y tarjetas de asesor).
- **Varios asesores a la vez:** el botón «Asesores» permite elegir uno (estatus completo) o varios (comparativo).
- **Central de reportes por semana o rango:** la venta Infinix sale de la data DCR por día y referencia, así que una semana (W45, W46…) o cualquier rango muestra solo lo vendido en ese rango. Meta del rango = cuota semanal (mes ÷ 4) proporcional a los días; el mes completo usa la meta del mes. El share solo se muestra cuando hay venta de competencia registrada.
- **Mi central en paneles desplegables:** semana a semana (barras + tabla con meta semanal, cumplimiento, variación y venta por referencia de cada semana, para llenar planillas), equipo, capa vs. venta, marcas semana a semana (de los cierres), referencias, incentivos. La vista del asesor trae su tabla semanal, la de la tienda y sus compañeros.
- **Meta semanal = cuota del mes ÷ 4** (tienda y asesor; semanas incompletas proporcionales).
- **Fotos del asesor** en el plan de trabajo, el cierre de actividades y la visita (junto a la cadena y la tienda).
- **Todo se llena solo:** la visita trae la venta del mes de la DCR cuando no hay cierres y marca las evaluaciones ya cargadas (quién presentó y nota promedio); el plan trae la venta de la semana de la DCR.

## 5f. Novedades v1.8

- **"✅ Solo guardar" en el cierre diario** (y en el plan de trabajo): guarda el cierre en el sistema sin generar imagen ni abrir WhatsApp. La imagen se genera solo cuando se va a enviar.
- **Llenar el mes completo:** el cierre trae flechas ◀ ▶ para pasar de día y una franja con los días del mes; los días en verde ya tienen cierre guardado. Al tocar un día se cargan sus datos (si existe) para corregirlos. En un día sin cierre, el inventario arranca del último cierre anterior.
- **Todo automático, todo editable a mano:** lo que llega con la data (asesores, metas por asesor, HC, targets) se puede corregir en Gestión › Tiendas (⚙️) o en Gestión › Asesores. Lo corregido a mano queda marcado **✋ manual** y ninguna carga automática lo pisa. En ⚙️ Ajustes de la tienda, «↺ Volver a datos automáticos» quita la marca y devuelve la tienda a la data base.
- **Gestión › Asesores:** lista por zona con venta del mes, meta (vacío = reparto del target de la tienda), retirar / reactivar, mover a otra tienda y agregar asesor. Se guarda al cambiar cada dato.
- **Lectura de la data plana verificada** con la DCR real del 1 al 18 de noviembre: 9.348 celulares y 305 accesorios (la tablet XPAD 30E cuenta como accesorio, como en el plan comisional) en 234 tiendas, iguales unidad por unidad a un conteo independiente; IR y cadenas no oficiales quedan fuera.

## 5g. Novedades v1.9

- **Cargar datos** (supervisor, formador, coordinador, gerente, admin):
  - **Target del mes:** el mismo Excel de target (ZONA, CADENA, TIENDA, HC, ROI, TARGET y una columna por referencia). Muestra el total por zona del archivo frente al de la app y aplica target por referencia, HC y umbrales ROI. Mes nuevo = reemplaza (la meta por asesor vuelve a reparto hasta ajustarla); mismo mes = respeta lo ajustado a mano (✋).
  - **Malla de horarios:** el Excel de la malla con todas sus hojas. Toma los días de ±1 mes: turnos, compensatorios, descansos, incapacidades, vacaciones, vacantes y apoyos en otra tienda.
  - **Data plana:** acceso directo a la carga del Análisis de zona.
  - **Hoy y mañana:** asesores fuera del PDV y novedades, con ⚑ para registrar una.
- **Novedades (⚑):** en cualquier lista de asesores (análisis de zona, selector, Gestión › Asesores, Cargar datos) se registra incapacidad, compensatorio, vacaciones, permiso, calamidad, capacitación, apoyo, retiro, llegada tarde u otra, con fechas y detalle. Las ve toda la zona y salen en el reporte de zona, el plan de trabajo y la visita. La novedad manda sobre la malla.
- **Plan de trabajo:** cada tienda avisa si ese día su asesor está compensando o con novedad («nadie en el PDV») para evitar visitas innecesarias.
- **Inhabilitar tienda:** muestra su target, HC y el total de la zona, y deja elegir: pasar target, HC, asesores y metas a otra tienda (el total de la zona no cambia y la venta que llegue con su código se suma a la que la recibe) o descontar su target. Se registra quién la inhabilitó; restaurar devuelve todo como estaba.

## 5h. Novedades v1.10 y v1.11 (lista de la reunión del 18 de noviembre)

- **Simulador:** sin compartir ni descargar.
- **Data real por cadena** (Cargar datos, solo coordinador, gerente y admin): sell-out de Éxito, Falabella, Alkosto/Ktronix, Olímpica, Cencosud, WOM y Claro en formato largo o ancho. Análisis de zona › **📊 Share real** muestra share, participación y puesto con la data real (si no hay, con los cierres) y alerta las tiendas donde el reporte del asesor no cuadra (diferencia de ±3 uds y 15 %, de 10 puntos de share o sin cierres en el periodo). La visita usa el share real cuando existe.
- **Malla nacional** (Malla_de_promotores): detecta quién descansa por nombre o cédula; las zonas sin malla muestran «Sin información de malla»; chip rojo (fuera del PDV) o ámbar (apoyo, capacitación) en las listas; los asesores fuera no entran al plan.
- **Target y HC:** solo el coordinador (y gerente/admin). La tienda edita HC e inventario solo los lunes, una vez, con aviso ese día.
- **Imágenes 2K/4K** (3840 px de ancho; en iPhone hasta 16 MP) y botón **📄 PDF** en todos los reportes.
- **Data plana por usuario:** cada quien ve la que cargó y solo de su zona. Malla, data real y evaluaciones son nacionales: lo que cargue cualquiera lo ven todos.
- **Reportes de venta** (nuevo menú): status del día (meta del día, debería llevar a la hora, lleva, proyección, mejor y peor asesor), venta 0 por día o rango con fecha y hora reales de carga, día a día, IMEI sin activar; filtros por zona, cadena y tienda; tarjeta con plan de acción según el cargo.
- **Gestión:** Configuración solo admin; supervisor y formador solo la pestaña Asesores (retirar o mover); coordinador tiendas, zonas y equipo.
- **Avisos:** cierre a las 8 p.m. a la tienda; target y HC del 1 al 5 a los líderes; inventario los lunes; cargas administrativas del 1 al 5 y planilla los domingos a las 8 p.m. Salen en la franja superior y como notificación del teléfono **cuando la app está abierta** (para avisos con la app cerrada se necesita un servidor de notificaciones, plan Blaze de Firebase).
- **Plan del supervisor** en formato de reporte (meta del día de la zona y por PDV, compromiso y gestiones de presión comercial); cierre consolidado por cargo (supervisor en números, formador en conocimiento) con collage de fotos.
- **Ficha del asesor y calculadora sin dinero:** solo llaves, ROI y lo que falta para el 100 % de la meta; la calculadora muestra lo ganado y lo que falta, sin proyecciones.
- **Cargas administrativas (tienda, v1.11):** acta de sample, hasta 10 samples (referencia, IMEI de 15 dígitos y foto), foto HORIZONTAL de la mesa con los asesores, hasta 6 fotos de visibilidad y la planilla física de ventas de cada semana (hasta 3 hojas). Toda foto lleva marca de agua (Infinix, tienda, tipo, fecha y hora, quién la subió) y se reduce para que pese menos de 1 MB. Cumplimiento del mes = acta + al menos un sample + mesa + al menos una de visibilidad + planilla de cada semana cuyo domingo ya pasó.
- **Ficha administrativa (líderes):** Análisis de zona › Tiendas › 📁 Cargas administrativas: cumplimiento de cada PDV, fotos para ver y descargar (una a una o todas) y tarjeta del PDV en imagen, PDF o WhatsApp.

## 5i. Novedades v1.12

- **Plan del formador** con el mismo diseño del supervisor, enfocado en formación: evaluaciones de la semana (zona y PDV del plan), nota de cada asesor, cumplimiento de evaluaciones por semana, referencia foco (venta, meta, inventario), temas a reforzar y lo que más vende la competencia en cada tienda.
- **Plan de trabajo de 1 a 8 tiendas** (supervisor y formador).
- **Análisis de zona › Tiendas:** primero ranking, cumplimiento y proyección; todo plegable; las cargas administrativas quedan al final, con botón ⬇️ en cada casilla para descargar ese archivo.
- **Cargas administrativas:** el acta y la planilla se suben en PDF (o foto). El PDF lleva marca de agua en cada página y se guarda en trozos (hasta 6 MB). Cada archivo se descarga por separado desde la ficha o desde la tabla.
- **Reportes de venta › Por referencia** (reemplaza Venta 0): venta de cada asesor por referencia en el día o rango, con el inventario de la tienda, días de inventario y quién tiene 0 en una referencia con inventario. Requiere volver a cargar la data plana una vez.
- **Data real:** Alkosto y Ktronix (Corbeta) en un solo archivo; la app reparte cada tienda a su cadena. Si el archivo trae modelo o descripción, se leen las referencias. Solo la ven los líderes.
- **📊 Share real:** filtros por regional, zona, cadena y tienda; share, puesto y marca #1 por tienda, cadena, zona o regional; ranking de marcas; tarjeta para WhatsApp; alertas de reporte vs. venta real plegables.
- **⚔️ Infinix vs competencia:** referencias más vendidas del mercado, lo más vendido de cada marca, por tienda, y focos de ataque. Los planes de trabajo sugieren solos el comparativo o el ataque contra la referencia #1 de la competencia de cada tienda.
- **Evaluaciones:** doble cotejo por cédula y nombre (basta que uno esté bien; tolera dígitos cambiados o invertidos y nombres mal escritos); usa la cédula y el nombre completo de la malla. El cruce se recalcula al leer. Si la sube el administrador, un coordinador o el gerente, queda nacional (documento por semana con todas las filas); si la sube un formador, queda en su zona.
- **Imágenes para WhatsApp HD:** cada imagen sale con 4096 px en su lado más largo (el máximo de WhatsApp HD). Los reportes largos se parten en varias imágenes (parte 1 de N) cortando entre secciones o filas. Se quitó el botón de PDF de los reportes.

## 5j. Novedades v1.13 a v1.15

- **Cierre semanal (piloto de noviembre):** la tienda carga en un solo cierre la venta de la semana (lunes a domingo); reemplaza los diarios de esa semana. Franja del mes: verde con cierre, rojo sin cierre.
- **Evaluaciones:** el formador corrige a mano cualquier nota (✏️); se muestra solo la nota más alta.
- **Ranking de asesores** (Análisis de zona › Reportes): del mejor al más crítico con el semáforo de las tiendas, ROI, evaluaciones y crecimiento.
- **Cargas administrativas:** cada foto se toma con la cámara o se elige de la galería (acta y planilla: PDF o foto). Lista de samples con todo el catálogo (incluye XPAD, XBUDS H5, GT WATCH 5 PRO, HOT 60i, SMART 10, GT 30 y GT 30 Pro).
- **Central de reportes › Auditoría de cierres:** cierres por tienda frente a los días exigibles, días que faltan, días con competencia cargada, compartidos por WhatsApp o solo guardados; imagen para compartir. **Cierres del día:** elige la fecha, ve quién envió y abre o descarga la imagen del cierre de cada tienda. Un cierre cuenta como compartido cuando se envía con el botón de WhatsApp de la app (no se puede confirmar a qué grupo llegó).
- **Reportes de venta:** del que más vende al que menos; meta del día por asesor y por referencia (lo que le falta ÷ días que quedan, redondeado hacia arriba), cumplimiento del día y crecimiento contra la semana anterior. Solo salen las referencias con target.
- **Ficha y tarjeta del asesor:** por referencia (solo con target), meta, vendidas, cumplimiento, proyección, unidades por día para cumplir y crecimiento contra la semana anterior.
- **Crecimiento vs. semana anterior** (lunes a la fecha contra los mismos días de la semana pasada) en reportes de zona, tiendas, asesores y referencias.
- **Parcial de venta (tienda):** el asesor escribe lo que lleva por referencia y por marca y la app arma el mensaje del grupo (1, 3 y 5 p. m.) para copiar o enviar por WhatsApp.
- **Retiro de asesor:** pide el motivo (renuncia voluntaria, finalización de contrato…), queda como novedad en la zona y lo saca de todas las tiendas; sus unidades siguen sumando. Los cambios se ven al instante en las tiendas abiertas.
- **Usuarios genéricos:** solo el administrador los ve (equipo, auditorías, data plana). **Contraseña de tienda:** en Gestión › Tiendas › 🔑 se ve la actual y se restablece a Infinix2026.
- **Lectura de la data plana:** el día de cada venta es la fecha de carga en DCR (Upload Date), en todos los cálculos. En Mi central, la tienda usa sus cierres y cada asesor su venta real DCR de la última data plana cargada en la zona.

## 5k. Novedades v1.16

- **Cierre semanal (piloto):** solo para semanas que ya terminaron; la semana en curso se carga día a día. Un cierre semanal hecho en una semana que no había terminado queda como cierre del día en que se guardó. Un cierre ya hecho se abre eligiendo la fecha y se corrige con "Solo guardar" o se vuelve a generar su imagen. Si un día está dentro de un cierre semanal, "Separar en cierres diarios" lo deja editable día a día.
- **Retirados:** un asesor retirado en cualquier tienda (también los retirados antes de la v1.15) deja de salir en todas las tiendas, el cierre, el parcial, la calculadora y la visita. Reactivarlo en una tienda lo devuelve en esa tienda.
- **Cadena en reportes:** Alkosto y Ktronix van juntas como ALKOSTO KTRONIX (filtros, consolidados, share, inventario); cada tienda conserva su logo y nombre.
- **Central de reportes › Estatus de inventario:** por tienda, cadena o zona, con los filtros de arriba; inventario por referencia con target, venta del mes, días de inventario, quiebres, sobrestock y fecha de actualización; imagen para compartir.

## 5l. Novedades v1.17

- **Central de reportes en pestañas:** 📊 Resumen de venta · 🧾 Cierres de las tiendas (auditoría y cierres del día) · 📦 Inventario (con leyenda de colores y lista de tiendas con quiebre) · 👥 Visitas y planes. Cada pestaña explica en una línea qué muestra.
- **Data plana:** todos ven la última carga de la zona, la haya hecho quien la haya hecho (coordinador, supervisor, formador o alguien de más arriba); se compara por la hora de la última venta cargada en DCR y luego por la hora de subida.
- **Lunes en la tienda:** además del HC y el inventario, se editan los targets de la competencia.

## 5m. Novedades v1.18
- **Menú pensado para celular**: barra fija abajo con lo más usado y "☰ Más" con el resto. En el computador sigue el menú de arriba.
- **📊 Reportes**: un solo lugar con todos los reportes, agrupados (venta, asesores, tiendas e inventario, cierres, competencia, equipo) y con buscador. Reportes de venta y Central de reportes se abren desde ahí (botón "← Reportes" para volver).
- **Análisis de zona**: arriba solo el título, el estado de la data y "📂 Cargar data"; filtros y ajustes en un desplegable. Las pestañas van justo debajo y en el celular se ven todas (3 por fila). Los indicadores quedan dentro de Resumen. Botón flotante "↑ Menú".
- **Nube**: la data plana se guarda comprimida y en trozos (antes, a fin de mes podía pasar de 1 MB y Firebase la rechazaba: quedaba solo en el equipo que la cargó). La data pesada ya no se copia al almacenamiento del navegador (lo llenaba y la app se quedaba "pensando"). Esperas más largas para internet lento. El estado de carga dice la verdad: ✅ en la nube / ⏳ subiendo / ❌ rechazada.
- **Relevo de la data plana**: la zona (supervisor, formador, asesores y tiendas) ve la ÚLTIMA cargada por cualquiera de sus líderes o por el coordinador; el coordinador ve la suya si la cargó el mismo día. Llega **en vivo**: si otro líder sube data, a todos se les actualiza sola con un aviso.
- **Estado de la nube**: tocar el punto de conexión (arriba) muestra qué data se está viendo, quién la cargó y a qué hora, "🔄 Actualizar datos" y "🛠️ Reparar la app" (borra solo las copias de la app; no las contraseñas de Chrome).
- **Imágenes**: tope de memoria por teléfono (las que salían en blanco o dañadas eran lienzos demasiado grandes); si sale en blanco se repite a menor resolución; nunca se entrega un archivo vacío; si el teléfono no abre WhatsApp por la demora, aparece "📲 Enviar por WhatsApp".
- **Tienda**: cierre semanal sin "piloto", solo para semanas terminadas a las que les faltan 2 o más cierres (1 día se perdona: el descanso). Parcial con participación de Infinix al corte. Calculadora con "💰 Mi dinero del mes" (ganado, acumulado sin desbloquear en gris, próximo premio y proyección). Mi central: "📵 Mis IMEI sin activar" de cada asesor. Cargas administrativas: referencia del sample y herramienta de visibilidad se escriben o pegan.
- **Referencias por tienda**: cierre, parcial y calculadora muestran solo las referencias con target (y las que el líder habilite); accesorios solo si tienen target. Referencias obsoletas en bodega (SMART 10, NOTE 50 PRO…) se registran desde el cierre o desde Gestión › Tiendas › 📦 (supervisor, formador y coordinador), y salen en el reporte de inventario.

## 5n. Novedades v1.19
- **Facturas de IMEI sin activar**: en Mi central, cada IMEI inactivo del asesor tiene "📷 Factura" (foto o PDF, con marca de agua). Los líderes la ven y la descargan (una o todas) en Reportes › IMEI sin activar y facturas. Cuando una data plana nueva del mismo mes (con columna de activación) ya no trae el IMEI como inactivo, la factura y su archivo se borran solos de Firebase; las de meses anteriores al pasado también.
- **🎁 Obsequios (tienda)**: registra el merchandising que llega (tipo escrito o pegado + cantidad) y sube la legalización de cada entrega (foto o PDF, con unidades). Pendientes = recibidas − legalizadas. El cierre diario avisa cuántas faltan. Líderes: Reportes › Legalizaciones de obsequios (Central de reportes › 🎁 Obsequios): pendientes por tienda y descarga de los archivos por tienda.
- **Ranking de asesores**: columna "Incentivos" (ROI 1 · $400K · $700K) con lo logrado y cuántas unidades faltan para el siguiente, igual que en la tarjeta del asesor.
- **Infinix vs competencia** ahora sale de los **cierres de los asesores**, con selector de periodo (mes completo o cada semana: W46, W47…) y tabla de share semana a semana. **Share real** sale solo de la **data real de las cadenas** e incluye las referencias más vendidas del alcance, de cada cadena y de cada tienda, focos de ataque y las inconsistencias contra el reporte del asesor.
- **Visita PDV desde el plan**: si hay plan de trabajo del día, arriba salen las tiendas del plan como tarjetas. Al tocar una, la visita viene llena (asesores, acciones, compromiso): solo se marca si se hizo cada acción (Sí / A medias / No), la venta del día al momento de la visita, las fotos, y se genera la imagen. Se puede quitar una tienda de las visitas de hoy o agregar otra (formulario completo). Lo marcado pasa solo al cierre de actividades del plan.

## 5o. Novedades v1.20
- **Data real del Éxito (VENTAS MOBILE CAT)**: el archivo trae título y filtro arriba, encabezado en la fila 6 y columnas en pareja código + nombre (Marca 6986 | MOTOROLA, Plu 3499946 | "Moto G34 256Gb Azul", Dependencia 71 | EXITO BUCARAMANGA, Categoría 501 | 50115 | CELULARES). La app usa: **Dependencia** (nombre) = tienda, **Marca** (nombre) = marca, **Plu** (descripción) = referencia, **# Unidades Totales** = unidades (devoluciones negativas se restan), **Dia** = fecha. Se suman todos los canales (tienda, kioscos, app, Exito.com, Rappi…). Las tiendas cruzan por nombre exacto (83/83); las del Éxito que no están en la app se ignoran. Este archivo no lo abre la librería de Excel de siempre (la hoja se llama worksheet1.xml): la app usa un lector alterno automático.
- **Data real por semana**: se guarda por semana (W46, W47…). Cargar otra semana no borra la anterior; recargar una semana la reemplaza. En Share real se elige "Mes completo" o una semana.
- **Referencias**: nombre corto sin memoria, RAM+ROM, 4G/5G ni color ("Redmi 15C 8+256GB Negro" → REDMI 15C).
- **Cámara dentro de la app**: los botones 📷 (samples, mesa, visibilidad, planillas, facturas, legalizaciones, fotos de asesores) abren la cámara dentro de la app. Antes abrían la cámara del teléfono y Android cerraba Chrome por memoria (la app volvía al inicio sin la foto). Si el teléfono no da permiso, se puede usar la cámara del teléfono o la galería.
- **Auditoría de parciales**: cada envío por WhatsApp o copia del parcial queda registrado con la hora. Reportes › Auditoría de parciales de venta (Central de reportes › ⏱️ Parciales): por tienda los cortes de 1, 3 y 5 p. m. con 📲 WhatsApp / 📋 copiado / ✗, a tiempo (hasta 45 min después del corte) o tarde, y lo enviado en la semana.
- **Tarjeta de parciales pendientes (v1.20.1)**: en la auditoría de parciales, botón para compartir o descargar una tarjeta con las tiendas y los asesores que deben el parcial de los cortes que ya pasaron, con la hora de lo enviado, para hacer seguimiento en el grupo.
- **Note 60 Pro (solo Éxito, v1.20.2)**: en tiendas Éxito, del 1 al 22 de noviembre paga $20.000 y del 23 al 30, $10.000 por unidad (calculadora, tarjeta y ranking con la fecha de cada venta en DCR). En las demás cadenas sigue en $20.000 todo el mes. Los términos del plan muestran el cambio solo a las tiendas Éxito (SPEED_TRAMOS con chains: ['exito'] en opscore-config.js).

## 5p. Novedades v1.21
- **Visita del coordinador** (Visita PDV, perfil coordinador): reporte corto sin gestión ni alertas. Trae solo la radiografía del PDV: venta del mes, meta, proyección y ROI; asesores con foto, cumplimiento, proyección e incentivos (ROI 1 · $400K · $700K); Infinix vs competencia (cierres); share real y top 5 referencias (si la cadena envía data real); referencia Infinix más vendida y más rezagada; hasta 3 fotos y un comentario opcional. Se genera la imagen y queda guardada como visita.
- **Data real por semanas**: en Cargar datos cada cadena muestra las semanas del mes (✓ W46, ✓ W47, · W48…). "Agregar semana" suma la nueva sin borrar las anteriores; ✕ quita una semana. En Share real: tabla "Semana a semana" con crecimiento de Infinix y variación del share en puntos (también en la imagen).
- **Evaluaciones iniciales de producto** (formador y admin, en Evaluaciones, debajo de las semanales): 12 casillas, una por producto (EVAL_INICIAL en opscore-config.js). Mismo cruce por cédula y nombre y nota más alta. Cuentan todos los asesores que estuvieron en el mes, también los retirados (franja roja clara con la fecha de retiro). Muestra al día, faltantes por asesor y por producto, edición manual de notas e imagen. Si las carga el administrador quedan nacionales y todos los formadores ven "Última carga".
- **🔎 Explorador de venta (piloto)** en Reportes de venta: agrupa por asesor, tienda, cadena, zona o referencia; elige referencias, asesor y rango de fechas (con los filtros de zona/cadena/tienda). Columnas por referencia o solo total, más vendida y más rezagada contra la meta por grupo, "quién más vende" por referencia, e imagen del reporte.

## 5q. Novedades v1.21.1
- **Evaluaciones para todos**: quien cargue las evaluaciones (semanales o iniciales), sea formador, supervisor, coordinador o admin, las deja nacionales y las ven todos los perfiles con "Última carga: fecha · quién". Las que antes quedaron guardadas por zona también se leen para todos (se cargan las de todas las zonas).
- **Reportes de venta**: filtro **Asesores** con selección múltiple (por ejemplo los dos asesores de una tienda); aplica a Por referencia, Día a día y Explorador.
- **Visita del coordinador**: imagen visual como el análisis de zona: anillos de cumplimiento del PDV, share real, share de cierres y evaluaciones; tarjeta por asesor con anillos de cumplimiento y proyección, llaves ROI 1 / $400K / $700K, lo que le falta y su promedio de evaluaciones; dona de Infinix vs competencia; barras de venta vs meta por referencia; top 5 de la data real y fotos.

## 5r. Novedades v1.21.2
- **Permisos extra por usuario**: en Gestión › Equipo, el administrador (o coordinador/gerente) puede darle a un supervisor la casilla "🎓 Evaluaciones" (supervisor que también es formador). Ese supervisor ve la pestaña Evaluaciones, carga semanales e iniciales y ve las evaluaciones en el radar y la ficha. Se guarda en staff_users.extraModules; el menú del usuario se actualiza solo.

## 5s. Novedades v1.22
- **Velocidad**: la copia local de cada colección vive en memoria y se guarda en el teléfono de a poco (antes cada cambio de una tienda leía y escribía varios MB). Los cambios en tiempo real se agrupan (350 ms) y un cambio de una tienda que no es de tu alcance ya no vuelve a pintar tu pantalla.
- **Solo Antioquia y Suroccidente**: la app trabaja con Antioquia Norte, Antioquia Sur, Nariño, Eje Cafetero, Santander y Valle. Las zonas de Centro y Costa no se cargan ni se muestran, y el primer líder que entra (coordinador, gerente o admin) borra una sola vez de la nube sus tiendas, zonas, usuarios y data plana (`opscore_config/purge`). El historial de las zonas activas (cierres, data real, evaluaciones) no se toca.
- **Data real con botón por semana**: en Cargar datos cada cadena muestra W45, W46, W47, W48… con su propio botón 📂 Cargar / 🔄 Reemplazar / ✕ Quitar, y un selector de mes (este y el anterior). Si el archivo es de otra semana, la app lo dice y ofrece guardarlo donde corresponde. "Archivo con varias semanas" reparte cada fila por su fecha. La semana cuenta en el mes de su jueves (W49 = 30 nov–6 dic es de diciembre).
- **Archivo de Corbeta (Alkosto + Ktronix)**: se lee el formato del sistema (UN, Descripción, Cantidad, Nom 1, Línea, F Contable). Tienda por código UN (AKFLO = Alkosto Florida, KTBUC = Ktronix Bucaramanga…; tabla `CORBETA_UN` en opscore-real.js), solo la línea Telefonía Celular (sin audio, accesorios, fija ni sim cards), marca por la descripción o por el proveedor (Sky Friend = Oppo, Impresistem = Tecno, Sagetel = Kalley…) y referencias limpias ("Cel5G Infinix Hot70Pro256GB" → HOT 70 PRO). Ventas, despachos, anulaciones y devoluciones se netean. Kalley, TCL y Huawei salen como marcas propias en la data real.
- **Lector rápido de Excel**: los archivos grandes (más de 2,5 MB, como las 218 000 filas de Corbeta) se leen por partes sin armar el libro en memoria: segundos en vez de minutos, y sin que el teléfono se quede "pensando". También aplica a la data plana DCR.
- **Directorio de cédulas**: en Evaluaciones, "📂 Cargar malla de promotores" guarda cédula, nombre completo y PDV de los asesores de todas las zonas activas (`opscore_config/directorio`). Al aplicar la malla en Cargar datos también se actualiza. Con él la data de evaluaciones cruza por cédula en todas las zonas, no solo donde se cargó malla.
- **Simulador**: solo para las tiendas (asesores). Supervisor, formador, coordinador, gerente y admin ya no lo tienen.
- **Inicio de mes (1 al 5)**: al entrar, la tienda ve una ventana con lo que le falta (acta, sample, mesa, visibilidad, HC e inventario), con "Cargar administrativo", "Actualizar HC e inventario" y "Lo hago después" (vuelve cada 2 horas). El banner de arriba queda fijo esos días y las notificaciones se repiten cada 2 horas. El HC y el inventario se pueden actualizar del 1 al 5 (además de los lunes). Mientras no carguen el target del mes nuevo, se sigue con el del mes anterior y la app lo dice.
- **Cierres que quedaban en rojo**: si la nube no responde a tiempo, el cierre queda además en la cola de la app y se reintenta solo cada 20 s. Debajo de los botones el asesor ve "✅ Cierre guardado en la nube" o "⏳ subiendo… no cierres la app" con 🔄 Reintentar. Antes de las 5 a.m. el cierre abre en el día anterior (los que cierran pasada la medianoche).

## 5t. Novedades v1.23
- **La data plana no se perdía: cambiaba el mes.** El 1 de diciembre el análisis buscaba la data de diciembre (vacía) y la recién cargada era de noviembre. Ahora: selector de **mes** arriba del Análisis de zona; si el mes en curso aún no tiene data, se abre solo el último mes con data ("noviembre · diciembre aún no tiene data cargada"). Al cargar, la app mira los meses que trae el archivo: guarda el mes en curso y, del 1 al 10, también el anterior (cierre). Los meses más viejos van por Historial. Los demás módulos (central, calculadora, reportes) siguen trabajando con el mes en curso. Sigue igual la regla de relevo: todos los líderes de la zona ven la última data cargada (la de una carga del administrador genérico ahora también cuenta para todos).
- **📈 Mes a mes** (Análisis de zona): mes contra mes (el mes en curso contra los mismos días del anterior y del año pasado), semana del mes (S1 = 1 al 7… contra la del mes anterior), semanas ISO contra la misma semana del año pasado (W49 2025 vs W49 2026), PDV y referencias de los últimos 4 meses. Sale de un resumen pequeño por zona y mes (`zone_data/zsum_<zona>_<mes>`) que deja cada carga; los meses guardados antes sin resumen se arman solos la primera vez.
- **Historial de venta** (Cargar datos, coordinador/gerente/admin): uno o varios archivos DCR de meses anteriores (6, 8, 12 meses o del año pasado). Se reparten por mes y zona del alcance y quedan como `…__hist` para todos; la carga del día a día no los toca. Volver a subir un mes lo reemplaza.
- **Evaluaciones iniciales generales**: ya no dependen del mes (antes se guardaban con la llave del mes y en diciembre aparecían vacías). Se leen las de noviembre y cada carga nueva **se suma** (no borra a nadie; misma cédula, nota y fecha cuentan una vez). Solo el admin puede quitar una. Nuevo bloque "✅ Al 100%" por zona.
- **Evaluaciones semanales**: del 1 al 10, si el mes en curso no tiene semanas, se muestra el mes anterior.
- **Directorio de cédulas**: acepta la malla de diciembre con "NOMBRE DCR CON CEDULA" y "CODIGO DCR" (se guarda el usuario DCR de cada asesor).
- **Data real por semana**: el botón de una semana guarda TODO el archivo en esa semana, diga lo que diga su nombre o sus fechas (se avisa qué fechas traía; "Guardar por fechas" lo reparte). Mes libre (también del año pasado). En 📊 Share real: selector de mes, semana a semana con los dos meses anteriores y columna "Año ant." (la misma semana del año pasado, si se cargó).

## 5u. Novedades v1.23.1
- **Historial con varias hojas**: cuando el sistema parte la data larga en varias hojas del mismo Excel, ahora se leen y se juntan todas las hojas con los mismos encabezados (antes solo se leía la hoja más grande). También aplica a la data plana del Análisis de zona.
- **Fechas en texto**: se reconocen día/mes/año, mes/día/año (la app detecta el orden por archivo), año/mes/día y con el mes en letras (03-Nov-2025, Nov 3, 2025).
- **Diagnóstico** en el Historial: hojas leídas, rango de fechas, filas por mes y filas sin fecha reconocible con ejemplos.

## 5v. Novedades v1.23.2 · cierre de mes a las 7 p.m.
- El sistema cierra el **último día de cada mes a las 7:00 p.m.** Lo cargado ese día hasta las 7:00 p.m. es del mes que cierra; lo cargado **después de las 7:00 p.m.** (30 de noviembre, 31 de diciembre…) se suma al **mes siguiente**: total del mes, referencias, asesores, cumplimiento, rankings y rangos que arrancan el 1.
- Esas ventas no cuentan para ningún día: el día a día y la venta cero siguen igual (fecha de carga desde las 00:00), ni el 30 ni el 1 las muestran. Se guardan como el "día 00" del mes siguiente (`dias['00']`, `dr['2026-12-00']`). Los demás días del mes no cambian.
- Al cargar la data, el estado dice cuántas unidades entraron por ese traspaso.

## 5w. Novedades v1.24.0 · asesores, parciales e interfaz
- **Altas automáticas de asesores.** Al cargar la **malla del mes**, cada promotor con turnos queda asignado a su PDV; si estaba retirado o eliminado, reingresa; si cambió de tienda, se mueve (sale de la tienda donde la malla ya no lo pone). Al cargar la **data DCR**, quien vende 2 o más unidades en un PDV y no está asignado en ninguna tienda se agrega a esa tienda (nunca revive a un retirado o eliminado).
- **🗑️ Eliminar asesor** (Gestión › Asesores): el nombre desaparece de toda la app (asesores, ranking, radar, calculadora, parciales), pero lo que vendió sigue sumando a la tienda, la zona y el cierre de mes. Se puede **Restaurar** desde la lista "Eliminados". **Retirar** lo deja en la lista como retirado. Agregarlo a mano o que vuelva en la malla lo reingresa.
- **Parciales**: el corte se toma de la hora real (1, 3 o 5 p. m.) o del que elija el asesor; copiar, copiar a mano el texto o enviar por WhatsApp registra el envío al instante; si no hay señal, queda en cola y sube al volver. Cancelar el menú de compartir no registra nada.
- **Interfaz**: el radar de asesores vuelve a verse bien (un nombre de clase de la data real lo pisaba), pestañas que bajan de línea, encabezado de zona y Gestión › Asesores en tarjetas en el celular, auditoría de cierres deslizable.

## 5x. Novedades v1.25.0 · data real de WOM (Power Pivot)
- El reporte de WOM **Reporte_Equipos_PRE_CIERRE.xlsm** se carga tal cual en Cargar datos › Data real › WOM › **📂 Archivo con varias semanas**. Sus hojas solo traen tablas dinámicas; la app lee la venta fila por fila del **modelo de datos** del libro (tabla DEVICES), en el teléfono, sin abrir Excel (`opscore-xldm.js`).
- Columnas: tienda = `CONSULTOR_ALMACEN_NOMBRE`, marca = `MODELO_MARCA`, referencia = `PRODUCTO`, día = `FECHA_FACTURA`. Cuentan como equipo **SMARTPHONE y BUNDLE** (celular con obsequio); quedan fuera accesorios (Movisun, 1 Hora), ventas no exitosas (nota crédito) y canceladas.
- Cada venta cae en su semana por la fecha de factura (la semana es del mes de su jueves: el 1 de noviembre cuenta en W44 de octubre y el 30 en W49 de diciembre). Solo se guardan las tiendas WOM que están en la app.
- **v1.25.1 · asesor duplicado**: si la malla o el directorio guardaron otra cédula (o el código DCR, ej. `CO2026446`) y la data trae la cédula real, el asesor salía dos veces (uno asignado con venta 0 y otro "No asignado" con la venta). Ahora un código con letras no cuenta como cédula, y con cédulas distintas pero el mismo nombre completo (3 palabras o más) es la misma persona. "Asignar" sobre el duplicado deja la cédula de la data.

## 5y. Novedades v1.26.0 · plan de diciembre, malla oficial, metas retenidas y referencias
- **Plan de incentivos diciembre 2026 (hasta el 15; reemplazado por el plan completo en 5ae, v1.31.0)** (`PLAN_ID = 'dic2026'` en `opscore-config.js`): speeds SMART 20 $6.000 · HOT 70 $11.000 · HOT 70 Pro 5G $14.000 · NOTE EDGE $14.000 · XPAD 30E $10.000; las demás referencias suman al ROI y pagan $0 hasta el plan de la segunda quincena. ROI 1 por cadena (`ROI1_CADENA`): Cencosud, Falabella y WOM 55 · Éxito 60 · Alkosto (también Pasto) 60 · Olímpica 40 · Ktronix 50; si el target del mes trae el ROI de la tienda, manda ese. ROI 2 $400.000 / ROI 3 $700.000 no acumulables. Términos y condiciones nuevos en la calculadora y la tarjeta del asesor. Para el plan del 16 en adelante se cambian `DEFAULT_COMISIONES.valores` y `PLAN_ID`.
- **Malla nacional "NOMBRE DCR CON CEDULA"** (hojas VALLE 2026 NUEVA, SANTANDER 2026, EJE CAFETERO 2026): antes no se leía (el encabezado no era "NOMBRE DCR"). Jardín Plaza y WTC Cali cruzan con las tiendas Falabella Jdnplz y Wtccali (`STORE_ALIASES`). El formador también puede cargar la malla.
- **La malla es la lista oficial de las zonas que trae**: al aplicarla, en sus tiendas quedan solo sus promotores; quien la malla pone en otra tienda se traslada; quien no aparece en la malla de su zona sale de toda la app (eliminado, sus ventas siguen sumando; se restaura en Gestión › Asesores › Eliminados). Los nombres con una letra distinta se corrigen al de la malla sin duplicar. La vista previa muestra nuevos, reingresos, traslados, nombres corregidos y salidas antes de aplicar.
- **Cierre y parcial**: la lista de asesores de la tienda sale de los asignados activos (también si la tienda nunca se configuró). Antes el cierre solo miraba la lista configurada y pedía "asignar un asesor" (caso Sergio, Jumbo Mega Mall).
- **(Retirado en v1.28.0)** ~~60 uds retenidas~~: al retirar o eliminar un asesor se preguntaba si se mantienen sus unidades de target (60 por defecto, editable). Se suman al target de la tienda ese mes (`metaRetenida`); el reemplazo trae su propia meta (zona 1.700 → 1.760). Con la malla se retienen 60 uds de quien sale y vendió este mes (casilla en la vista previa). Se editan en Gestión › Asesores › ✏️ uds retenidas.
- **Referencias**: solo supervisor, formador o coordinador activan o desactivan (Gestión › Tiendas › 📦), incluso las que tienen target; la decisión vale el mes. Sin decisión, una referencia está activa si tiene target, inventario, venta este mes o tuvo inventario en algún momento del mes: agotarse no la apaga.

## 5z. v1.26.1 · carga de fotos
- Todas las fotos (reporte de visita de supervisor/formador/coordinador, foto del asesor, cargas administrativas, mesa, facturas IMEI, legalizaciones) pasan por `Foto.open` (`opscore-core.js`): se abren directo del archivo (sin convertir a texto), con respaldo `createImageBitmap` reducido para cámaras de 50–108 MP, y las **HEIC** (Samsung/iPhone "alta eficiencia") se convierten a JPG con `vendor/heic2any.min.js` (se descarga solo cuando llega una HEIC). Respeta la orientación de la cámara.
- Si una foto no abre, el mensaje dice el formato y el peso. Después de un error se puede volver a elegir la misma foto (antes no pasaba nada).
- La foto de la **mesa** ya no se rechaza si llega vertical: se arma horizontal con la foto completa y fondo difuminado.
- Foto del asesor: botones **Cámara** y **Galería** (antes solo abría la cámara frontal). Quitar una foto ya la quita también en la nube.
- Pesos: evidencias del reporte ≤ 260 KB y miniaturas ≤ 150 KB (3 caben de sobra en el documento de 1 MB), foto del asesor ≤ 60 KB, cargas administrativas ≤ 850 KB. Si algo pasa de 1 MB, la app lo dice en vez de quedarse "guardado en el teléfono".

## 5af. v1.32.0 – v1.33.0 · panel oculto "Preparación de visita" (solo Administrador y TRC0002)
- **Quién lo ve**: únicamente el Administrador y el usuario **TRC0002** (`PREP_USERS` y `canPrep()` en `opscore-config.js`). No pertenece a ningún cargo: aparece en "Más" y `navigate('prep')` lo rechaza para cualquier otro usuario. Para dar acceso a otra persona se agrega su código en `PREP_USERS`. La app no usa Firebase Auth, así que el ocultamiento es de la interfaz (no es un candado de base de datos).
- **Programa**: los 24 temas de las e-cards (8 fichas Infinix, 8 duelos contra el rival, mesa lista, venta en 5 pasos, mapeo de competencia, IVA, tecnología, IA, lanzamientos 2027 y "Así te pueden evaluar") convertidos en preguntas y chulitos, con la respuesta esperada a la vista. Está en `opscore-prep.js` (`TEMAS`). Desde la v1.32.1 la pantalla es **por paneles**, sin listas largas que abrir y cerrar.
- **Paneles de la tienda** (barra de 6): 🏬 **Tienda** (se abre primero; el panel recuerda la última tienda) · 📱 **Marca** · ⚔️ **Competencia** · 🤝 **Venta** · 📰 **Mercado** · 📊 **Resumen**. Cada pestaña muestra su % en vivo. Arriba, chips con los asesores de la tienda para cambiar de asesor con un toque.
- **Tienda**: checklist de la mesa (samples encendidos, limpios y sin cuentas, fichas técnicas, marcación y precio, material vigente, orden, uniforme, fotos) y de la competencia, con ✓ Sí · ½ Regular · ✗ No · ➖ No revisar y el porcentaje arriba a la derecha.
- **Temas (Marca, Competencia, Venta, Mercado)**: fichas para tocar. Al abrir un tema se pregunta **una a una**: pregunta grande, respuesta esperada y tres botones **Sí / Regular / No** (Sí = 100, Regular = 50, No = 0); pasa sola a la siguiente. Al final sale el % del tema, lo que hay que reforzar, "entregó la tarea", "recibido y leído", "no revisar" y la observación. Un tema queda **Listo** con todo respondido y nota ≥ 80.
- **Resumen**: nota y % de preparación del asesor, "qué debo trabajar" (los temas en trabajo ordenados por nota y los que faltan por revisar), próximo trabajo programado (hoy + 2 días, editable), simulacro, constancia y el registro del mes. Cuenta regresiva a la visita en el inicio.
- **Checklist de cada visita (v1.33.0)**: el panel Tienda ahora tiene 4 grupos: Presentación (uniforme, carné, puesto), Mesa (marcación y precio, fichas técnicas, material, orden, limpieza, fotos), Samples y demos (encendidos, batería cargada, cargadores y cables, limpios, sin cuentas, demos listos) y Competencia. Cada visita empieza limpia: si el checklist es de otro día aparece un aviso para empezar el de hoy y el anterior se archiva en el registro; "Nueva visita" hace lo mismo a mano.
- **Reportes con firma y fecha del asesor (constancia de preparación)**: 📄 *Reporte de la visita* (checklist con % de cumplimiento, puntos en orden / por mejorar / a corregir) y 📄 *Reporte de avance* en cada panel de temas (Marca, Competencia, Venta, Mercado: estado y nota por tema, lo que hay que reforzar). Cada uno pide la firma del asesor con el dedo (o "Sin firma" cuando se trabaja a distancia, y así queda marcado) y sale como imagen para WhatsApp con la fecha y la hora, el asesor y el formador responsable. Se guardan en el Registro (`tipo: 'rep'` / `'visita'`) y se pueden volver a abrir con "Ver reporte".
- **Soporte**: "Registrar sesión" guarda fecha, hora, quién la hizo, vía (presencial, videollamada, llamada o WhatsApp), temas con su nota, notas y la **firma del asesor con el dedo** (opcional, imagen pequeña). Se consulta por mes en la pestaña Registro. "Simulacro de la visita" lanza 10 preguntas al azar y también queda registrado.
- **Constancia en imagen** (WhatsApp / guardar) por sesión o por asesor y mes, con el estado por tema, las fechas y las firmas.
- **Datos**: se guardan en `opscore_config` (colección ya permitida en las reglas; no hay que republicar reglas): `prep_<tienda>` (estado), `prep_<tienda>_<AAAA-MM>` (registro), `prep_idx` (resumen del inicio) y `prep_cfg` (fecha de visita). Funciona sin conexión y se sincroniza solo.

## 5ae. v1.31.0 · plan de incentivos de diciembre completo y tarifa especial WOM / Alkosto
- **Plan completo de diciembre** (`DEFAULT_COMISIONES` en `opscore-config.js`, `PLAN_ID = 'dic2026b'`): SMART 20 $6.000 · HOT 70 $11.000 · HOT 70 Pro 5G $14.000 · NOTE EDGE $14.000 · NOTE 60 $8.000 · NOTE 60 PRO $10.000 · GT 50 PRO $25.000 · NOTE 60 ULTRA $60.000. Accesorios desde la primera unidad: XPAD 30 $10.000 · GT5 Pro $2.000 · XBUDS H5 $2.000. HOT 60 Pro+ no está en el plan: suma al ROI y paga $0. Al cambiar el `PLAN_ID` se descartan los valores que el Administrador hubiera guardado del plan anterior.
- **Incentivo especial WOM y Alkosto (Centro y Pasto)**: NOTE 60 $15.000 y NOTE 60 Pro $20.000 por unidad vendida del 19 al 31 de diciembre (`SPEED_TRAMOS`, mismo mecanismo del Note 60 Pro de Éxito en noviembre). Del 1 al 18 y en las demás cadenas rige el valor del plan. Las reglas del ROI se mantienen (solo se paga con la llave abierta) y solo cuentan IMEI activados. Los tramos solo aplican al mes que se está viendo.
- **Términos nuevos** en la calculadora, la central y la tarjeta del asesor: incentivo especial (solo lo ve quien trabaja en WOM o Alkosto; el líder lo ve con las cadenas), productos obsoletos y accesorios (pagan desde la primera unidad y no suman al ROI). El valor base y el del tramo salen en la tabla ("del 1 al 18 dic." / "del 19 al 31 de dic."). Se siguió el texto de la imagen: IMEI activados antes del 1 de noviembre no valen.
- **Accesorios por asesor**: la lectura de la data DCR ahora asigna los accesorios que paga el plan al asesor que los vendió (`accAs` en el snapshot; no crea asesores nuevos ni cambia su venta de equipos). Aparecen tras la próxima carga de la data DCR. La calculadora los precarga.
- **"Llevas ganado" visible**: franja con lo ganado a la fecha (speeds + ROI + accesorios), el desglose, lo que sigue bloqueado si aún no abrió la llave y la proyección a cierre, en la tarjeta del asesor y arriba de Mi central.
- Pendiente de definir: valor de los productos obsoletos (la imagen dice que pagan desde la primera unidad, sin cifra).

## 5ad. v1.30.0 · data real de Cencosud (celulares, accesorios y e-commerce)
- **Lector propio de Cencosud** (`parseCenco`): reconoce el archivo "VENTA CENCO SEMANA N" (encabezado en la fila 2: Tienda Grupo ID, Proveedor DESC, Familia DESC, Producto DESC_LARGA, Venta Unidades Q). La semana sale de la columna SEMANA (W49 = 30 nov–6 dic, mes de su jueves); si se carga en el botón de otra semana, avisa.
- **Celulares** = sección Telefonía con descripción "Cel/Celular", **reacondicionados incluidos** (la referencia sale "(REAC.)"). **La marca sale de la descripción**, no del proveedor (es el distribuidor; Impresistem tiene dos códigos: Xiaomi y Tecno). Respaldo por código de proveedor en `CENCO_PROV`.
- **Tiendas**: por código de Cencosud en `CENCO_COD` (23 Jumbo de la 65, 84 Mega Mall, 81 Metro Ventura, 13 Valle de Lili); las demás se cruzan por nombre (J. = Jumbo, M. = Metro) o se ignoran si no están en la app. Para agregar una tienda nueva basta crearla en la app con el mismo nombre o sumar su código en `CENCO_COD`.
- **📦 Accesorios y tablets (panel aparte)**: tablets (XPAD 30E, Lenovo, iPad), audio y sonido, protectores y estuches, MacBook; por marca y categoría, referencias y tienda. No entran al share, al ranking ni a las referencias de celulares. Las garantías extendidas no cuentan. Se guardan en `weeks[W].acc` y se suman en el mes (`doc.acc`).
- **🌐 E-commerce (.com) (panel aparte)**: lo vendido por la página (tienda "e-commerce") no pertenece a ninguna tienda: se guarda en `weeks[W].web` (celulares por marca y referencia + accesorios) y se muestra en su panel con la nota "N celulares fueron despachados por e-commerce…". La nota también sale al pie del reporte de Share real (imagen), junto con la tabla de accesorios.
- Pruebas: `t71_cenco_actual.js` (lector: 830 celulares en tiendas + 235 e-commerce, cuadra con el Excel) y `t74_cenco_ui.js` (carga por la interfaz, paneles y reporte).

## 5ac. v1.29.0/1.29.1 · target por regional, reporte de accesorios y total semanal del cierre
- **Target independiente por regional**: el coordinador (y el admin) carga el Excel del target. El coordinador solo afecta las tiendas de **su** regional (Suroccidente o Antioquia); las filas de otras regionales del mismo archivo se **ignoran** (se avisa cuántas) y no mueven nada. El admin carga todas. El último cargue queda registrado **por regional** (`config/cargas.targets`) y se ve en Cargas. Ajustes de target, HC, metas y datos de tienda: solo la regional propia (`inScope`), el admin todas. La data nacional (share real/RealData, DCR) sigue compartida.
- **Reportes › 📦 Accesorios**: nueva tarjeta con dos vistas: *Accesorios* (XBUDS H5, XPAD 30E, GT 5 PRO por tienda, ranking mejor→peor, ACC x 100 EQ.) y *Global* (equipos + accesorios). Filtrable por cadena. Por tienda se toma lo mayor entre la data DCR y lo cargado en los cierres. El reporte de Equipos no cambia.
- **Cierre · total de la semana**: el formulario muestra "Semana (lunes a este día): Infinix · Competencia · Tienda" con el detalle por marca. En Reportes/Cierres (m4) la venta semanal ya no pierde la competencia cuando hay data DCR (`w.total = inf + comp`).
- **v1.29.1 · tipografía**: la app y todos los reportes usan IBM Plex Sans incluida en `fonts/` (no depende de la fuente del equipo), con números de ancho fijo. El 1 lleva base y el 7 se distingue claramente (antes se confundían en las imágenes). Se precarga en el service worker y el exportador espera a que cargue antes de dibujar.
- Pruebas: `t66_regionales.js`, `t67_reportes.js`, `t68_cierre_comp.js`.

## 5ab. v1.28.0 · estabilización del target, la malla y los asesores
- **Target del mes (solo el Administrador)**: únicamente el admin carga el Excel del target, y siempre del **mes en curso** (el último día desde las 7 p.m. cuenta como mes siguiente: `opMonth()`). La app lee el nombre del mes en los títulos TARGET/META, en la hoja y en el nombre del archivo; si es de otro mes lo **rechaza**; si no trae mes, pide confirmarlo con un check. Guarda `targetBase` (lo que dice el archivo) en cada tienda.
- **Ajustes del coordinador**: solo el coordinador de la zona (y el admin) cambia el target de una tienda o la meta de un asesor (`canTargetEdit(zona)`). Lo ajustado queda ✋ y marcado con su mes (`manualMes`): si el admin recarga el target del mismo mes, **se conserva**; al cambiar de mes se parte del archivo nuevo. El botón «Volver al target del archivo» restaura `targetBase` del mes. Se quitó el check de «reemplazar lo manual».
- **El plan/visita no toca el target**: el plan del supervisor/formador (m2) y la visita (m3) ya no escriben `metaMes` ni `metas`; esos campos son de solo lectura y muestran siempre el target vigente de la tienda. La restauración y la semilla ya no devuelven el target de noviembre.
- **Se eliminó la lógica de 60 uds retenidas** y el KPI de supervisor/formador asociado. El target es de la tienda: si un asesor sale, el target no cambia y se reparte entre los que quedan; sus ventas siguen sumando.
- **Malla por zona e incremental** (`MallaFile`): cada archivo solo actualiza las tiendas que trae; las tiendas/zonas que no vienen **no se tocan** (ni asesores ni malla), así Antioquia Norte y Santander pueden subirse por separado y re-subir una zona solo la ajusta. Las filas con todo VACANTE/retiro ya no cuentan como asesores activos (no hay reingresos), las filas cuya tienda no se pudo cruzar protegen a sus asesores, y quien la malla ubica en otra tienda sale de la anterior (traslado).
- **Quién aparece**: en el mes en curso, un asesor asignado solo se ve si está en la malla del mes como vigente, vendió este mes (DCR) o un líder lo agregó este mes (`altas`). Así una lista vieja no devuelve a quien ya salió (caso María José).
- **Panel del asesor = DCR**: Mi central, calculadora y rankings suman lo que el DCR tiene a su nombre en **todas las tiendas de su zona** (`storeAdvisors`, campo `otras`); la venta de cada tienda no cambia. La calculadora muestra de dónde salen las unidades. Ventas del último día del mes después de las 7 p.m. cuentan para el mes siguiente.
- Pruebas: `t64_target_malla.js`, `t65_asesor_zona.js` (FAKE_NOW=2026-12-12T20:00:00-05:00).

## 5aa. v1.27.0 · mes anterior, descargas y limpieza de cargas
- **Nada se borra solo**: las facturas de IMEI sin activar ya no se borran al mes siguiente ni cuando el IMEI sale activo; las legalizaciones y cargas administrativas tampoco. Quedan hasta que el Administrador las borre en **Gestión › Configuración › 🧹 Liberar espacio en la nube** (por mes: facturas IMEI, legalizaciones y/o cargas administrativas; primero cuenta, luego borra con confirmación).
- **Descargas**: "descargar todas" (legalizaciones por tienda o por mes, facturas IMEI, cargas administrativas) baja un solo **ZIP** (`Zip.build`, `downloadDocs` en `opscore-core.js`); antes Android bloqueaba en silencio las descargas seguidas y solo bajaba la primera. En iPhone/iPad se abre el menú de compartir ("Guardar en Archivos"). El enlace temporal dura 60 s (antes 4 s, cortaba descargas grandes en celulares lentos).
- **Reportes › IMEI sin activar**: sección "Otras facturas guardadas" con las facturas de meses anteriores (o fuera del rango), con ZIP por mes; se ve aunque todavía no haya data del mes nuevo.
- **Mi central y calculadora · mes anterior**: selector de mes (en curso / mes anterior). Carga la data guardada de ese mes (`monthSnap`, `inMonth`) sin tocar la del mes en curso; el asesor ve sus IMEI sin activar de ese mes y sube su factura, y la calculadora liquida con el plan de ese mes (`viewYM`/`planMes`: noviembre con `PLANES_HIST.nov2026`).

## 6. Calculadora (tienda)

El asesor elige su nombre. Su target por referencia sale del target de la tienda dividido entre los asesores y lo puede ajustar a mano; sus unidades llegan de la data de zona (o se escriben). Muestra apertura (KPI), lo ganado y el siguiente bono según el **plan comisional general**, que el Administrador configura en Gestión › Configuración › Plan comisional (valor por referencia y accesorio, apertura y bonos).

> Los valores que trae son de referencia: reemplázalos por el plan comisional vigente.

## 7. Conectar Firebase (proyecto `opscore-b1e22`)

1. Consola de Firebase › **Firestore Database** › Crear base de datos (modo producción).
2. Pestaña **Reglas**: pega esto y publica.

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{col}/{doc} {
      allow read, write: if col in ['stores', 'zones', 'staff_users', 'daily_closures',
                                     'work_plans', 'visit_reports', 'opscore_config',
                                     'zone_data', 'zone_reports', 'eval_data'];
    }
  }
}
```

Mientras no estén publicadas, la app avisa y guarda todo en el equipo; luego lo sube sola. La app no usa Firebase Authentication: el control de acceso es de la aplicación. Con estas reglas, cualquiera que tenga la configuración del proyecto puede leer y escribir: es lo práctico para arrancar; el siguiente paso de seguridad es activar Firebase Authentication.

3. (Recomendado) Google Cloud Console › APIs y servicios › Credenciales › la clave de API web › Restricciones de aplicación: *Referentes HTTP* y agrega `https://TU-USUARIO.github.io/*`.

## 8. Publicar en GitHub Pages

1. En GitHub crea un repositorio (por ejemplo `central-operaciones`).
2. Sube **todo el contenido de esta carpeta** a la raíz del repositorio (arrastrar los archivos en "Add file › Upload files" sirve).
3. Repositorio › **Settings › Pages** › Source: *Deploy from a branch* › rama `main`, carpeta `/ (root)` › Save.
4. En 1–2 minutos queda en `https://TU-USUARIO.github.io/central-operaciones/`.
5. En el celular, abre ese enlace y elige "Agregar a pantalla de inicio" para instalarla como app.

Para actualizar después, sube los archivos nuevos encima (no hace falta borrar los anteriores: los que tienen el mismo nombre se reemplazan). El `sw.js` cambia de versión y los teléfonos toman la nueva al reabrir. Los datos no se tocan: viven en Firebase, no en GitHub.

GitHub Pages gratuito publica repositorios **públicos**: el código queda visible (no las ventas ni los registros, que viven en Firebase). La semilla incluye nombres de tiendas y asesores, pero no cédulas.

## 9. Reglas de cálculo

- **ROI** = ventas Infinix del mes ÷ HC. **ROI proyectado** = (ventas ÷ días transcurridos × días del mes) ÷ HC.
- **Estados por proyección:** en meta ≥ 100 %, bien ≥ 85 %, en riesgo ≥ 70 %, crítico por debajo; "sin venta" sin unidades.
- **Variación semanal:** semana actual frente a los mismos días de la semana anterior.
- **Semanas:** ISO, lunes a domingo; la semana de evaluación pertenece al mes de su jueves.
- **Disciplina de reporte:** envíos ÷ días exigibles (tiendas todos los días, staff lunes a sábado).

## 10. Archivos

| Archivo | Contenido |
|---|---|
| `index.html`, `opscore.css` | Estructura y tema (también para celular) |
| `opscore-config.js` | Firebase, cargos, usuarios base, cadenas, catálogo, tasas, plan comisional |
| `opscore-seed.js` | Zonas y tiendas de las 7 cadenas con target, KPI, asesores e inventario de noviembre (generado por `build/build_seed.py`) |
| `opscore-snap.js` | Venta DCR precargada (1 al 17 de noviembre) |
| `opscore-core.js` | Datos (Firestore + respaldo local), ingreso, permisos, exportación |
| `opscore-m1.js` … `opscore-m5.js` | Cierre, plan, visita, central y simulador |
| `opscore-zone.js`, `opscore-evals.js`, `opscore-calc.js` | Análisis de zona, evaluaciones y calculadora |
| `opscore-admin.js`, `opscore-demo.js` | Gestión y datos de demostración |
| `opscore-cargas.js`, `opscore-real.js` | Cargar datos: target, malla, novedades y data real por cadena |
| `opscore-ventas.js`, `opscore-plan-roles.js` | Reportes de venta y planes/cierres por cargo |
| `opscore-prep.js` | Panel oculto Preparación de visita (solo Administrador y TRC0002) |
| `opscore-adm.js` | Cargas administrativas de la tienda y ficha administrativa del PDV |
| `opscore-assets.js` | Logos embebidos (necesarios para exportar imágenes) |
| `sw.js`, `manifest.json`, `logo-512.png` | Instalación como app |
