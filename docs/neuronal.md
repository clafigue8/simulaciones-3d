# Módulo neuronal

Copyright (c) 2026 Claudia Isabel Figueroa. Todos los derechos reservados.

Simulación de una neurona piramidal de la capa 5 de la corteza, la célula que manda las órdenes de la corteza hacia la médula y el tronco cerebral. El modelo eléctrico corre en `modelo.js`, que no depende de la parte gráfica (se puede probar con Node), y la escena 3D, los sensores y los experimentos están en `modulo.js`.

## Qué simula

| Parte | Cómo se modela |
|---|---|
| Forma de la neurona | 171 compartimentos: soma piramidal, dendrita apical con oblicuas y penacho, 6 árboles basales, cono axónico, segmento inicial, 9 internodos con mielina, 8 nodos de Ranvier y una colateral. Las ramas siguen la regla 3/2 de Rall (d₀^1,5 = Σ dᵢ^1,5) |
| Cable | Ecuación del cable con Cm = 1 µF/cm² (0,025 en la mielina sana), resistencia interna 150 Ω·cm, resuelta con Euler implícito y el método de Hines (orden N, estable con cualquier paso) |
| Sodio y potasio | Cinética de Traub y Miles con los ajustes corticales de Pospischil (2008). Cada zona tiene su densidad: 80 mS/cm² en el soma, 400 en el segmento inicial, 1600 en los nodos y menos de 15 en las dendritas |
| Adaptación | Corriente M (Yamada, 1989) y corriente SK activada por calcio |
| Calcio | Canal tipo L (Reuveni, 1993) y una capa de calcio bajo la membrana que se vacía con τ = 80 ms |
| Espinas | Se cuentan como más área de membrana (factor 2 en las dendritas finas). En la escena hay hasta 4200 espinas dibujadas |
| Sinapsis | AMPA (τ 0,2 y 2 ms), NMDA con bloqueo por Mg²⁺ (Jahr y Stevens, 1990) y GABA-A (E = −75 mV). La liberación es probabilística y se deprime con el uso (Tsodyks y Markram, 1997) |
| Red | 48 neuronas de un compartimento: 36 piramidales vecinas y 12 interneuronas (en cesta sobre el soma, candelabro sobre el segmento inicial y Martinotti sobre el penacho), con un ruido de entrada que el control "Actividad de la red" ajusta |
| Iones | Potenciales de Nernst calculados con las concentraciones y la temperatura. El potasio de afuera se puede cambiar |
| Temperatura | Todas las cinéticas se aceleran con Q10 = 3 a partir de 36 °C |
| Toxinas | TTX bloquea los canales de Na⁺ y TEA los de K⁺ (los nodos de Ranvier casi no tienen K⁺ rápido, como en la realidad) |

## Calibración (resultados del propio modelo)

Con 0,7 nA en el soma: 15 a 16 disparos por segundo con adaptación, umbral cerca de −51 mV, pico de +29 mV, impulso de 0,7 ms de ancho, retropropagación hasta el penacho y velocidad en el axón de unos 3 m/s.

| Prueba | Resultado |
|---|---|
| TTX al 100 % | No dispara |
| Mielina al 30 % | La velocidad cae de unos 3 m/s a 0,4 m/s |
| Mielina al 35 % y 40 °C | La velocidad cae a 0,22 m/s (fenómeno de Uhthoff) |
| Frío, 28 °C | Impulso más alto (+40 mV) y el doble de ancho |
| TEA al 80 % | Ancho de 1,2 ms y menos disparos |
| Red activa | Unos 15 Hz; sin inhibición más de 60 Hz; con inhibición al 300 %, 2 Hz |
| Sin magnesio | Unos 60 Hz con la red |
| Potasio de afuera a 12 mM | La membrana sube a −45 mV y dispara sola a unos 60 Hz |
| Pulsos de 2 nA a 20 Hz | Un impulso por pulso; a 150 Hz responde solo a uno de cada seis |

## Escena 3D

- Escala: 1 unidad de la escena = 100 µm. Al acercarte se puede llegar hasta una espina dendrítica.
- El color de la membrana es su voltaje en tiempo real: azul en reposo (−70 mV), magenta cerca del umbral, naranja al despolarizarse y amarillo en el pico del impulso. La capa "Calcio" pinta de verde el calcio dentro de la célula.
- La mielina se ve como manguitos blancos con un oligodendrocito; al bajarla, los manguitos se deshacen. Los nodos de Ranvier brillan cuando pasa el impulso.
- Cada sinapsis es un botón que destella cuando libera: naranja las excitatorias, azul las inhibitorias. Los impulsos de la red viajan por los axones como puntos de luz.
- El corte del soma muestra el núcleo, el nucléolo, el retículo endoplásmico, el aparato de Golgi y las mitocondrias.
- La lupa "Canales iónicos ×2000" muestra la membrana del segmento inicial: bicapa lipídica, canales de Na⁺ (con su compuerta de inactivación), canales de K⁺ y la bomba de sodio y potasio. Los canales se abren según las compuertas m, h y n del modelo, y los iones Na⁺ (amarillo) entran y los K⁺ (violeta) salen.
- La cámara lenta es automática: cuando nace un impulso el tiempo va 10 veces más lento para que se vea viajar por el axón, y luego vuelve a la velocidad normal.

## En el iPhone

La página abre con la neurona a pantalla completa. Abajo está el panel con los botones **Simular** (parámetros y perfiles) y **Bluetooth** (sensores). En teléfonos el detalle empieza en "Medio" (menos espinas e iones) y se puede cambiar con el botón "Detalle". El modelo eléctrico tarda cerca de 1 ms por cuadro.

## Límites

- Es un modelo educativo. Las densidades de canales y los parámetros se eligieron para reproducir el comportamiento típico de una neurona piramidal, no para una célula concreta.
- La forma de la neurona se genera por código con medidas típicas; no es una reconstrucción de una célula real.
- Las neuronas de la red son puntuales (un solo compartimento) y no tienen conexiones entre ellas, solo hacia la neurona principal.
- No modela la difusión de iones ni los cambios de concentración (salvo el calcio), ni la glía más allá de la mielina.
