# Sensores en vivo

Los módulos cardiovascular y neuronal se conectan a sensores por Bluetooth Low Energy con la API Web Bluetooth del navegador. Cuando un sensor está conectado, sus valores reemplazan a los controles deslizantes, que se marcan "En vivo". Al desconectarlo, los controles vuelven a quedar libres.

Los datos se quedan en el dispositivo: la página no los envía a ningún servidor.

## Navegadores

| Dónde | ¿Funciona? |
|---|---|
| iPhone o iPad con Safari o Chrome | No: iOS no deja que las páginas usen Bluetooth |
| iPhone con el navegador Bluefy | Sí |
| Android con Chrome | Sí |
| Computadora con Chrome o Edge | Sí |
| Firefox | No |

La página tiene que abrirse por `https` (GitHub Pages ya lo usa) o desde `localhost`. Cada sensor tiene un botón **Demostración** que manda datos simulados por el mismo camino, para probar todo sin hardware.

## Sensores del módulo cardiovascular

| Sensor | Servicio Bluetooth | Qué cambia en el modelo |
|---|---|---|
| Banda de pecho de pulso | Frecuencia cardíaca estándar (0x180D) | La frecuencia, latido a latido |
| Tensiómetro de brazo | Presión arterial estándar (0x1810) | R = PAM / gasto cardíaco y C ≈ 0,84 · VS / presión de pulso, para que el modelo dé tu presión con unos pocos mmHg de diferencia |
| Oxímetro de pulso | Pulsioximetría estándar (0x1822) | La frecuencia; la SpO₂ se muestra aparte |
| ECG propio (ESP32 + AD8232) | Servicio propio, ver abajo | Dibuja tu ECG junto al del modelo y calcula la frecuencia con los picos R |

Muchos sensores baratos usan protocolos propios en lugar de los estándar y no van a aparecer en la lista del navegador. Antes de comprar uno, busca que diga que es compatible con el perfil estándar de Bluetooth.

## ECG propio con ESP32 y AD8232

### Conexiones

| AD8232 | ESP32 |
|---|---|
| GND | GND |
| 3.3V | 3V3 |
| OUTPUT | GPIO 34 |
| LO+ | GPIO 32 |
| LO- | GPIO 33 |

Electrodos: rojo en el brazo derecho, amarillo en el brazo izquierdo, verde en la pierna derecha (o en la parte baja del abdomen).

### Seguridad

- El AD8232 no es un equipo médico. Úsalo solo para aprender.
- Alimenta el ESP32 con una batería o un banco de energía mientras tengas los electrodos puestos. Nunca lo conectes a una computadora enchufada a la pared ni a un cargador mientras los electrodos están en tu cuerpo.

### Protocolo

- Servicio: `4613d1e2-437f-469e-8fc6-d6f43dedceb5`
- Característica con notificaciones: `4613d1e3-437f-469e-8fc6-d6f43dedceb5`
- Cada notificación trae 10 muestras `uint16` en little-endian, tomadas a 250 Hz, con el valor crudo del ADC (0 a 4095). El valor `0xFFFF` significa que un electrodo está suelto.

La página quita la línea base, normaliza la amplitud y busca los picos R. No hace falta calibrar.

### Código para Arduino IDE (placa ESP32)

