import { useCallback } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { colors } from '@momu/tokens';
import { errorText } from '../api';
import { cash, rupees } from '../format';
import { PastOrderRow } from '../PastOrderRow';
import { useEarnings } from '../queries';
import type { Earnings } from '../types';
import { Banner, Body, Card, font, Icon, IconBadge, Label, Loading, Screen, TopBar } from '../ui';

const DAY_MS = 24 * 60 * 60_000;

/** Monday to Sunday of this week, with each day's pay (days still to come are empty). */
function weekBars(week: Earnings['week'], today: string) {
  const monday = new Date(`${week.from}T00:00:00+05:30`).getTime();
  return Array.from({ length: 7 }, (_, i) => {
    const at = new Date(monday + i * DAY_MS);
    const date = at.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    const day = week.days.find((d) => d.date === date);
    return {
      date,
      name: at
        .toLocaleDateString('en-IN', { weekday: 'short', timeZone: 'Asia/Kolkata' })
        .slice(0, 2),
      payPaise: day?.payPaise ?? 0,
      orders: day?.orders ?? 0,
      today: date === today,
      later: date > today,
    };
  });
}

/** Screen 13 (doc 03 R-EARN-01, R-CASH-01): today's pay, this week, and the cash the rider holds. */
export function MoneyScreen() {
  const e = useEarnings();
  const { refetch } = e;
  // Fresh each time the tab opens: a delivery may have just finished.
  useFocusEffect(
    useCallback(() => {
      void refetch();
    }, [refetch]),
  );

  if (!e.data) return e.error ? <Banner tone="red">{errorText(e.error)}</Banner> : <Loading />;
  const m = e.data;
  const bars = weekBars(m.week, m.today.date);
  const top = Math.max(...bars.map((b) => b.payPaise), 1);
  const share = m.cashLimitPaise ? m.cashHeldPaise / m.cashLimitPaise : 0;
  const cashTone = share >= 1 ? 'full' : share >= 0.8 ? 'near' : 'ok';

  return (
    <Screen header={<TopBar title="Money" sub="Your Momu pay and cash" />}>
      <View style={st.hero}>
        <Text style={st.heroLabel}>Today’s pay · आज की कमाई</Text>
        <Text style={st.heroBig}>{rupees(m.today.payPaise)}</Text>
        <Text style={st.heroSub}>
          {m.today.orders} Momu order{m.today.orders === 1 ? '' : 's'}
        </Text>
      </View>

      <Card style={{ gap: 12 }}>
        <View style={st.row}>
          <IconBadge name="calendar-week" size={32} />
          <Label style={{ flex: 1 }}>This week</Label>
          <Text style={st.weekTotal}>{rupees(m.week.payPaise)}</Text>
        </View>
        <View
          style={st.chart}
          accessibilityLabel={`This week ${rupees(m.week.payPaise)} from ${m.week.orders} orders`}
        >
          {bars.map((b) => (
            <View
              key={b.date}
              style={st.col}
              accessibilityLabel={`${b.name} ${rupees(b.payPaise)}`}
            >
              <Text style={st.colPay}>{b.payPaise > 0 ? rupees(b.payPaise) : ''}</Text>
              <View style={st.track}>
                <View
                  style={[
                    st.fill,
                    {
                      height: `${(b.payPaise / top) * 100}%`,
                      backgroundColor: b.today ? colors.accent : colors.brand,
                    },
                  ]}
                />
              </View>
              <Text
                style={[st.colDay, b.today && st.colToday, b.later && { color: colors.border }]}
              >
                {b.name}
              </Text>
            </View>
          ))}
        </View>
        <Body muted style={{ fontSize: 12 }}>
          {m.week.orders} order{m.week.orders === 1 ? '' : 's'} since Monday
        </Body>
      </Card>

      <Card style={{ gap: 8 }}>
        <View style={st.row}>
          <IconBadge
            name="wallet-outline"
            size={32}
            bg={cashTone === 'ok' ? colors.amberTint : colors.redTint}
            color={cashTone === 'ok' ? colors.amberInk : colors.redInk}
          />
          <Label style={{ flex: 1 }}>Cash with you</Label>
          <Text style={st.weekTotal}>{cash(m.cashHeldPaise)}</Text>
        </View>
        <View style={st.bar}>
          <View
            style={[
              st.barFill,
              {
                width: `${Math.min(1, share) * 100}%`,
                backgroundColor: cashTone === 'ok' ? colors.brand : colors.red,
              },
            ]}
          />
        </View>
        <Body muted style={{ fontSize: 12 }}>
          Cash from cash-on-delivery orders. Limit {rupees(m.cashLimitPaise)}.
        </Body>
        {cashTone === 'full' && (
          <Banner tone="red">
            You have reached the cash limit. You get only orders paid online until you pay Momu the
            cash.
          </Banner>
        )}
        {cashTone === 'near' && (
          <Banner>
            Close to the cash limit. At {rupees(m.cashLimitPaise)} you get only orders paid online.
          </Banner>
        )}
      </Card>

      <View style={[st.row, { alignItems: 'flex-start', paddingHorizontal: 4 }]}>
        <Icon name="information-outline" size={18} color={colors.muted} />
        <Body muted style={{ fontSize: 12, lineHeight: 17, flex: 1 }}>
          Every night Momu will settle: your pay minus the cash you hold. You will see “Momu pays
          you” or “Pay Momu” here. This comes in the next update.
        </Body>
      </View>

      <Label style={{ paddingHorizontal: 4 }}>Today’s orders</Label>
      {m.today.list.length === 0 ? (
        <Body muted style={{ paddingHorizontal: 4 }}>
          No orders yet today. Go Available on Home to get offers.
        </Body>
      ) : (
        <Card style={{ gap: 0, paddingVertical: 2 }}>
          {m.today.list.map((o, i) => (
            <PastOrderRow key={o.id} o={o} last={i === m.today.list.length - 1} />
          ))}
        </Card>
      )}
    </Screen>
  );
}

const st = StyleSheet.create({
  hero: { backgroundColor: colors.brandDeep, borderRadius: 20, padding: 20, gap: 2 },
  heroLabel: { fontFamily: font.semibold, fontSize: 13, color: '#D6CEFF' },
  heroBig: { fontFamily: font.title, fontSize: 44, lineHeight: 52, color: colors.accent },
  heroSub: { fontFamily: font.regular, fontSize: 13, color: '#E9E4FF' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  weekTotal: { fontFamily: font.bold, fontSize: 18, color: colors.ink },
  chart: { flexDirection: 'row', alignItems: 'flex-end', gap: 6, height: 130 },
  col: { flex: 1, alignItems: 'center', gap: 4, height: '100%' },
  colPay: { fontFamily: font.semibold, fontSize: 10, color: colors.muted, height: 14 },
  track: {
    flex: 1,
    width: '70%',
    maxWidth: 28,
    justifyContent: 'flex-end',
    backgroundColor: colors.background,
    borderRadius: 6,
    overflow: 'hidden',
  },
  fill: { width: '100%', borderRadius: 6 },
  colDay: { fontFamily: font.semibold, fontSize: 12, color: colors.muted },
  colToday: { color: colors.brandDeep, fontFamily: font.bold },
  bar: { height: 8, borderRadius: 4, backgroundColor: colors.line, overflow: 'hidden' },
  barFill: { height: 8, borderRadius: 4 },
});
