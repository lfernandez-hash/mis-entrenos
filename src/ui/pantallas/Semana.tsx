import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, fechaLocal } from '../../datos/db';
import { copiarSemanaAnterior, fechasOcupadas, leerDias, usarPrograma } from '../../datos/planificador';
import {
  diasDePrograma,
  estadoDia,
  fechasDeSemana,
  idsDeRutinaPlanificada,
  lunesDe,
  sumarDias,
  type EstadoDia,
} from '../../dominio/semana';
import type { Programa } from '../../dominio/tipos';
import { useCatalogo } from '../catalogo';
import { EditorDia } from '../componentes/EditorDia';
import { Hoja } from '../componentes/Hoja';
import { Icono } from '../componentes/Icono';
import {
  DESCRIPCION_PROGRAMA,
  diaCorto,
  duracion,
  fechaCorta,
  fechaLarga,
  NOMBRE_ESTADO,
  PROGRAMA_RECOMENDADO,
  rangoSemana,
} from '../formato';

export function Semana() {
  const hoy = fechaLocal();
  const [lunes, setLunes] = useState(() => lunesDe(hoy));
  const [diaAbierto, setDiaAbierto] = useState<string | null>(null);
  const [eligiendoPrograma, setEligiendoPrograma] = useState(false);
  const [copiando, setCopiando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const catalogo = useCatalogo();
  const fechas = fechasDeSemana(lunes);

  const datos = useLiveQuery(async () => {
    const [dias, sesiones] = await Promise.all([
      leerDias(db, fechas),
      db.sesiones.where('fecha').between(fechas[0], fechas[6], true, true).toArray(),
    ]);
    return { dias, sesiones };
  }, [lunes]);

  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(null), 3500);
    return () => clearTimeout(t);
  }, [aviso]);

  if (!datos || !catalogo) return null;

  const planificadas = [...datos.dias.values()].flatMap((d) => d.rutinas);
  const minutosPlan = planificadas.reduce((n, r) => n + catalogo.minutos(idsDeRutinaPlanificada(r)), 0);
  const vacia = datos.dias.size === 0;

  const copiar = async () => {
    const n = await copiarSemanaAnterior(db, lunes);
    setCopiando(false);
    setAviso(n === 0 ? 'La semana anterior está vacía: no hay nada que copiar.' : 'Semana anterior copiada.');
  };

  return (
    <section className="pantalla">
      <header className="cabecera">
        <div>
          <p className="sobretitulo">{lunes === lunesDe(hoy) ? 'Esta semana' : rangoSemana(lunes)}</p>
          <h1>Semana</h1>
        </div>
        <div className="navegar-semana">
          <button className="boton-icono" onClick={() => setLunes(sumarDias(lunes, -7))} aria-label="Semana anterior">
            <Icono nombre="atras" />
          </button>
          <button className="boton-icono" onClick={() => setLunes(sumarDias(lunes, 7))} aria-label="Semana siguiente">
            <Icono nombre="adelante" />
          </button>
        </div>
      </header>

      <p className="tenue resumen-semana">
        {rangoSemana(lunes)} · {planificadas.length} {planificadas.length === 1 ? 'sesión' : 'sesiones'}
        {minutosPlan > 0 && ` · ${duracion(minutosPlan)} aprox.`}
        {lunes !== lunesDe(hoy) && (
          <>
            {' · '}
            <button className="enlace" onClick={() => setLunes(lunesDe(hoy))}>
              Ir a hoy
            </button>
          </>
        )}
      </p>

      {vacia && (
        <div className="tarjeta destacada">
          <p className="grande">Semana vacía</p>
          <p className="tenue">Llénala con un programa y después cambia lo que quieras, o planifica día por día.</p>
          <button className="boton" onClick={() => setEligiendoPrograma(true)}>
            Usar programa
          </button>
        </div>
      )}

      <ol className="lista-dias">
        {fechas.map((f) => {
          const dia = datos.dias.get(f);
          const estado = estadoDia(dia, datos.sesiones, hoy);
          return (
            <li key={f}>
              <button className={`fila-dia${f === hoy ? ' es-hoy' : ''}`} onClick={() => setDiaAbierto(f)}>
                <span className="dia-fecha">
                  <span className="dia-nombre">{diaCorto(f)}</span>
                  <span className="dia-numero">{Number(f.slice(8))}</span>
                </span>
                <span className="fila-texto">
                  {dia && dia.rutinas.length > 0 ? (
                    dia.rutinas.map((r, i) => (
                      <span key={i} className="dia-rutina">
                        <span className="fila-titulo">{catalogo.nombre(r.rutina_id)}</span>
                        {r.extras.length > 0 && (
                          <span className="dia-extras">
                            {' '}
                            + {r.extras.map((x) => catalogo.nombreExtra(x)).join(', ')}
                          </span>
                        )}
                      </span>
                    ))
                  ) : (
                    <span className="dia-rutina tenue">{NOMBRE_ESTADO[estado]}</span>
                  )}
                  {dia && dia.rutinas.length > 0 && <EstadoEtiqueta estado={estado} />}
                </span>
                {dia && dia.rutinas.length > 0 && (
                  <span className="minutos">
                    {dia.rutinas.reduce((n, r) => n + catalogo.minutos(idsDeRutinaPlanificada(r)), 0)} min
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ol>

      {aviso && (
        <p className="aviso" role="status">
          {aviso}
        </p>
      )}

      <div className="acciones-dia">
        {!vacia && (
          <button className="boton-secundario" onClick={() => setEligiendoPrograma(true)}>
            <Icono nombre="semana" /> Usar programa
          </button>
        )}
        <button className="boton-secundario" onClick={() => (vacia ? copiar() : setCopiando(true))}>
          <Icono nombre="copiar" /> Copiar semana anterior
        </button>
      </div>

      {diaAbierto && (
        <Hoja titulo={fechaLarga(diaAbierto)} alCerrar={() => setDiaAbierto(null)}>
          <EditorDia fecha={diaAbierto} modo="semana" alMover={() => setDiaAbierto(null)} />
        </Hoja>
      )}

      {copiando && (
        <Hoja titulo="Copiar semana anterior" alCerrar={() => setCopiando(false)}>
          <p>Esta semana ya tiene días planificados. Se reemplazarán por los de la semana anterior.</p>
          <button className="boton" onClick={copiar}>
            Reemplazar
          </button>
          <button className="boton-texto" onClick={() => setCopiando(false)}>
            Cancelar
          </button>
        </Hoja>
      )}

      {eligiendoPrograma && (
        <ElegirPrograma
          lunes={lunes}
          hoy={hoy}
          alCerrar={() => setEligiendoPrograma(false)}
          alAplicar={(p, inicio) => {
            setEligiendoPrograma(false);
            if (p.tipo === 'plan') setLunes(lunesDe(inicio));
            setAviso(`${p.nombre} aplicado.`);
          }}
        />
      )}
    </section>
  );
}

function EstadoEtiqueta({ estado }: { estado: EstadoDia }) {
  if (estado === 'planificado') return null;
  return <span className={`estado estado-${estado}`}>{NOMBRE_ESTADO[estado]}</span>;
}

function ElegirPrograma({ lunes, hoy, alCerrar, alAplicar }: {
  lunes: string;
  hoy: string;
  alCerrar: () => void;
  alAplicar: (p: Programa, inicio: string) => void;
}) {
  const programas = useLiveQuery(() => db.programas.toArray());
  const catalogo = useCatalogo();
  const [elegido, setElegido] = useState<Programa | null>(null);
  // El parón parte hoy si se mira la semana actual; si no, el lunes de la semana mirada.
  const [inicio, setInicio] = useState(lunes === lunesDe(hoy) ? hoy : lunes);
  const [ocupadas, setOcupadas] = useState<string[] | null>(null);

  if (!programas || !catalogo) return null;

  // Orden del documento (sección 5); los propios al final.
  const posicion = (id: string) => {
    const i = Object.keys(DESCRIPCION_PROGRAMA).indexOf(id);
    return i === -1 ? 99 : i;
  };
  const ordenados = [...programas].sort((a, b) => posicion(a.id) - posicion(b.id));

  const revisar = async (p: Programa, desde: string) => {
    const fechas = diasDePrograma(p, desde).map((d) => d.fecha);
    const o = await fechasOcupadas(db, fechas);
    if (o.length === 0) return aplicar(p, desde);
    setOcupadas(o);
  };

  const aplicar = async (p: Programa, desde: string) => {
    await usarPrograma(db, p.id, desde);
    alAplicar(p, desde);
  };

  // Paso 2: confirmar o elegir fecha.
  if (elegido) {
    const desde = elegido.tipo === 'semanal' ? lunes : inicio;
    return (
      <Hoja titulo={elegido.nombre} alCerrar={alCerrar}>
        {elegido.tipo === 'plan' && ocupadas === null && (
          <>
            <label className="campo">
              <span>¿Desde qué día?</span>
              <input type="date" value={inicio} onChange={(e) => e.target.value && setInicio(e.target.value)} />
            </label>
            <p className="tenue">
              {elegido.dias.length} días: del {fechaCorta(inicio)} al {fechaCorta(sumarDias(inicio, elegido.dias.length - 1))}.
            </p>
            <button className="boton" onClick={() => revisar(elegido, inicio)}>
              Aplicar
            </button>
          </>
        )}
        {ocupadas !== null && (
          <>
            <p>
              {ocupadas.length === 1 ? 'Hay 1 día' : `Hay ${ocupadas.length} días`} ya planificados entre el{' '}
              {fechaCorta(desde)} y el {fechaCorta(sumarDias(desde, elegido.dias.length - 1))}. Se reemplazarán; el
              resto no cambia.
            </p>
            <button className="boton" onClick={() => aplicar(elegido, desde)}>
              Reemplazar
            </button>
          </>
        )}
        <button
          className="boton-texto"
          onClick={() => {
            setElegido(null);
            setOcupadas(null);
          }}
        >
          Volver
        </button>
      </Hoja>
    );
  }

  return (
    <Hoja
      titulo="Usar programa"
      subtitulo={`Llena la semana del ${rangoSemana(lunes)}. Después puedes cambiar cualquier día.`}
      alCerrar={alCerrar}
    >
      <ul className="lista-rutinas">
        {ordenados.map((p) => {
          const gimnasio = p.dias.filter((d) => d.rutinas.length > 0).length;
          return (
            <li key={p.id}>
              <button
                className="fila-programa"
                onClick={() => {
                  setElegido(p);
                  if (p.tipo === 'semanal') revisar(p, lunes);
                }}
              >
                <span className="fila-texto">
                  <span className="fila-titulo">
                    {p.nombre}
                    {p.id === PROGRAMA_RECOMENDADO && <span className="insignia"> · Recomendado</span>}
                  </span>
                  <span className="fila-detalle">{DESCRIPCION_PROGRAMA[p.id] ?? ''}</span>
                  {p.tipo === 'semanal' ? (
                    <span className="tira-dias" aria-label={`${gimnasio} días con rutina`}>
                      {p.dias.map((d, i) => (
                        <span
                          key={i}
                          className={d.rutinas.length > 0 ? 'con-rutina' : ''}
                          title={d.rutinas.map(catalogo.nombre).join(' + ') || 'Descanso'}
                        >
                          {'LMMJVSD'[i]}
                        </span>
                      ))}
                    </span>
                  ) : (
                    <span className="fila-detalle">
                      {p.dias.length} días · {gimnasio} con rutina
                    </span>
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </Hoja>
  );
}
