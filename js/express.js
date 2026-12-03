// Repaso express N4: mazo cerrado con su propio progreso (no toca el SRS principal).
import { hablar } from './tts.js';

const CLAVE = 'kotoba-express-v1';
const DIAS = [0, 1, 3, 7]; // intervalo por caja (días)
const TIPOS = [['todo', 'Todo'], ['vocab', 'Vocabulario'], ['gram', 'Gramática'], ['part', 'Partículas'], ['orden', 'Orden'], ['elige', 'Elegir'], ['kanji', 'Kanji parecidos']];
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const br = s => esc(s).replace(/\n/g, '<br>');

const cargar = () => { try { return JSON.parse(localStorage.getItem(CLAVE)) || {}; } catch { return {}; } };
const guardar = p => { try { localStorage.setItem(CLAVE, JSON.stringify(p)); } catch {} };
const hoy = () => Math.floor(Date.now() / 864e5);

function frente(t) {
  if (t.t === 'vocab') return `<div class="kanji-grande" lang="ja">${esc(t.f)}</div><p class="vista-sub">¿Cómo se lee y qué significa?</p>`;
  if (t.t === 'gram') return `<div class="kanji-grande" lang="ja" style="font-size:1.6rem">${esc(t.f)}</div><p class="vista-sub">¿Para qué sirve?</p>`;
  if (t.t === 'part') return `<div class="kanji-grande" lang="ja" style="font-size:1.8rem">${esc(t.f)}</div><p class="vista-sub">¿Qué partícula va?</p>`;
  if (t.t === 'orden') return `<div lang="ja" style="font-size:1.2rem;line-height:1.7">${br(t.f)}</div><p class="vista-sub">Ordena y di la palabra de ★.</p>`;
  return `<div lang="ja" style="font-size:1.2rem;line-height:1.7">${br(t.f)}</div><p class="vista-sub">${t.t === 'kanji' ? '¿Qué kanji es cada uno?' : '¿Qué opción es?'}</p>`;
}
function dorso(t) {
  if (t.t === 'vocab') return `<div class="kanji-grande" lang="ja" style="font-size:2rem">${esc(t.r)}</div><b>${esc(t.e)}</b>${t.n ? `<p class="vista-sub">${esc(t.n)}</p>` : ''}`;
  return `<b style="font-size:1.2rem">${br(t.e)}</b>${t.n ? `<p class="vista-sub" lang="ja">${br(t.n)}</p>` : ''}`;
}

export async function vistaExpress(cont) {
  let mazo;
  try { mazo = (await (await fetch('data/express-n4.json')).json()).tarjetas; }
  catch { cont.innerHTML = '<p class="vista-sub">No se pudo cargar el mazo.</p>'; return; }
  const prog = cargar();
  let filtro = 'todo', cola = [], i = 0, vistas = 0;

  const pendiente = t => !prog[t.id] || prog[t.id].d <= hoy();
  const armar = () => { cola = mazo.filter(t => (filtro === 'todo' || t.t === filtro) && pendiente(t)).sort(() => Math.random() - .5); i = 0; };

  function pintar(revelada = false) {
    const total = mazo.length, dom = mazo.filter(t => (prog[t.id]?.c || 0) >= 3).length;
    const chips = TIPOS.map(([k, n]) => `<button class="boton ${k === filtro ? 'boton-primario' : ''}" data-f="${k}" style="padding:.35rem .7rem">${n}</button>`).join(' ');
    let cuerpo;
    if (i >= cola.length) {
      cuerpo = `<p class="vista-sub">${vistas ? '¡Serie terminada!' : 'Nada pendiente en este filtro.'} Dominadas: ${dom}/${total}.</p>
        <button class="boton" data-rep>Repetir todo el filtro</button>`;
    } else {
      const t = cola[i];
      cuerpo = `<div class="barra-progreso"><span style="width:${Math.round(i / cola.length * 100)}%"></span></div>
        <div class="tarjeta"><p class="vista-sub">${i + 1} / ${cola.length}</p>
        ${frente(t)}
        ${revelada ? `<hr>${dorso(t)}` : ''}
        ${t.t === 'vocab' ? `<button class="boton-audio" data-voz aria-label="Escuchar">♪</button>` : ''}</div>
        ${revelada
          ? `<div class="fila-botones"><button class="boton" data-g="0">Otra vez</button><button class="boton" data-g="1">Dudoso</button><button class="boton boton-primario" data-g="2">Fácil</button></div>`
          : `<div class="fila-botones"><button class="boton boton-primario" data-rev>Mostrar</button></div>`}`;
    }
    cont.innerHTML = `<h1 class="vista-titulo">Repaso express N4 <span class="titulo-kanji" lang="ja">急</span></h1>
      <p class="vista-sub">${mazo.length} tarjetas · dominadas ${dom}</p>
      <div style="display:flex;flex-wrap:wrap;gap:.4rem;margin:.5rem 0 1rem">${chips}</div>${cuerpo}`;
    cont.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { filtro = b.dataset.f; vistas = 0; armar(); pintar(); });
    cont.querySelector('[data-rep]')?.addEventListener('click', () => { cola = mazo.filter(t => filtro === 'todo' || t.t === filtro).sort(() => Math.random() - .5); i = 0; pintar(); });
    cont.querySelector('[data-rev]')?.addEventListener('click', () => pintar(true));
    cont.querySelector('[data-voz]')?.addEventListener('click', () => { const t = cola[i]; hablar(t.r || t.f); });
    cont.querySelectorAll('[data-g]').forEach(b => b.onclick = () => {
      const t = cola[i], g = +b.dataset.g, p = prog[t.id] || { c: 0, d: 0 };
      p.c = g === 0 ? 0 : Math.min(3, p.c + (g === 2 ? 1 : 0));
      p.d = hoy() + (g === 0 ? 0 : DIAS[p.c]);
      prog[t.id] = p; guardar(prog);
      if (g === 0) cola.push(t);
      i++; vistas++; pintar();
    });
  }
  armar(); pintar();
}
