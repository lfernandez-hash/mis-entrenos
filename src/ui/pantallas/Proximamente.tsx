export function Proximamente({ titulo, etapa, detalle }: { titulo: string; etapa: number; detalle: string }) {
  return (
    <section className="pantalla">
      <header className="cabecera">
        <h1>{titulo}</h1>
      </header>
      <div className="tarjeta vacia">
        <p className="etiqueta">Etapa {etapa}</p>
        <p>{detalle}</p>
      </div>
    </section>
  );
}
