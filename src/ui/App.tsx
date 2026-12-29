import { useEffect, useState } from 'react';
import { Hoy } from './pantallas/Hoy';
import { Rutinas } from './pantallas/Rutinas';
import { Ajustes } from './pantallas/Ajustes';
import { Proximamente } from './pantallas/Proximamente';
import { Icono, type NombreIcono } from './componentes/Icono';

type Pestana = 'hoy' | 'semana' | 'progreso' | 'rutinas' | 'ajustes';

const PESTANAS: { id: Exclude<Pestana, 'ajustes'>; nombre: string; icono: NombreIcono }[] = [
  { id: 'hoy', nombre: 'Hoy', icono: 'hoy' },
  { id: 'semana', nombre: 'Semana', icono: 'semana' },
  { id: 'progreso', nombre: 'Progreso', icono: 'progreso' },
  { id: 'rutinas', nombre: 'Rutinas', icono: 'rutinas' },
];

function pestanaDesdeHash(): Pestana {
  const h = location.hash.replace('#/', '').split('/')[0];
  return (['hoy', 'semana', 'progreso', 'rutinas', 'ajustes'] as const).find((p) => p === h) ?? 'hoy';
}

export function App() {
  const [pestana, setPestana] = useState<Pestana>(pestanaDesdeHash);

  useEffect(() => {
    const alCambiar = () => setPestana(pestanaDesdeHash());
    window.addEventListener('hashchange', alCambiar);
    return () => window.removeEventListener('hashchange', alCambiar);
  }, []);

  const ir = (p: Pestana) => {
    location.hash = `#/${p}`;
  };

  return (
    <div className="app">
      <main className="contenido">
        {pestana === 'hoy' && <Hoy alAjustes={() => ir('ajustes')} />}
        {pestana === 'semana' && <Proximamente titulo="Semana" etapa={2} detalle="Planificador de lunes a domingo, programas y extras por día." />}
        {pestana === 'progreso' && <Proximamente titulo="Progreso" etapa={4} detalle="Métricas de la semana, gráficos por ejercicio y récords." />}
        {pestana === 'rutinas' && <Rutinas />}
        {pestana === 'ajustes' && <Ajustes alVolver={() => ir('hoy')} />}
      </main>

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
    </div>
  );
}
