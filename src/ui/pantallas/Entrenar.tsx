// Entrenamiento guiado: la pantalla más importante (sección 8).

import { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../datos/db';
import {
  agregarEjercicioSuelto,
  agregarExtraASesion,
  agregarSerie,
  ajustarDescanso,
  descartarSesion,
  desmarcarSerie,
  editarSerie,
  leerSesion,
  marcarMolestia,
  marcarSerie,
  moverEjercicio,
  quitarSerie,
  reemplazarEjercicio,
  saltarEjercicio,
  saltarSerie,
  terminarDescanso,
  terminarSesion,
  ultimaVez,
  type DatosSesion,
  type ValoresSerie,
} from '../../datos/entrenamiento';
import { avance, BLOQUES_SIMPLES, leerNumero, pasoPeso, pideRir, posicionActual, queRegistrar, reloj } from '../../dominio/sesion';
import type { Ejercicio, Serie, SesionEjercicio, Unidad } from '../../dominio/tipos';
import { pitar, prepararSonido, useAhora, usePantallaEncendida } from '../avisos';
import { useCatalogo } from '../catalogo';
import { Hoja } from '../componentes/Hoja';
import { Icono } from '../componentes/Icono';
import { SelectorEjercicio } from '../componentes/SelectorEjercicio';
import { SelectorRutina } from '../componentes/SelectorRutina';
import { descanso, fechaCorta, NOMBRE_BLOQUE, numeroEs, objetivo, rir, textoSerie, unidadCorta } from '../formato';

type HojaAbierta = 'menu' | 'lista' | 'extra' | 'suelto' | 'cambiar' | 'molestia' | 'terminar' | 'descartar' | null;

const PASO_VALOR: Record<Unidad, number> = { reps: 1, seg: 5, min: 1, metros: 5 };

export function Entrenar({ id }: { id: string }) {
  const datos = useLiveQuery(() => leerSesion(db, id), [id]);
  const ajustes = useLiveQuery(() => db.ajustes.get('ajustes'));
  const catalogo = useCatalogo();
  const ahora = useAhora(250);
  const [elegido, setElegido] = useState<string | null>(null);
  const [hoja, setHoja] = useState<HojaAbierta>(null);
  const [destello, setDestello] = useState(false);
  const avisado = useRef<number | null>(null);

  const enCurso = datos?.sesion.estado === 'en_curso';
  usePantallaEncendida(enCurso);

  // Fin del descanso: pitido + destello. Si se volvió a la app mucho después, sin ruido.
  const fin = datos?.sesion.descanso?.hasta ?? null;
  useEffect(() => {
    if (fin === null || fin > ahora || avisado.current === fin) return;
    avisado.current = fin;
    if (ahora - fin < 15_000) {
      if (ajustes?.sonido !== false) pitar();
      setDestello(true);
      setTimeout(() => setDestello(false), 1600);
    }
    void terminarDescanso(db, id);
  }, [ahora, fin, id, ajustes?.sonido]);

  // Si ya terminó (por ejemplo, desde otra pestaña), mostrar el resumen.
  useEffect(() => {
    if (datos && datos.sesion.estado !== 'en_curso') location.hash = `#/resumen/${id}`;
  }, [datos, id]);

  if (datos === undefined || !catalogo) return null;
  if (datos === null) {
    return (
      <section className="pantalla">
        <p>No existe este entrenamiento.</p>
        <a className="boton" href="#/hoy">
          Volver a Hoy
        </a>
      </section>
    );
  }
  if (!enCurso) return null;

  const { sesion, ejercicios, series } = datos;
  const actual = posicionActual(ejercicios, series);
  const iVista = Math.min(
    Math.max(0, elegido ? ejercicios.findIndex((e) => e.id === elegido) : actual.ejercicio),
    ejercicios.length - 1,
  );
  const ej = ejercicios[iVista];
  const seriesEj = ej ? series.filter((s) => s.sesion_ejercicio_id === ej.id) : [];
  const activa = seriesEj.find((s) => s.estado === 'pendiente');
  const { hechas, total } = avance(series);
  const pendientes = total - hechas;
  const todoListo = actual.ejercicio >= ejercicios.length;

  const ir = (i: number) => setElegido(ejercicios[i]?.id ?? null);

  return (
    <section className="pantalla entrenar">
      <header className="barra-entreno">
        <a className="boton-icono" href="#/hoy" aria-label="Salir (el entrenamiento queda abierto)">
          <Icono nombre="atras" />
        </a>
        <div className="be-centro">
          <p className="be-posicion">
            {ej ? (
              <>
                Ejercicio {iVista + 1} de {ejercicios.length} · Serie{' '}
                {activa ? activa.numero : seriesEj.length} de {seriesEj.length}
              </>
            ) : (
              'Sin ejercicios'
            )}
          </p>
          <p className="be-tiempo">
            <Icono nombre="reloj" tamano={14} /> {reloj(ahora - sesion.inicio)} · {hechas}/{total} series
          </p>
        </div>
        <button className="boton-icono" onClick={() => setHoja('menu')} aria-label="Opciones del entrenamiento">
          <Icono nombre="menu" />
        </button>
        <div className="be-avance" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={hechas}>
          <span style={{ width: `${total ? (hechas / total) * 100 : 0}%` }} />
        </div>
      </header>

      {ej && (
        <TarjetaEjercicio
          sesionId={id}
          ej={ej}
          e={datos.catalogo.get(ej.ejercicio_id)}
          original={ej.reemplaza_a ? datos.catalogo.get(ej.reemplaza_a) : undefined}
          origen={ej.origen_extra && ej.origen_extra !== 'suelto' ? catalogo.nombreExtra(ej.origen_extra) : ej.origen_extra ? 'Suelto' : null}
          series={seriesEj}
          activa={activa}
          incremento={
            ajustes?.incrementos_personalizados[ej.ejercicio_id] ?? datos.catalogo.get(ej.ejercicio_id)?.incremento_kg ?? 2.5
          }
          alMarcar={async (s) => {
            prepararSonido();
            await marcarSerie(db, s.id, s);
            // Terminó este ejercicio: seguir al que corresponda.
            if (seriesEj.filter((x) => x.estado === 'pendiente').length === 1) setElegido(null);
          }}
          alMolestia={() => setHoja('molestia')}
          alCambiar={() => setHoja('cambiar')}
        />
      )}

      {ej && !activa && !todoListo && (
        <button className="boton" onClick={() => setElegido(null)}>
          Ir a lo que sigue <Icono nombre="adelante" />
        </button>
      )}

      {todoListo && (
        <div className="tarjeta destacada">
          <p className="grande">¡Todo hecho! 💪</p>
          <p className="tenue">Puedes sumar un extra o terminar el entrenamiento.</p>
          <button className="boton" onClick={() => setHoja('terminar')}>
            Terminar entrenamiento
          </button>
          <button className="boton-secundario" onClick={() => setHoja('extra')}>
            <Icono nombre="mas" /> Agregar extra
          </button>
        </div>
      )}

      <nav className="nav-ejercicios" aria-label="Ejercicios">
        <button className="boton-chico" disabled={iVista === 0} onClick={() => ir(iVista - 1)} aria-label="Ejercicio anterior">
          <Icono nombre="atras" tamano={18} />
        </button>
        <button className="boton-chico ancho" onClick={() => setHoja('lista')}>
          Ver todos ({ejercicios.length})
        </button>
        <button
          className="boton-chico"
          disabled={iVista >= ejercicios.length - 1}
          onClick={() => ir(iVista + 1)}
          aria-label="Ejercicio siguiente"
        >
          <Icono nombre="adelante" tamano={18} />
        </button>
      </nav>

      {sesion.descanso && fin !== null && fin > ahora && (
        <BarraDescanso
          resta={fin - ahora}
          totalSeg={sesion.descanso.segundos}
          alSumar={(seg) => ajustarDescanso(db, id, seg)}
          alSaltar={() => terminarDescanso(db, id)}
        />
      )}
      {destello && <div className="destello" aria-live="assertive">¡A la serie!</div>}

      {hoja === 'menu' && (
        <Hoja titulo="Entrenamiento" subtitulo={catalogo.nombre(sesion.rutina_id)} alCerrar={() => setHoja(null)}>
          <button className="boton-secundario" onClick={() => setHoja('extra')}>
            <Icono nombre="mas" /> Agregar extra (bloque)
          </button>
          <button className="boton-secundario" onClick={() => setHoja('suelto')}>
            <Icono nombre="mas" /> Agregar un ejercicio suelto
          </button>
          <button className="boton-secundario" onClick={() => setHoja('lista')}>
            <Icono nombre="rutinas" /> Ver y ordenar ejercicios
          </button>
          <button
            className="boton-secundario"
            onClick={() => {
              prepararSonido();
              void db.ajustes.update('ajustes', { sonido: !(ajustes?.sonido ?? true) });
            }}
          >
            Sonido al terminar el descanso: {ajustes?.sonido === false ? 'No' : 'Sí'}
          </button>
          <button className="boton" onClick={() => setHoja('terminar')}>
            Terminar entrenamiento
          </button>
          <button className="boton-texto" onClick={() => setHoja('descartar')}>
            Descartar entrenamiento
          </button>
        </Hoja>
      )}

      {hoja === 'lista' && (
        <ListaEjercicios
          datos={datos}
          vista={ej?.id}
          nombreExtra={catalogo.nombreExtra}
          alIr={(eid) => {
            setElegido(eid);
            setHoja(null);
          }}
          alCerrar={() => setHoja(null)}
        />
      )}

      {hoja === 'extra' && (
        <SelectorRutina
          titulo="Agregar extra"
          subtitulo="Se suma al final de este entrenamiento."
          soloExtras
          excluir={[sesion.rutina_id, ...sesion.extras]}
          alElegir={async (rid) => {
            await agregarExtraASesion(db, id, rid);
            setHoja(null);
          }}
          alCerrar={() => setHoja(null)}
        />
      )}

      {hoja === 'suelto' && (
        <SelectorEjercicio
          titulo="Agregar ejercicio"
          subtitulo="Se suma al final de este entrenamiento."
          alElegir={async (eid) => {
            await agregarEjercicioSuelto(db, id, eid);
            setHoja(null);
          }}
          alCerrar={() => setHoja(null)}
        />
      )}

      {hoja === 'cambiar' && ej && (
        <SelectorEjercicio
          titulo="Cambiar ejercicio"
          subtitulo={`En vez de ${datos.catalogo.get(ej.ejercicio_id)?.nombre ?? ej.ejercicio_id}. Mismo objetivo: ${objetivo(ej)}.`}
          sugeridos={[
            ...(ej.reemplaza_a ? [ej.reemplaza_a] : []),
            ...(datos.catalogo.get(ej.reemplaza_a ?? ej.ejercicio_id)?.alternativas ?? []),
          ]}
          excluir={[ej.ejercicio_id]}
          alElegir={async (eid) => {
            await reemplazarEjercicio(db, ej.id, eid);
            setHoja(null);
          }}
          alCerrar={() => setHoja(null)}
        />
      )}

      {hoja === 'molestia' && ej && (
        <HojaMolestia
          ej={ej}
          nombre={datos.catalogo.get(ej.ejercicio_id)?.nombre ?? ej.ejercicio_id}
          alCambiar={() => setHoja('cambiar')}
          alCerrar={() => setHoja(null)}
        />
      )}

      {hoja === 'terminar' && (
        <Hoja titulo="Terminar entrenamiento" alCerrar={() => setHoja(null)}>
          {pendientes > 0 ? (
            <p>
              Te {pendientes === 1 ? 'falta 1 serie' : `faltan ${pendientes} series`}. Si terminas, quedan como saltadas.
            </p>
          ) : (
            <p>Hiciste todas las series. ¡Bien!</p>
          )}
          <button
            className="boton"
            onClick={async () => {
              await terminarSesion(db, id);
              location.hash = `#/resumen/${id}`;
            }}
          >
            {pendientes > 0 ? 'Terminar igual' : 'Terminar'}
          </button>
          {pendientes > 0 && (
            <button className="boton-secundario" onClick={() => setHoja(null)}>
              Seguir
            </button>
          )}
        </Hoja>
      )}

      {hoja === 'descartar' && (
        <Hoja titulo="Descartar entrenamiento" alCerrar={() => setHoja(null)}>
          <p>No contará en tu semana ni en tu progreso. Úsalo si lo empezaste por error.</p>
          <button
            className="boton peligro"
            onClick={async () => {
              await descartarSesion(db, id);
              location.hash = '#/hoy';
            }}
          >
            Descartar
          </button>
          <button className="boton-secundario" onClick={() => setHoja(null)}>
            Cancelar
          </button>
        </Hoja>
      )}
    </section>
  );
}

// --- Ejercicio ----------------------------------------------------------------------------

function TarjetaEjercicio({ sesionId, ej, e, original, origen, series, activa, incremento, alMarcar, alMolestia, alCambiar }: {
  sesionId: string;
  ej: SesionEjercicio;
  e: Ejercicio | undefined;
  original: Ejercicio | undefined;
  origen: string | null;
  series: Serie[];
  activa: Serie | undefined;
  incremento: number;
  alMarcar: (s: Serie) => void | Promise<void>;
  alMolestia: () => void;
  alCambiar: () => void;
}) {
  const [editando, setEditando] = useState<string | null>(null);
  const uv = useLiveQuery(
    () => ultimaVez(db, ej.ejercicio_id, { unidad: ej.unidad, excluirSesion: sesionId }),
    [ej.ejercicio_id, ej.unidad, sesionId],
  );
  const registrar = queRegistrar(e?.tipo_carga ?? 'sin_carga', ej.bloque);
  const simple = BLOQUES_SIMPLES.includes(ej.bloque);
  const detalle = [rir(ej), descanso(ej.descanso_seg) && `descanso ${descanso(ej.descanso_seg)}`].filter(Boolean).join(' · ');

  return (
    <article className="tarjeta ejercicio-actual">
      <p className="sobretitulo">
        {NOMBRE_BLOQUE[ej.bloque]}
        {origen && <span className="insignia"> · Extra: {origen}</span>}
      </p>
      <h1 className="ea-nombre">{e?.nombre ?? ej.ejercicio_id}</h1>
      {original && <p className="tenue">En vez de {original.nombre}</p>}
      <p className="ea-objetivo">
        {objetivo(ej)}
        {detalle && <span className="tenue"> · {detalle}</span>}
      </p>
      {e?.clave_tecnica && <p className="ea-clave">{e.clave_tecnica}</p>}

      {!simple && (
        <p className="ea-ultima">
          {uv === undefined
            ? ' '
            : uv
              ? `Última vez (${fechaCorta(uv.sesion.fecha)}): ${resumenSeries(uv.series, ej.unidad)}`
              : registrar === 'peso'
                ? 'Primera vez: elige un peso con el que termines en el RIR indicado.'
                : 'Primera vez con este ejercicio.'}
        </p>
      )}

      {ej.molestia && (
        <p className="ea-molestia">
          Me molesta{ej.nota && `: ${ej.nota}`}. No se sugerirá subir peso.
        </p>
      )}

      <ol className="lista-series">
        {series.map((s) =>
          s.id === activa?.id || s.id === editando ? (
            <SerieEditable
              key={s.id}
              s={s}
              ej={ej}
              registrar={registrar}
              incremento={incremento}
              tipoCarga={e?.tipo_carga}
              enCurso={s.id === activa?.id}
              alMarcar={(valores) => alMarcar({ ...s, ...valores })}
              alListo={() => setEditando(null)}
            />
          ) : (
            <li key={s.id}>
              <button
                className={`serie-compacta ${s.estado}`}
                onClick={() => setEditando(s.estado === 'pendiente' ? null : s.id)}
                disabled={s.estado === 'pendiente'}
                aria-label={`Serie ${s.numero}: ${s.estado}`}
              >
                <span className="numero">{s.numero}</span>
                <span className="sc-texto">
                  {simple ? (s.estado === 'hecha' ? 'Hecha' : objetivo({ ...ej, series: 1 }).replace('1 × ', '')) : textoSerie(s, ej.unidad)}
                  {s.rir !== null && s.estado === 'hecha' && <span className="tenue"> · RIR {s.rir}</span>}
                </span>
                <span className="sc-estado">{s.estado === 'hecha' ? '✓' : s.estado === 'saltada' ? 'Saltada' : ''}</span>
              </button>
            </li>
          ),
        )}
      </ol>

      <div className="acciones">
        <button className="boton-chico" onClick={() => agregarSerie(db, ej.id)}>
          <Icono nombre="mas" tamano={18} /> Serie
        </button>
        <button className="boton-chico" onClick={alCambiar}>
          <Icono nombre="cambiar" tamano={18} /> Cambiar
        </button>
        <button className={`boton-chico${ej.molestia ? ' activo-aviso' : ''}`} onClick={alMolestia}>
          Me molesta
        </button>
      </div>
    </article>
  );
}

function resumenSeries(series: Serie[], unidad: Unidad): string {
  const pesos = new Set(series.map((s) => s.peso_kg ?? s.texto_banda));
  if (pesos.size === 1) {
    const s = series[0];
    const cabeza = s.peso_kg !== null ? `${numeroEs(s.peso_kg)} kg × ` : s.texto_banda ? `${s.texto_banda} × ` : '';
    const suf = unidad === 'reps' ? '' : ` ${unidadCorta(unidad)}`;
    return `${cabeza}${series.map((x) => (x.valor === null ? '–' : numeroEs(x.valor))).join(', ')}${suf}`;
  }
  return series.map((s) => textoSerie(s, unidad)).join(' · ');
}

function SerieEditable({ s, ej, registrar, incremento, tipoCarga, enCurso, alMarcar, alListo }: {
  s: Serie;
  ej: SesionEjercicio;
  registrar: ReturnType<typeof queRegistrar>;
  incremento: number;
  tipoCarga: Ejercicio['tipo_carga'] | undefined;
  enCurso: boolean;
  alMarcar: (valores: ValoresSerie) => void;
  alListo: () => void;
}) {
  const simple = BLOQUES_SIMPLES.includes(ej.bloque);
  // Copia local de lo escrito: "Hecha" usa siempre lo último, aunque la base aún no avise.
  const [borrador, setBorrador] = useState<ValoresSerie>(() => valoresDe(s));
  useEffect(() => {
    setBorrador(valoresDe(s));
  }, [s.id, s.peso_kg, s.texto_banda, s.valor, s.rir]);
  const guardar = (cambios: Partial<ValoresSerie>) => {
    const nuevo = { ...borrador, ...cambios };
    setBorrador(nuevo);
    void editarSerie(db, s.id, nuevo);
  };
  const v = { ...s, ...borrador };

  return (
    <li className={`serie-activa${enCurso ? '' : ' editando'}`}>
      <p className="sa-titulo">
        Serie {s.numero}
        {!enCurso && <span className="tenue"> · corrigiendo</span>}
      </p>

      {!simple && (
        <div className="pasos">
          {registrar === 'peso' && (
            <Paso
              etiqueta={tipoCarga === 'mancuernas' ? 'kg c/u' : tipoCarga === 'corporal' ? 'kg lastre' : 'kg'}
              valor={v.peso_kg}
              paso={incremento}
              negativo={tipoCarga === 'corporal'}
              alCambiar={(peso_kg) => guardar({ peso_kg })}
            />
          )}
          {registrar === 'banda' && (
            <label className="paso">
              <span className="paso-etiqueta">Banda</span>
              <input
                className="paso-texto"
                value={v.texto_banda ?? ''}
                placeholder="ej. roja"
                onChange={(e) => guardar({ texto_banda: e.target.value || null })}
              />
            </label>
          )}
          <Paso
            etiqueta={`${unidadCorta(ej.unidad)}${ej.por_lado ? ' por lado' : ''}`}
            valor={v.valor}
            paso={PASO_VALOR[ej.unidad]}
            alCambiar={(valor) => guardar({ valor })}
          />
        </div>
      )}
      {tipoCarga === 'corporal' && registrar === 'peso' && !simple && (
        <p className="tenue nota-chica">0 = solo tu peso. Negativo = asistencia (máquina o banda que te ayuda).</p>
      )}

      {pideRir(ej) && (
        <div className="rir" role="group" aria-label="RIR: repeticiones que te quedaban">
          <span className="paso-etiqueta">
            RIR <span className="tenue">(te quedaban)</span>
          </span>
          <div className="rir-opciones">
            {[0, 1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                className="chip"
                aria-pressed={v.rir === n}
                onClick={() => guardar({ rir: v.rir === n ? null : n })}
              >
                {n}
              </button>
            ))}
          </div>
        </div>
      )}

      {enCurso ? (
        <>
          <button className="boton boton-marcar" onClick={() => alMarcar(borrador)}>
            ✓ Hecha{simple ? '' : ` · ${textoSerie(v, ej.unidad)}`}
          </button>
          <div className="acciones">
            <button className="boton-texto" onClick={() => saltarSerie(db, s.id)}>
              Saltar serie
            </button>
            <button className="boton-texto" onClick={() => quitarSerie(db, s.id)}>
              Quitar serie
            </button>
          </div>
        </>
      ) : (
        <div className="acciones">
          <button className="boton-chico" onClick={alListo}>
            Listo
          </button>
          <button
            className="boton-chico"
            onClick={async () => {
              await desmarcarSerie(db, s.id);
              alListo();
            }}
          >
            Desmarcar
          </button>
        </div>
      )}
    </li>
  );
}

