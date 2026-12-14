import { useEffect, useState, type ReactNode } from 'react';
import { Linking, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { distanceMeters, formatDistance, RIDER_RULES, type LatLng } from '@momu/shared';
import { colors, radius } from '@momu/tokens';
import { errorText } from '../api';
import { TEST_MODE } from '../config';
import { cash, clock, rupees } from '../format';
import { openMaps } from '../links';
import { currentLocation, testLocationOn } from '../location';
import { callNumber, reportProblem, useMe, useOrderAction, useWork, type OrderAction } from '../queries';
import type { ActiveOrder } from '../types';
import { Banner, Body, Button, Card, font, Screen, TopBar } from '../ui';

type Result = { kind: 'delivered' | 'undelivered'; payPaise: number; cashPaise: number; orderNo: string };

const point = (p: { lat: number | null; lng: number | null }): LatLng | null =>
  p.lat != null && p.lng != null ? { lat: p.lat, lng: p.lng } : null;

const TITLES: Record<ActiveOrder['step'], string> = {
  to_shop: 'Go to shop',
  at_shop: 'Pick up · पैकेट लो',
  to_student: 'Go to the student',
  at_student: 'Deliver · डिलीवर करो',
};

/**
 * Screens 5–9 (prototypes Rider-ToShop, Rider-Pickup, Rider-ToStudent, Rider-Deliver,
 * Rider-NotReachable): one big button per step; the next step unlocks only when the
 * previous one is done. The API checks every step again (GPS, Ready, code, wait).
 */
export function OrderScreen({ orderId, onClose, onSos }: { orderId: string; onClose: () => void; onSos: () => void }) {
  const work = useWork(true);
  const act = useOrderAction();
  // Set just before Delivered / Undelivered is sent, so the result shows as soon as the
  // order leaves the list (cleared again if the step fails).
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const order = work.data?.orders.find((o) => o.id === orderId);

  if (result && !order) return <ResultView result={result} onClose={onClose} />;
  if (!order) {
    return (
      <Screen header={<TopBar title="Order" onBack={onClose} />}>
        {work.isLoading ? null : (
          <Card>
            <Body>This order is not with you any more (it was finished or cancelled).</Body>
            <Button label="Back to home" onPress={onClose} />
          </Card>
        )}
      </Screen>
    );
  }

  /** Runs a step. Steps at a place send where the rider is (test builds: the place itself). */
  async function step(action: OrderAction, body: Record<string, unknown> = {}, at?: LatLng | null, done?: Result) {
    setError(null);
    setNote(null);
    let location: LatLng | undefined;
    if (at !== undefined) {
      const fix = await currentLocation(at);
      if ('error' in fix) return setError(fix.error);
      location = { lat: fix.fix.lat, lng: fix.fix.lng };
    }
    if (done) setResult(done);
    act.mutate(
      { id: orderId, action, body: location ? { ...body, location } : body },
      {
        onError: (e) => {
          setResult(null);
          setError(errorText(e));
        },
      },
    );
  }

  async function call(to: 'shop' | 'student') {
    setError(null);
    try {
      const { phone } = await callNumber(orderId, to);
      if (TEST_MODE) setNote(`Test mode: no call is made (would call ${phone}). The call is still counted.`);
      else void Linking.openURL(`tel:${phone}`);
      void work.refetch();
    } catch (e) {
      setError(errorText(e));
    }
  }

  const o = order;
  const shopAt = point(o.shop);
  const dropAt = point(o.drop);
  const busy = act.isPending;
  const info = `#${o.orderNo} · ${o.itemCount} item${o.itemCount === 1 ? '' : 's'}${o.cashToCollectPaise ? ` · cash order ${cash(o.cashToCollectPaise)}` : ' · paid online'} · you earn ${rupees(o.payPaise)}`;
  const finish = (kind: Result['kind']): Result => ({
    kind,
    payPaise: o.payPaise,
    cashPaise: kind === 'delivered' ? o.cashToCollectPaise : 0,
    orderNo: o.orderNo,
  });

  return (
    <Screen
      header={
        <TopBar
          title={o.step === 'at_shop' && o.status !== 'ready' ? 'Waiting at the shop' : TITLES[o.step]}
          onBack={onClose}
          right={
            <Pressable onPress={onSos} style={st.sos} accessibilityRole="button" accessibilityLabel="Help and SOS">
              <Text style={st.sosText}>SOS</Text>
            </Pressable>
          }
        />
      }
    >
      <Body muted style={{ fontSize: 13 }}>
        {info}
      </Body>
      {TEST_MODE && testLocationOn() && <Banner>Test mode: your location is set to the shop or the drop point, so the GPS checks pass.</Banner>}

      {o.step === 'to_shop' && (
        <>
          <ShopCard o={o} onCall={() => void call('shop')} />
          <Body>
            {o.status === 'ready' || o.readyInMin === 0
              ? 'Food is ready. Go now.'
              : o.readyInMin != null
                ? `Food ready in about ${o.readyInMin} min.`
                : 'The shop is preparing the food.'}
          </Body>
          <Messages error={error} note={note} />
          <Button label="Arrived at shop · पहुँच गया" busy={busy} onPress={() => void step('arrived-shop', {}, shopAt)} />
          <GiveBack orderId={orderId} />
        </>
      )}

      {o.step === 'at_shop' && <AtShop o={o} busy={busy} error={error} note={note} onPickup={() => void step('picked-up', { itemsChecked: true })} onCall={() => void call('shop')} />}

      {o.step === 'to_student' && (
        <>
          <DropCard o={o} onCall={() => void call('student')} />
          <Body muted style={{ fontSize: 12 }}>
            You can call only during this order. Riders don’t go inside the campus.
          </Body>
          <Messages error={error} note={note} />
          <Button label="Arrived at the pin · पहुँच गया" busy={busy} onPress={() => void step('arrived', {}, dropAt)} />
        </>
      )}

      {o.step === 'at_student' &&
        (o.unreachableAt ? (
          <NotReachable
            o={o}
            busy={busy}
            error={error}
            note={note}
            onCall={() => void call('student')}
            onUndelivered={() => void step('undelivered', {}, dropAt, finish('undelivered'))}
            onDeliver={(code, cashCollected) => void step('deliver', { code, cashCollected }, dropAt, finish('delivered'))}
          />
        ) : (
          <Deliver
            o={o}
            dropAt={dropAt}
            busy={busy}
            error={error}
            note={note}
            onDeliver={(code, cashCollected) => void step('deliver', { code, cashCollected }, dropAt, finish('delivered'))}
            onCantReach={() => void step('unreachable')}
            onCall={() => void call('student')}
          />
        ))}
    </Screen>
  );
}

function Messages({ error, note }: { error: string | null; note: string | null }) {
  return (
    <>
      {error && <Banner tone="red">{error}</Banner>}
      {note && <Banner>{note}</Banner>}
    </>
  );
}

function Row({ children }: { children: ReactNode }) {
  return <View style={{ flexDirection: 'row', gap: 10 }}>{children}</View>;
}

function ShopCard({ o, onCall }: { o: ActiveOrder; onCall: () => void }) {
  const at = point(o.shop);
  return (
    <Card>
      <Text style={st.label}>PICK UP FROM</Text>
      <Text style={st.place}>{o.shop.name}</Text>
      <Body muted>{o.shop.addressText}</Body>
      <Row>
        {at && <Button label="Navigate" kind="secondary" style={{ flex: 1 }} onPress={() => openMaps(at)} />}
        <Button label="Call shop" kind="secondary" style={{ flex: 1 }} onPress={onCall} />
      </Row>
    </Card>
  );
}

function DropCard({ o, onCall }: { o: ActiveOrder; onCall: () => void }) {
  const at = point(o.drop);
  return (
    <Card>
      <Text style={st.label}>DROP{o.drop.area ? ` · ${o.drop.area.toUpperCase()}` : ''}</Text>
      <Text style={st.place}>{o.drop.line}</Text>
      {o.drop.landmark && <Body>Landmark: {o.drop.landmark}</Body>}
      {o.drop.riderNote && <Body>Student’s note: “{o.drop.riderNote}”</Body>}
      {o.drop.studentNote && <Body muted>Order note: {o.drop.studentNote}</Body>}
      <Row>
        {at && <Button label="Navigate" kind="secondary" style={{ flex: 1 }} onPress={() => openMaps(at)} />}
        <Button label={`Call ${o.studentFirstName ?? 'student'}`} kind="secondary" style={{ flex: 1 }} onPress={onCall} />
      </Row>
    </Card>
  );
}

/** Waiting at the shop, then pick up once the shop marked Ready (prototype Rider-Pickup). */
function AtShop(p: { o: ActiveOrder; busy: boolean; error: string | null; note: string | null; onPickup: () => void; onCall: () => void }) {
  const { o } = p;
  const [checked, setChecked] = useState(false);
  const ready = o.status === 'ready';
  return (
    <>
      {!ready ? (
        <Card style={{ backgroundColor: colors.amberTint }}>
          <Text style={[st.place, { color: colors.amberInk }]}>
            {o.readyInMin ? `Food ready in about ${o.readyInMin} min` : 'Food almost ready'}
          </Text>
          <Body style={{ color: colors.amberInk }}>Pick up opens when the shop taps Ready. This screen updates by itself.</Body>
        </Card>
      ) : (
        <Banner tone="green">{`Shop marked Ready${o.readyAt ? ` at ${clock(o.readyAt)}` : ''} · go to pick up`}</Banner>
      )}
      <Card>
        <Text style={st.label}>PACKETS TO TAKE · {o.shop.name}</Text>
        {o.items.map((i, n) => (
          <Body key={n}>
            {i.qty} × {i.name}
          </Body>
        ))}
        <Pressable
          onPress={() => setChecked(!checked)}
          disabled={!ready}
          accessibilityRole="checkbox"
          accessibilityState={{ checked, disabled: !ready }}
          style={[st.check, { opacity: ready ? 1 : 0.5 }]}
        >
          <View style={[st.box, checked && st.boxOn]}>{checked && <Text style={st.tick}>✓</Text>}</View>
          <Text style={st.checkText}>{`I checked all ${o.itemCount} item${o.itemCount === 1 ? '' : 's'} and the packet is sealed`}</Text>
        </Pressable>
        <Body muted style={{ fontSize: 12 }}>
          Packet torn or a different count? Don’t take it. Tell the shop, or tap SOS to reach Momu.
        </Body>
      </Card>
      <Messages error={p.error} note={p.note} />
      <Button label="Picked up · ले लिया" disabled={!ready || !checked} busy={p.busy} onPress={p.onPickup} />
      <Row>
        <Button label="Call shop" kind="secondary" style={{ flex: 1 }} onPress={p.onCall} />
        <ProblemButton orderId={o.id} />
      </Row>
      <GiveBack orderId={o.id} />
    </>
  );
}

/** Deliver: cash first (cash orders), then the student's 4-digit code (prototype Rider-Deliver). */
function Deliver(p: {
  o: ActiveOrder;
  dropAt: LatLng | null;
  busy: boolean;
  error: string | null;
  note: string | null;
  onDeliver: (code: string, cashCollected: boolean) => void;
  onCantReach: () => void;
  onCall: () => void;
}) {
  const { o } = p;
  const [code, setCode] = useState('');
  const [got, setGot] = useState(false);
  const away = useDistanceTo(p.dropAt);
  const cod = o.cashToCollectPaise > 0;
  const locked = o.otpTriesLeft <= 0;
  return (
    <>
      <Body muted style={{ fontSize: 13 }}>{`${o.studentFirstName ?? 'Student'} · ${o.drop.line}`}</Body>
      {away != null && (
        <Banner tone={away <= RIDER_RULES.gpsRadiusM ? 'green' : 'amber'}>
          {away <= RIDER_RULES.gpsRadiusM ? `You are ${formatDistance(away)} from the pin` : `You are ${formatDistance(away)} from the pin. Move closer (within ${RIDER_RULES.gpsRadiusM} m)`}
        </Banner>
      )}
      {cod && (
        <Card style={{ backgroundColor: colors.redTint }}>
          <Text style={[st.label, { color: colors.redInk }]}>COLLECT CASH FIRST</Text>
          <Text style={st.cash}>{cash(o.cashToCollectPaise)}</Text>
          <Pressable onPress={() => setGot(!got)} accessibilityRole="checkbox" accessibilityState={{ checked: got }} style={st.check}>
            <View style={[st.box, got && st.boxOn]}>{got && <Text style={st.tick}>✓</Text>}</View>
            <Text style={st.checkText}>{`I got ${cash(o.cashToCollectPaise)} in cash`}</Text>
          </Pressable>
        </Card>
      )}
      <Card>
        <Text style={st.label}>ASK THE STUDENT FOR THE 4-DIGIT CODE</Text>
        <TextInput
          value={code}
          onChangeText={(t) => setCode(t.replace(/\D/g, '').slice(0, 4))}
          keyboardType="number-pad"
          maxLength={4}
          placeholder="• • • •"
          placeholderTextColor="#9AA59E"
          editable={!locked && (!cod || got)}
          accessibilityLabel="Delivery code"
          style={[st.code, (locked || (cod && !got)) && { opacity: 0.5 }]}
        />
        <Body muted style={{ fontSize: 12 }}>
          {locked
            ? 'Wrong code 5 times. Call Momu from SOS to finish this delivery.'
            : o.otpTriesLeft < RIDER_RULES.otpMaxTries
              ? `${o.otpTriesLeft} ${o.otpTriesLeft === 1 ? 'try' : 'tries'} left. Wrong code 5 times? Call Momu from SOS.`
              : 'Wrong code 5 times? Call Momu from SOS.'}
        </Body>
      </Card>
      <Messages error={p.error} note={p.note} />
      <Button label="Delivered · दे दिया" disabled={code.length !== 4 || (cod && !got) || locked} busy={p.busy} onPress={() => p.onDeliver(code, got)} />
      <Row>
        <Button label={`Call ${o.studentFirstName ?? 'student'}`} kind="secondary" style={{ flex: 1 }} onPress={p.onCall} />
        <Button label="Can’t reach the student?" kind="secondary" style={{ flex: 1 }} onPress={p.onCantReach} />
      </Row>
    </>
  );
}

/** Student not reachable: wait 10 minutes, call at least twice, then Undelivered (prototype Rider-NotReachable). */
function NotReachable(p: {
  o: ActiveOrder;
  busy: boolean;
  error: string | null;
  note: string | null;
  onCall: () => void;
  onUndelivered: () => void;
  onDeliver: (code: string, cashCollected: boolean) => void;
}) {
  const { o } = p;
  const [now, setNow] = useState(Date.now());
  const [came, setCame] = useState(false);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  if (came) {
    return (
      <Deliver
        o={o}
        dropAt={point(o.drop)}
        busy={p.busy}
        error={p.error}
        note={p.note}
        onDeliver={p.onDeliver}
        onCantReach={() => setCame(false)}
        onCall={p.onCall}
      />
    );
  }
  const left = Math.max(0, Math.ceil((new Date(o.waitUntil ?? 0).getTime() - now) / 1000));
  const calls = Math.min(o.studentCalls, RIDER_RULES.callsBeforeUndelivered);
  const over = left === 0;
  const enoughCalls = o.studentCalls >= RIDER_RULES.callsBeforeUndelivered;
  return (
    <>
      <Body muted style={{ fontSize: 13 }}>
        {`${o.studentFirstName ?? 'Student'} · at the pin since ${o.arrivedAt ? clock(o.arrivedAt) : '—'}`}
      </Body>
      <Card style={{ alignItems: 'center' }}>
        <Text style={st.label}>{over ? 'THE 10 MINUTES ARE OVER' : 'WAIT HERE'}</Text>
        <Text style={st.clock}>{`${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`}</Text>
      </Card>
      <Card>
        <Text style={st.place}>Call the student</Text>
        <Body muted>{`Calls made: ${calls} of ${RIDER_RULES.callsBeforeUndelivered}`}</Body>
        <Button label={`Call ${o.studentFirstName ?? 'student'}`} kind="secondary" onPress={p.onCall} />
        <Body muted style={{ fontSize: 12 }}>
          Call at least 2 times. If the 10 minutes end with no answer, mark the order Undelivered.
        </Body>
      </Card>
      <Messages error={p.error} note={p.note} />
      {over && enoughCalls && (
        <Banner>Photo at the spot comes with photo upload (a later phase). For now, mark the order Undelivered.</Banner>
      )}
      <Button label="Mark Undelivered" kind="danger" disabled={!over || !enoughCalls} busy={p.busy} onPress={p.onUndelivered} />
      <Button label="Student came · deliver now" kind="secondary" onPress={() => setCame(true)} />
    </>
  );
}

/** Give the order back before pick up (doc 03 R-ORD-07). */
function GiveBack({ orderId }: { orderId: string }) {
  const act = useOrderAction();
  const [open, setOpen] = useState(false);
  const [other, setOther] = useState('');
  const [error, setError] = useState<string | null>(null);
  const send = (reason: string, note?: string) =>
    act.mutate({ id: orderId, action: 'cancel', body: { reason, note } }, { onError: (e) => setError(errorText(e)) });
  if (!open) return <Button label="Can’t do this order?" kind="ghost" onPress={() => setOpen(true)} />;
  return (
    <Card>
      <Text style={st.place}>Why can’t you do it?</Text>
      <Body muted style={{ fontSize: 13 }}>
        The order goes back to other riders at once. Allowed only before pick up.
      </Body>
      <Button label="Bike problem" kind="secondary" busy={act.isPending} onPress={() => send('bike_problem')} />
      <Button label="Emergency" kind="secondary" busy={act.isPending} onPress={() => send('emergency')} />
      <TextInput value={other} onChangeText={(t) => setOther(t.slice(0, 200))} placeholder="Other reason…" placeholderTextColor="#9AA59E" style={st.input} />
      <Button label="Send other reason" kind="secondary" disabled={other.trim().length < 3} busy={act.isPending} onPress={() => send('other', other.trim())} />
      {error && <Banner tone="red">{error}</Banner>}
      <Button label="Keep the order" onPress={() => setOpen(false)} />
    </Card>
  );
}

/** Problem at the shop (doc 03 R-ORD-08): Momu is told and calls the rider. */
function ProblemButton({ orderId }: { orderId: string }) {
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const send = async (kind: string) => {
    try {
      await reportProblem(orderId, { kind });
      setSent(true);
    } catch (e) {
      setError(errorText(e));
    }
  };
  if (!open) return <Button label="Problem at the shop?" kind="secondary" style={{ flex: 1 }} onPress={() => setOpen(true)} />;
  return (
    <View style={{ flex: 1, gap: 8 }}>
      {sent ? (
        <Banner tone="green">Momu has been told and will call you.</Banner>
      ) : (
        <>
          <Button label="Shop is closed" kind="secondary" onPress={() => void send('shop_closed')} />
          <Button label="Food not ready after a long wait" kind="secondary" onPress={() => void send('food_late')} />
          <Button label="Wrong packet" kind="secondary" onPress={() => void send('wrong_packet')} />
        </>
      )}
      {error && <Banner tone="red">{error}</Banner>}
      <Button label={sent ? 'OK' : 'Go back'} kind="ghost" onPress={() => setOpen(false)} />
    </View>
  );
}

/** Distance from the phone to a place, checked every 7 seconds (shown on the Deliver step). */
function useDistanceTo(target: LatLng | null) {
  const [m, setM] = useState<number | null>(null);
  useEffect(() => {
    if (!target) return;
    let stop = false;
    const check = async () => {
      const fix = await currentLocation(target);
      if (!stop && 'fix' in fix) setM(distanceMeters(fix.fix, target));
    };
    void check();
    const t = setInterval(() => void check(), RIDER_RULES.locationEverySecOnOrder * 1000);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, [target?.lat, target?.lng]);
  return m;
}

function ResultView({ result, onClose }: { result: Result; onClose: () => void }) {
  const me = useMe();
  const ok = result.kind === 'delivered';
  return (
    <Screen header={<TopBar title={ok ? 'Delivered' : 'Undelivered'} />}>
      <Card style={{ backgroundColor: ok ? colors.greenTint : colors.amberTint, alignItems: 'center', paddingVertical: 24 }}>
        <Text style={[st.result, { color: ok ? colors.deepGreen : colors.amberInk }]}>
          {ok ? `Delivered · +${rupees(result.payPaise)}` : 'Order marked Undelivered'}
        </Text>
        <Body muted>{`#${result.orderNo}`}</Body>
      </Card>
      {!ok && (
        <Card>
          <Body>Keep the food. You don’t need to take it back to the shop. [Proposal]</Body>
          <Body>{`You still get ${rupees(result.payPaise)} for this trip. [Proposal]`}</Body>
          <Body>No cash was collected, so nothing is added to your cash.</Body>
        </Card>
      )}
      {me.data && (
        <Row>
          <Card style={{ flex: 1, gap: 2 }}>
            <Body muted style={{ fontSize: 12 }}>
              Today’s earnings
            </Body>
            <Text style={st.big}>{rupees(me.data.today.earningsPaise)}</Text>
          </Card>
          <Card style={{ flex: 1, gap: 2 }}>
            <Body muted style={{ fontSize: 12 }}>
              Cash with you
            </Body>
            <Text style={st.big}>{cash(me.data.cashHeldPaise)}</Text>
            <Body muted style={{ fontSize: 12 }}>{`of ${rupees(me.data.cashLimitPaise)}`}</Body>
          </Card>
        </Row>
      )}
      <Button label="Back to home" onPress={onClose} />
    </Screen>
  );
}

const st = StyleSheet.create({
  sos: { height: 34, borderRadius: radius.pill, borderWidth: 2, borderColor: colors.red, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center' },
  sosText: { fontFamily: font.bold, fontSize: 13, color: colors.red },
  label: { fontFamily: font.semibold, fontSize: 12, color: colors.muted, letterSpacing: 0.3 },
  place: { fontFamily: font.semibold, fontSize: 17, lineHeight: 23, color: colors.ink },
  check: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 },
  box: { width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' },
  boxOn: { backgroundColor: colors.green, borderColor: colors.green },
  tick: { color: '#FFFFFF', fontFamily: font.bold, fontSize: 14 },
  checkText: { fontFamily: font.semibold, fontSize: 14, color: colors.ink, flex: 1 },
  cash: { fontFamily: font.title, fontSize: 36, lineHeight: 42, color: colors.redInk },
  code: {
    height: 64,
    borderWidth: 2,
    borderColor: colors.border,
    borderRadius: radius.md,
    fontFamily: font.bold,
    fontSize: 30,
    letterSpacing: 14,
    textAlign: 'center',
    color: colors.ink,
    backgroundColor: '#FFFFFF',
  },
  clock: { fontFamily: font.title, fontSize: 52, lineHeight: 60, color: colors.ink },
  input: { minHeight: 46, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: 12, fontFamily: font.regular, fontSize: 14, color: colors.ink },
  result: { fontFamily: font.title, fontSize: 26, lineHeight: 32 },
  big: { fontFamily: font.bold, fontSize: 22, color: colors.ink },
});
