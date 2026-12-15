import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { distanceMeters, formatDistance, RIDER_RULES, type LatLng } from '@momu/shared';
import { colors, radius } from '@momu/tokens';
import { errorText } from '../api';
import { TEST_MODE } from '../config';
import { cash, clock, rupees } from '../format';
import { openMaps } from '../links';
import { currentLocation, testLocationOn } from '../location';
import { MapView } from '../map/MapView';
import type { MapMark } from '../map/draw';
import { useHere } from '../map/useHere';
import { callNumber, reportProblem, useMe, useOrderAction, useWork, type OrderAction } from '../queries';
import type { ActiveOrder } from '../types';
import {
  Banner,
  Body,
  Button,
  Card,
  font,
  Icon,
  IconBadge,
  Label,
  Pill,
  RoundButton,
  Screen,
  shadow,
  shadowStrong,
  SlideButton,
  SosButton,
  StepBar,
  TopBar,
  type IconName,
} from '../ui';

type Result = { kind: 'delivered' | 'undelivered'; payPaise: number; cashPaise: number; orderNo: string };

const point = (p: { lat: number | null; lng: number | null }): LatLng | null =>
  p.lat != null && p.lng != null ? { lat: p.lat, lng: p.lng } : null;

const STEPS = ['Shop', 'Pick up', 'Drop', 'Deliver'];
const STEP_NO: Record<ActiveOrder['step'], number> = { to_shop: 0, at_shop: 1, to_student: 2, at_student: 3 };
const TITLES: Record<ActiveOrder['step'], string> = {
  to_shop: 'Go to the shop',
  at_shop: 'Pick up · पैकेट लो',
  to_student: 'Go to the student',
  at_student: 'Deliver · डिलीवर करो',
};

/**
 * Screens 5–9 (prototypes Rider-ToShop, Rider-Pickup, Rider-ToStudent, Rider-Deliver,
 * Rider-NotReachable): a map with the route, then one main action per step; the next step
 * unlocks only when the previous one is done. The API checks every step again (GPS, Ready,
 * code, wait).
 */
