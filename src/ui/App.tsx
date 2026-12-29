import { useEffect, useState } from 'react';
import { db } from '../datos/db';
import { sesionEnCurso } from '../datos/entrenamiento';
import { Hoy } from './pantallas/Hoy';
import { Rutinas } from './pantallas/Rutinas';
import { Semana } from './pantallas/Semana';
import { Ajustes } from './pantallas/Ajustes';
import { Entrenar } from './pantallas/Entrenar';
import { Resumen } from './pantallas/Resumen';
import { Proximamente } from './pantallas/Proximamente';
import { Icono, type NombreIcono } from './componentes/Icono';

type Pestana = 'hoy' | 'semana' | 'progreso' | 'rutinas' | 'ajustes' | 'entrenar' | 'resumen';
const TODAS: readonly Pestana[] = ['hoy', 'semana', 'progreso', 'rutinas', 'ajustes', 'entrenar', 'resumen'];

const PESTANAS: { id: Pestana; nombre: string; icono: NombreIcono }[] = [
  { id: 'hoy', nombre: 'Hoy', icono: 'hoy' },
  { id: 'semana', nombre: 'Semana', icono: 'semana' },
  { id: 'progreso', nombre: 'Progreso', icono: 'progreso' },
  { id: 'rutinas', nombre: 'Rutinas', icono: 'rutinas' },
];

function rutaDesdeHash(): { pestana: Pestana; id: string | null } {
  const [p, id] = location.hash.replace('#/', '').split('/');
  return { pestana: TODAS.find((x) => x === p) ?? 'hoy', id: id ? decodeURIComponent(id) : null };
}

export function App() {
  const [ruta, setRuta] = useState(rutaDesdeHash);

  useEffect(() => {
    const alCambiar = () => {
      setRuta(rutaDesdeHash());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', alCambiar);
    // Si se cerró la app a mitad de un entrenamiento, se vuelve directo a él.
    void sesionEnCurso(db).then((s) => {
      if (s && rutaDesdeHash().pestana !== 'entrenar') location.hash = `#/entrenar/${s.id}`;
    });
    return () => window.removeEventListener('hashchange', alCambiar);
  }, []);

  const ir = (p: Pestana) => {
    location.hash = `#/${p}`;
  };
  const { pestana, id } = ruta;
  const enfocada = pestana === 'entrenar';

  return (
    <div className="app">
      <main className={`contenido${enfocada ? ' sin-barra' : ''}`}>
        {pestana === 'hoy' && <Hoy alAjustes={() => ir('ajustes')} />}
        {pestana === 'semana' && <Semana />}
        {pestana === 'progreso' && <Proximamente titulo="Progreso" etapa={4} detalle="Métricas de la semana, gráficos por ejercicio, récords e historial." />}
        {pestana === 'rutinas' && <Rutinas />}
        {pestana === 'ajustes' && <Ajustes alVolver={() => ir('hoy')} />}
        {pestana === 'entrenar' && id && <Entrenar key={id} id={id} />}
        {pestana === 'resumen' && id && <Resumen key={id} id={id} />}
      </main>

      {!enfocada && (
        <nav className="barra-inferior" aria-label="Navegación principal">
          {PESTANAS.map((p) => (
            <button
              key={p.id}
              className="pestana"
              aria-current={pestana === p.id ? 'page' : undefined}
              onClick={() => ir(p.id)}
            >
              <Icono nombre={p.icono} />
              <span>{p.nombre}</span>
            </button>
          ))}
        </nav>
      )}
    </div>
  );
}
