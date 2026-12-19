import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { formatDistance, RIDER_RULES, type LatLng, type RiderState } from '@momu/shared';
import { colors, radius } from '@momu/tokens';
import { errorText } from '../api';
import { TEST_MODE } from '../config';
import { cash, clock, firstName, rupees } from '../format';
import { currentLocation, setTestLocation, testLocationOn } from '../location';
import { MapView } from '../map/MapView';
import type { MapMark } from '../map/draw';
import { useHere } from '../map/useHere';
import { useRootNav } from '../navigation';
import { useAreas, useLiveWork, useMe, useSetState } from '../queries';
import type { ActiveOrder } from '../types';
import { Banner, Body, Button, Card, font, Icon, IconBadge, Label, Loading, Pill, Screen, shadow, shadowStrong, SosButton, type IconName } from '../ui';
import { UpdateCard } from '../UpdateCard';

const INFO: Record<RiderState, { chip: string; title: string; note: string; color: string; text: string; icon: IconName }> = {
  available: {
    chip: 'Available',
    title: 'Looking for orders near you',
    note: 'Keep the app open. A new order rings with the Momu sound.',
    color: colors.brand,
    text: '#FFFFFF',
    icon: 'motorbike',
  },
  busy: {
    chip: 'Busy',
    title: 'Busy: no new offers',
    note: 'Any Momu order you carry continues. Tap Available when you are free.',
    color: colors.accent,
    text: colors.ink,
    icon: 'pause-circle-outline',
  },
  offline: {
    chip: 'Offline',
    title: 'You are offline',
    note: 'No offers, and your location is not shared. Go Available to start.',
    color: colors.ink,
    text: '#FFFFFF',
    icon: 'power',
  },
};
const CHOICES: RiderState[] = ['available', 'busy', 'offline'];

const point = (p: { lat: number | null; lng: number | null }): LatLng | null => (p.lat != null && p.lng != null ? { lat: p.lat, lng: p.lng } : null);

