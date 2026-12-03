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
  let filtro = 'todo', cola = [], i = 0, vistas = 0, modo = 'test';

  const pendiente = t => !prog[t.id] || prog[t.id].d <= hoy();
  const armar = () => { cola = mazo.filter(t => (filtro === 'todo' || t.t === filtro) && pendiente(t)).sort(() => Math.random() - .5); i = 0; };

  function pintar(revelada = false) {
    const total = mazo.length, dom = mazo.filter(t => (prog[t.id]?.c || 0) >= 3).length;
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
    cont.innerHTML = cabecera() + cuerpo;
    enlazar();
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

  function cabecera() {
    const dom = mazo.filter(t => (prog[t.id]?.c || 0) >= 3).length;
    const btn = (k, n, act, d) => `<button class="boton ${k === act ? 'boton-primario' : ''}" ${d}="${k}" style="padding:.35rem .7rem">${n}</button>`;
    const modos = [['test', 'Test'], ['tarjetas', 'Tarjetas']].map(([k, n]) => btn(k, n, modo, 'data-m')).join(' ');
    const chips = TIPOS.filter(([k]) => modo !== 'test' || k !== 'orden').map(([k, n]) => btn(k, n, filtro, 'data-f')).join(' ');
    return `<h1 class="vista-titulo">Repaso express N4 <span class="titulo-kanji" lang="ja">急</span></h1>
      <p class="vista-sub">${mazo.length} tarjetas · dominadas ${dom}</p>
      <div style="display:flex;gap:.4rem;margin:.5rem 0">${modos}</div>
      <div style="display:flex;flex-wrap:wrap;gap:.4rem;margin:.5rem 0 1rem">${chips}</div>`;
  }
  function enlazar() {
    const ir = () => { vistas = 0; if (modo === 'test') nuevaSerie(); else { armar(); pintar(); } };
    cont.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { modo = b.dataset.m; if (modo === 'test' && filtro === 'orden') filtro = 'todo'; ir(); });
    cont.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { filtro = b.dataset.f; ir(); });
  }

  // ---------- Modo test: elegir la respuesta y ver si aciertas ----------
  const barajar = a => a.map(x => [Math.random(), x]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
  const otros = (t, n, campo) => {
    const vistos = new Set([t[campo]]), r = [];
    for (const o of barajar(mazo.filter(m => m.t === t.t && m.id !== t.id))) {
      if (o[campo] && !vistos.has(o[campo])) { vistos.add(o[campo]); r.push(o[campo]); if (r.length === n) break; }
    }
    return r;
  };
  const PART = ['に', 'で', 'が', 'を', 'は', 'へ', 'と', 'も', 'から', 'まで'];
  const PART2 = ['に ／ まで', 'で ／ から', 'から ／ に', 'を ／ まで', 'が ／ を'];
  const parsear = l => l.split(/[\s　]+(?=[1-4][\s　])/).map(x => x.replace(/^[1-4][\s　]+/, '').trim()).filter(Boolean);
  const pie = txt => `<p class="vista-sub">${txt}</p>`;

  function pregunta(t) {
    const q = { id: t.id, ex: t.n || '' };
    const con = (ok, malos) => { q.opts = barajar([ok, ...malos]); q.ok = q.opts.indexOf(ok); return q; };
    if (t.t === 'orden') return null;
    if (t.t === 'vocab') {
      const f = Math.floor(Math.random() * 3);
      q.voz = t.r; q.rev = `${t.f}　${t.r}　${t.e}`;
      if (f === 1 && t.f !== t.r) { q.q = `<div class="kanji-grande" lang="ja">${esc(t.f)}</div>${pie('¿Cómo se lee?')}`; return con(t.r, otros(t, 3, 'r')); }
      if (f === 2) { q.q = `<b style="font-size:1.3rem">${esc(t.e)}</b>${pie('¿Cuál es la palabra?')}`; return con(t.f, otros(t, 3, 'f')); }
      q.q = `<div class="kanji-grande" lang="ja">${esc(t.f)}</div>${pie('¿Qué significa?')}`; return con(t.e, otros(t, 3, 'e'));
    }
    if (t.t === 'gram') {
      q.q = `<div class="kanji-grande" lang="ja" style="font-size:1.6rem">${esc(t.f)}</div>${pie('¿Para qué sirve?')}`; q.rev = t.e;
      return con(t.e, otros(t, 3, 'e'));
    }
    if (t.t === 'part') {
      q.q = `<div class="kanji-grande" lang="ja" style="font-size:1.8rem">${esc(t.f)}</div>${pie('¿Qué partícula va?')}`; q.rev = t.e;
      return con(t.e, barajar((t.e.includes('／') ? PART2 : PART).filter(x => x !== t.e)).slice(0, 3));
    }
    const ls = t.f.split('\n'), ops = parsear(ls[ls.length - 1]);
    if (/^[1-4]/.test(t.e) && ops.length >= 2) {
      q.q = `<div lang="ja" style="font-size:1.2rem;line-height:1.7">${br(ls.slice(0, -1).join('\n'))}</div>${pie('Elige la correcta')}`;
      q.opts = ops; q.ok = parseInt(t.e) - 1; q.rev = ops[q.ok]; return q;
    }
    const pares = t.e.split(/,\s*/).map(x => x.split('=')), p = pares[Math.floor(Math.random() * pares.length)];
    q.q = `<div style="font-size:1.4rem" lang="ja"><b>${esc(p[1])}</b></div>${pie('¿Qué kanji es?')}`;
    q.opts = barajar(pares.map(x => x[0])); q.ok = q.opts.indexOf(p[0]); q.rev = `${p[0]}　${p[1]}`; return q;
  }

  let serie = [], n = 0, aciertos = 0, malas = [], resp = null;
  function nuevaSerie(ids) {
    const base = mazo.filter(t => t.t !== 'orden' && (filtro === 'todo' || t.t === filtro));
    const orden = barajar(base.filter(pendiente)).concat(barajar(base.filter(t => !pendiente(t))));
    serie = (ids ? ids.map(id => mazo.find(t => t.id === id)) : orden.slice(0, 10)).map(pregunta).filter(Boolean);
    n = 0; aciertos = 0; malas = []; resp = null; pintarTest();
  }
  function pintarTest() {
    let cuerpo;
    if (!serie.length) cuerpo = pie('No hay preguntas con este filtro.');
    else if (n >= serie.length) {
      cuerpo = `<div class="tarjeta"><div class="kanji-grande">${aciertos} / ${serie.length}</div>
        ${malas.length ? pie('A repasar:') + malas.map(m => `<p lang="ja"><b>${esc(m.rev || m.opts[m.ok])}</b></p>`).join('') : pie('Todo bien.')}</div>
        <div class="fila-botones">${malas.length ? '<button class="boton" data-falladas>Repetir falladas</button>' : ''}<button class="boton boton-primario" data-otra>Otra serie</button></div>`;
    } else {
      const q = serie[n], ok = resp === q.ok;
      const botones = q.opts.map((o, k) => {
        const cls = resp === null ? 'boton' : k === q.ok ? 'boton boton-exito' : k === resp ? 'boton boton-error' : 'boton';
        return `<button class="${cls}" data-o="${k}" lang="ja" style="display:block;width:100%;text-align:left;margin:.4rem 0;${resp !== null ? 'pointer-events:none' : ''}">${esc(o)}</button>`;
      }).join('');
      cuerpo = `<div class="barra-progreso"><span style="width:${Math.round(n / serie.length * 100)}%"></span></div>
        <div class="tarjeta"><p class="vista-sub">${n + 1} / ${serie.length}</p>${q.q}
        ${q.voz ? '<button class="boton-audio" data-voz aria-label="Escuchar">♪</button>' : ''}</div>${botones}
        ${resp === null ? '' : `<div class="panel-feedback ${ok ? 'correcto' : 'incorrecto'}"><div class="feedback-titulo">${ok ? 'Correcto' : 'Incorrecto'}</div>
          <p lang="ja"><b>${esc(q.rev || q.opts[q.ok])}</b></p>${q.ex ? `<p lang="ja">${br(q.ex)}</p>` : ''}</div>
          <div class="fila-botones"><button class="boton boton-primario" data-sig>Siguiente</button></div>`}`;
    }
    cont.innerHTML = cabecera() + cuerpo;
    enlazar();
    cont.querySelectorAll('[data-o]').forEach(b => b.onclick = () => {
      const q = serie[n], k = +b.dataset.o, ok = k === q.ok, p = prog[q.id] || { c: 0, d: 0 };
      resp = k; p.c = ok ? Math.min(3, p.c + 1) : 0; p.d = hoy() + (ok ? DIAS[p.c] : 0);
      prog[q.id] = p; guardar(prog);
      if (ok) aciertos++; else malas.push(q);
      pintarTest();
    });
    cont.querySelector('[data-sig]')?.addEventListener('click', () => { n++; resp = null; pintarTest(); });
    cont.querySelector('[data-otra]')?.addEventListener('click', () => nuevaSerie());
    cont.querySelector('[data-falladas]')?.addEventListener('click', () => nuevaSerie(malas.map(m => m.id)));
    cont.querySelector('[data-voz]')?.addEventListener('click', () => hablar(serie[n].voz));
  }
  nuevaSerie();
}
