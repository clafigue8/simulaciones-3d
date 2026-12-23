# Cómo agregar un módulo

Un módulo es un objeto que se registra con `Engine.register({...})`. El motor ya resuelve todo lo común. El módulo solo describe su área.

## Lo que el motor hace solo

- El formulario de configuración que aparece antes de simular, con validación de rangos y una estimación previa.
- Los perfiles listos para elegir y los controles en vivo.
- El bucle de tiempo real con paso fijo, la pausa y la cámara lenta.
- Los gráficos tipo monitor y las cifras grandes.
- La escena 3D base: luces, entorno, cámara suave, giro con el dedo, zoom con dos dedos, pantalla completa, etiquetas que acercan la cámara, capas, corte frontal y nivel de detalle (bajo, medio y alto) para el celular.
- Los experimentos guiados (predecir, probar y explicar).
- Guardar el estado en el navegador.

## Lo que define cada módulo

| Campo | Para qué sirve |
|---|---|
| `id`, `name`, `subtitle`, `lead`, `disclaimer` | Nombre y textos |
| `params` | Cada parámetro con etiqueta, unidad, mínimo, máximo, paso y ayuda |
| `selects` | Opciones de lista, como el tipo de modelo |
| `groups` | El orden del formulario por secciones |
| `presets` | Perfiles listos, por ejemplo "Adulto sano" o "Subestación con falla" |
| `disabled(P)` | Controles que no aplican con cierta configuración |
| `createModel(P)` | El modelo matemático: `step(dt)`, `reset()`, `cycles`, `out` y `phase` |
| `record` | Qué valores se guardan para los gráficos |
| `charts` | Los gráficos: título, series, colores y rango |
| `figures(out, P)` | Las cifras grandes del resumen |
| `estimate(P)` | Texto con la estimación antes de simular |
| `info(P, out)` | Panel explicativo, por ejemplo el circuito equivalente |
| `lessons` | Experimentos guiados |
| `scene(THREE, root, {clip})` | La escena 3D: etiquetas, capas, corte, vista inicial, nivel de detalle y `update` en cada cuadro |

El comentario al inicio de `motor/engine.js` tiene la firma exacta de cada campo.

## Utilidades compartidas

`Engine.util` trae herramientas que sirven para cualquier área:

- `rng(semilla)`: números aleatorios repetibles.
- `murrayTree(...)`: árbol fractal que cumple la ley de Murray (r³ = r1³ + r2³) con los ángulos óptimos de bifurcación. Sirve para vasos, cables, raíces o ramas de un circuito.
- `segMesh(...)`: dibuja miles de segmentos con una sola malla instanciada, para que el celular no se trabe.

## Consejos de aspecto

- Pasa los colores con `new THREE.Color(hex).convertSRGBToLinear()`. Si no, los rojos salen rosados.
- Usa `MeshPhysicalMaterial` con `clearcoat` para superficies húmedas o pulidas.
- Las texturas se pueden generar por código, como el mapa de fibra muscular del módulo cardiovascular. Así no dependes de imágenes ajenas.

## Antes de subir un módulo

1. Revisa que corre sin errores en el celular con el detalle en Medio.
2. Anota en `CREDITOS.md` cualquier recurso de terceros con su licencia.
3. Agrega una captura en `capturas/` y la fila en el README.
