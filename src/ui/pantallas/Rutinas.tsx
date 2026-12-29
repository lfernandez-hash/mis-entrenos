import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../datos/db';
import { duracionEstimadaMin } from '../../dominio/planificacion';
import { CATEGORIAS, type Bloque, type Categoria, type Ejercicio, type RutinaEjercicio } from '../../dominio/tipos';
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
  const datos = useLiveQuery(async () => {
    const [rutinas, items] = await Promise.all([db.rutinas.toArray(), db.rutinaEjercicios.toArray()]);
    const orden = (c: Categoria) => CATEGORIAS.indexOf(c);
    return {
      rutinas: rutinas
        .filter((r) => !r.archivada)
        .sort((a, b) => orden(a.categoria) - orden(b.categoria) || a.nombre.localeCompare(b.nombre, 'es')),
      items,
    };
  });

  const minutos = useMemo(() => {
    const m = new Map<string, number>();
    if (!datos) return m;
    for (const r of datos.rutinas) m.set(r.id, duracionEstimadaMin(datos.items.filter((x) => x.rutina_id === r.id)));
    return m;
  }, [datos]);

  const visibles = datos?.rutinas.filter((r) => filtro === 'todas' || r.categoria === filtro) ?? [];

  return (
    <section className="pantalla">
      <header className="cabecera">
        <h1>Rutinas</h1>
      </header>

      <div className="filtros" role="tablist" aria-label="Filtrar por categoría">
        {(['todas', ...CATEGORIAS] as const).map((c) => (
          <button
            key={c}
            role="tab"
            aria-selected={filtro === c}
            className="chip"
            onClick={() => setFiltro(c)}
          >
            {c === 'todas' ? 'Todas' : NOMBRE_CATEGORIA[c]}
          </button>
        ))}
      </div>

      <ul className="lista-rutinas">
        {visibles.map((r) => (
          <li key={r.id}>
            <a className="fila-rutina" href={`#/rutinas/${encodeURIComponent(r.id)}`}>
              <div className="fila-texto">
                <p className="fila-titulo">{r.nombre}</p>
                <p className="fila-detalle">{r.descripcion}</p>
              </div>
              <div className="fila-meta">
                <span className="minutos">
                  <Icono nombre="reloj" tamano={14} /> {minutos.get(r.id)} min
                </span>
                {r.sirve_como_extra && r.categoria !== 'extra' && <span className="insignia">También extra</span>}
              </div>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

function DetalleRutina({ id }: { id: string }) {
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
