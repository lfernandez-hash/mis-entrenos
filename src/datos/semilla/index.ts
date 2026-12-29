import ejercicios from './ejercicios.txt?raw';
import rutinas from './rutinas.txt?raw';
import programas from './programas.txt?raw';
import { parsearSemilla, type Semilla } from '../parser';

/**
 * Versión de los datos semilla. Súbela cada vez que cambies un .txt de esta carpeta:
 * así la app sabe que debe actualizar las rutinas de fábrica en el teléfono.
 */
export const VERSION_SEMILLA = 1;

export const TEXTOS_SEMILLA = { ejercicios, rutinas, programas };

export function cargarSemilla(): Semilla {
  return parsearSemilla(TEXTOS_SEMILLA);
}
