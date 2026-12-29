import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, fechaLocal } from '../../datos/db';
import { guardarDia } from '../../datos/planificador';
import { duracionEstimadaMin } from '../../dominio/planificacion';
import { agregarExtra, agregarRutina, diaVacio } from '../../dominio/semana';
import type { Bloque, Categoria, DiaPlanificado, Ejercicio, Rutina, RutinaEjercicio } from '../../dominio/tipos';
import { useCatalogo } from '../catalogo';
import { Hoja } from '../componentes/Hoja';
import { ContenidoFilaRutina, FiltrosCategoria } from '../componentes/SelectorRutina';
import { Icono } from '../componentes/Icono';
import { descanso, NOMBRE_BLOQUE, NOMBRE_CATEGORIA, nombreMusculo, objetivo, rir } from '../formato';

function rutinaDesdeHash(): string | null {
  const [, pestana, id] = location.hash.split('/');
  return pestana === 'rutinas' && id ? decodeURIComponent(id) : null;
}

export function Rutinas() {
  const [abierta, setAbierta] = useState<string | null>(rutinaDesdeHash);
  useEffect(() => {
    const alCambiar = () => setAbierta(rutinaDesdeHash());
    window.addEventListener('hashchange', alCambiar);
    return () => window.removeEventListener('hashchange', alCambiar);
  }, []);

  return abierta ? <DetalleRutina id={abierta} /> : <Biblioteca />;
}

function Biblioteca() {
  const [filtro, setFiltro] = useState<Categoria | 'todas'>('todas');
  const catalogo = useCatalogo();
  const visibles = catalogo?.lista.filter((r) => filtro === 'todas' || r.categoria === filtro) ?? [];

  return (
    <section className="pantalla">
      <header className="cabecera">
        <h1>Rutinas</h1>
      </header>

      <FiltrosCategoria filtro={filtro} alCambiar={setFiltro} />

      <ul className="lista-rutinas">
        {catalogo &&
          visibles.map((r) => (
            <li key={r.id}>
              <a className="fila-rutina" href={`#/rutinas/${encodeURIComponent(r.id)}`}>
                <ContenidoFilaRutina r={r} minutos={catalogo.minutos([r.id])} />
              </a>
            </li>
          ))}
      </ul>
    </section>
  );
}

function DetalleRutina({ id }: { id: string }) {
  const [haciendoHoy, setHaciendoHoy] = useState(false);
  const datos = useLiveQuery(async () => {
    const rutina = await db.rutinas.get(id);
    const items = (await db.rutinaEjercicios.where('rutina_id').equals(id).toArray()).sort((a, b) => a.orden - b.orden);
    const ejercicios = await db.ejercicios.bulkGet(items.map((x) => x.ejercicio_id));
    return { rutina, items, ejercicios: new Map(ejercicios.filter(Boolean).map((e) => [e!.id, e!])) };
  }, [id]);

  if (!datos) return null;
  const { rutina, items, ejercicios } = datos;

  // Agrupa ejercicios seguidos del mismo bloque.
  const grupos: { bloque: Bloque; items: RutinaEjercicio[] }[] = [];
  for (const x of items) {
    const ultimo = grupos[grupos.length - 1];
    if (ultimo && ultimo.bloque === x.bloque) ultimo.items.push(x);
    else grupos.push({ bloque: x.bloque, items: [x] });
  }

  return (
    <section className="pantalla">
      <header className="cabecera">
        <a className="boton-icono" href="#/rutinas" aria-label="Volver a rutinas">
          <Icono nombre="atras" />
        </a>
        <span className="boton-icono" aria-hidden="true" />
      </header>

      {!rutina ? (
        <p>No existe la rutina {id}.</p>
      ) : (
        <>
          <div className="encabezado-rutina">
            <p className="sobretitulo">
              {NOMBRE_CATEGORIA[rutina.categoria]} · {duracionEstimadaMin(items)} min aprox.
            </p>
            <h1>{rutina.nombre}</h1>
            <p className="tenue">{rutina.descripcion}</p>
          </div>

          {grupos.map((g, i) => (
            <div key={i} className="grupo-bloque">
              <h2 className={`titulo-bloque bloque-${g.bloque}`}>{NOMBRE_BLOQUE[g.bloque]}</h2>
              <ul className="lista-ejercicios">
                {g.items.map((x) => (
                  <FilaEjercicio key={x.id} x={x} e={ejercicios.get(x.ejercicio_id)} />
                ))}
              </ul>
            </div>
          ))}

          <button className="boton" onClick={() => setHaciendoHoy(true)}>
            <Icono nombre="hoy" /> Hacer hoy
          </button>
          {haciendoHoy && <HacerHoy rutina={rutina} alCerrar={() => setHaciendoHoy(false)} />}

          {rutina.es_de_fabrica && (
            <p className="nota-pie">Rutina de fábrica. En la Etapa 5 podrás duplicarla y editar tu copia.</p>
          )}
        </>
      )}
    </section>
  );
}

