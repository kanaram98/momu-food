import { useState } from 'react';
import type { LatLng } from '@momu/shared';
import type { Zone } from '../../types';
import { searchPlaces, type FoundPlace } from './placeSearch';

/**
 * "Search a place" above the free map: type an area, hostel, PG, gate or landmark, press
 * Search, pick a result; the map jumps there and the student fine-tunes the pin.
 */
export function PlaceSearchBox({ zones, onPick }: { zones: Zone[]; onPick: (p: LatLng) => void }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<FoundPlace[] | null>(null);
  const [error, setError] = useState('');

  async function search(e: { preventDefault(): void }) {
    e.preventDefault(); // never submit (save) the address form
    const q = text.trim();
    if (q.length < 2) return;
    setBusy(true);
    setError('');
    try {
      setResults(await searchPlaces(q, zones));
    } catch (err) {
      setResults(null);
      setError(err instanceof Error ? err.message : 'Search failed');
    } finally {
      setBusy(false);
    }
  }

  function pick(p: FoundPlace) {
    onPick(p);
    setText(p.name);
    setResults(null);
  }

  return (
    <div className="stack tight">
      {/* A <div> with role=search, not a <form>: this sits inside the address form. */}
      <div className="row gap place-search-row" role="search">
        <input
          className="input grow"
          type="search"
          placeholder="Search a place, e.g. Amity Gate 2, Achrol bus stand"
          aria-label="Search a place"
          maxLength={100}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setResults(null);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') void search(e); // Enter searches instead of saving the address
          }}
        />
        <button type="button" className="btn" disabled={busy || text.trim().length < 2} onClick={(e) => void search(e)}>
          {busy ? '…' : 'Search'}
        </button>
      </div>

      {error && <p className="banner amber small">{error}</p>}
      {results && results.length === 0 && (
        <p className="hint">No place with that name nearby. Try another name, or move the map by hand.</p>
      )}
      {results && results.length > 0 && (
        <div className="card list place-results">
          {results.map((p, i) => (
            <button
              key={`${p.lat},${p.lng},${i}`}
              type="button"
              className={p.outside ? 'place-result outside' : 'place-result'}
              onClick={() => pick(p)}
            >
              <span className="item-name">📍 {p.name}</span>
              {p.outside && <span className="small out-text">Outside delivery area</span>}
              {p.detail && <span className="small muted">{p.detail}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
