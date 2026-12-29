// Lo planificado para un día: rutinas, extras y acciones. Se usa en Hoy y en Semana.

import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../datos/db';
import { borrarDia, guardarDia, moverDia } from '../../datos/planificador';
import { descartarSesion, iniciarSesion, SesionAbierta } from '../../datos/entrenamiento';
import { minutosDeSesion } from '../../dominio/semana';
import {
  agregarExtra,
  agregarRutina,
  cambiarRutina,
  diaVacio,
  fechasDeSemana,
  idsDeRutinaPlanificada,
  lunesDe,
  marcarDescanso,
  quitarExtra,
  quitarRutina,
} from '../../dominio/semana';
import type { DiaPlanificado, RutinaPlanificada, Sesion } from '../../dominio/tipos';
import { useCatalogo } from '../catalogo';
import { diaCorto, duracion, fechaCorta } from '../formato';
import { Icono } from './Icono';
import { SelectorRutina } from './SelectorRutina';
import { Hoja } from './Hoja';

type Selector = { tipo: 'agregar' } | { tipo: 'cambiar'; i: number } | { tipo: 'extra'; i: number } | null;

export function EditorDia({ fecha, modo, alMover }: {
  fecha: string;
  modo: 'hoy' | 'semana';
  /** Después de mover el día a otra fecha. */
  alMover?: () => void;
}) {
  const catalogo = useCatalogo();
  const resultado = useLiveQuery(async () => {
    const sesiones = (await db.sesiones.where('fecha').equals(fecha).toArray()).filter((s) => s.estado !== 'descartada');
    // Avance de la sesión en curso, para el botón "Continuar".
    const enCurso = sesiones.find((s) => s.estado === 'en_curso');
    let avance = { hechas: 0, total: 0 };
    if (enCurso) {
      const ids = (await db.sesionEjercicios.where('sesion_id').equals(enCurso.id).toArray()).map((e) => e.id);
      const series = await db.series.where('sesion_ejercicio_id').anyOf(ids).toArray();
      avance = { hechas: series.filter((x) => x.estado !== 'pendiente').length, total: series.length };
    }
    return { dia: await db.diasPlanificados.get(fecha), sesiones, avance };
  }, [fecha]);
  const [selector, setSelector] = useState<Selector>(null);
  const [conflicto, setConflicto] = useState<{ abierta: Sesion; planificada: RutinaPlanificada } | null>(null);
  const [moviendo, setMoviendo] = useState(false);
  if (!catalogo || !resultado) return null;

  const { dia } = resultado;
  const actual: DiaPlanificado = dia ?? diaVacio(fecha);
  const guardar = (d: DiaPlanificado) => guardarDia(db, d);

  const elegir = (id: string) => {
    if (!selector) return;
    if (selector.tipo === 'agregar') guardar(agregarRutina(actual, id));
    if (selector.tipo === 'cambiar') guardar(cambiarRutina(actual, selector.i, id));
    if (selector.tipo === 'extra') guardar(agregarExtra(actual, selector.i, id));
    setSelector(null);
  };

  const hayRutinas = actual.rutinas.length > 0;

  const empezar = async (planificada: RutinaPlanificada) => {
    const fase = (await db.ajustes.get('ajustes'))?.fase_activa ?? 'perder_grasa';
    try {
      const id = await iniciarSesion(db, fecha, planificada, fase);
      location.hash = `#/entrenar/${id}`;
    } catch (e) {
      if (e instanceof SesionAbierta) setConflicto({ abierta: e.sesion, planificada });
      else throw e;
    }
  };

  return (
    <div className="editor-dia">
      {!hayRutinas && (
        <div className="tarjeta vacia">
          <p className="grande">
            {!dia ? 'Nada planificado' : dia.libre ? 'Día libre (opcional)' : 'Descanso'}
          </p>
          <p>
            {!dia
              ? 'Elige una rutina, o llena la semana con un programa.'
              : dia.libre
                ? 'Puedes entrenar algo suave si te sientes bien.'
                : 'Recuperar también es entrenar. Si igual quieres, elige una rutina.'}
          </p>
        </div>
      )}

      {actual.rutinas.map((r, i) => {
        const rutina = catalogo.rutinas.get(r.rutina_id);
        const sesion = resultado.sesiones.find((s) => s.rutina_id === r.rutina_id);
        return (
          <article key={`${i}-${r.rutina_id}`} className={`tarjeta rutina-planificada${modo === 'hoy' ? ' destacada' : ''}`}>
            <div className="rp-cabecera">
              <div className="fila-texto">
                {actual.rutinas.length > 1 && <p className="sobretitulo">Sesión {i + 1}</p>}
                <h2 className="rp-nombre">{rutina?.nombre ?? r.rutina_id}</h2>
                <p className="tenue">{rutina?.descripcion}</p>
              </div>
              <span className="minutos">
                <Icono nombre="reloj" tamano={14} /> {catalogo.minutos(idsDeRutinaPlanificada(r))} min
              </span>
            </div>

            {r.extras.length > 0 && (
              <ul className="extras" aria-label="Extras">
                {r.extras.map((x) => (
                  <li key={x} className="chip-extra">
                    <span>+ {catalogo.nombreExtra(x)}</span>
                    <button
                      className="quitar-extra"
                      aria-label={`Quitar ${catalogo.nombre(x)}`}
                      onClick={() => guardar(quitarExtra(actual, i, x))}
                    >
                      <Icono nombre="cerrar" tamano={16} />
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {sesion?.estado === 'terminada' && (
              <a className="boton-secundario hecha" href={`#/resumen/${sesion.id}`}>
                <Icono nombre="check" /> Hecha · {duracion(minutosDeSesion(sesion))} · Ver resumen
              </a>
            )}
            {sesion?.estado === 'en_curso' && (
              <a className="boton" href={`#/entrenar/${sesion.id}`}>
                <Icono nombre="jugar" /> Continuar · {resultado.avance.hechas}/{resultado.avance.total} series
              </a>
            )}
            {!sesion && modo === 'hoy' && (
              <button className="boton" onClick={() => empezar(r)}>
                <Icono nombre="jugar" /> Empezar
              </button>
            )}

            {!sesion && (
            <div className="acciones">
              <button className="boton-chico" onClick={() => setSelector({ tipo: 'extra', i })}>
                <Icono nombre="mas" tamano={18} /> Extra
              </button>
              <button className="boton-chico" onClick={() => setSelector({ tipo: 'cambiar', i })}>
                <Icono nombre="cambiar" tamano={18} /> Cambiar
              </button>
              <button
                className="boton-chico"
                aria-label={`Quitar ${rutina?.nombre ?? r.rutina_id}`}
                onClick={() => guardar(quitarRutina(actual, i))}
              >
                <Icono nombre="cerrar" tamano={18} /> Quitar
              </button>
            </div>
            )}
          </article>
        );
      })}

      <div className="acciones-dia">
        <button className={hayRutinas ? 'boton-secundario' : 'boton'} onClick={() => setSelector({ tipo: 'agregar' })}>
          <Icono nombre="mas" /> {hayRutinas ? 'Sumar otra rutina' : 'Elegir rutina'}
        </button>
        {modo === 'semana' && (
          <>
            {dia && (
              <button className="boton-secundario" onClick={() => setMoviendo((m) => !m)} aria-expanded={moviendo}>
                <Icono nombre="mover" /> Mover a otro día
              </button>
            )}
            {moviendo && (
              <div className="elegir-dia" role="group" aria-label="Mover a">
                {fechasDeSemana(lunesDe(fecha))
                  .filter((f) => f !== fecha)
                  .map((f) => (
                    <button
                      key={f}
                      className="chip"
                      onClick={async () => {
                        await moverDia(db, fecha, f);
                        setMoviendo(false);
                        alMover?.();
                      }}
                    >
                      {diaCorto(f)} {fechaCorta(f).split(' ')[0]}
                    </button>
                  ))}
              </div>
            )}
            <div className="acciones">
              {(!dia || hayRutinas || dia.libre) && (
                <button className="boton-texto" onClick={() => guardar(marcarDescanso(actual))}>
                  Marcar descanso
                </button>
              )}
              {dia && (
                <button className="boton-texto" onClick={() => borrarDia(db, fecha)}>
                  Dejar sin planificar
                </button>
              )}
            </div>
          </>
        )}
      </div>

      {selector && (
        <SelectorRutina
          titulo={
            selector.tipo === 'extra'
              ? 'Agregar extra'
              : selector.tipo === 'cambiar'
                ? 'Cambiar rutina'
                : hayRutinas
                  ? 'Sumar otra rutina'
                  : 'Elegir rutina'
          }
          subtitulo={
            selector.tipo === 'extra'
              ? `Se suma al final de ${catalogo.nombre(actual.rutinas[selector.i].rutina_id)}, en la misma sesión.`
              : selector.tipo === 'agregar' && hayRutinas
                ? 'Será otra sesión el mismo día. Para sumarla dentro de la misma, usa "Extra".'
                : undefined
          }
          soloExtras={selector.tipo === 'extra'}
          excluir={
            selector.tipo === 'extra'
              ? idsDeRutinaPlanificada(actual.rutinas[selector.i])
              : selector.tipo === 'cambiar'
                ? [actual.rutinas[selector.i].rutina_id]
                : []
          }
          alElegir={elegir}
          alCerrar={() => setSelector(null)}
        />
      )}

      {conflicto && (
        <Hoja titulo="Hay un entrenamiento abierto" alCerrar={() => setConflicto(null)}>
          <p>
            {catalogo.nombre(conflicto.abierta.rutina_id)}, del {fechaCorta(conflicto.abierta.fecha)}, sigue en curso. Solo
            puede haber uno a la vez.
          </p>
          <a className="boton" href={`#/entrenar/${conflicto.abierta.id}`}>
            Continuar ese
          </a>
          <button
            className="boton-secundario"
            onClick={async () => {
              await descartarSesion(db, conflicto.abierta.id);
              const planificada = conflicto.planificada;
              setConflicto(null);
              await empezar(planificada);
            }}
          >
            Descartarlo y empezar {catalogo.nombre(conflicto.planificada.rutina_id)}
          </button>
        </Hoja>
      )}
    </div>
  );
}
