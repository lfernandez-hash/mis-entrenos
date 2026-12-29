import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../datos/db';

export interface EstadoApp {
  ejercicios: number;
  rutinas: number;
  programas: number;
  /** La app está abierta desde el ícono de la pantalla de inicio. */
  instalada: boolean;
  /** El teléfono guardó la app para abrirla sin internet. */
  sinInternet: boolean | null;
  /** El navegador prometió no borrar los datos. */
  almacenamientoProtegido: boolean | null;
}

export function estaInstalada(): boolean {
  const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return iosStandalone || window.matchMedia('(display-mode: standalone)').matches;
}

export function useEstadoApp(): EstadoApp | undefined {
  const conteos = useLiveQuery(async () => ({
    ejercicios: await db.ejercicios.count(),
    rutinas: await db.rutinas.count(),
    programas: await db.programas.count(),
  }));
  const [sinInternet, setSinInternet] = useState<boolean | null>(null);
  const [protegido, setProtegido] = useState<boolean | null>(null);

  useEffect(() => {
    let vivo = true;
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.getRegistration().then((r) => vivo && setSinInternet(!!r?.active));
      navigator.serviceWorker.ready.then(() => vivo && setSinInternet(true));
    } else {
      setSinInternet(false);
    }
    if (navigator.storage?.persisted) {
      navigator.storage.persisted().then((p) => vivo && setProtegido(p));
    } else {
      setProtegido(false);
    }
    return () => {
      vivo = false;
    };
  }, []);

  if (!conteos) return undefined;
  return { ...conteos, instalada: estaInstalada(), sinInternet, almacenamientoProtegido: protegido };
}
