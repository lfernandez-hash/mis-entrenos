import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { db, pedirAlmacenamientoPersistente, sembrar } from './datos/db';
import { cargarSemilla, VERSION_SEMILLA } from './datos/semilla';
import { App } from './ui/App';
import './ui/estilos.css';

const raiz = createRoot(document.getElementById('root')!);

async function iniciar() {
  try {
    await sembrar(db, cargarSemilla(), VERSION_SEMILLA);
  } catch (e) {
    raiz.render(
      <div className="error-inicio">
        <h1>No se pudo cargar la app</h1>
        <pre>{e instanceof Error ? e.message : String(e)}</pre>
      </div>,
    );
    return;
  }
  void pedirAlmacenamientoPersistente();
  raiz.render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

void iniciar();