```cpp
#include <BLEDevice.h>
#include <BLEServer.h>
#include <BLE2902.h>

#define SERVICE_UUID "4613d1e2-437f-469e-8fc6-d6f43dedceb5"
#define CHAR_UUID    "4613d1e3-437f-469e-8fc6-d6f43dedceb5"

const int PIN_ECG = 34, PIN_LO_P = 32, PIN_LO_N = 33;
BLECharacteristic *ecgChar;
volatile bool conectado = false;
uint16_t paquete[10];
int n = 0;
unsigned long siguiente = 0;

class Callbacks : public BLEServerCallbacks {
  void onConnect(BLEServer *s) { conectado = true; }
  void onDisconnect(BLEServer *s) { conectado = false; s->startAdvertising(); }
};

void setup() {
  pinMode(PIN_LO_P, INPUT);
  pinMode(PIN_LO_N, INPUT);
  analogReadResolution(12);

  BLEDevice::init("ECG-ESP32");
  BLEServer *servidor = BLEDevice::createServer();
  servidor->setCallbacks(new Callbacks());
  BLEService *servicio = servidor->createService(SERVICE_UUID);
  ecgChar = servicio->createCharacteristic(CHAR_UUID, BLECharacteristic::PROPERTY_NOTIFY);
  ecgChar->addDescriptor(new BLE2902());
  servicio->start();

  BLEAdvertising *anuncio = BLEDevice::getAdvertising();
  anuncio->addServiceUUID(SERVICE_UUID);
  anuncio->start();
  siguiente = micros();
}

void loop() {
  if ((long)(micros() - siguiente) < 0) return;
  siguiente += 4000;  // 250 Hz

  bool suelto = digitalRead(PIN_LO_P) || digitalRead(PIN_LO_N);
  paquete[n++] = suelto ? 0xFFFF : analogRead(PIN_ECG);

  if (n == 10) {
    if (conectado) {
      ecgChar->setValue((uint8_t *)paquete, sizeof(paquete));
      ecgChar->notify();
    }
    n = 0;
  }
}
```

Este código no se ha probado en una placa real. Si el trazo sale invertido, intercambia los electrodos de los brazos.

## Sensores del módulo neuronal

| Sensor | Servicio Bluetooth | Qué cambia en el modelo |
|---|---|---|
| Músculo propio (ESP32 + sensor EMG) | Servicio propio, ver abajo | Tu actividad muscular controla cuántos impulsos manda la red a la neurona: aprieta el puño y la neurona dispara más |
| Perilla de corriente (ESP32 + potenciómetro) | Servicio propio, ver abajo | La corriente que el electrodo inyecta en el soma, de 0 a 3 nA |
| Termómetro Bluetooth | Termómetro de salud estándar (0x1809) | La temperatura del modelo, que cambia la velocidad de los canales iónicos |

### Sensor muscular con ESP32

Sirve cualquier módulo EMG con salida analógica de 0 a 3,3 V, por ejemplo uno basado en el amplificador AD8226 o INA128. Si tu módulo da la envolvente (la señal ya rectificada) también funciona, porque la página calcula la envolvente de todos modos.

| Módulo EMG | ESP32 |
|---|---|
| GND | GND |
| VCC (3,3 V; revisa el voltaje que pide tu módulo) | 3V3 |
| SIG o OUT | GPIO 34 |

Electrodos: dos sobre el músculo del antebrazo (separados unos 2 cm, a lo largo del músculo) y el de referencia sobre el hueso del codo.

Seguridad: igual que con el ECG, el módulo EMG no es un equipo médico. Alimenta el ESP32 con una batería o un banco de energía mientras tengas los electrodos puestos; nunca con una computadora enchufada a la pared ni con un cargador.

Protocolo:

- Servicio: `b4649686-36ab-4b5d-85d3-7394795e25db`
- Característica con notificaciones: `b4649687-36ab-4b5d-85d3-7394795e25db`
- Cada notificación trae 10 muestras `uint16` en little-endian, tomadas a 500 Hz, con el valor crudo del ADC (0 a 4095). El valor `0xFFFF` significa que un electrodo está suelto (si tu módulo no lo detecta, nunca lo mandes).

La página quita la línea base, rectifica, suaviza y se ajusta sola a la fuerza de tu músculo: en reposo la red queda casi apagada y con el puño apretado sube hasta el 180 %.

