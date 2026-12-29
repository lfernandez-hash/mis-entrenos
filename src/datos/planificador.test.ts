import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BaseEntrenos, sembrar } from './db';
import { cargarSemilla } from './semilla';
import { borrarDia, copiarSemanaAnterior, fechasOcupadas, guardarDia, leerDias, moverDia, usarPrograma } from './planificador';
import { agregarExtra, cambiarRutina, fechasDeSemana } from '../dominio/semana';

let base: BaseEntrenos;
let n = 0;
const LUNES = '2026-12-28';
const SEMANA = fechasDeSemana(LUNES);

beforeEach(async () => {
  base = new BaseEntrenos(`plan-${n++}`);
  await sembrar(base, cargarSemilla(), 1);
});
afterEach(async () => {
  await base.delete();
});

const rutinasDe = async (fecha: string) =>
  (await base.diasPlanificados.get(fecha))?.rutinas.map((r) => r.rutina_id) ?? null;

describe('planificador', () => {
  it('llenar la semana con TP4 y cambiar un solo día sin afectar el resto', async () => {
    await usarPrograma(base, 'TP4', LUNES);
    const antes = await leerDias(base, SEMANA);
    expect(antes.size).toBe(7);

    const martes = antes.get('2026-12-29')!;
    await guardarDia(base, agregarExtra(cambiarRutina(martes, 0, 'FULL_B'), 0, 'EXTRA_GEMELOS'));

    const despues = await leerDias(base, SEMANA);
    expect(despues.get('2026-12-29')!.rutinas).toEqual([{ rutina_id: 'FULL_B', extras: ['EXTRA_GEMELOS'] }]);
    for (const f of SEMANA.filter((f) => f !== '2026-12-29')) expect(despues.get(f)).toEqual(antes.get(f));
  });

  it('avisa qué días se van a pisar y solo pisa esos', async () => {
    expect(await fechasOcupadas(base, SEMANA)).toEqual([]);
    await usarPrograma(base, 'FB3', LUNES);
    await guardarDia(base, { fecha: '2027-01-04', rutinas: [{ rutina_id: 'FULL_A', extras: [] }], libre: false, programa_id: null });
    expect(await fechasOcupadas(base, SEMANA)).toHaveLength(7);

    await usarPrograma(base, 'TP4', LUNES);
    expect(await rutinasDe(LUNES)).toEqual(['TORSO_A']);
    expect(await rutinasDe('2027-01-04')).toEqual(['FULL_A']); // la semana siguiente no se toca
  });

  it('el parón ocupa 14 días desde la fecha elegida', async () => {
    const dias = await usarPrograma(base, 'PARON14', '2026-12-31');
    expect(dias).toHaveLength(14);
    expect(await rutinasDe('2026-12-30')).toBeNull();
    expect(await rutinasDe('2026-12-31')).toEqual(['FULL_A']);
    expect(await rutinasDe('2027-01-13')).toEqual(['VUELTA']);
  });

  it('copiar la semana anterior', async () => {
    expect(await copiarSemanaAnterior(base, '2027-01-04')).toBe(0);
    await usarPrograma(base, 'EXP3', LUNES);
    await borrarDia(base, '2027-01-03'); // domingo sin planificar
    await guardarDia(base, { fecha: '2027-01-10', rutinas: [{ rutina_id: 'FULL_A', extras: [] }], libre: false, programa_id: null });

    expect(await copiarSemanaAnterior(base, '2027-01-04')).toBe(6);
    expect(await rutinasDe('2027-01-04')).toEqual(['EXPRESS_TORSO']);
    expect(await rutinasDe('2027-01-05')).toEqual([]); // descanso
    expect(await rutinasDe('2027-01-10')).toBeNull(); // queda igual que la semana copiada
  });

  it('mover un día lo intercambia con el destino', async () => {
    await usarPrograma(base, 'TP4', LUNES);
    await moverDia(base, LUNES, '2027-01-03');
    expect(await rutinasDe(LUNES)).toEqual([]);
    expect(await rutinasDe('2027-01-03')).toEqual(['TORSO_A']);

    // Hacia un día sin planificar: el origen queda sin planificar.
    await moverDia(base, '2027-01-03', '2027-01-06');
    expect(await rutinasDe('2027-01-03')).toBeNull();
    expect(await rutinasDe('2027-01-06')).toEqual(['TORSO_A']);
  });
});
