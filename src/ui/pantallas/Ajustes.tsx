import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../datos/db';
import { Icono } from '../componentes/Icono';

const NOMBRE_FASE = { perder_grasa: 'Perder grasa', ganar_musculo: 'Ganar músculo' } as const;

export function Ajustes({ alVolver }: { alVolver: () => void }) {
  const ajustes = useLiveQuery(() => db.ajustes.get('ajustes'));

  return (
    <section className="pantalla">
      <header className="cabecera">
        <button className="boton-icono" onClick={alVolver} aria-label="Volver">
          <Icono nombre="atras" />
        </button>
        <h1 className="titulo-centro">Ajustes</h1>
        <span className="boton-icono" aria-hidden="true" />
      </header>

      {ajustes && (
        <dl className="tarjeta lista-datos">
          <div>
            <dt>Fase activa</dt>
            <dd>{NOMBRE_FASE[ajustes.fase_activa]}</dd>
          </div>
          <div>
            <dt>Desde</dt>
            <dd>{ajustes.fecha_inicio_fase}</dd>
          </div>
          <div>
            <dt>Versión de datos</dt>
            <dd>{ajustes.version_datos}</dd>
          </div>
          <div>
            <dt>Versión de la app</dt>
            <dd>{__VERSION_APP__}</dd>
          </div>
        </dl>
      )}
      <div className="tarjeta vacia">
        <p className="etiqueta">Etapa 5</p>
        <p>Cambio de fase, incrementos de peso, sonido, exportar, importar y borrar datos.</p>
      </div>
    </section>
  );
}
