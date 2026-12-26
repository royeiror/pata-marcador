const P = window.Puntos;
const CLAVE = 'pata_v5';
const app = document.getElementById('app');

// juego = { jugadores: [nombre], rondas: [ronda], borrador: { indice, paso, ronda } | null }
// El borrador se guarda en cada toque: si se cierra el navegador no se pierde.
let juego = cargar();
let editandoNombres = null;

function cargar() {
  try {
    const actual = localStorage.getItem(CLAVE);
    if (actual) return P.actualizar(JSON.parse(actual));
    const v3 = JSON.parse(localStorage.getItem('pata_v3_state'));
    if (v3 && v3.active) return P.migrarV3(v3);
  } catch (e) { console.error('No se pudo leer el juego guardado', e); }
  return { jugadores: [], rondas: [], borrador: null };
}
const guardar = () => localStorage.setItem(CLAVE, JSON.stringify(juego));

// --- Utilidades ---

// h('button', { class: 'x', onclick: f }, hijos...) crea un elemento. El texto
// siempre entra como texto, nunca como HTML.
function h(etiqueta, attrs = {}, ...hijos) {
  const el = document.createElement(etiqueta);
  for (const [k, v] of Object.entries(attrs)) {
    if (k.startsWith('on')) el[k] = v;
    else if (v === true) el.setAttribute(k, '');
    else if (v !== false && v != null) el.setAttribute(k, v);
  }
  el.append(...hijos.flat().filter((x) => x != null && x !== false));
  return el;
}
const fmt = (n) => (n < 0 ? '−' : '') + Math.abs(n).toLocaleString('es-MX');
const signo = (n) => (n > 0 ? '+' : '') + fmt(n);
const claseNum = (n, extra = '') => `num ${extra} ${n < 0 ? 'resta' : ''}`;
const pie = (...botones) => h('div', { class: 'pie' }, h('div', {}, botones));

