// Aviso de fin de descanso y pantalla encendida. En iPhone una app web no puede vibrar:
// se avisa con sonido y un destello en pantalla (16.1).

import { useEffect, useState } from 'react';

let contexto: AudioContext | null = null;

/**
 * El iPhone solo deja sonar audio si se "desbloqueó" con un toque. Llamar en cada toque
 * importante (marcar serie): la primera vez crea el audio, las demás no hacen nada.
 */
export function prepararSonido(): void {
  try {
    // "transient": un aviso corto que baja la música un momento, sin pausarla.
    const sesion = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
    if (sesion) sesion.type = 'transient';
    if (!contexto) {
      const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      contexto = new Ctx();
    }
    if (contexto.state === 'suspended') void contexto.resume();
    // Un sonido mudo de un instante termina de desbloquearlo en iOS.
    const buffer = contexto.createBuffer(1, 1, 22050);
    const fuente = contexto.createBufferSource();
    fuente.buffer = buffer;
    fuente.connect(contexto.destination);
    fuente.start();
  } catch {
    // Sin audio: queda el destello.
  }
}

/** Tres pitidos cortos. */
export function pitar(): void {
  if (!contexto) return;
  try {
    if (contexto.state === 'suspended') void contexto.resume();
    const t0 = contexto.currentTime + 0.05;
    for (let i = 0; i < 3; i++) {
      const osc = contexto.createOscillator();
      const vol = contexto.createGain();
      osc.type = 'square';
      osc.frequency.value = i === 2 ? 1175 : 880;
      const t = t0 + i * 0.22;
      vol.gain.setValueAtTime(0.0001, t);
      vol.gain.exponentialRampToValueAtTime(0.25, t + 0.01);
      vol.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      osc.connect(vol).connect(contexto.destination);
      osc.start(t);
      osc.stop(t + 0.18);
    }
  } catch {
    // ignorar
  }
}

type WakeLock = { release: () => Promise<void> };

/** Mantiene la pantalla encendida mientras `activo` sea true (si el teléfono lo permite). */
export function usePantallaEncendida(activo: boolean): void {
  useEffect(() => {
    const wl = (navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<WakeLock> } }).wakeLock;
    if (!activo || !wl) return;
    let bloqueo: WakeLock | null = null;
    let vivo = true;
    const pedir = async () => {
      try {
        const b = await wl.request('screen');
        if (vivo) bloqueo = b;
        else void b.release();
      } catch {
        // El sistema puede negarlo (batería baja): no es grave.
      }
    };
    // Al volver a la app el permiso se pierde: se pide de nuevo.
    const alVolver = () => document.visibilityState === 'visible' && void pedir();
    void pedir();
    document.addEventListener('visibilitychange', alVolver);
    return () => {
      vivo = false;
      document.removeEventListener('visibilitychange', alVolver);
      void bloqueo?.release();
    };
  }, [activo]);
}

/** Re-renderiza cada `ms` y devuelve la hora actual. */
export function useAhora(ms = 1000): number {
  const [ahora, setAhora] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setAhora(Date.now()), ms);
    const alVolver = () => setAhora(Date.now());
    document.addEventListener('visibilitychange', alVolver);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', alVolver);
    };
  }, [ms]);
  return ahora;
}
