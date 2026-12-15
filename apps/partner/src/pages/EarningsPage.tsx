import { Icon } from '../components/icons';

/** Shop-Earnings: waits for the money rules (commission and payouts are still [Proposal]). */
export function EarningsPage() {
  return (
    <section>
      <h2>Earnings</h2>
      <div className="card empty">
        <span className="empty-icon">
          <Icon name="rupee" size={30} />
        </span>
        <strong>Coming soon</strong>
        <span>Commission and payout rules are still being decided.</span>
      </div>
    </section>
  );
}
