import { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { formatDistance } from '@momu/shared';
import { colors, radius } from '@momu/tokens';
import { errorText } from '../api';
import { rupees } from '../format';
import { useAcceptOffer, useSkipOffer } from '../queries';
import { useOfferAlert } from '../sound';
import type { Offer } from '../types';
import { MapView } from '../map/MapView';
import type { MapMark } from '../map/draw';
import { font, Icon, shadowStrong } from '../ui';

type Ended = { title: string; note: string };

/**
 * Screen 4 (prototype Rider-Offer): a new order pops up over any screen with its own sound,
 * vibration and a 30-second countdown. Accept or Skip; skipping has no penalty.
 */
export function OfferSheet({ offer, onAccepted }: { offer: Offer | null; onAccepted: (orderId?: string) => void }) {
  const accept = useAcceptOffer();
  const skip = useSkipOffer();
  const [shown, setShown] = useState<Offer | null>(null);
  const [deadline, setDeadline] = useState(0);
  const [left, setLeft] = useState(0);
  const [ended, setEnded] = useState<Ended | null>(null);

  // A new offer arrives, or the open one disappears (timed out, cancelled, taken).
  useEffect(() => {
    if (offer && offer.id !== shown?.id) {
      setShown(offer);
      setEnded(null);
      setDeadline(Date.now() + offer.secondsLeft * 1000);
      setLeft(offer.secondsLeft);
    } else if (!offer && shown && !ended && !accept.isPending) {
      setEnded(
        left <= 1
          ? { title: 'Offer missed', note: 'No problem: there is no penalty. The order goes to the next nearby rider.' }
          : { title: 'This order is no longer available', note: 'It was cancelled or taken. You stay Available.' },
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [offer?.id]);

  // The countdown.
  useEffect(() => {
    if (!shown || ended) return;
    const t = setInterval(() => {
      const s = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setLeft(s);
      if (s === 0) setEnded({ title: 'Offer missed', note: 'No problem: there is no penalty. The order goes to the next nearby rider.' });
    }, 250);
    return () => clearInterval(t);
  }, [shown, ended, deadline]);

  useOfferAlert(!!shown && !ended);

  if (!shown) return null;
  const o = shown;
  const close = () => {
    setShown(null);
    setEnded(null);
  };

  const breakdown = [
    rupees(o.pay.basePaise),
    o.pay.extraKm ? `${rupees(o.pay.extraKmPaise)} for ${o.pay.extraKm} extra km` : null,
    o.pay.bonusPaise ? `${rupees(o.pay.bonusPaise)} bonus` : null,
  ]
    .filter(Boolean)
    .join(' + ');
  const urgent = left <= 10;

  const marks: MapMark[] = [];
  if (o.shop.lat != null && o.shop.lng != null) marks.push({ lat: o.shop.lat, lng: o.shop.lng, kind: 'shop' });
  if (o.drop.lat != null && o.drop.lng != null) marks.push({ lat: o.drop.lat, lng: o.drop.lng, kind: 'drop' });

  return (
    <Modal visible animationType="slide" onRequestClose={() => undefined} statusBarTranslucent>
      <SafeAreaView style={st.screen}>
        <View style={st.head}>
          <View style={st.bell}>
            <Icon name="bell-ring" size={22} color={colors.ink} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={st.headTitle}>New Momu order</Text>
            <Text style={st.hindi}>नया ऑर्डर</Text>
          </View>
          {!ended && (
            <View style={[st.timer, { borderColor: urgent ? '#FF8A65' : colors.accent }]} accessibilityLabel={`${left} seconds left to accept`}>
              <Text style={st.timerText}>{left}</Text>
              <Text style={st.timerUnit}>sec</Text>
            </View>
          )}
        </View>
        {!ended && (
          <View style={st.track}>
            <View style={[st.trackFill, { width: `${(left / 30) * 100}%`, backgroundColor: urgent ? '#FF8A65' : colors.accent }]} />
          </View>
        )}

        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ gap: 12, paddingBottom: 8 }}>
          <View style={[st.card, { padding: 0, overflow: 'hidden', gap: 0 }]}>
            {marks.length > 0 && <MapView marks={marks} line interactive={false} style={{ height: 150 }} />}
            <View style={{ padding: 16, gap: 14 }}>
              <View style={st.earnRow}>
                <View>
                  <Text style={st.muted}>You earn · आपकी कमाई</Text>
                  <Text style={st.earn}>{rupees(o.pay.totalPaise)}</Text>
                </View>
                <View style={{ alignItems: 'flex-end', flexShrink: 1, gap: 2 }}>
                  {o.drop.tripMeters != null && (
                    <View style={st.metric}>
                      <Icon name="map-marker-distance" size={16} color={colors.brandDeep} />
                      <Text style={st.metricText}>{formatDistance(o.drop.tripMeters)} trip</Text>
                    </View>
                  )}
                  <Text style={[st.muted, { textAlign: 'right' }]}>{breakdown}</Text>
                </View>
              </View>

              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {o.routeMatch && (
                  <View style={[st.badge, { backgroundColor: '#FFF3D6' }]}>
                    <Icon name="navigation-variant" size={14} color={colors.amberInk} />
                    <Text style={[st.badgeText, { color: colors.amberInk }]}>On your route{o.routeArea ? ` to ${o.routeArea}` : ''}</Text>
                  </View>
                )}
                {o.cashToCollectPaise > 0 ? (
                  <View style={[st.badge, { backgroundColor: colors.redTint }]}>
                    <Icon name="cash" size={14} color={colors.redInk} />
                    <Text style={[st.badgeText, { color: colors.redInk }]}>Collect {rupees(o.cashToCollectPaise)} cash</Text>
                  </View>
                ) : (
                  <View style={[st.badge, { backgroundColor: colors.brandTint }]}>
                    <Icon name="check-circle-outline" size={14} color={colors.brandDeep} />
                    <Text style={[st.badgeText, { color: colors.brandDeep }]}>Paid online · no cash</Text>
                  </View>
                )}
              </View>

              <View style={{ flexDirection: 'row', gap: 12 }}>
                <View style={{ alignItems: 'center', paddingTop: 2 }}>
                  <View style={[st.stopIcon, { backgroundColor: colors.brand }]}>
                    <Icon name="storefront" size={14} color="#FFFFFF" />
                  </View>
                  <View style={st.line} />
                  <View style={[st.stopIcon, { backgroundColor: colors.ink }]}>
                    <Icon name="map-marker" size={14} color="#FFFFFF" />
                  </View>
                </View>
                <View style={{ flex: 1, gap: 14 }}>
                  <View style={{ gap: 2 }}>
                    <Text style={st.label}>PICK UP · {formatDistance(o.shop.riderMeters)} from you</Text>
                    <Text style={st.place}>{o.shop.name}</Text>
                    <Text style={st.muted}>{o.shop.addressText}</Text>
                    <Text style={st.muted}>
                      {o.readyInMin === 0
                        ? 'Food is ready'
                        : o.readyInMin != null
                          ? `Food ready in about ${o.readyInMin} min`
                          : 'The shop is preparing the food'}
                      {` · ${o.itemCount} item${o.itemCount === 1 ? '' : 's'}`}
                    </Text>
                  </View>
                  <View style={{ gap: 2 }}>
                    <Text style={st.label}>DROP{o.drop.tripMeters != null ? ` · ${formatDistance(o.drop.tripMeters)} from the shop` : ''}</Text>
                    <Text style={st.place}>{o.drop.area ?? o.drop.line}</Text>
                    <Text style={st.muted}>{o.drop.area ? o.drop.line : 'At the student’s map pin'}</Text>
                  </View>
                </View>
              </View>
            </View>
          </View>

          {ended && (
            <View style={[st.card, { gap: 6, flexDirection: 'row', alignItems: 'center' }]}>
              <Icon name={ended.title === 'Could not accept' ? 'alert-circle-outline' : 'information-outline'} size={26} color={colors.brandDeep} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={st.place}>{ended.title}</Text>
                <Text style={st.muted}>{ended.note}</Text>
              </View>
            </View>
          )}
        </ScrollView>

        {ended ? (
          <Pressable style={[st.btn, st.accept, shadowStrong, { flex: 0 }]} onPress={close} accessibilityRole="button">
            <Text style={st.acceptText}>OK</Text>
          </Pressable>
        ) : (
          <>
            <Text style={st.note}>Skipping is fine. No penalty.</Text>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Pressable
                style={({ pressed }) => [st.btn, st.skip, { opacity: pressed || skip.isPending ? 0.7 : 1 }]}
                disabled={skip.isPending || accept.isPending}
                onPress={() => {
                  skip.mutate(o.id);
                  setEnded({ title: 'Skipped', note: 'The order goes to the next nearby rider. You stay Available.' });
                }}
                accessibilityRole="button"
                accessibilityLabel="Skip"
              >
                <Icon name="close" size={22} color="#FFFFFF" />
                <Text style={st.skipText}>Skip</Text>
              </Pressable>
              <Pressable
                style={({ pressed }) => [st.btn, st.accept, shadowStrong, { flex: 2, opacity: pressed || accept.isPending ? 0.8 : 1 }]}
                disabled={accept.isPending || skip.isPending}
                onPress={() =>
                  accept.mutate(o.id, {
                    onSuccess: (work) => {
                      close();
                      onAccepted(work.orders[work.orders.length - 1]?.id);
                    },
                    onError: (e) => setEnded({ title: 'Could not accept', note: errorText(e) }),
                  })
                }
                accessibilityRole="button"
                accessibilityLabel="Accept · लें"
              >
                <Icon name="check-circle" size={24} color={colors.ink} />
                <Text style={st.acceptText}>{accept.isPending ? 'Accepting…' : 'Accept · लें'}</Text>
              </Pressable>
            </View>
          </>
        )}
      </SafeAreaView>
    </Modal>
  );
}

const st = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.brandDeep, padding: 16, gap: 12 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  bell: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  headTitle: { fontFamily: font.title, fontSize: 22, lineHeight: 26, color: '#FFFFFF' },
  hindi: { fontFamily: font.semibold, fontSize: 14, color: '#D6CEFF' },
  timer: { width: 62, height: 62, borderRadius: 31, borderWidth: 5, alignItems: 'center', justifyContent: 'center' },
  timerText: { fontFamily: font.bold, fontSize: 20, lineHeight: 22, color: '#FFFFFF' },
  timerUnit: { fontFamily: font.regular, fontSize: 10, lineHeight: 12, color: '#D6CEFF' },
  track: { height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.2)', overflow: 'hidden' },
  trackFill: { height: 6, borderRadius: 3 },
  card: { backgroundColor: colors.surface, borderRadius: 20, padding: 16, gap: 14 },
  earnRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 },
  earn: { fontFamily: font.title, fontSize: 48, lineHeight: 54, color: colors.brandDeep },
  metric: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.brandTint, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 },
  metricText: { fontFamily: font.bold, fontSize: 13, color: colors.brandDeep },
  muted: { fontFamily: font.regular, fontSize: 13, lineHeight: 18, color: colors.muted },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 6 },
  badgeText: { fontFamily: font.bold, fontSize: 13 },
  stopIcon: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  line: { width: 2, flex: 1, backgroundColor: colors.border, marginVertical: 4 },
  label: { fontFamily: font.semibold, fontSize: 11, letterSpacing: 0.4, color: colors.muted },
  place: { fontFamily: font.semibold, fontSize: 16, lineHeight: 22, color: colors.ink },
  note: { fontFamily: font.regular, fontSize: 13, color: '#D6CEFF', textAlign: 'center' },
  btn: { flex: 1, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8 },
  skip: { borderWidth: 2, borderColor: 'rgba(255,255,255,0.7)' },
  skipText: { fontFamily: font.bold, fontSize: 17, color: '#FFFFFF' },
  accept: { backgroundColor: colors.accent },
  acceptText: { fontFamily: font.bold, fontSize: 20, color: colors.ink },
});
