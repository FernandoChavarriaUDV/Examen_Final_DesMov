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
