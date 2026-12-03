// Fotos de los barrios. Fuente: imagen principal del artículo de Wikipedia, y solo si
// el archivo está en Wikimedia Commons con licencia libre (CC0, dominio público, CC BY
// o CC BY-SA). Se guarda autor y licencia para mostrar la atribución. Si falla la red
// o no hay foto, el hueco se queda oculto y no se rompe nada.
const CLAVE = 'kotoba-fotos-v1';
const CADUCA = 30 * 24 * 3600 * 1000;
const LIBRE = /^(CC0|CC BY|Public domain|PD)/i;
const WP = 'https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*&redirects=1';
const CM = 'https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*';

function esc(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function texto(html) {
  const d = document.createElement('div');
  d.innerHTML = html || '';
  return (d.textContent || '').trim().slice(0, 80);
}
const sinGuiones = s => String(s).replace(/_/g, ' ');
async function pedir(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(r.status);
  return r.json();
}

async function descargar() {
  const { fotos: mapa } = await pedir('data/fotos.json');
  const titulos = [...new Set(Object.values(mapa))];
  const enc = t => encodeURIComponent(t);

  // 1) imagen principal de cada artículo (siguiendo redirecciones)
  const a = await pedir(`${WP}&prop=pageimages&piprop=name|thumbnail&pithumbsize=640&pilimit=50&titles=${titulos.map(enc).join('%7C')}`);
  const norm = Object.fromEntries((a.query.normalized || []).map(n => [n.from, n.to]));
  const redir = Object.fromEntries((a.query.redirects || []).map(n => [n.from, n.to]));
  const porTitulo = {};
  Object.values(a.query.pages || {}).forEach(p => { if (p.pageimage && p.thumbnail) porTitulo[p.title] = p; });
  const paginaDe = t => { const n = norm[sinGuiones(t)] || norm[t] || sinGuiones(t); return porTitulo[redir[n] || n]; };

  // 2) licencia y autor en Commons (una sola petición)
  const archivos = [...new Set(titulos.map(paginaDe).filter(Boolean).map(p => p.pageimage))];
  if (!archivos.length) return {};
  const c = await pedir(`${CM}&prop=imageinfo&iiprop=extmetadata&iiextmetadatafilter=Artist|LicenseShortName|LicenseUrl|NonFree&titles=${archivos.map(f => enc('File:' + f)).join('%7C')}`);
  const meta = {};
  Object.values(c.query.pages || {}).forEach(p => {
    const e = p.imageinfo && p.imageinfo[0] && p.imageinfo[0].extmetadata;
    if (e) meta[sinGuiones(p.title.replace(/^File:/, ''))] = e;
  });

  const out = {};
  for (const [barrio, titulo] of Object.entries(mapa)) {
    const p = paginaDe(titulo);
    const e = p && meta[sinGuiones(p.pageimage)];
    if (!e) continue;
    const lic = e.LicenseShortName && e.LicenseShortName.value;
    if (!lic || !LIBRE.test(lic) || (e.NonFree && String(e.NonFree.value).toLowerCase() === 'true')) continue;
    const url = e.LicenseUrl && e.LicenseUrl.value;
    out[barrio] = {
      thumb: p.thumbnail.source,
      autor: texto(e.Artist && e.Artist.value),
      licencia: texto(lic),
      licUrl: url && /^https:\/\//.test(url) ? url : '',
      enlace: 'https://commons.wikimedia.org/wiki/File:' + enc(p.pageimage)
    };
  }
  return out;
}

let promesa = null;
export function obtenerFotos() {
  if (promesa) return promesa;
  promesa = (async () => {
    try {
      const g = JSON.parse(localStorage.getItem(CLAVE) || 'null');
      if (g && Date.now() - g.t < CADUCA && Object.keys(g.d).length) return g.d;
    } catch { /* sin caché */ }
    try {
      const d = await descargar();
      if (Object.keys(d).length) { try { localStorage.setItem(CLAVE, JSON.stringify({ t: Date.now(), d })); } catch { /* sin espacio */ } }
      else promesa = null;
      return d;
    } catch {
      promesa = null; // reintenta en otra visita
      return {};
    }
  })();
  return promesa;
}

export function credito(x) {
  const lic = x.licUrl ? `<a href="${esc(x.licUrl)}" target="_blank" rel="noopener">${esc(x.licencia)}</a>` : esc(x.licencia);
  return `Foto: ${esc(x.autor || 'autor sin indicar')} · ${lic} · <a href="${esc(x.enlace)}" target="_blank" rel="noopener">Wikimedia Commons</a>`;
}

// Rellena los huecos [data-foto="Barrio"] (y la lista [data-creditos]) de una vista.
export async function pintarFotos(raiz) {
  const huecos = [...raiz.querySelectorAll('[data-foto]:not(.con-foto)')];
  const lista = raiz.querySelector('[data-creditos]:not(.listo)');
  if (!huecos.length && !lista) return;
  const f = await obtenerFotos();
  huecos.forEach(el => {
    const x = f[el.dataset.foto];
    if (!x || !raiz.contains(el) || el.classList.contains('con-foto')) return;
    el.innerHTML = `<img src="${esc(x.thumb)}" alt="${esc(el.dataset.foto)}" loading="lazy" decoding="async">` +
      (el.hasAttribute('data-credito') ? `<figcaption>${credito(x)}</figcaption>` : '');
    el.title = `${el.dataset.foto} · ${x.autor || 'autor sin indicar'} · ${x.licencia}`;
    el.classList.add('con-foto');
  });
  if (lista && raiz.contains(lista)) {
    const filas = Object.entries(f);
    lista.innerHTML = filas.length
      ? filas.map(([b, x]) => `<li><b>${esc(b)}</b>: ${credito(x)}</li>`).join('')
      : '<li>Aún no se han cargado fotos (hace falta conexión).</li>';
    lista.classList.add('listo');
  }
}

// Vigila la vista: cuando se pinta algo nuevo, rellena sus fotos.
export function vigilarFotos(vista) {
  let pendiente = false;
  new MutationObserver(() => {
    if (pendiente) return;
    pendiente = true;
    requestAnimationFrame(() => { pendiente = false; pintarFotos(vista); });
  }).observe(vista, { childList: true, subtree: true });
}
