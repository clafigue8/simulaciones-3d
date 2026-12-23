# Módulo cardiovascular

## Modelo

El árbol arterial se modela como un circuito Windkessel. El flujo es la corriente y la presión es el voltaje.

- Tres elementos: `C · dPc/dt = Q − Pc/R`, y la presión aórtica es `P = Pc + Zc · Q`.
- Dos elementos: igual, con `Zc = 0`.
- El ventrículo es una fuente de corriente que expulsa el volumen sistólico como medio seno en cada sístole.
- La estenosis aórtica agrega un gradiente proporcional al cuadrado del flujo (Bernoulli).
- Fases del ciclo: contracción isovolumétrica, eyección, relajación isovolumétrica, llenado y contracción auricular.
- El ECG es sintético (ondas P, Q, R, S y T) y está sincronizado con el latido. La onda de activación recorre el ventrículo del ápex a la base.

La integración usa pasos fijos de 0,5 ms.

## Escena 3D

- Corazón con color por zonas, grasa en los surcos, textura de fibra generada por código y brillo húmedo.
- Aurículas con orejuelas, aorta con su arco y 3 ramas, tronco pulmonar, venas cavas y 4 venas pulmonares.
- Árboles vasculares fractales en pulmones y tejidos (ley de Murray). La onda de pulso baja por las ramas con retraso y se amortigua.
- Capas: Corazón, Coronarias, Vasos principales, Ramas fractales, Órganos, Sangre y Señal eléctrica.
- Corte frontal que deja ver las cavidades, cuyo tamaño cambia con el volumen.

## Perfiles

Adulto sano, atleta en reposo, ejercicio intenso, hipertensión, rigidez arterial, insuficiencia cardíaca, estenosis aórtica y shock hipovolémico.

## Límites

Es un modelo concentrado (0D): no resuelve el flujo en 3D ni la mecánica real del músculo. Los valores son aproximados de libro de texto y la clasificación de presión sigue las categorías orientativas de la AHA de 2017.
