import { colors, fonts } from '@momu/tokens';

// Each section becomes its own feature module later (see prototype/Admin-*.dc.html).
const SECTIONS = [
  'Dashboard',
  'Live orders',
  'Shops',
  'Riders',
  'Students',
  'Complaints',
  'Money and payouts',
  'Reports',
  'Settings',
  'Audit log',
];

export function App() {
  return (
    <div style={{ display: 'flex', minHeight: '100vh', fontFamily: fonts.body, color: colors.ink }}>
      <nav style={{ width: 220, background: colors.deepGreen, padding: 20, color: '#fff' }}>
        <div style={{ fontFamily: fonts.title, fontSize: 22, fontWeight: 700, marginBottom: 12 }}>
          Momu <span style={{ color: colors.yellow }}>Admin</span>
        </div>
        {SECTIONS.map((s) => (
          <div key={s} style={{ padding: '8px 12px', fontSize: 14 }}>
            {s}
          </div>
        ))}
      </nav>
      <main style={{ flex: 1, background: colors.background, padding: 28 }}>
        <h1 style={{ fontFamily: fonts.title, margin: 0 }}>Dashboard</h1>
        <p style={{ color: colors.muted }}>Skeleton only. Screens come from the prototypes.</p>
      </main>
    </div>
  );
}
