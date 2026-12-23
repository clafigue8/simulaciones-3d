# Sensores en vivo

El módulo cardiovascular se conecta a sensores por Bluetooth Low Energy con la API Web Bluetooth del navegador. Cuando un sensor está conectado, sus valores reemplazan a los controles deslizantes, que se marcan "En vivo". Al desconectarlo, los controles vuelven a quedar libres.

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

## Sensores incluidos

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

## Agregar un sensor a otro módulo

En `modulo.js`, agrega una lista `sensors` con objetos que tengan `id`, `name`, `desc`, `service`, `char`, `parse(dataView, live)`, `apply(valores, P)`, `show(valores)` y, si quieres, `demo:{ms, gen}`. El motor se encarga de conectar, bloquear los controles y mostrar el estado. Por ejemplo, una subestación podría leer un medidor de corriente con un ESP32 y el mismo protocolo.
