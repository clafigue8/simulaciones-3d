# Módulo: cerebro por zonas

Copyright (c) 2026 Claudia Isabel Figueroa. Todos los derechos reservados.

Un cerebro humano en 3D dividido en zonas que se pueden tocar, separar y ver por dentro. Cada zona tiene una ficha corta (qué es y para qué sirve) y una explicación completa en el panel. Debajo de la anatomía corre un modelo de actividad: cada zona produce su propio ritmo eléctrico y el cerebro brilla donde más trabaja.

## Qué se ve

| Grupo | Zonas |
|---|---|
| Corteza (en los dos hemisferios) | Corteza prefrontal, lóbulo frontal, corteza motora primaria, corteza somatosensorial, lóbulo parietal, lóbulo occipital, corteza visual primaria, lóbulo temporal, corteza auditiva, ínsula |
| Lenguaje (solo en el hemisferio izquierdo) | Área de Broca y área de Wernicke |
| Detrás y debajo | Cerebelo (dos hemisferios y vermis, con folias) y tronco encefálico (mesencéfalo, puente y bulbo, que sigue como médula espinal) |
| Por dentro | Tálamo, hipotálamo con la hipófisis, hipocampo, amígdala, ganglios basales (caudado, putamen y globo pálido) y cuerpo calloso |

Botones sobre la escena:

- **Separar:** cada lóbulo se aleja del centro y deja ver la ínsula y las estructuras profundas.
- **Por dentro:** la corteza se vuelve transparente.
- **Nombres:** muestra las etiquetas (están ocultas para que la escena se vea limpia).
- Tocar cualquier zona abre su ficha; **Más** abre la explicación completa en el panel.

En el panel también están: colores por zona (estilo atlas), capa de actividad, corte para ver por dentro y el nivel de detalle.

## Cómo se hizo la forma (todo desde cero)

1. Cada hemisferio es una superficie implícita: la unión suave de cinco elipsoides (cuerpo principal, frontal, occipital y temporal afinado hacia el polo), con la cara medial plana y la base aplanada.
2. Una esfera subdividida (icosaedro con 5, 6 o 7 niveles según el detalle) se proyecta sobre esa superficie y luego se relaja para que los triángulos queden parejos.
3. Las circunvoluciones salen de un ruido de gradiente propio con deformación de dominio: surcos angostos y profundos, circunvoluciones anchas y redondas. En el lóbulo temporal corren a lo largo.
4. Se marcan a mano el surco central (con las circunvoluciones precentral y postcentral paralelas) y la cisura lateral (de Silvio).
5. Cada triángulo se asigna a una zona según su posición respecto al surco central, la cisura lateral y el polo occipital.

No se usó ningún modelo 3D, atlas digital ni imagen de terceros.

## Modelo de actividad

Cada una de las 19 zonas es una columna de corteza con el modelo de masa neuronal de Jansen y Rit (1995): un grupo de piramidales, uno de interneuronas que excitan y uno de interneuronas que frenan.

```
ÿ₀ = A·a·S(y₁ − y₂) − 2a·ẏ₀ − a²·y₀
ÿ₁ = A·a·[p(t) + C₂·S(C₁·y₀) + k·Σ entradas de otras zonas] − 2a·ẏ₁ − a²·y₁
ÿ₂ = B·b·C₄·S(C₃·y₀) − 2b·ẏ₂ − b²·y₂
S(v) = 2e₀ / (1 + e^(r(v₀ − v)))
```

- A = 3,25 mV y B = 22 mV (ganancia de las sinapsis que excitan y que frenan), a = 100 s⁻¹, b = 50 s⁻¹, C = 135.
- Cada estado cambia la entrada p(t) y una escala de tiempo k para las zonas que participan. Con k = 1 la columna oscila cerca de 10,8 Hz (alfa); con k = 1,9 pasa a beta, con 0,6 a theta y con 0,35 a delta. La escala multiplica a y b y también A·a y B·b, así que cambia la frecuencia sin cambiar la ganancia.
- La entrada lleva ruido de Ornstein-Uhlenbeck (τ = 5 ms) y las zonas se acoplan entre sí como en David y Friston (2003).
- El EEG de cada electrodo es la suma de y₁ − y₂ de las zonas que tiene debajo, con un filtro pasa altos. El ritmo se mide contando cruces por cero en una ventana de 3 segundos.
- La "actividad" de una zona (el brillo naranja) es su tasa de disparo media, normalizada.

### Estados calibrados

| Estado | Lo que debe verse | Resultado del modelo |
|---|---|---|
| Relajado, ojos cerrados | Alfa de unos 10 Hz en la nuca | 10,0 a 10,7 Hz en la nuca, 32 µV |
| Ojos abiertos | El alfa desaparece, beta pequeño | 14,8 Hz, 24 µV |
| Concentrado | Prefrontal y parietal | 15 Hz; prefrontal, frontal y parietal arriba |
| Hablando | Broca, motora, cerebelo | Broca, motora izquierda y cerebelo arriba |
| Escuchando | Auditiva y Wernicke | Wernicke y auditiva arriba |
| Mano derecha | Motora izquierda; la derecha conserva el ritmo mu | Motora izquierda y cerebelo arriba |
| Recordando | Theta del hipocampo | Theta de 7,5 Hz en la sien; hipocampo y prefrontal arriba |
| Miedo | Amígdala, hipotálamo y tronco | Los tres arriba |
| Sueño profundo | Delta lento y grande | 1 a 2 Hz, 75 µV |
| Sueño REM | Theta, ojos y emociones activos | 4 a 6 Hz; occipital, hipocampo, tronco y amígdala arriba |
| Crisis de ausencia | Punta y onda a unos 3 Hz | 3 a 5 Hz, 55 a 68 µV |

## Límites

- Es un modelo para aprender. Las zonas que participan en cada tarea siguen lo publicado en estudios de EEG y neuroimagen, pero un cerebro real es mucho más variado y las amplitudes son aproximadas.
- Las zonas de la corteza se reparten por posición, no siguen el borde exacto de cada área de Brodmann.
- No sirve para diagnosticar nada.

## Sensores

EEG de un canal con ESP32 y pulso cardíaco por Bluetooth. Detalles y código en [sensores.md](sensores.md).
