import { defineConfig, devices } from '@playwright/test';

// Pruebas del flujo en un navegador real, contra la versión compilada (npm run build).
export default defineConfig({
  testDir: 'e2e',
  outputDir: 'e2e/resultados',
  fullyParallel: true,
  reporter: 'list',
  // El WebKit de Windows es lento con IndexedDB (~4 s para la primera carga); en el iPhone no.
  expect: { timeout: 15_000 },
  timeout: 60_000,
  use: { baseURL: 'http://localhost:4173' },
  webServer: {
    command: 'npx vite preview --port 4173 --strictPort',
    url: 'http://localhost:4173',
    reuseExistingServer: true,
  },
  projects: [
    // WebKit = el motor de Safari: lo más parecido a tu iPhone que corre en Windows.
    { name: 'iphone', use: { ...devices['iPhone 15'] }, testIgnore: /sin-internet/ },
    // Chromium permite simular el modo avión con el service worker.
    { name: 'sin-internet', use: { ...devices['Pixel 7'] }, testMatch: /sin-internet/ },
  ],
});
