import { calculateBill, formatINR, rupees } from '@momu/shared';
import { colors, fonts } from '@momu/tokens';

// Placeholder screen. Real screens follow prototype/Student-*.dc.html once the build phase starts.
const sample = calculateBill({
  items: [
    { price: rupees(120), qty: 1 },
    { price: rupees(70), qty: 1 },
    { price: rupees(60), qty: 1 },
  ],
  packaging: rupees(15),
});

export function App() {
  return (
    <main
      style={{
        minHeight: '100vh',
        background: colors.deepGreen,
        color: '#fff',
        fontFamily: fonts.body,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        padding: 24,
        gap: 12,
      }}
    >
      <h1 style={{ fontFamily: fonts.title, fontSize: 40, margin: 0 }}>
        Momu <span style={{ color: colors.yellow }}>Foods</span>
      </h1>
      <p style={{ margin: 0 }}>Food from Achrol shops, delivered to your gate.</p>
      <p style={{ margin: 0, opacity: 0.8 }}>
        Sample bill from @momu/shared: {formatINR(sample.total)}
      </p>
    </main>
  );
}