function FilaEjercicio({ x, e }: { x: RutinaEjercicio; e: Ejercicio | undefined }) {
  const r = rir(x);
  const d = descanso(x.descanso_seg);
  return (
    <li>
      <details className="ejercicio">
        <summary>
          <div className="fila-texto">
            <p className="fila-titulo">{e?.nombre ?? x.ejercicio_id}</p>
            <p className="fila-detalle">
              {[r, d && `descanso ${d}`].filter(Boolean).join(' · ') || ' '}
            </p>
          </div>
          <span className="objetivo">{objetivo(x)}</span>
        </summary>
        {e && (
          <div className="ejercicio-mas">
            <p>{e.clave_tecnica}</p>
            {e.musculo_principal !== x.bloque && (
              <p className="tenue">
                {nombreMusculo(e.musculo_principal)}
                {e.secundarios.length > 0 && ` · también ${e.secundarios.map(nombreMusculo).join(', ').toLowerCase()}`}
              </p>
            )}
          </div>
        )}
      </details>
    </li>
  );
}

/** Planificar esta rutina para hoy: reemplazar, sumar como otra sesión o como extra. */
function HacerHoy({ rutina, alCerrar }: { rutina: Rutina; alCerrar: () => void }) {
  const hoy = fechaLocal();
  const catalogo = useCatalogo();
  const dia = useLiveQuery(async () => ({ d: await db.diasPlanificados.get(hoy) }), [hoy]);
  const actual = dia ? (dia.d ?? diaVacio(hoy)) : null;
  const libreDeRutinas = actual !== null && actual.rutinas.length === 0;

  const listo = async (nuevo: DiaPlanificado) => {
    await guardarDia(db, nuevo);
    location.hash = '#/hoy';
  };
  const reemplazar = (d: DiaPlanificado) => listo({ ...d, libre: false, rutinas: [{ rutina_id: rutina.id, extras: [] }] });

  // Si hoy no hay nada, no hay nada que preguntar.
  useEffect(() => {
    if (libreDeRutinas) reemplazar(actual);
  }, [libreDeRutinas]);

  if (!actual || !catalogo || libreDeRutinas) return null;

  const nombres = actual.rutinas.map((r) => catalogo.nombre(r.rutina_id)).join(' + ');
  return (
    <Hoja titulo="Hacer hoy" subtitulo={`Hoy tienes: ${nombres}`} alCerrar={alCerrar}>
      <button className="boton" onClick={() => reemplazar(actual)}>
        Hacer {rutina.nombre} en vez de eso
      </button>
      {rutina.sirve_como_extra &&
        actual.rutinas.map((r, i) =>
          r.rutina_id === rutina.id || r.extras.includes(rutina.id) ? null : (
            <button key={i} className="boton-secundario" onClick={() => listo(agregarExtra(actual, i, rutina.id))}>
              Sumar como extra al final de {catalogo.nombre(r.rutina_id)}
            </button>
          ),
        )}
      <button className="boton-secundario" onClick={() => listo(agregarRutina(actual, rutina.id))}>
        Sumar como otra sesión
      </button>
    </Hoja>
  );
}
