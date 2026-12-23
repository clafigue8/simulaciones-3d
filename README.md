# Simulaciones 3D

Biblioteca de simulaciones 3D interactivas en tiempo real. Antes de simular, cada simulación pide parámetros especializados. Después, un modelo matemático mueve la escena 3D en vivo.

Todas las simulaciones comparten un **motor común**, y cada área es un **módulo** que se enchufa sin rehacer la base.

## Módulos

| Módulo | Estado | Qué simula |
|---|---|---|
| [Cardiovascular](modulos/cardiovascular/) | Prototipo v4 | Modelo Windkessel (circuito RC) que mueve un corazón anatómico, la circulación con ramas fractales (ley de Murray), el ECG y las curvas de presión y flujo. Acepta sensores en vivo por Bluetooth |
| [Neurona](modulos/neuronal/) | Prototipo v1 | Neurona piramidal de la corteza con 171 compartimentos (ecuación del cable), canales de Na⁺, K⁺, Ca²⁺ y corriente M, axón con mielina y nodos de Ranvier, sinapsis AMPA, NMDA y GABA, y una red de 48 neuronas. El color de la neurona es su voltaje. Acepta un sensor muscular, una perilla o un termómetro por Bluetooth |
| [Cerebro por zonas](modulos/cerebro/) | Prototipo v1 | Cerebro humano en 3D con lóbulos, áreas del lenguaje, cerebelo, tronco y estructuras profundas que se tocan, se separan y se explican. Cada una de sus 19 zonas produce ondas EEG con el modelo de Jansen y Rit en 11 estados, del sueño profundo a una crisis de ausencia. Acepta un EEG de un canal con ESP32 o una banda de pulso |

Ideas para los próximos: subestaciones eléctricas, reactor nuclear, motor de automóvil, rutinas de gimnasio, cómics.

![Corazón del módulo cardiovascular](capturas/corazon-v4.png)

![Neurona piramidal del módulo neuronal](capturas/neurona-v1.png)

![Cerebro por zonas mientras la persona habla](capturas/cerebro-v1.png)

## Estructura

```
motor/                  motor común: interfaz, bucle de tiempo real, gráficos, escena 3D, cámara, capas, corte
  engine.js
  estilo.css
modulos/
  cardiovascular/
    index.html          página del módulo
    modulo.js           modelo, parámetros, perfiles, escena 3D y experimentos
  neuronal/
    index.html
    modelo.js           neurona multicompartimento, canales, sinapsis y red (sin gráficos)
    modulo.js           escena 3D, sensores, parámetros y experimentos
  cerebro/
    index.html
    modelo.js           19 columnas de Jansen y Rit, estados y EEG (sin gráficos)
    modulo.js           cerebro 3D por zonas, fichas, sensores y experimentos
docs/
  agregar-un-modulo.md  guía paso a paso
  sensores.md           sensores Bluetooth en vivo y el código del ECG con ESP32
  cardiovascular.md     el modelo, sus ecuaciones y sus límites
  neuronal.md           el modelo neuronal, sus ecuaciones, su calibración y sus límites
  cerebro.md            la forma del cerebro, las zonas, el modelo de actividad y sus límites
capturas/               imágenes de referencia de cada versión
index.html              catálogo de módulos
CREDITOS.md             licencias y créditos
```

## Abrirlo en la computadora

La página usa archivos separados, así que hay que abrirla con un servidor local (no con doble clic):

```
python3 -m http.server 8000
```

Luego abre `http://localhost:8000` en el navegador.

## Sensores en vivo

El módulo cardiovascular se conecta por Bluetooth a una banda de pulso, un tensiómetro, un oxímetro o un ECG propio con ESP32 y AD8232. En iPhone hace falta un navegador con Web Bluetooth, como Bluefy. El módulo neuronal acepta un sensor muscular (EMG) o una perilla con ESP32, y termómetros Bluetooth estándar. El módulo cerebro acepta un EEG de un canal con ESP32 y bandas de pulso. Detalles y código en [docs/sensores.md](docs/sensores.md).

## Agregar un módulo nuevo

1. Copia `modulos/cardiovascular/` como `modulos/tu-modulo/`.
2. En `modulo.js` cambia el `id` y define los parámetros, los perfiles, el modelo (`createModel`) y la escena (`scene`).
3. En `index.html` cambia el título y la última línea a `Engine.boot('tu-modulo')`.
4. Agrega una fila en la tabla de este README y una tarjeta en `index.html` de la raíz.

La guía completa, con la lista de lo que el motor hace solo y lo que define cada módulo, está en [docs/agregar-un-modulo.md](docs/agregar-un-modulo.md).

## Reglas de licencias

Cada módulo nuevo se programa desde cero o usa solo recursos con licencia abierta compatible con uso comercial (MIT, Apache 2.0, BSD, CC0 o CC-BY con atribución). Antes de agregar código, modelos o texturas de otra persona, revisa la licencia en su repositorio oficial y anótala en [CREDITOS.md](CREDITOS.md).


## Aviso

Valores aproximados de libro de texto, solo con fines educativos. No sirve para diagnóstico.

## Derechos

Copyright (c) 2026 Claudia Isabel Figueroa. Todos los derechos reservados. Consulta [LICENSE](LICENSE). Los componentes de terceros conservan sus propias licencias, listadas en [CREDITOS.md](CREDITOS.md).