```cpp
#include <BLEDevice.h>
#include <BLEServer.h>
#include <BLE2902.h>

#define SERVICE_UUID "b4649686-36ab-4b5d-85d3-7394795e25db"
#define CHAR_UUID    "b4649687-36ab-4b5d-85d3-7394795e25db"

const int PIN_EMG = 34;
BLECharacteristic *emgChar;
volatile bool conectado = false;
uint16_t paquete[10];
int n = 0;
unsigned long siguiente = 0;

class Callbacks : public BLEServerCallbacks {
  void onConnect(BLEServer *s) { conectado = true; }
  void onDisconnect(BLEServer *s) { conectado = false; s->startAdvertising(); }
};

void setup() {
  analogReadResolution(12);
  BLEDevice::init("EMG-ESP32");
  BLEServer *servidor = BLEDevice::createServer();
  servidor->setCallbacks(new Callbacks());
  BLEService *servicio = servidor->createService(SERVICE_UUID);
  emgChar = servicio->createCharacteristic(CHAR_UUID, BLECharacteristic::PROPERTY_NOTIFY);
  emgChar->addDescriptor(new BLE2902());
  servicio->start();
  BLEAdvertising *anuncio = BLEDevice::getAdvertising();
  anuncio->addServiceUUID(SERVICE_UUID);
  anuncio->start();
  siguiente = micros();
}

void loop() {
  if ((long)(micros() - siguiente) < 0) return;
  siguiente += 2000;  // 500 Hz

  paquete[n++] = analogRead(PIN_EMG);

  if (n == 10) {
    if (conectado) {
      emgChar->setValue((uint8_t *)paquete, sizeof(paquete));
      emgChar->notify();
    }
    n = 0;
  }
}
```

### Perilla de corriente con ESP32

Un potenciómetro de 10 kΩ: un extremo a 3V3, el otro a GND y el pin del centro a GPIO 35.

- Servicio: `15b4da0a-3c23-48d8-b5f0-ffcf5fd88952`
- Característica con notificaciones: `15b4da0b-3c23-48d8-b5f0-ffcf5fd88952`
- Cada notificación trae un `uint16` en little-endian con el valor del ADC (0 a 4095). La página lo convierte en 0 a 3 nA.

```cpp
#include <BLEDevice.h>
#include <BLEServer.h>
#include <BLE2902.h>

#define SERVICE_UUID "15b4da0a-3c23-48d8-b5f0-ffcf5fd88952"
#define CHAR_UUID    "15b4da0b-3c23-48d8-b5f0-ffcf5fd88952"

const int PIN_POT = 35;
BLECharacteristic *potChar;
volatile bool conectado = false;
float suave = 0;

class Callbacks : public BLEServerCallbacks {
  void onConnect(BLEServer *s) { conectado = true; }
  void onDisconnect(BLEServer *s) { conectado = false; s->startAdvertising(); }
};

void setup() {
  analogReadResolution(12);
  BLEDevice::init("Perilla-ESP32");
  BLEServer *servidor = BLEDevice::createServer();
  servidor->setCallbacks(new Callbacks());
  BLEService *servicio = servidor->createService(SERVICE_UUID);
  potChar = servicio->createCharacteristic(CHAR_UUID, BLECharacteristic::PROPERTY_NOTIFY);
  potChar->addDescriptor(new BLE2902());
  servicio->start();
  BLEAdvertising *anuncio = BLEDevice::getAdvertising();
  anuncio->addServiceUUID(SERVICE_UUID);
  anuncio->start();
}

void loop() {
  suave += (analogRead(PIN_POT) - suave) * 0.2;  // quita el ruido del ADC
  uint16_t valor = (uint16_t)suave;
  if (conectado) {
    potChar->setValue((uint8_t *)&valor, 2);
    potChar->notify();
  }
  delay(50);  // 20 veces por segundo
}
```

Estos dos programas no se han probado en una placa real.

## Sensores del módulo cerebro

| Sensor | Servicio Bluetooth | Qué cambia en el modelo |
|---|---|---|
| EEG de un canal (ESP32 + amplificador de biopotenciales) | Servicio propio, ver abajo | Tus ondas reales aparecen en la curva de la nuca. Si predomina el alfa (ojos cerrados), el modelo pasa a "relajado"; si no, a "ojos abiertos" |
| Pulso cardíaco (banda de pecho o reloj) | Frecuencia cardíaca estándar (0x180D) | El nivel de alerta: con el pulso alto trabajan más la amígdala, el hipotálamo, el tálamo y el tronco |

### EEG de un canal con ESP32

