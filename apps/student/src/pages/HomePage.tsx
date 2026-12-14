import { useMe } from '../queries';

/** Home. The shop list, search and filters (doc 01 S-BRW) come in Phase S1. */
export function HomePage() {
  const me = useMe();
  const name = me.data?.name;

  return (
    <section className="stack">
      <h2>{name ? `Hi ${name.split(' ')[0]}` : 'Hi there'}</h2>
      <div className="card stack">
        <strong>Shops near you</strong>
        <p className="muted small">The shop list comes in the next step (Phase S1).</p>
      </div>
    </section>
  );
}