export function OrderScreen({ orderId, onClose, onSos }: { orderId: string; onClose: () => void; onSos: () => void }) {
  const work = useWork(true);
  const act = useOrderAction();
  const { height } = useWindowDimensions();
  // Set just before Delivered / Undelivered is sent, so the result shows as soon as the
  // order leaves the list (cleared again if the step fails).
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const order = work.data?.orders.find((o) => o.id === orderId);
  const toStudent = order?.status === 'picked_up';
  const target = order ? point(toStudent ? order.drop : order.shop) : null;
  const [here] = useHere(target, RIDER_RULES.locationEverySecOnOrder);

  if (result && !order) return <ResultView result={result} onClose={onClose} />;
  if (!order) {
    return (
      <Screen header={<TopBar title="Order" onBack={onClose} />}>
        {work.isLoading ? null : (
          <Card style={{ alignItems: 'center', paddingVertical: 24 }}>
            <IconBadge name="package-variant-closed-remove" size={56} bg={colors.line} color={colors.muted} />
            <Body style={{ textAlign: 'center' }}>This order is not with you any more (it was finished or cancelled).</Body>
            <Button label="Back to home" icon="home-outline" onPress={onClose} style={{ alignSelf: 'stretch' }} />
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
  const finish = (kind: Result['kind']): Result => ({
    kind,
    payPaise: o.payPaise,
    cashPaise: kind === 'delivered' ? o.cashToCollectPaise : 0,
    orderNo: o.orderNo,
  });

  const marks: MapMark[] = [];
  if (here) marks.push({ ...here, kind: 'me' });
  if (shopAt && !toStudent) marks.push({ ...shopAt, kind: 'shop' });
  if (dropAt) marks.push({ ...dropAt, kind: 'drop' });
  const mapHeight = Math.round(Math.max(200, Math.min(320, height * 0.34)));
  const title = o.step === 'at_shop' && o.status !== 'ready' ? 'Waiting at the shop' : TITLES[o.step];

  return (
    <View style={st.root}>
      <MapView marks={marks} line padTop={48} padBottom={84} style={{ height: mapHeight }} />
      <SafeAreaView edges={['top']} style={st.overlay} pointerEvents="box-none">
        <View style={st.overlayRow} pointerEvents="box-none">
          <RoundButton icon="arrow-left" label="Back" onPress={onClose} raised />
          <SosButton onPress={onSos} raised />
        </View>
      </SafeAreaView>
      {target && (
        <View style={[st.navFab, { top: mapHeight - 84 }]}>
          <Pressable onPress={() => openMaps(target)} style={[st.navBtn, shadowStrong]} accessibilityRole="button" accessibilityLabel="Navigate">
            <Icon name="navigation-variant" size={20} color={colors.ink} />
            <Text style={st.navText}>Navigate</Text>
          </Pressable>
        </View>
      )}

      <ScrollView style={st.sheet} contentContainerStyle={st.sheetBody} keyboardShouldPersistTaps="handled">
        <View style={st.handle} />
        <View style={st.row}>
          <View style={{ flex: 1 }}>
            <Text style={st.title}>{title}</Text>
            <Text style={st.sub}>
              {`#${o.orderNo} · ${o.itemCount} item${o.itemCount === 1 ? '' : 's'} · ${o.cashToCollectPaise ? `cash ${cash(o.cashToCollectPaise)}` : 'paid online'}`}
            </Text>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Label>You earn</Label>
            <Text style={st.pay}>{rupees(o.payPaise)}</Text>
          </View>
        </View>
        <StepBar steps={STEPS} current={STEP_NO[o.step]} />
        {TEST_MODE && testLocationOn() && (
          <Banner icon="flask-outline">Test mode: your location is set to the shop or the drop point, so the GPS checks pass.</Banner>
        )}

        {o.step === 'to_shop' && (
          <>
            <Place
              icon="storefront"
              label="Pick up from"
              name={o.shop.name}
              line={o.shop.addressText}
              actions={<Actions at={shopAt} callLabel="Call shop" onCall={() => void call('shop')} />}
            />
            <ReadyLine o={o} />
            <Messages error={error} note={note} />
            <SlideButton label="Arrived at shop · पहुँच गया" busy={busy} onConfirm={() => void step('arrived-shop', {}, shopAt)} />
            <GiveBack orderId={orderId} />
          </>
        )}

        {o.step === 'at_shop' && (
          <AtShop o={o} busy={busy} error={error} note={note} onPickup={() => void step('picked-up', { itemsChecked: true })} onCall={() => void call('shop')} />
        )}

        {o.step === 'to_student' && (
          <>
            <DropPlace o={o} actions={<Actions at={dropAt} callLabel={`Call ${o.studentFirstName ?? 'student'}`} onCall={() => void call('student')} />} />
            <Hint icon="gate">You can call only during this order. Riders don’t go inside the campus.</Hint>
            {o.cashToCollectPaise > 0 && <Hint icon="cash">{`Collect ${cash(o.cashToCollectPaise)} cash before you hand over the food.`}</Hint>}
            <Messages error={error} note={note} />
            <SlideButton label="Arrived at the pin · पहुँच गया" busy={busy} onConfirm={() => void step('arrived', {}, dropAt)} />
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
      </ScrollView>
    </View>
  );
}

function Messages({ error, note }: { error: string | null; note: string | null }) {
  return (
    <>
      {error && <Banner tone="red">{error}</Banner>}
      {note && <Banner icon="phone-outline">{note}</Banner>}
    </>
  );
}

function Row({ children }: { children: ReactNode }) {
  return <View style={{ flexDirection: 'row', gap: 10 }}>{children}</View>;
}

function Hint({ icon, children }: { icon: IconName; children: string }) {
  return (
    <View style={[st.row, { alignItems: 'flex-start', paddingHorizontal: 4 }]}>
      <Icon name={icon} size={18} color={colors.muted} />
      <Body muted style={{ fontSize: 13, flex: 1 }}>
        {children}
      </Body>
    </View>
  );
}

/** Navigate + Call under a place. */
function Actions({ at, callLabel, onCall }: { at: LatLng | null; callLabel: string; onCall: () => void }) {
  return (
    <Row>
      {at && <Button label="Navigate" icon="navigation-variant-outline" kind="secondary" small style={{ flex: 1 }} onPress={() => openMaps(at)} />}
      <Button label={callLabel} icon="phone-outline" kind="secondary" small style={{ flex: 1 }} onPress={onCall} />
    </Row>
  );
}

function Place({ icon, label, name, line, children, actions }: { icon: IconName; label: string; name: string; line?: string | null; children?: ReactNode; actions?: ReactNode }) {
  return (
    <Card>
      <View style={[st.row, { alignItems: 'flex-start' }]}>
        <IconBadge name={icon} />
        <View style={{ flex: 1, gap: 2 }}>
          <Label>{label}</Label>
          <Text style={st.place}>{name}</Text>
          {line ? <Body muted>{line}</Body> : null}
        </View>
      </View>
      {children}
      {actions}
    </Card>
  );
}

function DropPlace({ o, actions }: { o: ActiveOrder; actions?: ReactNode }) {
  return (
    <Place icon="map-marker" label={`Drop${o.drop.area ? ` · ${o.drop.area}` : ''}${o.studentFirstName ? ` · ${o.studentFirstName}` : ''}`} name={o.drop.line} actions={actions}>
      {(o.drop.landmark || o.drop.riderNote || o.drop.studentNote) && (
        <View style={st.notes}>
          {o.drop.landmark && <NoteLine icon="flag-outline" text={`Landmark: ${o.drop.landmark}`} />}
          {o.drop.riderNote && <NoteLine icon="message-text-outline" text={`“${o.drop.riderNote}”`} />}
          {o.drop.studentNote && <NoteLine icon="note-text-outline" text={`Order note: ${o.drop.studentNote}`} />}
        </View>
      )}
    </Place>
  );
}

function NoteLine({ icon, text }: { icon: IconName; text: string }) {
  return (
    <View style={[st.row, { alignItems: 'flex-start', gap: 8 }]}>
      <Icon name={icon} size={16} color={colors.amberInk} style={{ marginTop: 2 }} />
      <Text style={st.noteText}>{text}</Text>
    </View>
  );
}

function ReadyLine({ o }: { o: ActiveOrder }) {
  const ready = o.status === 'ready' || o.readyInMin === 0;
  return (
    <View style={[st.readyLine, { backgroundColor: ready ? colors.brandTint : colors.surface }, shadow]}>
      <Icon name={ready ? 'check-circle' : 'clock-outline'} size={20} color={ready ? colors.success : colors.amberInk} />
      <Text style={st.readyText}>
        {ready ? 'Food is ready. Go now.' : o.readyInMin != null ? `Food ready in about ${o.readyInMin} min` : 'The shop is preparing the food'}
      </Text>
    </View>
  );
}

function CheckRow({ checked, onPress, disabled, label }: { checked: boolean; onPress: () => void; disabled?: boolean; label: string }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked, disabled: !!disabled }}
      style={[st.check, { opacity: disabled ? 0.5 : 1 }]}
    >
      <View style={[st.box, checked && st.boxOn]}>{checked && <Icon name="check-bold" size={16} color="#FFFFFF" />}</View>
      <Text style={st.checkText}>{label}</Text>
    </Pressable>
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
        <View style={[st.wait, shadow]}>
          <IconBadge name="chef-hat" bg="#FFFFFF" color={colors.amberInk} size={48} />
          <View style={{ flex: 1 }}>
            <Text style={[st.place, { color: colors.amberInk }]}>{o.readyInMin ? `Food ready in about ${o.readyInMin} min` : 'Food almost ready'}</Text>
            <Body style={{ color: colors.amberInk, fontSize: 13 }}>Pick up opens when the shop taps Ready. This screen updates by itself.</Body>
          </View>
        </View>
      ) : (
        <Banner tone="green" icon="check-decagram">{`Shop marked Ready${o.readyAt ? ` at ${clock(o.readyAt)}` : ''} · take the packets`}</Banner>
      )}
      <Place icon="shopping-outline" label={`Packets to take · ${o.shop.name}`} name={`${o.itemCount} item${o.itemCount === 1 ? '' : 's'}`}>
        <View style={st.items}>
          {o.items.map((i, n) => (
            <View key={n} style={st.itemRow}>
              <Text style={st.qty}>{i.qty}×</Text>
              <Text style={st.itemName}>{i.name}</Text>
            </View>
          ))}
        </View>
        <CheckRow
          checked={checked}
          disabled={!ready}
          onPress={() => setChecked(!checked)}
          label={`I checked all ${o.itemCount} item${o.itemCount === 1 ? '' : 's'} and the packet is sealed`}
        />
        <Body muted style={{ fontSize: 12 }}>
          Packet torn or a different count? Don’t take it. Tell the shop, or tap SOS to reach Momu.
        </Body>
      </Place>
      <Messages error={p.error} note={p.note} />
      <SlideButton label="Picked up · ले लिया" disabled={!ready || !checked} busy={p.busy} onConfirm={p.onPickup} />
      <Row>
        <Button label="Call shop" icon="phone-outline" kind="secondary" small style={{ flex: 1 }} onPress={p.onCall} />
        <ProblemButton orderId={o.id} />
      </Row>
      <GiveBack orderId={o.id} />
    </>
  );
}

/** Four boxes for the student's code, as in banking and delivery apps. */
function CodeBoxes({ value, onChange, disabled }: { value: string; onChange: (v: string) => void; disabled?: boolean }) {
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const [focused, setFocused] = useState(false);
  return (
    <Pressable onPress={() => input.current?.focus()} disabled={disabled} style={[st.codeRow, disabled && { opacity: 0.45 }]}>
      {[0, 1, 2, 3].map((i) => {
        const on = focused && !disabled && (value.length === i || (i === 3 && value.length === 4));
        return (
          <View key={i} style={[st.codeBox, value[i] != null && st.codeBoxFilled, on && st.codeBoxOn]}>
            <Text style={st.codeDigit}>{value[i] ?? ''}</Text>
          </View>
        );
      })}
      <TextInput
        ref={input}
        value={value}
        onChangeText={(t) => onChange(t.replace(/\D/g, '').slice(0, 4))}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        keyboardType="number-pad"
        maxLength={4}
        editable={!disabled}
        caretHidden
        accessibilityLabel="Delivery code"
        style={st.codeInput}
      />
    </Pressable>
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
  const near = away != null && away <= RIDER_RULES.gpsRadiusM;
  return (
    <>
      <DropPlace o={o} />
      {away != null && (
        <Banner tone={near ? 'green' : 'amber'} icon={near ? 'map-marker-check-outline' : 'map-marker-distance'}>
          {near ? `You are ${formatDistance(away)} from the pin` : `You are ${formatDistance(away)} from the pin. Move closer (within ${RIDER_RULES.gpsRadiusM} m)`}
        </Banner>
      )}
      {cod && (
        <View style={[st.cashCard, got && { backgroundColor: colors.successTint, borderColor: colors.success }]}>
          <View style={st.row}>
            <IconBadge name="cash" bg="#FFFFFF" color={got ? colors.success : colors.redInk} />
            <View style={{ flex: 1 }}>
              <Label style={{ color: got ? colors.brandDeep : colors.redInk }}>{got ? 'Cash collected' : 'Collect cash first'}</Label>
              <Text style={[st.cash, got && { color: colors.brandDeep }]}>{cash(o.cashToCollectPaise)}</Text>
            </View>
          </View>
          <CheckRow checked={got} onPress={() => setGot(!got)} label={`I got ${cash(o.cashToCollectPaise)} in cash`} />
        </View>
      )}
      <Card style={{ gap: 12 }}>
        <View style={st.row}>
          <Icon name="form-textbox-password" size={20} color={colors.brandDeep} />
          <Text style={st.place}>Ask for the 4-digit code</Text>
        </View>
        <CodeBoxes value={code} onChange={setCode} disabled={locked || (cod && !got)} />
        <Body muted style={{ fontSize: 12, textAlign: 'center' }}>
          {locked
            ? 'Wrong code 5 times. Call Momu from SOS to finish this delivery.'
            : cod && !got
              ? 'Tick “I got the cash” first.'
              : o.otpTriesLeft < RIDER_RULES.otpMaxTries
                ? `${o.otpTriesLeft} ${o.otpTriesLeft === 1 ? 'try' : 'tries'} left. Wrong code 5 times? Call Momu from SOS.`
                : 'The student sees the code in the Momu app.'}
        </Body>
      </Card>
      <Messages error={p.error} note={p.note} />
      <Button
        label="Delivered · दे दिया"
        icon="check-circle-outline"
        disabled={code.length !== 4 || (cod && !got) || locked}
        busy={p.busy}
        onPress={() => p.onDeliver(code, got)}
        style={{ minHeight: 58, borderRadius: 30 }}
      />
      <Row>
        <Button label={`Call ${o.studentFirstName ?? 'student'}`} icon="phone-outline" kind="secondary" small style={{ flex: 1 }} onPress={p.onCall} />
        <Button label="Can’t reach the student?" icon="phone-off-outline" kind="secondary" small style={{ flex: 1 }} onPress={p.onCantReach} />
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
  const total = RIDER_RULES.unreachableWaitSec;
  const left = Math.max(0, Math.ceil((new Date(o.waitUntil ?? 0).getTime() - now) / 1000));
  const calls = Math.min(o.studentCalls, RIDER_RULES.callsBeforeUndelivered);
  const over = left === 0;
  const enoughCalls = o.studentCalls >= RIDER_RULES.callsBeforeUndelivered;
  return (
    <>
      <Card style={{ alignItems: 'center', gap: 6 }}>
        <Label>{over ? 'The 10 minutes are over' : 'Wait here'}</Label>
        <Text style={st.clock}>{`${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`}</Text>
        <View style={[st.bar, { alignSelf: 'stretch' }]}>
          <View style={[st.barFill, { width: `${((total - left) / total) * 100}%` }]} />
        </View>
        <Body muted style={{ fontSize: 12 }}>{`${o.studentFirstName ?? 'Student'} · at the pin since ${o.arrivedAt ? clock(o.arrivedAt) : '—'}`}</Body>
      </Card>
      <Card>
        <View style={st.row}>
          <IconBadge name="phone-outgoing-outline" />
          <View style={{ flex: 1 }}>
            <Text style={st.place}>Call the student</Text>
            <Body muted>{`Calls made: ${calls} of ${RIDER_RULES.callsBeforeUndelivered}`}</Body>
          </View>
          <View style={{ flexDirection: 'row', gap: 4 }}>
            {Array.from({ length: RIDER_RULES.callsBeforeUndelivered }, (_, i) => (
              <Icon key={i} name={i < calls ? 'check-circle' : 'circle-outline'} size={20} color={i < calls ? colors.success : colors.border} />
            ))}
          </View>
        </View>
        <Button label={`Call ${o.studentFirstName ?? 'student'}`} icon="phone-outline" kind="secondary" onPress={p.onCall} />
        <Body muted style={{ fontSize: 12 }}>
          Call at least 2 times. If the 10 minutes end with no answer, mark the order Undelivered.
        </Body>
      </Card>
      <Messages error={p.error} note={p.note} />
      {over && enoughCalls && (
        <Banner icon="camera-off-outline">Photo at the spot comes with photo upload (a later phase). For now, mark the order Undelivered.</Banner>
      )}
      <Button label="Mark Undelivered" icon="close-circle-outline" kind="danger" disabled={!over || !enoughCalls} busy={p.busy} onPress={p.onUndelivered} />
      <Button label="Student came · deliver now" icon="account-check-outline" kind="secondary" onPress={() => setCame(true)} />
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
  if (!open) return <Button label="Can’t do this order?" icon="undo-variant" kind="ghost" small onPress={() => setOpen(true)} />;
  return (
    <Card>
      <Text style={st.place}>Why can’t you do it?</Text>
      <Body muted style={{ fontSize: 13 }}>
        The order goes back to other riders at once. Allowed only before pick up.
      </Body>
      <Button label="Bike problem" icon="motorbike-off" kind="secondary" small busy={act.isPending} onPress={() => send('bike_problem')} />
      <Button label="Emergency" icon="alert-outline" kind="secondary" small busy={act.isPending} onPress={() => send('emergency')} />
      <TextInput value={other} onChangeText={(t) => setOther(t.slice(0, 200))} placeholder="Other reason…" placeholderTextColor="#9B98AE" style={st.input} />
      <Button label="Send other reason" kind="secondary" small disabled={other.trim().length < 3} busy={act.isPending} onPress={() => send('other', other.trim())} />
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
  if (!open) return <Button label="Problem at the shop?" icon="alert-circle-outline" kind="secondary" small style={{ flex: 1 }} onPress={() => setOpen(true)} />;
  return (
    <View style={{ flex: 1, gap: 8 }}>
      {sent ? (
        <Banner tone="green">Momu has been told and will call you.</Banner>
      ) : (
        <>
          <Button label="Shop is closed" kind="secondary" small onPress={() => void send('shop_closed')} />
          <Button label="Food not ready after a long wait" kind="secondary" small onPress={() => void send('food_late')} />
          <Button label="Wrong packet" kind="secondary" small onPress={() => void send('wrong_packet')} />
        </>
      )}
      {error && <Banner tone="red">{error}</Banner>}
      <Button label={sent ? 'OK' : 'Go back'} kind="ghost" small onPress={() => setOpen(false)} />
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
    <Screen>
      <View style={[st.resultTop, { backgroundColor: ok ? colors.brandDeep : colors.amberTint }]}>
        <View style={[st.resultIcon, { backgroundColor: ok ? colors.accent : '#FFFFFF' }]}>
          <Icon name={ok ? 'check-bold' : 'package-variant-closed-remove'} size={44} color={ok ? colors.brandDeep : colors.amberInk} />
        </View>
        <Text style={[st.resultTitle, { color: ok ? '#FFFFFF' : colors.amberInk }]}>{ok ? 'Delivered!' : 'Marked Undelivered'}</Text>
        <Text style={[st.resultPay, { color: ok ? colors.accent : colors.amberInk }]}>{`+${rupees(result.payPaise)}`}</Text>
        <Text style={{ fontFamily: font.regular, fontSize: 13, color: ok ? '#D6CEFF' : colors.amberInk }}>{`Order #${result.orderNo}`}</Text>
      </View>
      {ok && result.cashPaise > 0 && <Banner tone="green" icon="wallet-outline">{`${cash(result.cashPaise)} cash added to “Cash with you”.`}</Banner>}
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
            <Label>Today’s earnings</Label>
            <Text style={st.big}>{rupees(me.data.today.earningsPaise)}</Text>
            <Body muted style={{ fontSize: 12 }}>{`${me.data.today.orders} order${me.data.today.orders === 1 ? '' : 's'}`}</Body>
          </Card>
          <Card style={{ flex: 1, gap: 2 }}>
            <Label>Cash with you</Label>
            <Text style={st.big}>{cash(me.data.cashHeldPaise)}</Text>
            <Body muted style={{ fontSize: 12 }}>{`of ${rupees(me.data.cashLimitPaise)}`}</Body>
          </Card>
        </Row>
      )}
      <Button label="Back to home" icon="home-outline" onPress={onClose} />
    </Screen>
  );
}

const st = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  overlay: { position: 'absolute', left: 0, right: 0, top: 0 },
  overlayRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingTop: 8 },
  navFab: { position: 'absolute', right: 14 },
  navBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 44, paddingHorizontal: 16, borderRadius: radius.pill, backgroundColor: colors.accent },
  navText: { fontFamily: font.bold, fontSize: 14, color: colors.ink },
  sheet: { flex: 1, marginTop: -24, backgroundColor: colors.background, borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  sheetBody: { padding: 16, paddingTop: 8, gap: 12, paddingBottom: 32 },
  handle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border, marginBottom: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { fontFamily: font.title, fontSize: 22, lineHeight: 28, color: colors.ink },
  sub: { fontFamily: font.regular, fontSize: 12, color: colors.muted },
  pay: { fontFamily: font.title, fontSize: 24, lineHeight: 28, color: colors.brandDeep },
  place: { fontFamily: font.semibold, fontSize: 16, lineHeight: 22, color: colors.ink },
  notes: { backgroundColor: colors.amberTint, borderRadius: 12, padding: 10, gap: 6 },
  noteText: { fontFamily: font.semibold, fontSize: 13, lineHeight: 18, color: colors.amberInk, flex: 1 },
  readyLine: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12 },
  readyText: { fontFamily: font.semibold, fontSize: 14, color: colors.ink, flex: 1 },
  wait: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.amberTint, borderRadius: 18, padding: 14 },
  items: { backgroundColor: colors.background, borderRadius: 12, padding: 10, gap: 6 },
  itemRow: { flexDirection: 'row', gap: 8 },
  qty: { fontFamily: font.bold, fontSize: 14, color: colors.brandDeep, minWidth: 26 },
  itemName: { fontFamily: font.regular, fontSize: 14, color: colors.ink, flex: 1 },
  check: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 },
  box: { width: 26, height: 26, borderRadius: 8, borderWidth: 2, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' },
  boxOn: { backgroundColor: colors.brand, borderColor: colors.brand },
  checkText: { fontFamily: font.semibold, fontSize: 14, color: colors.ink, flex: 1 },
  cashCard: { backgroundColor: colors.redTint, borderRadius: 18, padding: 14, gap: 8, borderWidth: 1.5, borderColor: 'transparent' },
  cash: { fontFamily: font.title, fontSize: 32, lineHeight: 38, color: colors.redInk },
  codeRow: { flexDirection: 'row', justifyContent: 'center', gap: 12 },
  codeBox: { width: 58, height: 66, borderRadius: 14, borderWidth: 2, borderColor: colors.border, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  codeBoxFilled: { borderColor: colors.brandDeep },
  codeBoxOn: { borderColor: colors.brand, backgroundColor: colors.brandTint },
  codeDigit: { fontFamily: font.bold, fontSize: 28, color: colors.ink },
  codeInput: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, opacity: 0.011, color: 'transparent', fontSize: 1 },
  clock: { fontFamily: font.title, fontSize: 56, lineHeight: 64, color: colors.ink },
  bar: { height: 6, borderRadius: 3, backgroundColor: colors.line, overflow: 'hidden' },
  barFill: { height: 6, borderRadius: 3, backgroundColor: colors.brand },
  input: { minHeight: 46, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: 12, fontFamily: font.regular, fontSize: 14, color: colors.ink },
  resultTop: { borderRadius: 24, alignItems: 'center', paddingVertical: 28, paddingHorizontal: 16, gap: 6 },
  resultIcon: { width: 84, height: 84, borderRadius: 42, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  resultTitle: { fontFamily: font.title, fontSize: 28, lineHeight: 34 },
  resultPay: { fontFamily: font.title, fontSize: 40, lineHeight: 46 },
  big: { fontFamily: font.title, fontSize: 24, lineHeight: 30, color: colors.ink },
});
