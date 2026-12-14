import { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { formatDistance } from '@momu/shared';
import { colors, radius } from '@momu/tokens';
import { errorText } from '../api';
import { rupees } from '../format';
import { useAcceptOffer, useSkipOffer } from '../queries';
import { useOfferAlert } from '../sound';
import type { Offer } from '../types';
import { font } from '../ui';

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

  return (
    <Modal visible animationType="slide" onRequestClose={() => undefined} statusBarTranslucent>
      <SafeAreaView style={st.screen}>
        <View style={st.head}>
          <Text style={st.headTitle}>
            New Momu order <Text style={st.hindi}>· नया ऑर्डर</Text>
          </Text>
          {!ended && (
            <View style={[st.timer, { borderColor: urgent ? '#FF8A65' : colors.yellow }]} accessibilityLabel={`${left} seconds left to accept`}>
              <Text style={st.timerText}>{left}</Text>
            </View>
          )}
        </View>
        {!ended && (
          <View style={st.track}>
            <View style={[st.trackFill, { width: `${(left / 30) * 100}%`, backgroundColor: urgent ? '#FF8A65' : colors.yellow }]} />
          </View>
        )}

        <View style={st.card}>
          <View style={st.earnRow}>
            <View>
              <Text style={st.muted}>You earn · आपकी कमाई</Text>
              <Text style={st.earn}>{rupees(o.pay.totalPaise)}</Text>
            </View>
            <Text style={[st.muted, { textAlign: 'right', flexShrink: 1 }]}>
              {o.drop.tripMeters != null ? `${formatDistance(o.drop.tripMeters)} shop to drop\n` : ''}
              {breakdown}
            </Text>
          </View>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {o.routeMatch && (
              <Text style={[st.badge, { backgroundColor: '#FFF6D9', color: colors.amberInk }]}>
                → On your route{o.routeArea ? ` to ${o.routeArea}` : ''}
              </Text>
            )}
            {o.cashToCollectPaise > 0 ? (
              <Text style={[st.badge, { backgroundColor: colors.redTint, color: colors.redInk }]}>Collect {rupees(o.cashToCollectPaise)} cash</Text>
            ) : (
              <Text style={[st.badge, { backgroundColor: colors.greenTint, color: colors.deepGreen }]}>Paid online · no cash</Text>
            )}
          </View>

          <View style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ alignItems: 'center', paddingTop: 4 }}>
              <View style={st.dotPick} />
              <View style={st.line} />
              <View style={st.dotDrop} />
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

        <View style={{ flex: 1 }} />
        {ended ? (
          <>
            <View style={[st.card, { gap: 6 }]}>
              <Text style={st.place}>{ended.title}</Text>
              <Text style={st.muted}>{ended.note}</Text>
            </View>
            <Pressable style={[st.btn, st.accept]} onPress={close} accessibilityRole="button">
              <Text style={st.acceptText}>OK</Text>
            </Pressable>
          </>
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
              >
                <Text style={st.skipText}>Skip</Text>
              </Pressable>
              <Pressable
                style={({ pressed }) => [st.btn, st.accept, { flex: 2, opacity: pressed || accept.isPending ? 0.8 : 1 }]}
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
              >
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
  screen: { flex: 1, backgroundColor: colors.deepGreen, padding: 16, gap: 12 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  headTitle: { fontFamily: font.title, fontSize: 22, lineHeight: 28, color: '#FFFFFF', flex: 1 },
  hindi: { fontFamily: font.semibold, fontSize: 17 },
  timer: { width: 60, height: 60, borderRadius: 30, borderWidth: 5, alignItems: 'center', justifyContent: 'center' },
  timerText: { fontFamily: font.bold, fontSize: 20, color: '#FFFFFF' },
  track: { height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.2)', overflow: 'hidden' },
  trackFill: { height: 6, borderRadius: 3 },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: 16, gap: 14 },
  earnRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 },
  earn: { fontFamily: font.title, fontSize: 46, lineHeight: 52, color: colors.deepGreen },
  muted: { fontFamily: font.regular, fontSize: 13, lineHeight: 18, color: colors.muted },
  badge: { fontFamily: font.bold, fontSize: 13, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 6, overflow: 'hidden' },
  dotPick: { width: 12, height: 12, borderRadius: 6, borderWidth: 3, borderColor: colors.green },
  line: { width: 2, flex: 1, backgroundColor: colors.border, marginVertical: 4 },
  dotDrop: { width: 12, height: 12, borderRadius: 3, backgroundColor: colors.ink },
  label: { fontFamily: font.semibold, fontSize: 12, color: colors.muted },
  place: { fontFamily: font.semibold, fontSize: 16, lineHeight: 22, color: colors.ink },
  note: { fontFamily: font.regular, fontSize: 13, color: '#CFE3D6', textAlign: 'center' },
  btn: { flex: 1, height: 64, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  skip: { borderWidth: 2, borderColor: '#FFFFFF' },
  skipText: { fontFamily: font.bold, fontSize: 17, color: '#FFFFFF' },
  accept: { backgroundColor: colors.yellow },
  acceptText: { fontFamily: font.bold, fontSize: 20, color: colors.ink },
});
