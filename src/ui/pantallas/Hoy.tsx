import { Icono } from '../componentes/Icono';
import { useEstadoApp } from '../estadoApp';

function fechaLarga(d = new Date()): string {
  const t = d.toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long' });
  return t.charAt(0).toUpperCase() + t.slice(1);
}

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

export function Hoy({ alAjustes }: { alAjustes: () => void }) {
  const estado = useEstadoApp();

  return (
    <section className="pantalla">
      <header className="cabecera">
        <div>
          <p className="sobretitulo">{fechaLarga()}</p>
          <h1>Hoy</h1>
        </div>
        <button className="boton-icono" onClick={alAjustes} aria-label="Ajustes">
          <Icono nombre="ajustes" />
        </button>
      </header>

      <div className="tarjeta destacada">
        <p className="etiqueta">Etapa 1 · Base</p>
        <p className="grande">Aquí aparecerá la rutina del día y el botón para empezar.</p>
        <p className="tenue">Eso llega en la Etapa 2. Por ahora, revisa que la base funcione en tu iPhone:</p>
      </div>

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
    </section>
  );
}