const valoresDe = (s: Serie): ValoresSerie => ({
  peso_kg: s.peso_kg,
  texto_banda: s.texto_banda,
  valor: s.valor,
  rir: s.rir,
});

/** Número grande con − y +. Se puede escribir (coma o punto). */
function Paso({ etiqueta, valor, paso, negativo = false, alCambiar }: {
  etiqueta: string;
  valor: number | null;
  paso: number;
  negativo?: boolean;
  alCambiar: (n: number | null) => void;
}) {
  const [texto, setTexto] = useState<string | null>(null);
  const limitar = (n: number) => (negativo ? n : Math.max(0, n));
  return (
    <div className="paso">
      <span className="paso-etiqueta">{etiqueta}</span>
      <div className="paso-control">
        <button className="paso-boton" aria-label={`Menos ${etiqueta}`} onClick={() => alCambiar(limitar(pasoPeso(valor, paso, -1)))}>
          −
        </button>
        <input
          className="paso-numero"
          inputMode="decimal"
          aria-label={etiqueta}
          value={texto ?? (valor === null ? '' : numeroEs(valor))}
          placeholder="–"
          onFocus={(e) => {
            setTexto(valor === null ? '' : numeroEs(valor));
            e.target.select();
          }}
          onChange={(e) => {
            setTexto(e.target.value);
            const n = leerNumero(e.target.value);
            if (n !== undefined) alCambiar(n === null ? null : limitar(n));
          }}
          onBlur={() => setTexto(null)}
        />
        <button className="paso-boton" aria-label={`Más ${etiqueta}`} onClick={() => alCambiar(limitar(pasoPeso(valor, paso, 1)))}>
          +
        </button>
      </div>
    </div>
  );
}

