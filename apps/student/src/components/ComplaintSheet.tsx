import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  COMPLAINT_ITEMS_NEEDED,
  COMPLAINT_PHOTO_NEEDED,
  COMPLAINT_TYPES,
  type ComplaintType,
} from '@momu/shared';
import { errorText } from '../api';
import { useRaiseComplaint } from '../queries';
import type { Order } from '../types';
import { Icon } from './icons';
import { shrinkPhoto, type ShrunkPhoto } from './photo';
import { timeLeft, useNow, VegDot } from './ui';

const TYPES = Object.keys(COMPLAINT_TYPES) as ComplaintType[];

/**
 * "Problem with this order?" (doc 01 S-HELP-01): what went wrong, which items (missing or
 * wrong), a photo (needed for missing, wrong, spilled and bad quality: camera or gallery) and
 * a few words. Up to 30 minutes after delivery.
 */
export function ComplaintSheet({ order: o, onClose }: { order: Order; onClose: () => void }) {
  const raise = useRaiseComplaint();
  const now = useNow();
  const [type, setType] = useState<ComplaintType | null>(null);
  const [items, setItems] = useState<string[]>([]);
  const [photo, setPhoto] = useState<ShrunkPhoto | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [shrinking, setShrinking] = useState(false);
  const [text, setText] = useState('');
  const [tried, setTried] = useState(false);

  // Close with the Back key on a computer, like the other sheets.
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [onClose]);
  useEffect(() => () => void (photo && URL.revokeObjectURL(photo.previewUrl)), [photo]);

  const needPhoto = !!type && COMPLAINT_PHOTO_NEEDED.includes(type);
  const needItems = !!type && COMPLAINT_ITEMS_NEEDED.includes(type);
  const missing = !type
    ? 'Choose what went wrong'
    : needItems && items.length === 0
      ? 'Tick the items with the problem'
      : needPhoto && !photo
        ? 'Add a photo of the problem'
        : type === 'other' && !text.trim()
          ? 'Tell us what went wrong'
          : null;

  const pickPhoto = async (file: File | undefined) => {
    if (!file) return;
    setPhotoError(null);
    setShrinking(true);
    try {
      setPhoto(await shrinkPhoto(file));
    } catch (e) {
      setPhotoError(errorText(e));
    } finally {
      setShrinking(false);
    }
  };

  const send = () => {
    setTried(true);
    if (missing || !type) return;
    raise.mutate(
      {
        id: o.id,
        body: {
          type,
          text: text.trim() || undefined,
          itemIds: needItems ? items : undefined,
          photo: photo ? { mime: photo.mime, base64: photo.base64 } : undefined,
        },
      },
      { onSuccess: onClose },
    );
  };

  return createPortal(
    <div className="overlay sheet-overlay" role="presentation" onClick={onClose}>
      <div
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="complaint-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet-head">
          <span className="grow">
            <strong id="complaint-title" className="sheet-title">
              Problem with this order?
            </strong>
            {o.complaintOpenUntil && (
              <span className="small muted block">
                Order {o.orderNo} · {timeLeft(o.complaintOpenUntil, now)} left to tell us
              </span>
            )}
          </span>
          <button type="button" className="round-btn small" aria-label="Close" onClick={onClose}>
            <Icon name="x" />
          </button>
        </div>

        <div className="sheet-body">
          <fieldset className={tried && !type ? 'opt-group short' : 'opt-group'}>
            <legend>
              <strong>What went wrong?</strong>
            </legend>
            <div className="chip-grid">
              {TYPES.map((t) => (
                <button
                  key={t}
                  type="button"
                  className={type === t ? 'chip on' : 'chip'}
                  aria-pressed={type === t}
                  onClick={() => setType(t)}
                >
                  {COMPLAINT_TYPES[t]}
                </button>
              ))}
            </div>
          </fieldset>

          {needItems && (
            <fieldset className={tried && items.length === 0 ? 'opt-group short' : 'opt-group'}>
              <legend>
                <strong>Which items?</strong>
              </legend>
              {o.items
                .filter((i) => !i.removedAt)
                .map((i) => {
                  const on = items.includes(i.id);
                  return (
                    <label key={i.id} className={on ? 'opt-choice on' : 'opt-choice'}>
                      <input
                        type="checkbox"
                        checked={on}
                        onChange={() => setItems(on ? items.filter((x) => x !== i.id) : [...items, i.id])}
                      />
                      <VegDot veg={i.isVeg} />
                      <span className="grow">
                        {i.qty} × {i.name}
                      </span>
                    </label>
                  );
                })}
            </fieldset>
          )}

          {type && (
            <fieldset className={tried && needPhoto && !photo ? 'opt-group short' : 'opt-group'}>
              <legend className="row between">
                <strong>Photo</strong>
                <span className={needPhoto ? 'opt-rule need' : 'opt-rule'}>{needPhoto ? 'Needed' : 'If you have one'}</span>
              </legend>
              {photo ? (
                <div className="photo-picked">
                  <img src={photo.previewUrl} alt="Your photo of the problem" />
                  <button type="button" className="btn small" onClick={() => setPhoto(null)}>
                    Change photo
                  </button>
                </div>
              ) : (
                <label className={shrinking ? 'photo-drop busy' : 'photo-drop'}>
                  <Icon name="camera" />
                  <span>{shrinking ? 'Getting the photo ready…' : 'Take a photo or choose one'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    disabled={shrinking}
                    onChange={(e) => void pickPhoto(e.target.files?.[0])}
                  />
                </label>
              )}
              {photoError && <p className="error-box">{photoError}</p>}
            </fieldset>
          )}

          {type && (
            <label className="stack tight">
              <span className="label">{type === 'other' ? 'What happened?' : 'Anything to add? (optional)'}</span>
              <textarea
                rows={3}
                maxLength={500}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={type === 'other' ? 'Tell us in a few words' : 'e.g. the raita packet was missing'}
              />
            </label>
          )}

          {tried && missing && <p className="error-box">{missing}</p>}
          {raise.error && <p className="error-box">{errorText(raise.error)}</p>}
          <p className="hint">
            Momu checks every complaint. Small refunds come as Momu credit at once; bigger ones go to
            your bank in 3–7 days.
          </p>
        </div>

        <div className="sheet-foot row gap">
          <button type="button" className="btn grow" onClick={onClose}>
            Not now
          </button>
          <button
            type="button"
            className="btn primary grow"
            disabled={raise.isPending || shrinking}
            onClick={send}
          >
            {raise.isPending ? 'Sending…' : 'Send complaint'}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
