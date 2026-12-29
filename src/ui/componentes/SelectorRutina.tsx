// Elegir una rutina de la biblioteca (o un extra) desde una hoja.

import { useState } from 'react';
import { CATEGORIAS, type Categoria, type Rutina } from '../../dominio/tipos';
import { useCatalogo } from '../catalogo';
import { NOMBRE_CATEGORIA } from '../formato';
import { Hoja } from './Hoja';
import { Icono } from './Icono';

export function ContenidoFilaRutina({ r, minutos }: { r: Rutina; minutos: number }) {
  return (
    <>
      <div className="fila-texto">
        <p className="fila-titulo">{r.nombre}</p>
        <p className="fila-detalle">{r.descripcion}</p>
      </div>
      <div className="fila-meta">
        <span className="minutos">
          <Icono nombre="reloj" tamano={14} /> {minutos} min
        </span>
        {r.sirve_como_extra && r.categoria !== 'extra' && <span className="insignia">También extra</span>}
      </div>
    </>
  );
}

export function FiltrosCategoria({ filtro, alCambiar, categorias = CATEGORIAS }: {
  filtro: Categoria | 'todas';
  alCambiar: (c: Categoria | 'todas') => void;
  categorias?: readonly Categoria[];
}) {
  return (
    <div className="filtros" role="tablist" aria-label="Filtrar por categoría">
      {(['todas', ...categorias] as const).map((c) => (
        <button key={c} role="tab" aria-selected={filtro === c} className="chip" onClick={() => alCambiar(c)}>
          {c === 'todas' ? 'Todas' : NOMBRE_CATEGORIA[c]}
        </button>
      ))}
    </div>
  );
}

export function SelectorRutina({ titulo, subtitulo, soloExtras = false, excluir = [], alElegir, alCerrar }: {
  titulo: string;
  subtitulo?: string;
  /** Solo rutinas que sirven como extra. */
  soloExtras?: boolean;
  excluir?: string[];
  alElegir: (id: string) => void;
  alCerrar: () => void;
}) {
  const catalogo = useCatalogo();
  const [filtro, setFiltro] = useState<Categoria | 'todas'>('todas');
  if (!catalogo) return null;

  const candidatas = catalogo.lista.filter((r) => (!soloExtras || r.sirve_como_extra) && !excluir.includes(r.id));
  const categorias = CATEGORIAS.filter((c) => candidatas.some((r) => r.categoria === c));
  // Entre los extras, primero los de la categoría "extra".
  const ordenadas = soloExtras
    ? [...candidatas].sort((a, b) => Number(b.categoria === 'extra') - Number(a.categoria === 'extra'))
    : candidatas;
  const visibles = ordenadas.filter((r) => filtro === 'todas' || r.categoria === filtro);

  return (
    <Hoja titulo={titulo} subtitulo={subtitulo} alCerrar={alCerrar}>
      {categorias.length > 1 && <FiltrosCategoria filtro={filtro} alCambiar={setFiltro} categorias={categorias} />}
      <ul className="lista-rutinas">
        {visibles.map((r) => (
          <li key={r.id}>
            <button className="fila-rutina" onClick={() => alElegir(r.id)}>
              <ContenidoFilaRutina r={r} minutos={catalogo.minutos([r.id])} />
            </button>
          </li>
        ))}
      </ul>
    </Hoja>
  );
}
