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
  const [{ resumen }, { ciudades }] = await Promise.all([api.estado(), api.viaje()]);
  const total = resumen.pendientesAhora + resumen.nuevas;
  const sesion = Math.min(total, SESION);
  const min = Math.max(1, Math.round(sesion * SEG_POR_TARJETA / 60));
  const ciudad = ciudades.find(c => !c.examenAprobado && !c.bloqueada);
  const idx = ciudad ? ciudad.hitos.findIndex(h => h.estado === 'ACTIVE') : -1;
  const hito = idx >= 0 ? ciudad.hitos[idx] : null;
  const dia = new Date().toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });

  const repaso = total
    ? `<div class="salida salida-principal">
        <span class="estacion-cod kanji" lang="ja" aria-hidden="true">復</span>
        <div class="salida-texto"><b>${total} ${total === 1 ? 'tarjeta pendiente' : 'tarjetas pendientes'}</b>
          <span>Esta sesión: ${sesion} · unos ${min} min</span></div>
        <a class="boton boton-primario" href="#repaso">Repasar</a></div>`
    : `<div class="salida salida-principal">
        <span class="estacion-cod kanji" lang="ja" aria-hidden="true">休</span>
        <div class="salida-texto"><b>Todo al día</b><span>No hay tarjetas pendientes ahora mismo</span></div>
        <a class="boton boton-primario" href="#viaje">Ir al viaje</a></div>`;

  const siguiente = hito
    ? `<div class="salida" style="--lc:${colorLinea(ciudades.indexOf(ciudad))}">
        <span class="estacion-cod actual">${codEstacion(ciudad, idx)}</span>
        <div class="salida-texto"><b>${esc(hito.barrio)}</b><span>Siguiente parada · ${esc(ciudad.nombre)}</span></div>
        <a class="boton boton-secundario" href="#viaje" data-ciudad="${esc(ciudad.id)}">Ver</a></div>`
    : '';

  cont.innerHTML = `
    <h1 class="vista-titulo">Hoy <span class="titulo-kanji" lang="ja">今日</span></h1>
    <p class="vista-sub">${esc(dia)}</p>
    <div class="anden">${repaso}${siguiente}</div>`;

  const ver = cont.querySelector('[data-ciudad]');
  if (ver) ver.onclick = () => sessionStorage.setItem('kotoba-sel', ver.dataset.ciudad);
}

export async function vistaPracticar(cont) {
  const filas = [
    ['語', 'Vocabulario', '30 palabras nuevas al día, en series de 10', '#vocabulario'],
    ['漢', 'Kanji', 'Lecturas, significado y orden de los trazos', '#kanji'],
    ['声', 'Shadowing', 'Frases para repetir en voz alta', '#shadowing']
  ];
  cont.innerHTML = `
    <h1 class="vista-titulo">Practicar <span class="titulo-kanji" lang="ja">練習</span></h1>
    <p class="vista-sub">Elige qué entrenar.</p>
    <div class="anden">${filas.map(([k, t, d, h]) => `
      <a class="salida salida-enlace" href="${h}">
        <span class="estacion-cod kanji" lang="ja" aria-hidden="true">${k}</span>
        <div class="salida-texto"><b>${t}</b><span>${d}</span></div></a>`).join('')}</div>`;
}
