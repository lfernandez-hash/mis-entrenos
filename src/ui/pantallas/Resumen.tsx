// Resumen al terminar: duración, series, volumen, esfuerzo y nota (sección 8).

import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../datos/db';
import { guardarCierre, leerSesion } from '../../datos/entrenamiento';
import { BLOQUES_SIMPLES, minutosInactivos, volumenSerie } from '../../dominio/sesion';
import { minutosDeSesion } from '../../dominio/semana';
import { useCatalogo } from '../catalogo';
import { Icono } from '../componentes/Icono';
import { duracion, fechaLarga, numeroEs, textoSerie } from '../formato';

export function Resumen({ id }: { id: string }) {
  const datos = useLiveQuery(() => leerSesion(db, id), [id]);
  const catalogo = useCatalogo();
  const [nota, setNota] = useState<string | null>(null);
  const [editandoMin, setEditandoMin] = useState(false);
  if (datos === undefined || !catalogo) return null;
  if (datos === null || datos.sesion.estado === 'en_curso') {
    return (
      <section className="pantalla">
        <p>{datos ? 'Este entrenamiento sigue en curso.' : 'No existe este entrenamiento.'}</p>
        <a className="boton" href={datos ? `#/entrenar/${id}` : '#/hoy'}>
          {datos ? 'Continuar' : 'Volver a Hoy'}
        </a>
      </section>
    );
  }

  const { sesion, ejercicios, series } = datos;
  const hechas = series.filter((s) => s.estado === 'hecha');
  const efectivas = hechas.filter((s) => {
    const ej = ejercicios.find((e) => e.id === s.sesion_ejercicio_id);
    return ej && ej.bloque !== 'calentamiento';
  });
  const saltadas = series.filter((s) => s.estado === 'saltada').length;
  const volumen = ejercicios.reduce((total, ej) => {
    const e = datos.catalogo.get(ej.ejercicio_id);
    if (!e) return total;
    return (
      total +
      series
        .filter((s) => s.sesion_ejercicio_id === ej.id)
        .reduce((n, s) => n + volumenSerie(s, e.tipo_carga, ej.unidad, ej.por_lado), 0)
    );
  }, 0);
  const minutos = minutosDeSesion(sesion);
  const brutos = sesion.fin ? Math.round((sesion.fin - sesion.inicio) / 60000) : 0;
  const inactivos = sesion.fin
    ? minutosInactivos(sesion.inicio, hechas.map((s) => s.hora!).filter(Boolean), sesion.fin)
    : 0;
  const guardar = (d: Parameters<typeof guardarCierre>[2]) => guardarCierre(db, id, d);

  return (
    <section className="pantalla">
      <header className="cabecera">
        <a className="boton-icono" href="#/hoy" aria-label="Volver a Hoy">
          <Icono nombre="atras" />
        </a>
        <span className="boton-icono" aria-hidden="true" />
      </header>

      <div className="encabezado-rutina">
        <p className="sobretitulo">
          {sesion.estado === 'descartada' ? 'Descartado · ' : ''}
          {fechaLarga(sesion.fecha)}
        </p>
        <h1>{catalogo.nombre(sesion.rutina_id)}</h1>
        {sesion.extras.length > 0 && (
          <p className="dia-extras">+ {sesion.extras.map(catalogo.nombreExtra).join(', ')}</p>
        )}
      </div>

      <div className="cifras">
        <button className="cifra" onClick={() => setEditandoMin((v) => !v)} aria-label="Corregir duración">
          <span className="cifra-valor">{duracion(minutos)}</span>
          <span className="cifra-etiqueta">
            Duración <Icono nombre="cambiar" tamano={12} />
          </span>
        </button>
        <div className="cifra">
          <span className="cifra-valor">{efectivas.length}</span>
          <span className="cifra-etiqueta">Series efectivas</span>
        </div>
        <div className="cifra">
          <span className="cifra-valor">{volumen > 0 ? `${numeroEs(Math.round(volumen))} kg` : '–'}</span>
          <span className="cifra-etiqueta">Volumen</span>
        </div>
      </div>
      {saltadas > 0 && <p className="tenue">{saltadas === 1 ? '1 serie saltada' : `${saltadas} series saltadas`}.</p>}

      {inactivos > 0 && sesion.minutos_corregidos === null && (
        <div className="tarjeta aviso-instalar">
          <p className="chequeo-titulo">Hubo {duracion(inactivos)} sin actividad</p>
          <p className="chequeo-detalle">¿Los cuento en la duración? Quizás olvidaste terminar.</p>
          <div className="acciones">
            <button className="boton-chico" onClick={() => guardar({ minutos_corregidos: Math.max(1, brutos - inactivos) })}>
              No, descontar
            </button>
            <button className="boton-chico" onClick={() => guardar({ minutos_corregidos: brutos })}>
              Sí, contar
            </button>
          </div>
        </div>
      )}

      {editandoMin && (
        <div className="tarjeta">
          <p className="chequeo-titulo">Corregir duración</p>
          <div className="acciones">
            <button className="boton-chico" onClick={() => guardar({ minutos_corregidos: Math.max(1, minutos - 5) })}>
              −5 min
            </button>
            <button className="boton-chico" onClick={() => guardar({ minutos_corregidos: minutos + 5 })}>
              +5 min
            </button>
          </div>
          {sesion.minutos_corregidos !== null && (
            <button className="boton-texto" onClick={() => guardar({ minutos_corregidos: null })}>
              Volver a la hora real ({duracion(brutos)})
            </button>
          )}
        </div>
      )}

      {sesion.estado === 'terminada' && (
        <>
          <div className="rir" role="group" aria-label="Esfuerzo de la sesión">
            <span className="paso-etiqueta">
              Esfuerzo de la sesión <span className="tenue">(1 suave · 10 máximo, opcional)</span>
            </span>
            <div className="rir-opciones esfuerzo">
              {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                <button
                  key={n}
                  className="chip"
                  aria-pressed={sesion.esfuerzo === n}
                  onClick={() => guardar({ esfuerzo: sesion.esfuerzo === n ? null : n })}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          <label className="campo">
            <span>Nota (opcional)</span>
            <textarea
              rows={2}
              value={nota ?? sesion.nota}
              placeholder="¿Cómo te sentiste?"
              onChange={(e) => setNota(e.target.value)}
              onBlur={() => nota !== null && guardar({ nota: nota.trim() })}
            />
          </label>
        </>
      )}

      <h2 className="titulo-bloque">Lo que hiciste</h2>
      <ul className="lista-sesion">
        {ejercicios.map((ej) => {
          const s = series.filter((x) => x.sesion_ejercicio_id === ej.id);
          const h = s.filter((x) => x.estado === 'hecha');
          const simple = BLOQUES_SIMPLES.includes(ej.bloque);
          return (
            <li key={ej.id} className="fila-sesion">
              <span className={`numero${h.length === s.length ? ' listo' : ''}`}>{h.length}</span>
              <span className="fila-texto">
                <span className="fila-titulo">
                  {datos.catalogo.get(ej.ejercicio_id)?.nombre ?? ej.ejercicio_id}
                  {ej.es_extra && <span className="insignia"> · extra</span>}
                  {ej.molestia && <span className="insignia aviso-texto"> · me molesta</span>}
                </span>
                <span className="fila-detalle">
                  {h.length === 0
                    ? 'Saltado'
                    : simple
                      ? `${h.length} de ${s.length} hechas`
                      : h.map((x) => textoSerie(x, ej.unidad)).join(' · ')}
                </span>
              </span>
            </li>
          );
        })}
      </ul>

      <p className="nota-pie">Récords y peso sugerido para la próxima vez llegan en la Etapa 4.</p>

      <a className="boton" href="#/hoy">
        Listo
      </a>
    </section>
  );
}