/** Screen 2 (prototype Rider-Home): map, the Available / Busy / Offline switch and today's numbers. */
export function HomeScreen() {
  const navigation = useRootNav();
  const me = useMe();
  const work = useLiveWork();
  const areas = useAreas();
  const setState = useSetState();
  const { height } = useWindowDimensions();
  const [error, setError] = useState<string | null>(null);
  const [pretend, setPretend] = useState(testLocationOn());
  const [seen, setSeen] = useState<string[]>([]); // cancelled-order notices the rider closed

  const state = me.data?.state;
  const order = work.data?.orders[0];
  const target = order ? point(order.status === 'picked_up' ? order.drop : order.shop) : null;

  // The rider's dot: looked up quietly (no permission pop-up), again every 45 s.
  const [here, setHere] = useHere(target, RIDER_RULES.locationEverySecAvailable, `${state}-${pretend}`);

  if (!me.data) {
    return me.error ? (
      <Screen>
        <Banner tone="red">{errorText(me.error)}</Banner>
        <Button label="Try again" onPress={() => void me.refetch()} />
      </Screen>
    ) : (
      <Loading />
    );
  }
  const r = me.data;
  const info = INFO[r.state];

  async function pick(next: RiderState) {
    setError(null);
    let location;
    if (next === 'available') {
      const fix = await currentLocation();
      if ('error' in fix) return setError(fix.error);
      location = { lat: fix.fix.lat, lng: fix.fix.lng };
      setHere(location);
    }
    setState.mutate({ state: next, location }, { onError: (e) => setError(errorText(e)) });
  }

  const marks: MapMark[] = [];
  if (here) marks.push({ ...here, kind: 'me' });
  if (order) {
    const shop = point(order.shop);
    const drop = point(order.drop);
    if (shop && order.status !== 'picked_up') marks.push({ ...shop, kind: 'shop' });
    if (drop) marks.push({ ...drop, kind: 'drop' });
  }
  const headingArea = r.heading && !order ? areas.data?.find((a) => a.id === r.heading?.areaId) : undefined;
  const mapHeight = Math.round(Math.max(240, Math.min(380, height * 0.4)));
  const cashShare = r.cashLimitPaise ? Math.min(1, r.cashHeldPaise / r.cashLimitPaise) : 0;
  const chip = order ? { ...INFO.available, chip: 'On a Momu order' } : info;

  return (
    <View style={st.root}>
      <MapView
        marks={marks}
        line={!!order}
        area={headingArea ? { lat: headingArea.lat, lng: headingArea.lng, radiusM: headingArea.radiusM } : null}
        padTop={48}
        padBottom={24}
        style={{ height: mapHeight }}
      />

      {/* Floating bar over the map. */}
      <SafeAreaView edges={['top']} style={st.overlay} pointerEvents="box-none">
        <View style={st.overlayRow} pointerEvents="box-none">
          <Pressable
            onPress={() => navigation.navigate('Tabs', { screen: 'Profile' })}
            style={[st.avatar, shadowStrong]}
            accessibilityRole="button"
            accessibilityLabel="Profile"
          >
            <Text style={st.avatarText}>{firstName(r.name).charAt(0)}</Text>
          </Pressable>
          <View style={[st.chip, shadowStrong, { backgroundColor: chip.color }]}>
            <View style={[st.chipDot, { backgroundColor: r.state === 'available' || order ? colors.accent : chip.text }]} />
            <Text style={[st.chipText, { color: chip.text }]}>{setState.isPending ? 'Changing…' : chip.chip}</Text>
          </View>
          <SosButton onPress={() => navigation.navigate('Help')} raised />
        </View>
      </SafeAreaView>

      <ScrollView style={[st.sheet, { marginTop: -24 }]} contentContainerStyle={st.sheetBody} keyboardShouldPersistTaps="handled">
        <View style={st.handle} />
        <View>
          <Text style={st.hello}>Namaste, {firstName(r.name)}</Text>
          <Text style={st.sub}>{`Momu Rider · ${r.code}`}</Text>
        </View>

        <UpdateCard app={r.app} />

        {!r.canGoAvailable && !r.app?.updateRequired && (
          <Banner tone={r.paused ? 'red' : 'amber'} icon={r.paused ? 'account-cancel-outline' : 'file-document-outline'}>
            {r.paused
              ? `Your account is paused${r.pauseReason ? `: ${r.pauseReason}` : ''}. Call Momu.`
              : 'Momu is checking your documents. You can look around, but you can’t go Available yet.'}
          </Banner>
        )}

        {/* The big switch. */}
        <View style={st.segment} accessibilityRole="radiogroup">
          {CHOICES.map((k) => {
            const on = r.state === k;
            const locked = k === 'available' && !r.canGoAvailable;
            const c = INFO[k];
            return (
              <Pressable
                key={k}
                onPress={() => void pick(k)}
                disabled={on || locked || setState.isPending}
                accessibilityRole="radio"
                accessibilityLabel={c.chip}
                accessibilityState={{ checked: on, disabled: locked }}
                style={[st.segItem, on && [{ backgroundColor: c.color }, shadow], locked && { opacity: 0.45 }]}
              >
                <Icon name={locked ? 'lock-outline' : c.icon} size={20} color={on ? c.text : colors.muted} />
                <Text style={[st.segText, { color: on ? c.text : colors.muted }]}>{c.chip}</Text>
              </Pressable>
            );
          })}
        </View>
        <View style={st.stateLine}>
          <Text style={st.stateTitle}>{order ? 'On a Momu order' : info.title}</Text>
          <Text style={st.stateNote}>{order ? 'No new offers until you deliver it.' : info.note}</Text>
        </View>

        {error && <Banner tone="red">{error}</Banner>}

        {work.data?.cancelled
          .filter((c) => !seen.includes(c.id))
          .map((c) => (
            <Card key={c.id} style={{ backgroundColor: colors.redTint }}>
              <View style={st.row}>
                <Icon name="close-octagon" size={22} color={colors.redInk} />
                <Text style={[st.place, { color: colors.redInk, flex: 1 }]}>{`Order #${c.orderNo} was cancelled`}</Text>
              </View>
              <Body style={{ color: colors.redInk }}>{`Don’t go to ${c.shopName}.${c.reason ? ` Reason: ${c.reason}.` : ''}`}</Body>
              <Button label="OK" kind="secondary" small onPress={() => setSeen([...seen, c.id])} />
            </Card>
          ))}

        {order && <OrderCard order={order} onOpen={() => navigation.navigate('Order', { id: order.id })} />}

        {r.state === 'available' && !order && (
          <Pressable onPress={() => navigation.navigate('Heading')} style={[st.heading, shadow]} accessibilityRole="button" accessibilityLabel="Heading to">
            <IconBadge name="navigation-variant-outline" />
            <View style={{ flex: 1 }}>
              <Text style={st.headingLabel}>Heading to · किधर?</Text>
              <Text style={st.headingValue}>{r.heading ? `${r.heading.name} · until ${clock(r.heading.until)}` : 'Not set: offers from all sides'}</Text>
            </View>
            <Text style={st.headingAction}>{r.heading ? 'Change' : 'Set'}</Text>
            <Icon name="chevron-right" size={22} color={colors.brand} />
          </Pressable>
        )}

        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Card style={{ flex: 1, gap: 6 }}>
            <View style={st.row}>
              <IconBadge name="cash-multiple" size={32} />
              <Label>Today</Label>
            </View>
            <Text style={st.big}>{rupees(r.today.earningsPaise)}</Text>
            <Body muted style={{ fontSize: 12 }}>
              {r.today.orders} Momu order{r.today.orders === 1 ? '' : 's'}
            </Body>
          </Card>
          <Card style={{ flex: 1, gap: 6 }}>
            <View style={st.row}>
              <IconBadge name="wallet-outline" size={32} bg={cashShare >= 0.8 ? colors.redTint : colors.amberTint} color={cashShare >= 0.8 ? colors.redInk : colors.amberInk} />
              <Label>Cash with you</Label>
            </View>
            <Text style={st.big}>{rupees(r.cashHeldPaise)}</Text>
            <View style={st.bar}>
              <View style={[st.barFill, { width: `${cashShare * 100}%`, backgroundColor: cashShare >= 0.8 ? colors.red : colors.brand }]} />
            </View>
            <Body muted style={{ fontSize: 12 }}>
              of {rupees(r.cashLimitPaise)} limit
            </Body>
          </Card>
        </View>

        <View style={[st.row, { alignItems: 'flex-start', paddingHorizontal: 4 }]}>
          <Icon name="shield-check-outline" size={18} color={colors.muted} />
          <Body muted style={{ fontSize: 12, lineHeight: 17, flex: 1 }}>
            Your location is shared only while you are Available or on a Momu order. On a Zomato trip? Tap Busy.
          </Body>
        </View>

        {TEST_MODE && (
          <View style={st.testCard}>
            <Icon name="flask-outline" size={20} color={colors.amberInk} />
            <View style={{ flex: 1 }}>
              <Text style={st.testTitle}>Test: pretend to be in Achrol</Text>
              <Body style={{ fontSize: 12, lineHeight: 16, color: colors.amberInk }}>
                {pretend
                  ? 'Your location is Amity Gate 2, or the shop or drop point during an order.'
                  : 'Your real location is used. Offers come only within 3 km of a shop.'}
              </Body>
            </View>
            <Switch
              value={pretend}
              onValueChange={(on) => {
                setPretend(on);
                void setTestLocation(on);
              }}
              trackColor={{ true: colors.brand, false: colors.border }}
              thumbColor="#FFFFFF"
              accessibilityLabel="Pretend to be in Achrol"
            />
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const STEP_TITLE: Record<ActiveOrder['step'], { title: string; icon: IconName }> = {
  to_shop: { title: 'Go to the shop', icon: 'storefront-outline' },
  at_shop: { title: 'Pick up the food', icon: 'shopping-outline' },
  to_student: { title: 'Go to the student', icon: 'map-marker-radius-outline' },
  at_student: { title: 'Hand over the food', icon: 'hand-heart-outline' },
};

/** The order the rider carries; "Continue" opens the step-by-step screen. */
function OrderCard({ order, onOpen }: { order: ActiveOrder; onOpen: () => void }) {
  const ready = order.status === 'ready' || order.readyInMin === 0;
  const picked = order.status === 'picked_up';
  const step = STEP_TITLE[order.step];
  return (
    <Pressable onPress={onOpen} style={[st.orderCard, shadowStrong]} accessibilityRole="button" accessibilityLabel={`${step.title}. Open order`}>
      <View style={st.row}>
        <IconBadge name={step.icon} bg="rgba(255,255,255,0.16)" color="#FFFFFF" />
        <View style={{ flex: 1 }}>
          <Text style={st.orderTitle}>{step.title}</Text>
          <Text style={st.orderSub}>{`#${order.orderNo} · ${order.itemCount} item${order.itemCount === 1 ? '' : 's'}`}</Text>
        </View>
        <Pill label={rupees(order.payPaise)} tone="dark" />
      </View>
      <View style={st.orderPlace}>
        <Icon name={picked ? 'map-marker' : 'storefront'} size={18} color={colors.accent} />
        <View style={{ flex: 1 }}>
          <Text style={st.orderPlaceName}>{picked ? (order.drop.area ?? order.drop.line) : order.shop.name}</Text>
          <Text style={st.orderPlaceLine} numberOfLines={1}>
            {picked ? order.drop.line : order.shop.addressText}
          </Text>
        </View>
      </View>
      <Text style={st.orderNote}>
        {picked
          ? order.cashToCollectPaise
            ? `Collect ${cash(order.cashToCollectPaise)} cash at the drop.`
            : 'Paid online: no cash to collect.'
          : `${ready ? 'Food is ready.' : order.readyInMin != null ? `Food ready in about ${order.readyInMin} min.` : 'The shop is preparing the food.'}${order.drop.tripMeters != null ? ` Then ${formatDistance(order.drop.tripMeters)} to ${order.drop.area ?? 'the student'}.` : ''}`}
      </Text>
      <View style={st.orderGo}>
        <Text style={st.orderGoText}>Continue order</Text>
        <Icon name="arrow-right" size={20} color={colors.ink} />
      </View>
    </Pressable>
  );
}

const st = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  overlay: { position: 'absolute', left: 0, right: 0, top: 0 },
  overlayRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingTop: 8, gap: 10 },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontFamily: font.bold, fontSize: 18, color: colors.brandDeep },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: radius.pill, paddingHorizontal: 16, height: 40 },
  chipDot: { width: 10, height: 10, borderRadius: 5 },
  chipText: { fontFamily: font.bold, fontSize: 15 },
  sheet: { flex: 1, backgroundColor: colors.background, borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  sheetBody: { padding: 16, paddingTop: 8, gap: 12 },
  handle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border, marginBottom: 4 },
  hello: { fontFamily: font.title, fontSize: 24, lineHeight: 30, color: colors.ink },
  sub: { fontFamily: font.regular, fontSize: 13, color: colors.muted, marginTop: -2 },
  segment: { flexDirection: 'row', backgroundColor: '#ECEAF5', borderRadius: 18, padding: 4, gap: 4 },
  segItem: { flex: 1, height: 56, borderRadius: 14, alignItems: 'center', justifyContent: 'center', gap: 2 },
  segText: { fontFamily: font.bold, fontSize: 13 },
  stateLine: { paddingHorizontal: 4, gap: 2 },
  stateTitle: { fontFamily: font.bold, fontSize: 16, color: colors.ink },
  stateNote: { fontFamily: font.regular, fontSize: 13, lineHeight: 18, color: colors.muted },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  big: { fontFamily: font.title, fontSize: 28, lineHeight: 32, color: colors.ink },
  testCard: { backgroundColor: colors.amberTint, borderRadius: 16, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  testTitle: { fontFamily: font.bold, fontSize: 14, color: colors.amberInk },
  heading: { backgroundColor: colors.surface, borderRadius: 18, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  headingLabel: { fontFamily: font.regular, fontSize: 12, color: colors.muted },
  headingValue: { fontFamily: font.semibold, fontSize: 15, color: colors.ink },
  headingAction: { fontFamily: font.bold, fontSize: 14, color: colors.brand },
  place: { fontFamily: font.semibold, fontSize: 16, color: colors.ink },
  orderCard: { backgroundColor: colors.brandDeep, borderRadius: 20, padding: 16, gap: 12 },
  orderTitle: { fontFamily: font.title, fontSize: 20, lineHeight: 24, color: '#FFFFFF' },
  orderSub: { fontFamily: font.regular, fontSize: 12, color: '#D6CEFF' },
  orderPlace: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 14, padding: 12 },
  orderPlaceName: { fontFamily: font.semibold, fontSize: 15, color: '#FFFFFF' },
  orderPlaceLine: { fontFamily: font.regular, fontSize: 13, color: '#D6CEFF' },
  orderNote: { fontFamily: font.regular, fontSize: 13, lineHeight: 18, color: '#E9E4FF' },
  orderGo: { height: 48, borderRadius: 14, backgroundColor: colors.accent, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  orderGoText: { fontFamily: font.bold, fontSize: 16, color: colors.ink },
  bar: { height: 6, borderRadius: 3, backgroundColor: colors.line, overflow: 'hidden' },
  barFill: { height: 6, borderRadius: 3 },
});
