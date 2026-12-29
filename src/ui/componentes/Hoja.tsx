// Hoja que sube desde abajo: fácil de alcanzar con el pulgar.

import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Icono } from './Icono';

/** Hojas abiertas, la última arriba. Escape cierra solo la de arriba. */
const pila: object[] = [];

export function Hoja({ titulo, subtitulo, alCerrar, children }: {
  titulo: string;
  subtitulo?: string;
  alCerrar: () => void;
  children: ReactNode;
}) {
  const cerrar = useRef(alCerrar);
  cerrar.current = alCerrar;

  useEffect(() => {
    const yo = {};
    pila.push(yo);
    // Bloquea el scroll de la página de atrás mientras haya una hoja abierta.
    document.documentElement.classList.add('con-hoja');
    const alTecla = (e: KeyboardEvent) => e.key === 'Escape' && pila.at(-1) === yo && cerrar.current();
    window.addEventListener('keydown', alTecla);
    return () => {
      window.removeEventListener('keydown', alTecla);
      pila.splice(pila.indexOf(yo), 1);
      if (pila.length === 0) document.documentElement.classList.remove('con-hoja');
    };
  }, []);

  return createPortal(
    <div className="hoja-fondo" onClick={alCerrar}>
      <div
        className="hoja"
        role="dialog"
        aria-modal="true"
        aria-label={titulo}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="hoja-cabecera">
          <div className="fila-texto">
            <h2>{titulo}</h2>
            {subtitulo && <p className="tenue">{subtitulo}</p>}
          </div>
          <button className="boton-icono" onClick={alCerrar} aria-label="Cerrar">
            <Icono nombre="cerrar" />
          </button>
        </header>
        <div className="hoja-cuerpo">{children}</div>
      </div>
    </div>,
    document.body,
  );
}