// --- Descanso -----------------------------------------------------------------------------

function BarraDescanso({ resta, totalSeg, alSumar, alSaltar }: {
  resta: number;
  totalSeg: number;
  alSumar: (seg: number) => void;
  alSaltar: () => void;
}) {
  return (
    <div className="barra-descanso" role="timer" aria-label="Descanso">
      <div className="bd-avance">
        <span style={{ width: `${Math.min(100, (resta / (totalSeg * 1000)) * 100)}%` }} />
      </div>
      <div className="bd-fila">
        <button className="bd-boton" onClick={() => alSumar(-15)}>
          −15
        </button>
        <div className="bd-centro">
          <span className="bd-etiqueta">Descanso</span>
          <span className="bd-tiempo">{reloj(resta + 999)}</span>
        </div>
        <button className="bd-boton" onClick={() => alSumar(15)}>
          +15
        </button>
        <button className="bd-boton saltar" onClick={alSaltar}>
          Saltar
        </button>
      </div>
    </div>
  );
}

// --- Hojas ----------------------------------------------------------------------------------

function ListaEjercicios({ datos, vista, nombreExtra, alIr, alCerrar }: {
  datos: DatosSesion;
  vista: string | undefined;
  nombreExtra: (id: string) => string;
  alIr: (id: string) => void;
  alCerrar: () => void;
}) {
  return (
    <Hoja titulo="Ejercicios" subtitulo="Toca uno para ir. Con las flechas cambias el orden." alCerrar={alCerrar}>
      <ol className="lista-sesion">
        {datos.ejercicios.map((ej, i) => {
          const s = datos.series.filter((x) => x.sesion_ejercicio_id === ej.id);
          const listas = s.filter((x) => x.estado !== 'pendiente').length;
          const nuevoExtra = ej.es_extra && datos.ejercicios[i - 1]?.origen_extra !== ej.origen_extra;
          return (
            <li key={ej.id}>
              {nuevoExtra && (
                <p className="titulo-bloque bloque-principal">
                  Extra · {ej.origen_extra === 'suelto' ? 'Suelto' : nombreExtra(ej.origen_extra!)}
                </p>
              )}
              <div className={`fila-sesion${ej.id === vista ? ' vista' : ''}`}>
                <button className="fs-ir" onClick={() => alIr(ej.id)}>
                  <span className={`numero${listas === s.length ? ' listo' : ''}`}>{listas === s.length ? '✓' : i + 1}</span>
                  <span className="fila-texto">
                    <span className="fila-titulo">{datos.catalogo.get(ej.ejercicio_id)?.nombre ?? ej.ejercicio_id}</span>
                    <span className="fila-detalle">
                      {listas}/{s.length} series · {objetivo(ej)}
                    </span>
                  </span>
                </button>
                <button
                  className="boton-icono"
                  aria-label="Subir"
                  disabled={i === 0}
                  onClick={() => moverEjercicio(db, ej.id, -1)}
                >
                  <Icono nombre="arriba" tamano={20} />
                </button>
                <button
                  className="boton-icono"
                  aria-label="Bajar"
                  disabled={i === datos.ejercicios.length - 1}
                  onClick={() => moverEjercicio(db, ej.id, 1)}
                >
                  <Icono nombre="abajo" tamano={20} />
                </button>
              </div>
            </li>
          );
        })}
      </ol>
    </Hoja>
  );
}

