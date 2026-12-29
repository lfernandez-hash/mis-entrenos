// Lista de ejercicios de una sesión (rutina + extras). En la Etapa 3 se convierte en el
// entrenamiento guiado; por ahora es la vista previa del botón "Empezar".

import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../datos/db';
import { componerSesion } from '../../dominio/planificacion';
import type { RutinaPlanificada } from '../../dominio/tipos';
import { useCatalogo } from '../catalogo';
import { descanso, objetivo, rir } from '../formato';
import { Hoja } from './Hoja';

export function VistaSesion({ planificada, alCerrar }: { planificada: RutinaPlanificada; alCerrar: () => void }) {
  const catalogo = useCatalogo();
  const ids = [planificada.rutina_id, ...planificada.extras];
  const datos = useLiveQuery(async () => {
    const items = await db.rutinaEjercicios.where('rutina_id').anyOf(ids).toArray();
    const ejercicios = await db.ejercicios.bulkGet([...new Set(items.map((x) => x.ejercicio_id))]);
    return { items, nombres: new Map(ejercicios.filter(Boolean).map((e) => [e!.id, e!.nombre])) };
  }, [ids.join()]);
  if (!catalogo || !datos) return null;

  const items = componerSesion(planificada.rutina_id, planificada.extras, datos.items);

  return (
    <Hoja
      titulo={catalogo.nombre(planificada.rutina_id)}
      subtitulo={`${items.length} ejercicios · ${catalogo.minutos(ids)} min aprox.`}
      alCerrar={alCerrar}
    >
      <div className="tarjeta destacada">
        <p className="etiqueta">Llega en la Etapa 3</p>
        <p>Este botón abrirá el entrenamiento guiado: marcar series, descanso y peso. Por ahora ves el orden.</p>
      </div>
      <ol className="lista-sesion">
        {items.map((x, i) => {
          const nuevoExtra = x.es_extra && items[i - 1]?.origen_extra !== x.origen_extra;
          return (
            <li key={`${x.id}-${x.posicion}`}>
              {nuevoExtra && <p className="titulo-bloque bloque-principal">Extra · {catalogo.nombre(x.origen_extra!)}</p>}
              <div className="fila-sesion">
                <span className="numero">{x.posicion}</span>
                <div className="fila-texto">
                  <p className="fila-titulo">{datos.nombres.get(x.ejercicio_id) ?? x.ejercicio_id}</p>
                  <p className="fila-detalle">
                    {[rir(x), descanso(x.descanso_seg) && `descanso ${descanso(x.descanso_seg)}`].filter(Boolean).join(' · ')}
                  </p>
                </div>
                <span className="objetivo">{objetivo(x)}</span>
              </div>
            </li>
          );
        })}
      </ol>
    </Hoja>
  );
}
