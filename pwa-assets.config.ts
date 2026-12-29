import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config';

// Genera los íconos (incluido el de iPhone) a partir de public/favicon.svg.
// Fondo oscuro para que el ícono de iPhone no quede con bordes blancos.
export default defineConfig({
  headLinkOptions: { preset: '2023' },
  preset: {
    ...minimal2023Preset,
    apple: { ...minimal2023Preset.apple, padding: 0, resizeOptions: { background: '#0b0d10' } },
    maskable: { ...minimal2023Preset.maskable, padding: 0.2, resizeOptions: { background: '#0b0d10' } },
  },
  images: ['public/favicon.svg'],
});
