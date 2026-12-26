// Reglas y cálculo de PATA. Aquí vive TODO lo que afecta los puntos;
// para cambiar una regla basta con editar este archivo.
(function (raiz) {
  const IDA = 500;      // un solo jugador por ronda
  // Premio automático al juntar 7 canastas o más entre limpias y sucias.
  const SIETE = { canastas: 7, puntos: 2000 };

  // tipo "contador": cantidad x puntos.
  // tipo "carta": cuántas cartas de ese valor hay en la mesa. Se cuentan todas,
  // estén o no en canastas; el premio de cada canasta va aparte.
  // tipo "premio": 1 = completado (suma), -1 = fallado (resta), 0 = no aplica.
  const CAMPOS = [
    { id: 'limpias', nombre: 'Canastas limpias', puntos: 500, tipo: 'contador' },
    { id: 'sucias', nombre: 'Canastas sucias', puntos: 300, tipo: 'contador' },
    { id: 'rojos', nombre: '3 rojos', puntos: -200, tipo: 'contador' },
    { id: 'negros', nombre: '3 negros', puntos: -100, tipo: 'contador' },
    { id: 'cJoker', nombre: 'Jokers', puntos: 50, tipo: 'carta' },
    { id: 'cDosAs', nombre: '2 y As', puntos: 20, tipo: 'carta' },
    { id: 'cAltas', nombre: '8 a K', puntos: 10, tipo: 'carta' },
    { id: 'cBajas', nombre: '4 a 7', puntos: 5, tipo: 'carta' },
    { id: 'jokerLimpia', nombre: 'Joker limpia', puntos: 5000, tipo: 'premio' },
    { id: 'patos', nombre: 'Patos limpia', puntos: 4000, tipo: 'premio' },
    // El id sigue siendo jokerSucia para leer los juegos ya guardados.
    { id: 'jokerSucia', nombre: 'Patos sucia', puntos: 2000, tipo: 'premio' },
  ];

  // Con cuánto se baja según el total acumulado ("hasta" es inclusivo).
  const BAJADAS = [
    { hasta: 3000, bajada: 120 },
    { hasta: 6000, bajada: 150 },
    { hasta: 9000, bajada: 180 },
    { hasta: 12000, bajada: 200 },
    { hasta: 15000, bajada: 250 },
    { hasta: 18000, bajada: 280 },
    { hasta: Infinity, bajada: 300 },
  ];

  const bajada = (total) => BAJADAS.find((b) => total <= b.hasta).bajada;

  function datosVacios() {
    const d = { mesaManual: null, mano: 0, ajuste: 0 };
    CAMPOS.forEach((c) => { d[c.id] = 0; });
    return d;
  }

  const rondaVacia = (n) => ({
    fecha: Date.now(), ida: null,
    datos: Array.from({ length: n }, datosVacios),
  });

  // Si mesaManual tiene un número, ésa es la suma de la mesa y el conteo por
  // tipo no se usa; así nunca se cuentan las dos cosas.
  const puntosMesa = (d) => (d.mesaManual != null ? d.mesaManual
    : CAMPOS.filter((c) => c.tipo === 'carta').reduce((s, c) => s + d[c.id] * c.puntos, 0));

  const premioSiete = (d) => (d.limpias + d.sucias >= SIETE.canastas ? SIETE.puntos : 0);

  function puntosJugador(ronda, i) {
    const d = ronda.datos[i];
    let t = d.ajuste - d.mano + puntosMesa(d) + premioSiete(d);
    CAMPOS.filter((c) => c.tipo !== 'carta').forEach((c) => { t += d[c.id] * c.puntos; });
    if (ronda.ida === i) t += IDA;
    return t;
  }

  const totales = (n, rondas) => Array.from({ length: n }, (_, i) =>
    rondas.reduce((s, r) => s + puntosJugador(r, i), 0));

  // Lugar de cada jugador; los empatados comparten lugar.
  const lugares = (tot) => tot.map((t) => 1 + tot.filter((x) => x > t).length);

  // Convierte un juego de la versión anterior sin alterar los puntos ya
  // anotados: lo que no tenga equivalente queda en "ajuste".
  function migrarV3(v3) {
    const nombres = v3.players.map((p) => p.name);
    const premio = (v) => (v === 'success' ? 1 : v === 'fail' ? -1 : 0);
    const indice = (n) => { const i = nombres.indexOf(n); return i < 0 ? null : i; };
    const rondas = v3.history.map((h) => {
      const r = rondaVacia(nombres.length);
      r.fecha = h.timestamp;
      r.ida = indice(h.idaWinner);
      nombres.forEach((n, i) => {
        const o = h.playerData[n] || {};
        const conteo = Number(o.conteo) || 0;
        Object.assign(r.datos[i], {
          limpias: o.limpias || 0, sucias: o.sucias || 0,
          rojos: o.rojo3 || 0, negros: o.negro3 || 0,
          jokerLimpia: premio(o.jokerLimpia),
          jokerSucia: premio(o.jokerSucia), patos: premio(o.patoLimpia),
          mano: Math.max(0, -conteo),
        });
        r.datos[i].ajuste = (h.scores[n] || 0) - puntosJugador(r, i);
      });
      return r;
    });
    return { jugadores: nombres, rondas, borrador: null };
  }

  // Las primeras rondas de esta versión tenían partida (+500) y un botón para
  // las 7 canastas. Las guardadas conservan su total por medio de "ajuste";
  // la ronda a medio anotar se calcula con las reglas actuales.
  function actualizar(juego) {
    const limpiar = (r, conservar) => {
      r.datos.forEach((d, i) => {
        if (conservar) d.ajuste += (r.partida === i ? 500 : 0) + (d.siete || 0) * SIETE.puntos - premioSiete(d);
        delete d.siete;
      });
      delete r.partida;
    };
    juego.rondas.filter((r) => 'partida' in r).forEach((r) => limpiar(r, true));
    const b = juego.borrador;
    if (b && 'partida' in b.ronda) limpiar(b.ronda, b.indice !== null);
    return juego;
  }

  const api = { IDA, SIETE, CAMPOS, BAJADAS, bajada, datosVacios, rondaVacia, puntosMesa, premioSiete, puntosJugador, totales, lugares, migrarV3, actualizar };
  if (typeof module !== 'undefined') module.exports = api;
  else raiz.Puntos = api;
})(this);
