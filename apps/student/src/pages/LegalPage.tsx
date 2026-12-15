import { TERMS_VERSION } from '@momu/shared';
import { Icon } from '../components/icons';

const TITLES = { terms: 'Terms of Use', privacy: 'Privacy Policy' } as const;

/**
 * Terms and Privacy Policy pages (opened from the first-time profile). The real texts are
 * written before Phase 8 (doc 08: terms and privacy policy, DPDP Act 2023); until then this
 * page says so. No login needed.
 */
export function LegalPage({ kind }: { kind: keyof typeof TITLES }) {
  return (
    <div className="content stack">
      <button type="button" className="page-head plain" onClick={() => history.back()}>
        <span className="round-btn small" aria-hidden>
          <Icon name="back" />
        </span>
        <h2>{TITLES[kind]}</h2>
      </button>
      <p className="banner amber">
        Draft: to be written. Momu is being tested with fake accounts only; the real {TITLES[kind]} will be here before
        launch.
      </p>
      <p className="hint">Version {TERMS_VERSION}</p>
    </div>
  );
}
