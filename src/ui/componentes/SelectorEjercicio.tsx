// Elegir un ejercicio del catálogo: primero los sugeridos (alternativas), luego buscar.

import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../datos/db';
import type { Ejercicio } from '../../dominio/tipos';
import { nombreMusculo } from '../formato';
import { Hoja } from './Hoja';

const sinTildes = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export function SelectorEjercicio({ titulo, subtitulo, sugeridos = [], excluir = [], alElegir, alCerrar }: {
  titulo: string;
  subtitulo?: string;
  sugeridos?: string[];
  excluir?: string[];
  alElegir: (id: string) => void;
  alCerrar: () => void;
}) {
  const [busqueda, setBusqueda] = useState('');
  const todos = useLiveQuery(() => db.ejercicios.toArray());
  if (!todos) return null;

  const disponibles = todos
    .filter((e) => !e.archivada && !excluir.includes(e.id))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  const q = sinTildes(busqueda.trim());
  const coincide = (e: Ejercicio) =>
    !q || sinTildes(`${e.nombre} ${nombreMusculo(e.musculo_principal)} ${e.secundarios.map(nombreMusculo).join(' ')}`).includes(q);
  const primeros = disponibles.filter((e) => sugeridos.includes(e.id) && coincide(e));
  const resto = disponibles.filter((e) => !sugeridos.includes(e.id) && coincide(e));

  const fila = (e: Ejercicio) => (
    <li key={e.id}>
      <button className="fila-rutina" onClick={() => alElegir(e.id)}>
        <span className="fila-texto">
          <span className="fila-titulo">{e.nombre}</span>
          <span className="fila-detalle">
            {nombreMusculo(e.musculo_principal)}
            {e.secundarios.length > 0 && ` · ${e.secundarios.map(nombreMusculo).join(', ').toLowerCase()}`}
          </span>
        </span>
      </button>
    </li>
  );

  return (
    <Hoja titulo={titulo} subtitulo={subtitulo} alCerrar={alCerrar}>
      <input
        className="buscador"
        type="search"
        placeholder="Buscar por nombre o músculo"
        value={busqueda}
        onChange={(e) => setBusqueda(e.target.value)}
        aria-label="Buscar ejercicio"
      />
      {primeros.length > 0 && (
        <>
          <h3 className="titulo-bloque bloque-principal">Sugeridos</h3>
          <ul className="lista-rutinas">{primeros.map(fila)}</ul>
          <h3 className="titulo-bloque">Todos</h3>
        </>
      )}
      <ul className="lista-rutinas">{resto.map(fila)}</ul>
      {primeros.length + resto.length === 0 && <p className="tenue">No hay ejercicios con “{busqueda}”.</p>}
    </Hoja>
  );
}
