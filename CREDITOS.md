# Créditos y licencias

Simulaciones 3D, prototipo educativo (módulos cardiovascular, neuronal y cerebro). Última revisión: 23 de diciembre de 2026.

## Código y recursos de terceros que usa la página

| Recurso | Uso | Licencia | Fuente |
|---|---|---|---|
| three.js r128 | Motor de render 3D (se carga desde cdnjs, no se modifica) | MIT, © 2010-2021 three.js authors | https://github.com/mrdoob/three.js |
| Inter e Inter Tight | Tipografías de la interfaz | SIL Open Font License 1.1 | https://rsms.me/inter |

La licencia MIT permite uso comercial, modificación y distribución, siempre que se conserve el aviso de copyright. La OFL permite usar las fuentes en productos comerciales; lo único que no permite es vender las fuentes por sí solas.

## Programado desde cero para este proyecto

- Modelo Windkessel de 2 y 3 elementos, fases del ciclo cardíaco y gradiente valvular.
- Electrocardiograma sintético y onda de activación sobre el ventrículo.
- Geometría del corazón, aurículas y orejuelas, aorta con su arco y 3 ramas, tronco pulmonar, venas cavas y pulmonares, coronarias, cavidades y árboles vasculares fractales (ley de Murray).
- Texturas: el mapa de fibra muscular, el color por zonas y la grasa de los surcos se generan por código. No se usan imágenes, modelos 3D ni mapas de entorno de terceros.
- Motor común con módulos enchufables, gráficos, cámara, capas, corte y experimentos guiados.
- Módulo neuronal: la neurona de 171 compartimentos, su morfología, el solucionador del cable, los canales, las sinapsis, la red de 48 neuronas, la mielina, los orgánulos, la lupa de canales y los sombreadores de color por voltaje. No usa morfologías reconstruidas de bases de datos ni código de simuladores existentes.

- Módulo cerebro: la forma de los hemisferios (superficie implícita, proyección y relajación de la malla), el ruido de gradiente para las circunvoluciones, el surco central, la cisura lateral, el reparto en zonas, el cerebelo con folias, el tronco, las estructuras profundas, las fichas de cada zona y el modelo de actividad. No usa modelos 3D, atlas digitales ni imágenes de terceros.

## Ecuaciones tomadas de la literatura científica (módulo cerebro)

- Jansen, B. H. y Rit, V. G. (1995). Modelo de masa neuronal de una columna de corteza, basado en Lopes da Silva, F. H. y colaboradores (1974).
- David, O. y Friston, K. J. (2003). Acoplamiento entre columnas y ritmos de varias bandas.
- Berger, H. (1929). Ritmo alfa y su bloqueo al abrir los ojos, usado para calibrar.

## Ecuaciones tomadas de la literatura científica (módulo neuronal)

Las ecuaciones de un artículo científico no tienen dueño; se programaron desde cero a partir de los artículos:

- Hodgkin, A. L. y Huxley, A. F. (1952). Modelo de canales de sodio y potasio.
- Traub, R. D. y Miles, R. (1991), con los ajustes corticales de Pospischil, M. y colaboradores (2008). Cinética de Na⁺ y K⁺ de neuronas de la corteza.
- Yamada, W. M., Koch, C. y Adams, P. R. (1989). Corriente M (potasio lento).
- Reuveni, I. y colaboradores (1993). Canal de calcio tipo L.
- Jahr, C. E. y Stevens, C. F. (1990). Bloqueo del NMDA por magnesio.
- Tsodyks, M. y Markram, H. (1997). Depresión sináptica a corto plazo.
- Hines, M. (1984). Método para resolver el cable ramificado.
- Rall, W. Teoría del cable y regla de los diámetros 3/2.

## Proyectos tomados solo como inspiración

De estos proyectos se tomaron ideas generales de diseño y de enseñanza. No se copió código, modelos 3D, texturas, imágenes, textos ni diseño visual de ninguno.

- BioDigital Human (BioDigital, propietario): idea de anatomía por capas y etiquetas que se pueden tocar.
- Living Heart Project (Dassault Systèmes, propietario): idea de acoplar la señal eléctrica con la mecánica y el flujo.
- Portafolio de Bruno Simon (propietario): idea de cámara suave y presentación cinematográfica.
- Fluid Simulation de Pavel Dobryakov (MIT): idea de partículas con brillo; no se usó su código.
- Simulaciones PhET, Universidad de Colorado Boulder: idea de experimentos guiados de predecir, probar y explicar.
- Simulador NEURON (Yale, licencia BSD): idea de dividir la neurona en compartimentos; no se usó su código.
- Atlas anatómicos clásicos (Brodmann, Penfield) y modelos de cerebro desmontables de anatomía: idea de las zonas y de separar los lóbulos; no se copió ningún dibujo ni modelo.
- Blue Brain Project (EPFL) y NeuroMorpho.Org: idea de mostrar neuronas piramidales con su forma real; no se usaron sus reconstrucciones ni sus datos.

## Regla para módulos nuevos

Antes de agregar código, modelos o texturas de otra persona, revisar la licencia en su repositorio oficial. Solo usar MIT, Apache 2.0, BSD, CC0 o CC-BY (con atribución), y anotarlo en esta tabla. Nada de recursos propietarios.


## Dónde está cada cosa en este repositorio

- `motor/engine.js` y `motor/estilo.css`: motor común, escrito desde cero.
- `modulos/cardiovascular/modulo.js`: módulo cardiovascular, escrito desde cero.
- `modulos/neuronal/modelo.js` y `modulos/neuronal/modulo.js`: módulo neuronal, escrito desde cero.
- `modulos/cerebro/modelo.js` y `modulos/cerebro/modulo.js`: módulo cerebro, escrito desde cero.
- `capturas/`: imágenes generadas con el propio simulador.

## Derechos sobre el trabajo propio

Todo lo que no es de terceros: Copyright (c) 2026 Claudia Isabel Figueroa. Todos los derechos reservados (ver LICENSE). Las licencias de esta lista cubren solo los componentes de terceros.
