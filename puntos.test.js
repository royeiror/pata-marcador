// Correr con: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('./puntos.js');

const ronda = (datos, extra = {}) => ({
  ...P.rondaVacia(datos.length), ...extra,
  datos: datos.map((d) => ({ ...P.datosVacios(), ...d })),
});

test('cada concepto vale lo que debe', () => {
  const casos = [
    [{ limpias: 1 }, 500], [{ limpias: 3 }, 1500], [{ sucias: 2 }, 600],
    [{ rojos: 2 }, -400], [{ negros: 3 }, -300],
    [{ jokerLimpia: 1 }, 5000], [{ jokerLimpia: -1 }, -5000],
    [{ jokerSucia: 1 }, 2000], [{ jokerSucia: -1 }, -2000],
    [{ patos: 1 }, 4000], [{ patos: -1 }, -4000],
    [{ cJoker: 1 }, 50], [{ cDosAs: 1 }, 20], [{ cAltas: 1 }, 10], [{ cBajas: 1 }, 5], [{ mano: 120 }, -120], [{}, 0],
  ];
  for (const [d, esperado] of casos) assert.equal(P.puntosJugador(ronda([d]), 0), esperado, JSON.stringify(d));
});

test('sólo Joker limpia, Patos limpia y Patos sucia tienen castigo', () => {
  const conCastigo = P.CAMPOS.filter((c) => c.tipo === 'premio').map((c) => c.nombre);
  assert.deepEqual(conCastigo, ['Joker limpia', 'Patos limpia', 'Patos sucia']);
});

test('la ida da 500 sólo a quien se fue', () => {
  assert.deepEqual(P.totales(3, [ronda([{}, {}, {}], { ida: 1 })]), [0, 500, 0]);
  assert.deepEqual(P.totales(3, [ronda([{}, {}, {}])]), [0, 0, 0]);
});

test('7 canastas entre limpias y sucias dan 2000 una sola vez', () => {
  for (const [limpias, sucias, esperado] of [[3, 3, 2400], [3, 4, 4700], [7, 0, 5500], [0, 7, 4100], [8, 7, 8100]]) {
    assert.equal(P.puntosJugador(ronda([{ limpias, sucias }]), 0), esperado, `${limpias} y ${sucias}`);
  }
});

test('rondas con partida y botón de 7: las guardadas conservan su total', () => {
  const d = (x) => ({ ...P.datosVacios(), siete: 0, ...x });
  const vieja = () => ({ fecha: 1, ida: 0, partida: 1, datos: [d({ limpias: 3, sucias: 4, siete: 1 }), d({ siete: 1 }), d({ limpias: 7 })] });
  const j = P.actualizar({ rondas: [vieja()], borrador: { indice: null, ronda: vieja() } });
  assert.deepEqual(P.totales(3, j.rondas), [5200, 2500, 3500]);
  assert.deepEqual(P.totales(3, [j.borrador.ronda]), [5200, 0, 5500]);
  assert.deepEqual(P.totales(3, P.actualizar(j).rondas), [5200, 2500, 3500]);
});

test('ronda completa y acumulado', () => {
  const a = ronda([
    { limpias: 2, sucias: 1, rojos: 1, cJoker: 3, cDosAs: 6, cAltas: 14, cBajas: 4, mano: 0 }, // mesa 430: 1000+300-200+430+500 = 2030
    { sucias: 1, negros: 2, jokerLimpia: -1, cDosAs: 2, cAltas: 3, cBajas: 3, mano: 140 }, // mesa 85: 300-200-5000+85-140 = -4955
  ], { ida: 0 });
  const b = ronda([{ mano: 75 }, { patos: 1, cAltas: 20 }]);
  assert.deepEqual(P.totales(2, [a]), [2030, -4955]);
  assert.deepEqual(P.totales(2, [a, b]), [1955, -755]);
});

test('canastas grandes con varios comodines: cada carta cuenta por su valor', () => {
  // Limpia de 9 reyes; sucia de 10 cartas: 6 cincos, 3 doses y 1 Joker.
  const d = { ...P.datosVacios(), limpias: 1, sucias: 1, cAltas: 9, cBajas: 6, cDosAs: 3, cJoker: 1 };
  assert.equal(P.puntosMesa(d), 230); // 90 + 30 + 60 + 50
  assert.equal(P.puntosJugador(ronda([d]), 0), 1030); // 500 + 300 + 230
});

test('la suma manual de la mesa reemplaza al conteo, no se agrega', () => {
  const d = { ...P.datosVacios(), limpias: 1, cJoker: 2, mano: 20 };
  assert.equal(P.puntosJugador(ronda([d]), 0), 580);
  assert.equal(P.puntosJugador(ronda([{ ...d, mesaManual: 345 }]), 0), 825);
  assert.equal(P.puntosJugador(ronda([{ ...d, mesaManual: 0 }]), 0), 480);
});

test('bajada en los límites', () => {
  for (const [t, b] of [[-5000, 120], [0, 120], [3000, 120], [3001, 150], [6000, 150], [6001, 180],
    [9000, 180], [9001, 200], [12000, 200], [12001, 250], [15000, 250], [15001, 280],
    [18000, 280], [18001, 300], [50000, 300], [2000000, 300]]) assert.equal(P.bajada(t), b, String(t));
});

test('los empates comparten lugar', () => {
  assert.deepEqual(P.lugares([100, 300, 300, -5]), [3, 1, 1, 4]);
});

test('migrar un juego anterior conserva los puntos anotados', () => {
  const base = { limpias: 0, sucias: 0, partidaLimpia: 0, partidaSucia: 0, sieteCanastas: 0,
    jokerLimpia: 'none', jokerSucia: 'none', patoLimpia: 'none', rojo3: 0, negro3: 0, conteo: 0 };
  const v3 = { active: true, players: [{ name: 'Ana' }, { name: 'Beto' }], history: [{
    timestamp: 1, idaWinner: 'Ana',
    playerData: { Ana: { ...base, limpias: 1, partidaLimpia: 'success', conteo: -40 },
      Beto: { ...base, partidaSucia: 'success', patoLimpia: 'fail', conteo: 60 } },
    scores: { Ana: 1460, Beto: -3640 } }] };
  const n = P.migrarV3(v3);
  assert.deepEqual(P.totales(2, n.rondas), [1460, -3640]);
  assert.equal(n.rondas[0].datos[0].ajuste, 500); // la antigua "partida limpia"
  assert.equal(n.rondas[0].datos[1].ajuste, 360); // "partida sucia" (300) y conteo sin desglose (60)
});
