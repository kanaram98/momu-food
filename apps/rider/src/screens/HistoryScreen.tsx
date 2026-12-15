import { useCallback } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { colors } from '@momu/tokens';
import { errorText } from '../api';
import { dayLabel, indiaDay, rupees } from '../format';
import { PastOrderRow } from '../PastOrderRow';
import { useHistory } from '../queries';
import type { PastOrder } from '../types';
import { Banner, Body, Button, Card, font, IconBadge, Loading, Screen, TopBar } from '../ui';

/** Orders grouped by India day, newest day first. */
function byDay(orders: PastOrder[]) {
  const days: { day: string; orders: PastOrder[] }[] = [];
  for (const o of orders) {
    const day = indiaDay(o.closedAt);
    const last = days[days.length - 1];
    if (last?.day === day) last.orders.push(o);
    else days.push({ day, orders: [o] });
  }
  return days;
}

/** Screen 14 (doc 03 R-HIS-01): past deliveries with date, shop, pay and result. */
export function HistoryScreen() {
  const h = useHistory();
  const { refetch } = h;
  // Fresh each time the tab opens: a delivery may have just finished.
  useFocusEffect(
    useCallback(() => {
      void refetch();
    }, [refetch]),
  );

  if (!h.data) return h.error ? <Banner tone="red">{errorText(h.error)}</Banner> : <Loading />;
  const orders = h.data.pages.flatMap((p) => p.orders);

  return (
    <Screen header={<TopBar title="History" sub="Your past Momu orders" />}>
      {orders.length === 0 ? (
        <Card style={{ alignItems: 'center', paddingVertical: 28, gap: 10 }}>
          <IconBadge name="clipboard-text-clock-outline" size={64} />
          <Body style={{ textAlign: 'center' }}>
            No orders yet. Your deliveries show here with their pay.
          </Body>
        </Card>
      ) : (
        byDay(orders).map((d) => {
          const total = d.orders.reduce((t, o) => t + o.payPaise, 0);
          return (
            <View key={d.day} style={{ gap: 8 }}>
              <View style={st.dayHead}>
                <Text style={st.day}>{dayLabel(d.orders[0]!.closedAt)}</Text>
                <Text
                  style={st.dayTotal}
                >{`${d.orders.length} ${d.orders.length === 1 ? 'order' : 'orders'} · ${rupees(total)}`}</Text>
              </View>
              <Card style={{ gap: 0, paddingVertical: 2 }}>
                {d.orders.map((o, i) => (
                  <PastOrderRow key={o.id} o={o} last={i === d.orders.length - 1} />
                ))}
              </Card>
            </View>
          );
        })
      )}
      {h.hasNextPage && (
        <Button
          label="Show older orders"
          icon="chevron-down"
          kind="secondary"
          busy={h.isFetchingNextPage}
          onPress={() => void h.fetchNextPage()}
        />
      )}
      {h.error && <Banner tone="red">{errorText(h.error)}</Banner>}
    </Screen>
  );
}

const st = StyleSheet.create({
  dayHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  day: { fontFamily: font.bold, fontSize: 15, color: colors.ink },
  dayTotal: { fontFamily: font.semibold, fontSize: 13, color: colors.muted },
});
