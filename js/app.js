// Enrutado por hash + arranque. Cinco pestañas: Hoy (repaso), El Viaje (mapa),
// Lecciones, Practicar (vocabulario, kanji, shadowing) y Perfil.
import { api } from './api.js';
import { vistaRepaso } from './review.js';
import { vistaLecciones } from './lecciones.js';
import { vistaViaje } from './viaje.js';
import { vistaPerfil } from './perfil.js';
import { vistaVocabulario } from './vocabulario.js';
import { vistaShadowing } from './shadowing.js';
import { vistaKanji } from './kanji.js';
import { vistaHoy, vistaPracticar } from './hoy.js';
import { vistaExpress } from './express.js';
import { vigilarFotos } from './fotos.js';

const vista = document.getElementById('vista');
const badge = document.getElementById('badge-pendientes');
vigilarFotos(vista);
const toast = document.getElementById('toast');
let toastTimer = null;

function avisar(mensaje) {
  toast.textContent = mensaje;
  toast.classList.remove('oculto');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.add('oculto'), 4200);
}

async function refrescarBadge() {
  try {
    const { resumen } = await api.estado();
    const n = resumen.pendientesAhora + resumen.nuevas;
    badge.textContent = n > 999 ? '999+' : n;
    badge.classList.toggle('oculto', n === 0);
  } catch { /* sin red no pasa nada */ }
}

const RUTAS = {
  hoy: () => vistaHoy(vista),
  practicar: () => vistaPracticar(vista),
  viaje: () => vistaViaje(vista, avisar),
  lecciones: () => vistaLecciones(vista, avisar, refrescarBadge),
  vocabulario: () => vistaVocabulario(vista, avisar, refrescarBadge),
  shadowing: () => vistaShadowing(vista, avisar),
  kanji: () => vistaKanji(vista, avisar),
  express: () => vistaExpress(vista),
  repaso: () => vistaRepaso(vista, refrescarBadge),
  perfil: () => vistaPerfil(vista, avisar)
};

// Rutas antiguas que siguen funcionando.
// Pestaña de la barra que queda marcada en cada ruta.
const PESTANA = { repaso: 'hoy', vocabulario: 'practicar', shadowing: 'practicar', kanji: 'practicar', express: 'practicar' };
const ALIAS = { progreso: 'viaje', biblioteca: 'lecciones', ejercicios: 'lecciones' };

function enrutar() {
  let nombre = (location.hash || '#hoy').slice(1);
  if (ALIAS[nombre]) nombre = ALIAS[nombre];
  if (!RUTAS[nombre]) nombre = 'hoy';
  const render = RUTAS[nombre];
  const pestana = PESTANA[nombre] || nombre;
  document.querySelectorAll('.navegacion a').forEach(a => {
    const activa = a.dataset.vista === pestana;
    a.classList.toggle('activa', activa);
    if (activa) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  render().catch(e => {
    vista.innerHTML = `<p class="vista-sub">Algo ha fallado: ${e.message}. Recarga la página o revisa tu conexión.</p>`;
  });
}

window.addEventListener('hashchange', enrutar);
enrutar();
refrescarBadge();

// PWA: instalable y disponible sin conexión una vez visitada.
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('service-worker.js').catch(() => {});
  });
}
