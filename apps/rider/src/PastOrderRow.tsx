import { StyleSheet, Text, View } from 'react-native';
import { colors } from '@momu/tokens';
import { cash, clock, rupees } from './format';
import type { PastOrder } from './types';
import { font, Icon, type IconName } from './ui';

const STATUS: Record<
  PastOrder['status'],
  { label: string; icon: IconName; fg: string; bg: string }
> = {
  delivered: {
    label: 'Delivered',
    icon: 'check-circle',
    fg: colors.success,
    bg: colors.successTint,
  },
  // Student not reachable: the trip is still paid [Proposal].
  undelivered: {
    label: 'Not delivered · paid',
    icon: 'account-question',
    fg: colors.amberInk,
    bg: colors.amberTint,
  },
  cancelled: {
    label: 'Cancelled by Momu',
    icon: 'close-circle',
    fg: colors.redInk,
    bg: colors.redTint,
  },
};

/** One finished order: shop, where it went, when, pay and its result (History and Money tabs). */
export function PastOrderRow({ o, last }: { o: PastOrder; last?: boolean }) {
  const s = STATUS[o.status];
  return (
    <View
      style={[st.row, last && { borderBottomWidth: 0 }]}
      accessibilityLabel={`${o.shopName}, ${s.label}, ${rupees(o.payPaise)}`}
    >
      <View style={[st.icon, { backgroundColor: s.bg }]}>
        <Icon name={s.icon} size={20} color={s.fg} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={st.shop} numberOfLines={1}>
          {o.shopName}
        </Text>
        <Text style={st.sub} numberOfLines={1}>
          {[o.dropArea ? `to ${o.dropArea}` : null, clock(o.closedAt)].filter(Boolean).join(' · ')}
        </Text>
        <View style={st.tags}>
          <Text style={[st.tag, { color: s.fg, backgroundColor: s.bg }]}>{s.label}</Text>
          {o.cashCollectedPaise > 0 && (
            <Text style={[st.tag, st.cashTag]}>{`Cash ${cash(o.cashCollectedPaise)}`}</Text>
          )}
          <Text style={st.orderNo}>{o.orderNo}</Text>
        </View>
      </View>
      <Text style={[st.pay, o.payPaise === 0 && { color: colors.muted }]}>
        {rupees(o.payPaise)}
      </Text>
    </View>
  );
}

const st = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  icon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  shop: { fontFamily: font.semibold, fontSize: 15, color: colors.ink },
  sub: { fontFamily: font.regular, fontSize: 12, color: colors.muted },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  tag: {
    fontFamily: font.semibold,
    fontSize: 11,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    overflow: 'hidden',
  },
  cashTag: { color: colors.brandDeep, backgroundColor: colors.brandTint },
  orderNo: { fontFamily: font.regular, fontSize: 11, color: colors.muted, alignSelf: 'center' },
  pay: { fontFamily: font.bold, fontSize: 17, color: colors.ink },
});
