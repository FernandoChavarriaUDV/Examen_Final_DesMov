# InspectaApp

Aplicación móvil para documentar inspecciones de campo con evidencia fotográfica.

## Aplicación móvil

Requiere Node.js 24 y npm. Ejecuta estos comandos desde la raíz del repositorio:

```powershell
cd app
npm ci
npm start
```

Para compilar y sincronizar el proyecto de Android, instala Android Studio, JDK 21 y Android SDK Platform 36:

```powershell
npm run build
npx cap sync android
npx cap open android
```

## API local e inicio de sesión

Desde la raíz del repositorio:

```powershell
cd backend
npm ci
Copy-Item .env.example .env
```

Edita `.env` con el correo del inspector y una contraseña de al menos 12 caracteres. Luego ejecuta:

```powershell
npm run seed
npm start
```

El comando de preparación crea el usuario en SQLite. Si el correo ya existe, conserva el usuario y su contraseña. La base de datos local y el archivo `.env` están excluidos de Git.

En otra terminal, inicia la aplicación con `npm start` desde `app` y abre `http://localhost:4200`. Ingresa con las credenciales configuradas en `.env`.

Para probar en un Android físico por USB, habilita la depuración USB, conecta el teléfono y ejecuta `adb reverse tcp:3000 tcp:3000`. Para generar un APK que use el backend local, compila con `npm run build -- --configuration development` y sincroniza Android. La compilación predeterminada apunta al backend HTTPS definido en `app/src/environments/environment.prod.ts`.

## API de inspecciones

Los endpoints de inspecciones y fotografías requieren `Authorization: Bearer <token>`.

| Método | Ruta | Resultado |
| --- | --- | --- |
| GET | `/tipos-inspeccion` | Catálogo de tipos con su identificador y nombre |
| POST | `/inspecciones` | Crea la inspección y devuelve el detalle con el código generado |
| GET | `/inspecciones` | Lista las inspecciones propias, con la URL de la primera foto |
| GET | `/inspecciones/:id` | Devuelve el detalle y las URLs de todas las fotos |
| GET | `/inspecciones/:id/fotografias/:posicion` | Devuelve la foto en formato JPEG |
| DELETE | `/inspecciones/:id` | Elimina la inspección y sus fotos |

El listado acepta `?estado=conforme` o `?estado=no_conforme`. Al crear una inspección, envía `sitio`, `tipoId`, `fechaInspeccion`, `estado`, `observaciones`, `requiereSeguimiento`, `fechaSeguimiento`, `severidad` y `fotografias` como JSON. Las fechas usan el formato `AAAA-MM-DD` y la fecha actual se calcula en la zona horaria de Guatemala. La severidad de una inspección no conforme puede ser `baja`, `media`, `alta` o `critica`.

La aplicación convierte las capturas JPEG a base64 para enviar la inspección y sus fotos en una sola solicitud JSON. El base64 aumenta el tamaño de envío aproximadamente un tercio. Para limitarlo, la API acepta de una a tres imágenes JPEG de hasta 1 MiB cada una y exige al menos dos para severidad crítica. SQLite guarda cada JPEG recibido junto con la inspección en una transacción.

La aplicación captura JPEG con Capacitor Camera en Android, con calidad 70 y dimensiones objetivo de 1280 × 1280 píxeles. Si la foto supera 1 MiB, la aplicación la vuelve a codificar y reduce sus dimensiones de forma progresiva antes del envío. Permite revisar las miniaturas y quitar una foto antes de guardar.
