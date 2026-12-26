# Marcador PATA

Marcador para el juego de cartas PATA, pensado para usarse en el celular: <https://royeiror.github.io/pata-marcador/>

- De 2 a 10 jugadores o equipos.
- Cada ronda se anota paso a paso: ida y partida, luego cada jugador, y un resumen antes de guardar.
- Cualquier ronda se puede corregir o borrar después.
- El juego, incluso una ronda a medio anotar, se guarda en el teléfono.

## Archivos

- `puntos.js`: reglas, valores, bajadas y cálculo. Para cambiar una regla, edita sólo este archivo.
- `puntos.test.js`: pruebas del cálculo (`node --test`).
- `app.js`, `index.html`, `style.css`: la interfaz. Si los cambias, sube el número `?v=` en `index.html` para que los teléfonos no usen la copia anterior.

No necesita compilarse: GitHub Pages publica la rama `main` tal cual.
