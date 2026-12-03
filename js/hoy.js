// Hoy: punto de entrada. Una sola pregunta: qué toca ahora.
// Practicar: acceso a vocabulario, kanji y shadowing.
import { api } from './api.js';
import { codEstacion, colorLinea } from './viaje.js';

const SESION = 20;          // tarjetas por sesión de repaso (igual que review.js)
const SEG_POR_TARJETA = 20; // estimación

function esc(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export async function vistaHoy(cont) {
  cont.innerHTML = '<p class="vista-sub">Cargando...</p>';
  const [est, via] = await Promise.all([api.estado(), api.viaje()]);
  const { resumen, racha } = est;
  const { ciudades, futuras, juego } = via;
  const total = resumen.pendientesAhora + resumen.nuevas;
  const sesion = Math.min(total, SESION);
  const min = Math.max(1, Math.round(sesion * SEG_POR_TARJETA / 60));
  const ciudad = ciudades.find(c => !c.examenAprobado && !c.bloqueada);
  const idx = ciudad ? ciudad.hitos.findIndex(h => h.estado === 'ACTIVE') : -1;
  const hito = idx >= 0 ? ciudad.hitos[idx] : null;
  const dia = new Date().toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });

  const cartel = total
    ? `<div class="cartel">
        <div class="cartel-cab"><span class="estacion-cod kanji" lang="ja" aria-hidden="true">復</span><span class="cartel-etiqueta">Repaso de hoy</span></div>
        <h2 class="cartel-titulo">Toca repasar ${sesion} ${sesion === 1 ? 'tarjeta' : 'tarjetas'}</h2>
        <p class="cartel-sub">Quedan ${total} pendientes en total · esta sesión, unos ${min} min</p>
        <a class="boton boton-primario" href="#repaso">Repasar</a></div>`
    : `<div class="cartel">
        <div class="cartel-cab"><span class="estacion-cod kanji" lang="ja" aria-hidden="true">休</span><span class="cartel-etiqueta">Repaso de hoy</span></div>
        <h2 class="cartel-titulo">Todo al día</h2>
        <p class="cartel-sub">No hay tarjetas pendientes ahora mismo.</p>
        <a class="boton boton-primario" href="#viaje">Ir al viaje</a></div>`;

  const siguiente = hito
    ? `<div class="anden"><div class="salida" style="--lc:${colorLinea(ciudades.indexOf(ciudad))}">
        <span class="estacion-cod actual">${codEstacion(ciudad, idx)}</span>
        <div class="salida-texto"><b>${esc(hito.barrio)}</b><span>Siguiente parada · ${esc(ciudad.nombre)}</span></div>
        <a class="boton boton-secundario" href="#viaje" data-ciudad="${esc(ciudad.id)}">Ver</a></div></div>`
    : '';

  const partes = [
    racha > 0 ? `Racha de ${racha} ${racha === 1 ? 'día' : 'días'}` : 'Sin racha todavía',
    `${resumen.dominadas} ${resumen.dominadas === 1 ? 'tarjeta dominada' : 'tarjetas dominadas'}`,
    `${juego.billetes} ${juego.billetes === 1 ? 'billete' : 'billetes'} de Shinkansen`
  ];

  const estadoDe = c => c.examenAprobado ? ['hecha', 'Superada']
    : c.examenDisponible ? ['listo', 'Examen listo']
    : c.bloqueada ? ['cerrada', 'Cerrada'] : ['curso', 'En curso'];
  const filas = ciudades.map((c, i) => {
    const [clase, texto] = estadoDe(c);
    const pct = c.cupo ? Math.round(100 * c.superados / c.cupo) : 0;
    return `<a class="fila-salida" href="#viaje" data-ciudad="${esc(c.id)}" style="--lc:${colorLinea(i)}">
      <span class="linea-chip" lang="ja">${esc(c.kanji || c.nombre[0])}</span>
      <span class="fila-nombre"><b>${esc(c.nombre)}</b><span>${c.superados}/${c.cupo} barrios</span>
        <i class="fila-barra"><i style="width:${pct}%"></i></i></span>
      <span class="fila-estado estado-${clase}">${texto}</span></a>`;
  }).join('');
  const proximas = futuras.slice(0, 4).map((c, j) => `
    <div class="fila-salida futura" style="--lc:${colorLinea(ciudades.length + j)}">
      <span class="linea-chip" lang="ja">${esc(c.kanji || c.nombre[0])}</span>
      <span class="fila-nombre"><b>${esc(c.nombre)}</b><span>Próximamente</span></span>
      <span class="fila-estado estado-cerrada">Cerrada</span></div>`).join('');

  cont.innerHTML = `
    <h1 class="vista-titulo">Hoy <span class="titulo-kanji" lang="ja">今日</span></h1>
    <p class="vista-sub">${esc(dia)}</p>
    <div class="hoy-grid">
      <section class="hoy-izq">${cartel}${siguiente}<p class="hoy-resumen">${partes.join(' · ')}</p></section>
      <section class="tablero" aria-label="Salidas">
        <div class="tablero-cab"><span>Salidas</span><span lang="ja">出発</span></div>
        ${filas}${proximas}</section>
    </div>`;

  cont.querySelectorAll('[data-ciudad]').forEach(el => {
    el.addEventListener('click', () => sessionStorage.setItem('kotoba-sel', el.dataset.ciudad));
  });
}

export async function vistaPracticar(cont) {
  const filas = [
    ['語', 'Vocabulario', '30 palabras nuevas al día, en series de 10', '#vocabulario'],
    ['漢', 'Kanji', 'Lecturas, significado y orden de los trazos', '#kanji'],
    ['急', 'Repaso express N4', 'Vocabulario, gramática y partículas del examen', '#express'],
    ['声', 'Shadowing', 'Frases para repetir en voz alta', '#shadowing']
  ];
  cont.innerHTML = `
    <h1 class="vista-titulo">Practicar <span class="titulo-kanji" lang="ja">練習</span></h1>
    <p class="vista-sub">Elige qué entrenar.</p>
    <div class="anden anden-ancho">${filas.map(([k, t, d, h]) => `
      <a class="salida salida-enlace" href="${h}">
        <span class="estacion-cod kanji" lang="ja" aria-hidden="true">${k}</span>
        <div class="salida-texto"><b>${t}</b><span>${d}</span></div></a>`).join('')}</div>`;
}