function pintar(arriba = true) {
  const pestanas = document.querySelector('.pestanas');
  const corrido = pestanas ? pestanas.scrollLeft : 0;
  const vista = editandoNombres ? vistaNombres() : juego.borrador ? vistaCaptura() : vistaMarcador();
  app.replaceChildren(...vista.filter(Boolean));
  const nuevas = document.querySelector('.pestanas');
  if (nuevas) {
    nuevas.scrollLeft = corrido;
    const activa = nuevas.querySelector('[aria-pressed="true"]');
    if (activa) activa.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  if (arriba) window.scrollTo(0, 0);
}

// --- Jugadores ---

function abrirNombres(nombres, nuevo) {
  editandoNombres = { nombres: [...nombres], nuevo };
  while (editandoNombres.nombres.length < 2) editandoNombres.nombres.push('');
  pintar();
}

function vistaNombres() {
  const e = editandoNombres;
  const enfocar = (i) => { const x = document.querySelectorAll('.jugador input')[i]; if (x) x.focus(); };
  const agregar = () => { e.nombres.push(''); pintar(false); enfocar(e.nombres.length - 1); };
  const listo = () => {
    const nombres = e.nombres.map((n, i) => n.trim() || `Jugador ${i + 1}`);
    if (new Set(nombres.map((n) => n.toLowerCase())).size < nombres.length) {
      alert('Hay dos jugadores con el mismo nombre. Cambia uno para distinguirlos.');
      return;
    }
    if (e.nuevo) juego = { jugadores: nombres, rondas: [], borrador: null };
    else juego.jugadores = nombres;
    editandoNombres = null; guardar(); pintar();
  };
  return [
    h('h1', {}, e.nuevo ? 'Marcador PATA' : 'Cambiar nombres'),
    h('p', { class: 'nota', style: 'margin:.25rem 0 1rem' }, e.nuevo ? 'Escribe los jugadores o equipos, de 2 a 10.' : 'Los puntos se conservan.'),
    ...e.nombres.map((n, i) => h('div', { class: 'jugador' },
      h('input', {
        class: 'entrada', value: n, placeholder: `Jugador ${i + 1}`, 'aria-label': `Nombre del jugador ${i + 1}`,
        maxlength: 20, autocomplete: 'off', autocapitalize: 'words', enterkeyhint: 'next',
        oninput: (ev) => { e.nombres[i] = ev.target.value; },
        onkeydown: (ev) => {
          if (ev.key !== 'Enter') return;
          if (i + 1 < e.nombres.length) enfocar(i + 1); else ev.target.blur();
        },
      }),
      e.nuevo && e.nombres.length > 2 && h('button', { 'aria-label': `Quitar jugador ${i + 1}`, onclick: () => { e.nombres.splice(i, 1); pintar(false); } }, '×'))),
    e.nuevo && e.nombres.length < 10 && h('button', { onclick: agregar }, '+ Agregar jugador'),
    pie(
      juego.jugadores.length > 0 && h('button', { onclick: () => { editandoNombres = null; pintar(); } }, 'Cancelar'),
      h('button', { class: 'principal', onclick: listo }, e.nuevo ? 'Empezar' : 'Guardar nombres')),
  ];
}

// --- Marcador ---

function vistaMarcador() {
  const n = juego.jugadores.length;
  const tot = P.totales(n, juego.rondas);
  const lug = P.lugares(tot);
  const orden = tot.map((_, i) => i).sort((a, b) => tot[b] - tot[a] || a - b);
  const hay = juego.rondas.length > 0;
  return [
    h('div', { class: 'barra' }, h('h1', {}, 'PATA'),
      h('button', { class: 'plano', onclick: compartir }, 'Compartir')),
    h('ol', { class: 'lista' }, orden.map((i) => h('li', { class: `fila ${hay && lug[i] === 1 ? 'lider' : ''}` },
      h('span', { class: 'lugar num' }, hay ? lug[i] : ''),
      h('div', { class: 'crece' }, h('div', { class: 'nombre' }, juego.jugadores[i]),
        h('div', { class: 'nota num' }, `Baja con ${P.bajada(tot[i])}`)),
      h('span', { class: claseNum(tot[i], 'total') }, fmt(tot[i]))))),
    h('h2', {}, 'Rondas'),
    !hay && h('p', { class: 'nota' }, 'Aún no hay rondas. Al terminar la primera, toca Anotar ronda.'),
    hay && h('p', { class: 'nota', style: 'margin-bottom:.5rem' }, 'Toca una ronda para corregirla.'),
    hay && h('ul', { class: 'lista' }, juego.rondas.map((r, k) => h('li', {},
      h('button', { class: 'fila', onclick: () => abrirCaptura(k) }, h('div', { class: 'crece' },
        h('div', { class: 'nombre' }, `Ronda ${k + 1}`),
        h('div', { class: 'ronda-puntos' }, juego.jugadores.flatMap((j, i) => {
          const p = P.puntosJugador(r, i);
          return [h('span', { class: 'crece' }, j), h('span', { class: claseNum(p) }, signo(p))];
        })))))).reverse()),
    reglas(),
    h('div', { class: 'acciones' },
      h('button', { onclick: () => abrirNombres(juego.jugadores, false) }, 'Cambiar nombres'),
      h('button', { class: 'peligro', onclick: () => {
        if (!hay || confirm('¿Empezar un juego nuevo? Se borran las rondas de éste cuando toques Empezar.')) abrirNombres(juego.jugadores, true);
      } }, 'Juego nuevo')),
    pie(h('button', { class: 'principal', onclick: () => abrirCaptura(null) }, 'Anotar ronda')),
  ];
}

function reglas() {
  const fila = (a, b) => h('tr', {}, h('th', { scope: 'row' }, a), h('td', { class: 'num' }, b));
  let desde = null;
  return h('details', {}, h('summary', {}, 'Ver reglas y valores'),
    h('table', {},
      fila('Ida', signo(P.IDA)), fila(`${P.SIETE.canastas} o más canastas`, signo(P.SIETE.puntos)),
      P.CAMPOS.map((c) => fila(c.tipo === 'carta' ? `Carta: ${c.nombre}` : c.nombre, (c.tipo === 'premio' ? '±' : c.puntos > 0 ? '+' : '') + fmt(c.puntos)))),
    h('p', { class: 'nota', style: 'margin:.5rem 0' }, 'Los valores con ± suman si se completan y restan si se fallan.'),
    h('table', {}, P.BAJADAS.map((b) => {
      const texto = desde === null ? `Hasta ${fmt(b.hasta)}` : b.hasta === Infinity ? `Desde ${fmt(desde)}` : `${fmt(desde)} a ${fmt(b.hasta)}`;
      desde = b.hasta + 1;
      return fila(texto, `baja con ${b.bajada}`);
    })));
}

async function compartir() {
  const tot = P.totales(juego.jugadores.length, juego.rondas);
  const lug = P.lugares(tot);
  const lineas = tot.map((_, i) => i).sort((a, b) => tot[b] - tot[a] || a - b)
    .map((i) => `${lug[i]}. ${juego.jugadores[i]}: ${fmt(tot[i])}`);
  const text = `*PATA* (${juego.rondas.length} ${juego.rondas.length === 1 ? 'ronda' : 'rondas'})\n${lineas.join('\n')}`;
  try {
    if (navigator.share) await navigator.share({ text });
    else { await navigator.clipboard.writeText(text); alert('Marcador copiado. Ya lo puedes pegar en WhatsApp.'); }
  } catch (e) {
    if (e.name !== 'AbortError') alert('No se pudo compartir el marcador.');
  }
}

// --- Captura de una ronda ---
// Pasos: 0 = ida, 1..n = cada jugador, n+1 = resumen.

function abrirCaptura(indice) {
  const n = juego.jugadores.length;
  juego.borrador = {
    indice, paso: indice === null ? 0 : n + 1,
    ronda: indice === null ? P.rondaVacia(n) : JSON.parse(JSON.stringify(juego.rondas[indice])),
  };
  if (indice === null && juego.mesaManual) juego.borrador.ronda.datos.forEach((d) => { d.mesaManual = 0; });
  guardar(); pintar();
}

function irA(paso) { juego.borrador.paso = paso; guardar(); pintar(); }

function vistaCaptura() {
  const b = juego.borrador;
  const n = juego.jugadores.length;
  const cerrar = () => {
    if (!confirm(b.indice === null ? '¿Descartar esta ronda sin guardar?' : '¿Salir sin guardar los cambios?')) return;
    juego.borrador = null; guardar(); pintar();
  };
  const pestana = (paso, texto) => h('button', { 'aria-pressed': String(b.paso === paso), onclick: () => irA(paso) }, texto);
  return [
    h('div', { class: 'barra' },
      h('h1', {}, b.indice === null ? `Ronda ${juego.rondas.length + 1}` : `Corregir ronda ${b.indice + 1}`),
      h('button', { class: 'plano', onclick: cerrar }, 'Cancelar')),
    h('div', { class: 'pestanas' }, pestana(0, 'Ida'), juego.jugadores.map((j, i) => pestana(i + 1, j)), pestana(n + 1, 'Resumen')),
    ...(b.paso === 0 ? pasoIda() : b.paso <= n ? pasoJugador(b.paso - 1) : pasoResumen()),
    pie(
      b.paso > 0 && h('button', { onclick: () => irA(b.paso - 1) }, 'Atrás'),
      b.paso <= n
        ? h('button', { class: 'principal', onclick: () => irA(b.paso + 1) }, b.paso < n ? `Sigue ${juego.jugadores[b.paso]}` : 'Ver resumen')
        : h('button', { class: 'principal', onclick: guardarRonda }, b.indice === null ? 'Guardar ronda' : 'Guardar cambios')),
  ];
}

function pasoIda() {
  const r = juego.borrador.ronda;
  return [
    h('h2', {}, `¿Quién se fue? +${P.IDA}`),
    h('div', { class: 'opciones' }, [...juego.jugadores, 'Nadie'].map((j, i) => {
      const valor = i < juego.jugadores.length ? i : null;
      return h('button', { 'aria-pressed': String(r.ida === valor), onclick: () => { r.ida = valor; guardar(); pintar(false); } }, j);
    })),
  ];
}

function pasoJugador(i) {
  const r = juego.borrador.ronda;
  const d = r.datos[i];
  const total = h('span', {});
  const siete = h('p', { class: 'nota num', role: 'status', style: 'margin-top:.5rem' });
  const totalMesa = h('span', { class: 'num' });
  const avisoCartas = h('p', { class: 'aviso', role: 'status' });
  const refrescar = () => {
    const p = P.puntosJugador(r, i);
    total.className = claseNum(p, 'total');
    total.textContent = signo(p);
    const canastas = d.limpias + d.sucias;
    siete.textContent = P.premioSiete(d)
      ? `${canastas} canastas: ya incluye ${signo(P.SIETE.puntos)} por juntar ${P.SIETE.canastas} o más.`
      : `${canastas} de ${P.SIETE.canastas} canastas para ganar ${signo(P.SIETE.puntos)}.`;
    totalMesa.textContent = signo(P.puntosMesa(d));
    const raro = d.mano % 5 || (d.mesaManual || 0) % 5;
    avisoCartas.textContent = raro ? 'Revisa las sumas: las cartas valen 5, 10, 20 o 50, así que deben terminar en 0 o 5.' : '';
    avisoCartas.hidden = !raro;
    guardar();
  };

  const contador = (c) => {
    const valor = h('output', { class: 'num' }, d[c.id]);
    const menos = h('button', { 'aria-label': `Quitar ${c.nombre}`, disabled: d[c.id] === 0, onclick: () => cambiar(-1) }, '−');
    const cambiar = (x) => {
      d[c.id] = Math.max(0, d[c.id] + x);
      valor.textContent = d[c.id]; menos.disabled = d[c.id] === 0; refrescar();
    };
    return h('li', { class: 'campo' },
      h('div', {}, c.nombre, h('small', { class: 'num' }, `${signo(c.puntos)} cada uno`.replace('uno', c.id === 'rojos' || c.id === 'negros' ? 'uno' : 'una'))),
      h('div', { class: 'pasos' }, menos, valor, h('button', { 'aria-label': `Agregar ${c.nombre}`, onclick: () => cambiar(1) }, '+')));
  };

  const premio = (c) => {
    const botones = [1, -1].map((v) => h('button', {
      class: `num ${v < 0 ? 'falla' : ''}`, 'aria-pressed': String(d[c.id] === v),
      'aria-label': `${c.nombre} ${v > 0 ? 'completada' : 'fallada'}, ${signo(v * c.puntos)}`,
      onclick: () => {
        d[c.id] = d[c.id] === v ? 0 : v;
        botones.forEach((x, k) => x.setAttribute('aria-pressed', String(d[c.id] === [1, -1][k])));
        refrescar();
      },
    }, signo(v * c.puntos)));
    return h('li', { class: 'campo' }, h('div', {}, c.nombre), h('div', { class: 'premio' }, botones));
  };

  const cartas = (clave, nombre, ayuda) => h('li', {}, h('label', { class: 'campo' },
    h('div', {}, nombre, h('small', {}, ayuda)),
    h('input', {
      class: 'entrada num', inputmode: 'numeric', autocomplete: 'off', enterkeyhint: clave === 'mano' ? 'done' : 'next', maxlength: clave === 'mano' || clave === 'mesaManual' ? 5 : 3,
      placeholder: '0', value: d[clave] || '',
      oninput: (ev) => {
        const limpio = ev.target.value.replace(/\D/g, '');
        if (limpio !== ev.target.value) ev.target.value = limpio;
        d[clave] = Number(limpio); refrescar();
      },
      onkeydown: (ev) => {
        if (ev.key !== 'Enter') return;
        const campos = [...document.querySelectorAll('input.entrada')];
        const sigue = campos[campos.indexOf(ev.target) + 1];
        if (sigue) sigue.focus(); else ev.target.blur();
      },
    })));

  // La forma elegida se recuerda para los jugadores sin cartas anotadas y
  // para las siguientes rondas.
  const usarManual = (si) => {
    if (si === (d.mesaManual != null)) return;
    d.mesaManual = si ? P.puntosMesa(d) : null;
    juego.mesaManual = si;
    if (juego.borrador.indice === null) {
      r.datos.forEach((x) => { if (x !== d && P.puntosMesa(x) === 0) x.mesaManual = si ? 0 : null; });
    }
    guardar(); pintar(false);
  };
  const manual = d.mesaManual != null;

  refrescar();
  return [
    h('div', { class: 'cabeza' }, h('span', { class: 'crece nombre' }, juego.jugadores[i]), total),
    r.ida === i && h('p', { class: 'nota num', style: 'margin-bottom:.5rem' }, `Ya incluye ${signo(P.IDA)} de la ida.`),
    h('ul', { class: 'lista' }, P.CAMPOS.filter((c) => c.tipo === 'contador').map(contador)),
    siete,
    h('h2', { class: 'titulo-total' }, 'Cartas en la mesa', totalMesa),
    h('div', { class: 'opciones' },
      h('button', { 'aria-pressed': String(!manual), onclick: () => usarManual(false) }, 'Contar cartas'),
      h('button', { 'aria-pressed': String(manual), onclick: () => usarManual(true) }, 'Escribir suma')),
    h('p', { class: 'nota', style: 'margin:.5rem 0' }, manual
      ? 'Escribe la suma de todas las cartas, sin el premio de las canastas.'
      : 'Escribe cuántas hay de cada tipo, contando las de las canastas y sus comodines.'),
    h('ul', { class: 'lista' }, manual ? cartas('mesaManual', 'Puntos en la mesa', 'Se suman') : P.CAMPOS.filter((c) => c.tipo === 'carta').map((c) => cartas(c.id, c.nombre, `${c.puntos} cada una`))),
    h('h2', {}, 'Cartas en la mano'),
    h('ul', { class: 'lista' }, cartas('mano', 'Puntos en la mano', 'Escribe la suma; se resta')),
    avisoCartas,
    h('h2', {}, 'Premios'),
    h('p', { class: 'nota', style: 'margin-bottom:.5rem' }, 'Toca + si la completó o − si la falló. Toca otra vez para quitarlo.'),
    h('ul', { class: 'lista' }, P.CAMPOS.filter((c) => c.tipo === 'premio').map(premio)),
    d.ajuste !== 0 && h('p', { class: 'nota num', style: 'margin-top:1rem' }, `Incluye un ajuste de ${signo(d.ajuste)} que viene de la versión anterior. `,
      h('button', { class: 'plano', onclick: () => { d.ajuste = 0; guardar(); pintar(false); } }, 'Quitar ajuste')),
  ];
}

function pasoResumen() {
  const b = juego.borrador;
  const r = b.ronda;
  const quien = (i) => (i === null ? 'nadie' : juego.jugadores[i]);
  const rondas = [...juego.rondas];
  rondas[b.indice === null ? rondas.length : b.indice] = r;
  const tot = P.totales(juego.jugadores.length, rondas);
  return [
    h('p', { style: 'margin-bottom:.75rem' }, `Ida: ${quien(r.ida)}.`),
    h('ul', { class: 'lista' }, juego.jugadores.map((j, i) => {
      const p = P.puntosJugador(r, i);
      return h('li', {}, h('button', { class: 'fila', onclick: () => irA(i + 1) },
        h('div', { class: 'crece' }, h('div', { class: 'nombre' }, j), h('div', { class: 'nota num' }, `Queda en ${fmt(tot[i])}`)),
        h('span', { class: claseNum(p, 'total') }, signo(p))));
    })),
    h('p', { class: 'nota', style: 'margin-top:.75rem' }, 'Toca un jugador para corregirlo.'),
    b.indice !== null && h('button', { class: 'peligro', style: 'margin-top:1.5rem', onclick: () => {
      if (!confirm(`¿Borrar la ronda ${b.indice + 1}? No se puede deshacer.`)) return;
      juego.rondas.splice(b.indice, 1); juego.borrador = null; guardar(); pintar();
    } }, 'Borrar ronda'),
  ];
}

function guardarRonda() {
  const { indice, ronda } = juego.borrador;
  if (indice === null) juego.rondas.push(ronda);
  else juego.rondas[indice] = ronda;
  juego.borrador = null;
  guardar(); pintar();
}

if (juego.jugadores.length === 0) abrirNombres([], true);
else pintar();
