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

Para probar en un Android físico por USB, habilita la depuración USB, conecta el teléfono y ejecuta `adb reverse tcp:3000 tcp:3000`. El APK de depuración puede usar `http://127.0.0.1:3000` a través de esa conexión. Para desplegar el backend, configura su URL HTTPS en `app/src/environments/environment.prod.ts` antes de compilar.
