import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../datos/db';
import { Icono } from '../componentes/Icono';
import { useEstadoApp } from '../estadoApp';

const NOMBRE_FASE = { perder_grasa: 'Perder grasa', ganar_musculo: 'Ganar músculo' } as const;

function Chequeo({ ok, titulo, detalle }: { ok: boolean | null; titulo: string; detalle: string }) {
  const estado = ok === null ? 'pendiente' : ok ? 'ok' : 'falta';
  return (
    <li className={`chequeo ${estado}`}>
      <span className="marca" aria-hidden="true">
        {ok === null ? '…' : ok ? '✓' : '!'}
      </span>
      <div>
        <p className="chequeo-titulo">{titulo}</p>
        <p className="chequeo-detalle">{detalle}</p>
      </div>
    </li>
  );
}

export function Ajustes({ alVolver }: { alVolver: () => void }) {
  const ajustes = useLiveQuery(() => db.ajustes.get('ajustes'));
  const estado = useEstadoApp();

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

      <h2 className="titulo-bloque">Estado de la app</h2>
      {estado && (
        <ul className="lista-chequeos">
          <Chequeo
            ok={estado.ejercicios > 0 && estado.rutinas > 0 && estado.programas > 0}
            titulo="Datos cargados"
            detalle={`${estado.ejercicios} ejercicios · ${estado.rutinas} rutinas · ${estado.programas} programas`}
          />
          <Chequeo
            ok={estado.instalada}
            titulo={estado.instalada ? 'Instalada en el inicio' : 'Falta instalarla'}
            detalle={
              estado.instalada
                ? 'Abierta desde su ícono, como app.'
                : 'En Safari: botón Compartir → "Agregar a inicio". Luego ábrela desde el ícono.'
            }
          />
          <Chequeo
            ok={estado.sinInternet}
            titulo="Funciona sin internet"
            detalle={
              estado.sinInternet
                ? 'Prueba: activa el modo avión y ciérrala y ábrela.'
                : 'Se prepara la primera vez que se abre con internet.'
            }
          />
          <Chequeo
            ok={estado.almacenamientoProtegido}
            titulo="Datos protegidos"
            detalle={
              estado.almacenamientoProtegido
                ? 'El teléfono no borrará tus datos por desuso.'
                : 'iPhone lo concede al usar la app instalada. Igual habrá respaldo en la Etapa 5.'
            }
          />
        </ul>
      )}

      <div className="tarjeta vacia">
        <p className="etiqueta">Etapa 5</p>
        <p>Cambio de fase, incrementos de peso, sonido, exportar, importar y borrar datos.</p>
      </div>
    </section>
  );
}
