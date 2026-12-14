import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { RiderState } from '@momu/shared';
import { colors, radius } from '@momu/tokens';
import { errorText } from '../api';
import { TEST_LOCATION, TEST_MODE } from '../config';
import { firstName, rupees } from '../format';
import { currentLocation } from '../location';
import { useRootNav } from '../navigation';
import { useMe, useSetState } from '../queries';
import { Banner, Body, Button, Card, font, Loading, Screen } from '../ui';

const INFO: Record<RiderState, { title: string; note: string; bg: string; fg: string; dot: string }> = {
  available: {
    title: 'Available · waiting for orders',
    note: 'Momu offers you orders near you and on your route.',
    bg: colors.green,
    fg: '#FFFFFF',
    dot: colors.yellow,
  },
  busy: {
    title: 'Busy',
    note: 'No new offers. Any Momu order you carry continues.',
    bg: colors.amberTint,
    fg: colors.amberInk,
    dot: '#B45309',
  },
  offline: { title: 'Offline', note: 'No offers, and your location is not shared.', bg: colors.line, fg: colors.ink, dot: '#6B746E' },
};

const CHOICES: [RiderState, string][] = [
  ['available', 'Available'],
  ['busy', 'Busy'],
  ['offline', 'Offline'],
];

/** Screen 2 (prototype Rider-Home): the big Available / Busy / Offline switch and today's numbers. */
export function HomeScreen() {
  const navigation = useRootNav();
  const me = useMe();
  const setState = useSetState();
  const [error, setError] = useState<string | null>(null);
  const [noGps, setNoGps] = useState(false);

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
  const onDark = r.state === 'available';

  async function pick(state: RiderState, useTestLocation = false) {
    setError(null);
    setNoGps(false);
    let location;
    if (state === 'available') {
      if (useTestLocation) {
        location = TEST_LOCATION;
      } else {
        const fix = await currentLocation();
        if ('error' in fix) {
          setError(fix.error);
          setNoGps(true);
          return;
        }
        location = { lat: fix.fix.lat, lng: fix.fix.lng };
      }
    }
    setState.mutate({ state, location }, { onError: (e) => setError(errorText(e)) });
  }

  const cashShare = r.cashLimitPaise ? Math.min(1, r.cashHeldPaise / r.cashLimitPaise) : 0;

  return (
    <Screen
      header={
        <View style={st.header}>
          <Pressable onPress={() => navigation.navigate('Tabs', { screen: 'Profile' })} style={st.avatar} accessibilityLabel="Profile">
            <Text style={st.avatarText}>{firstName(r.name).charAt(0)}</Text>
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={st.hello}>Namaste, {firstName(r.name)}</Text>
            <Text style={st.sub}>Momu Rider · {r.code}</Text>
          </View>
          <Pressable onPress={() => navigation.navigate('Help')} style={st.sos} accessibilityRole="button" accessibilityLabel="Help and SOS">
            <Text style={st.sosText}>SOS</Text>
          </Pressable>
        </View>
      }
    >
      {!r.canGoAvailable && (
        <Banner tone={r.paused ? 'red' : 'amber'}>
          {r.paused
            ? `Your account is paused${r.pauseReason ? `: ${r.pauseReason}` : ''}. Call Momu.`
            : 'Momu is checking your documents. You can look around, but you can’t go Available yet.'}
        </Banner>
      )}

      <View style={[st.stateCard, { backgroundColor: info.bg }]}>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {CHOICES.map(([k, label]) => {
            const on = r.state === k;
            const locked = k === 'available' && !r.canGoAvailable;
            return (
              <Pressable
                key={k}
                onPress={() => void pick(k)}
                disabled={on || locked || setState.isPending}
                accessibilityRole="button"
                accessibilityState={{ selected: on, disabled: locked }}
                style={[
                  st.choice,
                  {
                    borderColor: on ? (onDark ? colors.yellow : colors.ink) : onDark ? 'rgba(255,255,255,0.5)' : '#9AA59E',
                    backgroundColor: on ? (onDark ? colors.yellow : colors.ink) : 'transparent',
                    opacity: locked ? 0.45 : 1,
                  },
                ]}
              >
                <Text style={[st.choiceText, { color: on ? (onDark ? colors.ink : '#FFFFFF') : onDark ? '#FFFFFF' : colors.ink }]}>
                  {locked ? `🔒 ${label}` : label}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={[st.dot, { backgroundColor: info.dot }]} />
          <View style={{ flex: 1 }}>
            <Text style={[st.stateTitle, { color: info.fg }]}>{setState.isPending ? 'Changing…' : info.title}</Text>
            <Text style={[st.stateNote, { color: info.fg }]}>{info.note}</Text>
          </View>
        </View>
      </View>

      {error && <Banner tone="red">{error}</Banner>}
      {noGps && TEST_MODE && (
        <Button label="Test mode: use a test location (Amity Gate 2)" kind="secondary" onPress={() => void pick('available', true)} />
      )}

      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Card style={{ flex: 1, gap: 2 }}>
          <Body muted style={{ fontSize: 12 }}>
            Today’s earnings
          </Body>
          <Text style={st.big}>{rupees(r.today.earningsPaise)}</Text>
          <Body muted style={{ fontSize: 12 }}>
            {r.today.orders} Momu order{r.today.orders === 1 ? '' : 's'}
          </Body>
        </Card>
        <Card style={{ flex: 1, gap: 4 }}>
          <Body muted style={{ fontSize: 12 }}>
            Cash with you
          </Body>
          <Text style={st.big}>{rupees(r.cashHeldPaise)}</Text>
          <View style={st.bar}>
            <View style={[st.barFill, { width: `${cashShare * 100}%`, backgroundColor: cashShare >= 0.8 ? colors.red : colors.green }]} />
          </View>
          <Body muted style={{ fontSize: 12 }}>
            of {rupees(r.cashLimitPaise)} limit
          </Body>
        </Card>
      </View>

      <Body muted style={{ fontSize: 12, lineHeight: 17 }}>
        Your location is shared only while you are Available or on a Momu order. On a Zomato trip? Tap Busy.
      </Body>
      <Body muted style={{ fontSize: 12, lineHeight: 17 }}>
        Order offers, “Heading to” and deliveries come in the next phases (R2, R3).
      </Body>
    </Screen>
  );
}

const st = StyleSheet.create({
  header: {
    backgroundColor: colors.surface,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.greenTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontFamily: font.bold, fontSize: 18, color: colors.deepGreen },
  hello: { fontFamily: font.title, fontSize: 22, lineHeight: 26, color: colors.ink },
  sub: { fontFamily: font.regular, fontSize: 12, color: colors.muted },
  sos: {
    height: 40,
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: colors.red,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sosText: { fontFamily: font.bold, fontSize: 14, color: colors.red },
  stateCard: { borderRadius: radius.lg, padding: 14, gap: 12 },
  choice: { flex: 1, height: 52, borderRadius: radius.md, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  choiceText: { fontFamily: font.bold, fontSize: 15 },
  dot: { width: 12, height: 12, borderRadius: 6 },
  stateTitle: { fontFamily: font.bold, fontSize: 17 },
  stateNote: { fontFamily: font.regular, fontSize: 13, lineHeight: 18, opacity: 0.9 },
  big: { fontFamily: font.bold, fontSize: 22, color: colors.ink },
  bar: { height: 6, borderRadius: 3, backgroundColor: colors.line, overflow: 'hidden' },
  barFill: { height: 6, borderRadius: 3 },
});
