# Créditos y licencias

Simulador cardiovascular 3D, prototipo educativo. Última revisión: 23 de diciembre de 2026 (versión 4).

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

## Proyectos tomados solo como inspiración

De estos proyectos se tomaron ideas generales de diseño y de enseñanza. No se copió código, modelos 3D, texturas, imágenes, textos ni diseño visual de ninguno.

- BioDigital Human (BioDigital, propietario): idea de anatomía por capas y etiquetas que se pueden tocar.
- Living Heart Project (Dassault Systèmes, propietario): idea de acoplar la señal eléctrica con la mecánica y el flujo.
- Portafolio de Bruno Simon (propietario): idea de cámara suave y presentación cinematográfica.
- Fluid Simulation de Pavel Dobryakov (MIT): idea de partículas con brillo; no se usó su código.
- Simulaciones PhET, Universidad de Colorado Boulder: idea de experimentos guiados de predecir, probar y explicar.

## Regla para módulos nuevos

Antes de agregar código, modelos o texturas de otra persona, revisar la licencia en su repositorio oficial. Solo usar MIT, Apache 2.0, BSD, CC0 o CC-BY (con atribución), y anotarlo en esta tabla. Nada de recursos propietarios.


## Dónde está cada cosa en este repositorio

- `motor/engine.js` y `motor/estilo.css`: motor común, escrito desde cero.
- `modulos/cardiovascular/modulo.js`: módulo cardiovascular, escrito desde cero.
- `capturas/`: imágenes generadas con el propio simulador.

## Derechos sobre el trabajo propio

Todo lo que no es de terceros: Copyright (c) 2026 Claudia Isabel Figueroa. Todos los derechos reservados (ver LICENSE). Las licencias de esta lista cubren solo los componentes de terceros.
