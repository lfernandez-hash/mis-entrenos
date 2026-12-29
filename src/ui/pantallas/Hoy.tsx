import { useLiveQuery } from 'dexie-react-hooks';
import { db, fechaLocal } from '../../datos/db';
import { fechasDeSemana, lunesDe, resumenSemana } from '../../dominio/semana';
import { EditorDia } from '../componentes/EditorDia';
import { Icono } from '../componentes/Icono';
import { estaInstalada } from '../estadoApp';
import { duracion, fechaLarga } from '../formato';

export function Hoy({ alAjustes }: { alAjustes: () => void }) {
  const hoy = fechaLocal();
  const lunes = lunesDe(hoy);
  const resumen = useLiveQuery(async () => {
    const fechas = fechasDeSemana(lunes);
    const [dias, sesiones] = await Promise.all([
      db.diasPlanificados.where('fecha').between(fechas[0], fechas[6], true, true).toArray(),
      db.sesiones.where('fecha').between(fechas[0], fechas[6], true, true).toArray(),
    ]);
    return resumenSemana(dias, sesiones, lunes);
  }, [lunes]);

  return (
    <section className="pantalla">
      <header className="cabecera">
        <div>
          <p className="sobretitulo">{fechaLarga(hoy)}</p>
          <h1>Hoy</h1>
        </div>
        <button className="boton-icono" onClick={alAjustes} aria-label="Ajustes">
          <Icono nombre="ajustes" />
        </button>
      </header>

      {!estaInstalada() && (
        <div className="tarjeta aviso-instalar">
          <p className="chequeo-titulo">Instálala para no perder datos</p>
          <p className="chequeo-detalle">En Safari: botón Compartir → "Agregar a inicio". Luego ábrela desde el ícono.</p>
        </div>
      )}

      <EditorDia fecha={hoy} modo="hoy" />

      {resumen && (
        <a className="tarjeta fila-resumen" href="#/semana">
          <div className="fila-texto">
            <p className="sobretitulo">Esta semana</p>
            <p className="grande">
              {resumen.hechas} de {resumen.planificadas} {resumen.planificadas === 1 ? 'sesión' : 'sesiones'}
            </p>
            <p className="tenue">{duracion(resumen.minutos)} entrenados</p>
          </div>
          <Icono nombre="adelante" />
        </a>
      )}
    </section>
  );
}