Sirve un módulo de biopotenciales de un canal con salida analógica de 0 a 3,3 V que tenga ganancia suficiente para EEG (cerca de 1000 o más) y filtro de 0,5 a 40 Hz. Por ejemplo, un módulo EXG de un canal o un amplificador de instrumentación con una etapa de ganancia extra. Un módulo de ECG como el AD8232 también funciona si su filtro deja pasar de 8 a 30 Hz, aunque con más ruido.

| Módulo | ESP32 |
|---|---|
| GND | GND |
| VCC (3,3 V; revisa el voltaje que pide tu módulo) | 3V3 |
| OUT | GPIO 34 |

Electrodos: uno en la nuca, un poco arriba de donde empieza el cabello (sobre el lóbulo occipital, posición O1, Oz u O2), uno detrás de la oreja (referencia) y el de tierra en el otro lóbulo de la oreja o detrás de la otra oreja. Con gel o pasta conductora.

Seguridad: no es un equipo médico. Alimenta el ESP32 con una batería o un banco de energía mientras tengas los electrodos puestos; nunca con una computadora enchufada a la pared ni con un cargador.

Prueba: siéntate quieta, cierra los ojos 10 segundos y luego ábrelos. Con los ojos cerrados debe aparecer el ritmo alfa, de unos 10 Hz, y al abrirlos debe bajar. Moverte, apretar la mandíbula o parpadear mete ruido grande.

Protocolo:

- Servicio: `f41a2ff1-cbf7-43d0-9e95-17f10b40db46`
- Característica con notificaciones: `6560568b-11e7-40e8-b0f1-1023903a6e46`
- Cada notificación trae 10 muestras `uint16` en little-endian, tomadas a 250 Hz, con el valor crudo del ADC (0 a 4095). El valor `0xFFFF` significa que un electrodo está suelto (si tu módulo no lo detecta, nunca lo mandes).

La página quita la línea base y compara la potencia de la banda alfa (8 a 13 Hz) con la de beta (13 a 30 Hz). Este código no se ha probado con un circuito real; revísalo antes de conectarte.

```cpp
#include <BLEDevice.h>
#include <BLEServer.h>
#include <BLE2902.h>

#define SERVICE_UUID "f41a2ff1-cbf7-43d0-9e95-17f10b40db46"
#define CHAR_UUID    "6560568b-11e7-40e8-b0f1-1023903a6e46"

const int PIN_EEG = 34;
BLECharacteristic *eegChar;
volatile bool conectado = false;
uint16_t paquete[10];
int n = 0;
unsigned long siguiente = 0;

class Callbacks : public BLEServerCallbacks {
  void onConnect(BLEServer *s) { conectado = true; }
  void onDisconnect(BLEServer *s) { conectado = false; s->startAdvertising(); }
};

void setup() {
  analogReadResolution(12);
  BLEDevice::init("EEG-ESP32");
  BLEServer *servidor = BLEDevice::createServer();
  servidor->setCallbacks(new Callbacks());
  BLEService *servicio = servidor->createService(SERVICE_UUID);
  eegChar = servicio->createCharacteristic(CHAR_UUID, BLECharacteristic::PROPERTY_NOTIFY);
  eegChar->addDescriptor(new BLE2902());
  servicio->start();
  BLEAdvertising *anuncio = BLEDevice::getAdvertising();
  anuncio->addServiceUUID(SERVICE_UUID);
  anuncio->start();
  siguiente = micros();
}

void loop() {
  if ((long)(micros() - siguiente) < 0) return;
  siguiente += 4000;  // 250 Hz

  paquete[n++] = analogRead(PIN_EEG);

  if (n == 10) {
    if (conectado) {
      eegChar->setValue((uint8_t *)paquete, sizeof(paquete));
      eegChar->notify();
    }
    n = 0;
  }
}
```

## Agregar un sensor a otro módulo

En `modulo.js`, agrega una lista `sensors` con objetos que tengan `id`, `name`, `desc`, `service`, `char`, `parse(dataView, live)`, `apply(valores, P)`, `show(valores)` y, si quieres, `demo:{ms, gen}`. El motor se encarga de conectar, bloquear los controles y mostrar el estado. Por ejemplo, una subestación podría leer un medidor de corriente con un ESP32 y el mismo protocolo.
