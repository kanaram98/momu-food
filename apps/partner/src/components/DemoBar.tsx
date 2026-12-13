import { useQueryClient } from '@tanstack/react-query';
import { api } from '../api';

/** Only in the demo build: explains the demo and lets testers create a student order. */
export function DemoBar() {
  const qc = useQueryClient();
  async function newOrder() {
    await api('/demo/new-order', { method: 'POST' });
    await qc.invalidateQueries();
  }
  return (
    <div className="banner amber demo-bar">
      <span>
        <b>Demo</b> with sample data. Nothing is saved; refresh to start again.
      </span>
      <button className="btn small" onClick={() => void newOrder()}>
        + New student order
      </button>
    </div>
  );
}
