import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { addressInputSchema, ADDRESS_LABELS, insideAnyZone, type AddressLabel, type LatLng } from '@momu/shared';
import { errorText } from '../api';
import { PinMap, type MapTarget } from '../components/map/PinMap';
import { backPath, ErrorBox, LABEL_TEXT, Spinner } from '../components/ui';
import { useAddresses, useSaveAddress, useZones } from '../queries';
import type { Address, Zone } from '../types';

/** Doc 01 S-ADDR-04, word for word (the server says the same). */
const OUTSIDE_ZONE = "Sorry, we don't deliver here yet.";

/**
 * Add or edit a delivery address (doc 01 S-ADDR-01, 03, 04): label, address line, landmark,
 * note for the rider and the map pin. /addresses/new or /addresses/<id>.
 */
export function AddressFormPage() {
  const { id } = useParams();
  const addresses = useAddresses();
  const zones = useZones();

  if (addresses.isPending || zones.isPending) return <Spinner />;
  if (addresses.error || zones.error) return <ErrorBox error={addresses.error ?? zones.error} />;

  const existing = id ? addresses.data.find((a) => a.id === id) : undefined;
  if (id && !existing) return <ErrorBox error={new Error('Address not found')} />;
  // A new address opens on the (first) service area.
  const area = zones.data[0]?.center;
  if (!area) return <ErrorBox error={new Error('Momu is not delivering anywhere yet')} />;

  return (
    <AddressForm
      key={id ?? 'new'}
      existing={existing}
      zones={zones.data}
      area={area}
      isFirst={addresses.data.length === 0}
    />
  );
}

function AddressForm({
  existing,
  zones,
  area,
  isFirst,
}: {
  existing?: Address;
  zones: Zone[];
  area: LatLng;
  isFirst: boolean;
}) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const back = backPath(params.get('back'), '/addresses'); // where to go after saving
  const save = useSaveAddress();

  const [label, setLabel] = useState<AddressLabel>(existing?.label ?? 'hostel');
  const [line, setLine] = useState(existing?.addressLine ?? '');
  const [landmark, setLandmark] = useState(existing?.landmark ?? '');
  const [note, setNote] = useState(existing?.note ?? '');
  const [makeDefault, setMakeDefault] = useState(true);
  const [pin, setPin] = useState<LatLng>(existing?.pin ?? area);
  const [accuracyM, setAccuracyM] = useState<number | undefined>(existing?.pinAccuracyM ?? undefined);
  const [target, setTarget] = useState<MapTarget | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationMsg, setLocationMsg] = useState('');
  const [formError, setFormError] = useState('');

  const locked = !!existing?.inUse; // S-ADDR-01: can't move while an order uses it
  const outside = !insideAnyZone(pin, zones);
  // Opens on the saved pin, or on the service area for a new address.
  const [start] = useState<MapTarget>(
    existing ? { ...existing.pin, zoom: 18 } : { ...area, zoom: 13 },
  );

  /** S-ADDR-03: location is asked only here, when the student taps the button. */
  function locateMe() {
    setLocationMsg('');
    if (!window.isSecureContext || !navigator.geolocation) {
      setLocationMsg('Your phone shares location only on a secure (https) link. Move the map to your place instead.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        const acc = Math.round(pos.coords.accuracy);
        setAccuracyM(acc);
        setTarget({ lat: pos.coords.latitude, lng: pos.coords.longitude, zoom: 18, accuracyM: acc });
        if (acc > 100) setLocationMsg(`Location is only accurate to about ${acc} m. Move the map to the exact spot.`);
      },
      (err) => {
        setLocating(false);
        setLocationMsg(
          err.code === err.PERMISSION_DENIED
            ? 'Location is off for Momu. You can still move the map to your place.'
            : 'Could not find your location. Move the map to your place instead.',
        );
      },
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 30_000 },
    );
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    const body = {
      label,
      addressLine: line,
      landmark,
      note,
      pin,
      pinAccuracyM: accuracyM,
      ...(existing ? {} : { isDefault: makeDefault }),
    };
    // Same rules as the API (from @momu/shared), so mistakes show at once.
    const check = addressInputSchema.safeParse(body);
    if (!check.success) {
      setFormError(check.error.issues[0]?.message ?? 'Check the form');
      return;
    }
    setFormError('');
    save.mutate({ ...body, id: existing?.id }, { onSuccess: () => navigate(back, { replace: true }) });
  }

  return (
    <section className="stack">
      <Link to={back} className="back">
        ← Back
      </Link>
      <h2>{existing ? 'Edit address' : 'Add an address'}</h2>

      <div className="stack tight">
        <span className="label">Meeting point</span>
        <p className="hint">
          Move the map until the pin is exactly where you will meet the rider. Riders can't enter the university
          campuses or the hospital: put the pin at the gate.
        </p>
      </div>
      <PinMap
        start={start}
        target={target}
        zones={zones}
        locked={locked}
        onMove={setPin}
        onUserDrag={() => {
          setAccuracyM(undefined); // moved by hand: the GPS accuracy no longer applies
          setLocationMsg('');
        }}
      />
      {locked ? (
        <p className="banner amber">An order on the way uses this address. You can move the pin after it is delivered.</p>
      ) : (
        <button type="button" className="btn" onClick={locateMe} disabled={locating}>
          {locating ? 'Finding you…' : '📍 Use current location'}
        </button>
      )}
      {!locked && !locating && !locationMsg && (
        <p className="hint">Location is used only to put the pin where you are.</p>
      )}
      {locationMsg && <p className="banner amber small">{locationMsg}</p>}
      {outside && <p className="error-box">{OUTSIDE_ZONE} Move the pin inside the dashed circle.</p>}

      <form onSubmit={submit} className="stack">
        <fieldset className="field plain">
          <legend>Type</legend>
          <div className="segmented">
            {ADDRESS_LABELS.map((l) => (
              <button key={l} type="button" className={label === l ? 'on' : ''} onClick={() => setLabel(l)}>
                {LABEL_TEXT[l]}
              </button>
            ))}
          </div>
        </fieldset>

        <label className="field">
          <span>Building, hostel or PG name, room or flat</span>
          <input
            className="input"
            maxLength={150}
            placeholder="e.g. Shiv PG, 2nd floor, room 6"
            value={line}
            onChange={(e) => setLine(e.target.value)}
          />
        </label>

        <label className="field">
          <span>
            Landmark <span className="muted">(optional)</span>
          </span>
          <input
            className="input"
            maxLength={100}
            placeholder="e.g. Behind the bus stand"
            value={landmark}
            onChange={(e) => setLandmark(e.target.value)}
          />
        </label>

        <label className="field">
          <span>
            Note for the rider <span className="muted">(optional)</span>
          </span>
          <textarea
            className="input"
            rows={2}
            maxLength={200}
            placeholder="e.g. Call when you reach Gate 2"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </label>

        {!existing && !isFirst && (
          <label className="tick">
            <input type="checkbox" checked={makeDefault} onChange={(e) => setMakeDefault(e.target.checked)} />
            <span>Deliver here now (use this address)</span>
          </label>
        )}

        {(formError || !!save.error) && <p className="error-box">{formError || errorText(save.error)}</p>}
        <button className="btn primary" disabled={save.isPending || (outside && !locked)}>
          {save.isPending ? 'Saving…' : 'Save address'}
        </button>
      </form>
    </section>
  );
}