function HojaMolestia({ ej, nombre, alCambiar, alCerrar }: {
  ej: SesionEjercicio;
  nombre: string;
  alCambiar: () => void;
  alCerrar: () => void;
}) {
  const [nota, setNota] = useState(ej.nota);
  const guardar = () => marcarMolestia(db, ej.id, true, nota.trim());
  return (
    <Hoja titulo="Me molesta" subtitulo={nombre} alCerrar={alCerrar}>
      <p className="aviso-salud">Si duele, no insistas. Si continúa, consulta con un profesional de salud.</p>
      <label className="campo">
        <span>¿Qué sientes? (opcional)</span>
        <textarea rows={2} value={nota} onChange={(e) => setNota(e.target.value)} placeholder="ej. molestia en el hombro derecho" />
      </label>
      <button
        className="boton-secundario"
        onClick={async () => {
          await guardar();
          alCambiar();
        }}
      >
        <Icono nombre="cambiar" /> Cambiarlo por otro
      </button>
      <button
        className="boton-secundario"
        onClick={async () => {
          await guardar();
          await saltarEjercicio(db, ej.id);
          alCerrar();
        }}
      >
        Saltar este ejercicio
      </button>
      <button
        className="boton-secundario"
        onClick={async () => {
          await guardar();
          alCerrar();
        }}
      >
        Seguir con cuidado
      </button>
      {ej.molestia && (
        <button
          className="boton-texto"
          onClick={async () => {
            await marcarMolestia(db, ej.id, false, '');
            alCerrar();
          }}
        >
          Ya no me molesta (quitar la marca)
        </button>
      )}
    </Hoja>
  );
}
