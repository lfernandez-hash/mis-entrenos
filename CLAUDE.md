# Mis Entrenos — instrucciones para Claude

App PWA de entrenamientos de Luisfe (arquero amateur). Usuario único, iPhone, en español.

## Antes de programar
- La especificación completa está en `contexto_app_entrenamientos.txt` (solo local, no está en git).
  Léela entera. La sección 16 manda sobre las anteriores.
- Se trabaja **por etapas** (sección 12). No avanzar a la siguiente hasta que Luisfe pruebe
  la actual en su iPhone y dé el visto bueno.
- Hablar en español y explicar las decisiones de forma simple.

## Estado
- Etapa 1 (base): hecha y aprobada.
- Etapa 2 (semana y hoy): hecha y aprobada.
- Etapa 3 (entrenamiento): hecha, esperando prueba en el iPhone. Precarga = lo de la última vez
  (o máximo del rango sin historial). El peso sugerido por reglas (sección 4) es de la Etapa 4.

## Estructura
- `src/dominio/` lógica pura (tipos, cálculos). Sin React ni base de datos. Todo con pruebas.
- `src/datos/semilla/*.txt` datos de fábrica en el formato con barras del documento.
  Si se cambia un .txt, **subir `VERSION_SEMILLA`** en `src/datos/semilla/index.ts`.
- `src/datos/db.ts` base local (Dexie/IndexedDB) y siembra de datos.
- `src/ui/` pantallas y componentes.
- `e2e/` pruebas de Playwright (WebKit = Safari; Chromium para modo avión).

## Comandos
- `npm run dev` servidor local (también en la red: `--host`).
- `npm test` pruebas de lógica (Vitest).
- `npm run test:e2e` compila y prueba en navegador (Playwright).
- `npm run build` verifica tipos y compila.
- Publicar: push a `main` → GitHub Actions despliega en GitHub Pages
  (https://lfernandez-hash.github.io/mis-entrenos/).

## Reglas
- Fechas siempre en hora local (`fechaLocal`), nunca `toISOString()` para fechas de calendario.
- La sesión guarda COPIA del objetivo; editar rutinas nunca cambia el historial.
- No borrar ejercicios/rutinas con historial: archivar.
- El código es público: nunca incluir datos personales de Luisfe (pesos, medidas, notas).
- iPhone: sin vibración en PWA; cronómetros basados en hora de término guardada.
- El WebKit de Playwright en Windows es muy lento con IndexedDB (~4 s la primera carga). No es un bug de la app.
