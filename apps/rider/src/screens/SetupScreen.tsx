import { useCallback, useEffect, useState } from 'react';
import { AppState, Platform, StyleSheet, Text, View } from 'react-native';
import * as IntentLauncher from 'expo-intent-launcher';
import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import { askBackgroundLocation, backgroundAllowed } from '../background';
import { colors, radius } from '@momu/tokens';
import { load, save } from '../storage';
import { useMe } from '../queries';
import { useOfferSoundTest } from '../sound';
import { Banner, Body, Button, Card, font, Icon, IconBadge, Screen, TopBar, type IconName } from '../ui';

const onAndroid = Platform.OS === 'android';
const onWeb = Platform.OS === 'web';
const TICKS_KEY = 'momu.rider.setup';

type StepId = 'location' | 'notifications' | 'battery' | 'autostart' | 'sound';
interface Step {
  id: StepId;
  title: string;
  help: string;
  action: string;
  icon: IconName;
}

const STEPS: Step[] = [
  {
    id: 'location',
    title: 'Allow location all the time',
    help: 'Choose “Allow all the time”, so offers reach you while Zomato is open. Used only while Available or on a Momu order',
    action: 'Allow',
    icon: 'map-marker-outline',
  },
  { id: 'notifications', title: 'Allow notifications', help: 'So order offers can reach you', action: 'Allow', icon: 'bell-outline' },
  { id: 'battery', title: 'Turn off battery saving', help: 'For Momu Rider only. Find Momu Rider, choose “Don’t optimise”', action: 'Open', icon: 'battery-heart-variant' },
  {
    id: 'autostart',
    title: 'Allow auto-start',
    help: 'Xiaomi, Realme, Vivo, Oppo: Settings → Apps → Momu Rider → Auto-start on. Samsung: Battery → “Never sleeping apps”',
    action: 'I did this',
    icon: 'rocket-launch-outline',
  },
  { id: 'sound', title: 'Test the offer sound', help: 'Turn the volume up: this is how a new Momu order sounds', action: 'Play', icon: 'volume-high' },
];

/**
 * First-time setup (prototype Rider-Setup): documents status and the phone settings that
 * let offers reach the rider while the Zomato app is open.
 * Location and notifications are checked for real. Battery saving and auto-start can't be
 * read by an app on every phone brand, so the rider ticks them after doing them.
 * Location needs "Allow all the time" on phones, so offers ring with the screen off (background.ts).
 */
export function SetupScreen({ onDone, onBack }: { onDone: () => void; onBack?: () => void }) {
  const me = useMe();
  const playSound = useOfferSoundTest();
  const [done, setDone] = useState<Record<StepId, boolean>>({
    location: false,
    notifications: false,
    battery: !onAndroid, // only Android phones have these settings
    autostart: !onAndroid,
    sound: false,
  });

  const refresh = useCallback(async () => {
    const ticks = JSON.parse((await load(TICKS_KEY)) ?? '{}') as Partial<Record<StepId, boolean>>;
    const loc = await Location.getForegroundPermissionsAsync().catch(() => null);
    const always = await backgroundAllowed();
    const notif = onWeb ? null : await Notifications.getPermissionsAsync().catch(() => null);
    setDone((d) => ({
      ...d,
      location: loc?.status === 'granted' && always,
      notifications: onWeb ? true : notif?.status === 'granted',
      battery: onAndroid ? !!ticks.battery : true,
      autostart: onAndroid ? !!ticks.autostart : true,
      sound: !!ticks.sound,
    }));
  }, []);

  useEffect(() => {
    void refresh();
    // Check again when the rider comes back from the phone's settings.
    const sub = AppState.addEventListener('change', (s) => s === 'active' && void refresh());
    return () => sub.remove();
  }, [refresh]);

  async function tick(id: StepId) {
    const ticks = JSON.parse((await load(TICKS_KEY)) ?? '{}') as Record<string, boolean>;
    await save(TICKS_KEY, JSON.stringify({ ...ticks, [id]: true }));
  }

  async function act(step: Step) {
    if (step.id === 'location') await askBackgroundLocation();
    if (step.id === 'notifications') await Notifications.requestPermissionsAsync().catch(() => null);
    if (step.id === 'battery') {
      await IntentLauncher.startActivityAsync(IntentLauncher.ActivityAction.IGNORE_BATTERY_OPTIMIZATION_SETTINGS).catch(() => null);
      await tick('battery');
    }
    if (step.id === 'autostart') await tick('autostart');
    if (step.id === 'sound') {
      playSound();
      await tick('sound');
    }
    await refresh();
  }

  const left = STEPS.filter((x) => !done[x.id]).length;
  const verified = me.data?.kycStatus === 'verified';
  const ready = verified && left === 0;

  return (
    <Screen header={<TopBar title="Get ready to ride" onBack={onBack} />}>
      {me.data && (
        <Card style={{ backgroundColor: verified ? colors.brandTint : colors.amberTint }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Icon name={verified ? 'shield-check' : me.data.kycStatus === 'rejected' ? 'shield-alert-outline' : 'shield-search'} size={26} color={verified ? colors.brandDeep : colors.amberInk} />
            <Text style={[st.kycTitle, { color: verified ? colors.brandDeep : colors.amberInk }]}>
              {verified ? 'Documents verified' : me.data.kycStatus === 'rejected' ? 'Documents not accepted' : 'Documents being checked'}
            </Text>
          </View>
          <Body style={{ color: verified ? colors.brandDeep : colors.amberInk, fontSize: 13 }}>
            {verified
              ? 'Momu has checked your papers. You can go Available.'
              : me.data.kycStatus === 'rejected'
                ? 'Please call Momu about your documents.'
                : 'Momu is checking your papers. You can look around, but you can’t go Available yet.'}
          </Body>
          <Body style={{ color: verified ? colors.brandDeep : colors.amberInk, fontSize: 12 }}>
            Driving licence · Aadhaar · bike number · UPI ID · emergency contact
          </Body>
        </Card>
      )}

      <Body>Phone settings, so offers reach you even while the Zomato app is open:</Body>

      {STEPS.map((step) => {
        const ok = done[step.id];
        const notHere = !onAndroid && (step.id === 'battery' || step.id === 'autostart');
        return (
          <Card key={step.id} style={st.step}>
            <IconBadge name={step.icon} bg={ok ? colors.brandTint : colors.background} color={ok ? colors.brandDeep : colors.muted} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={st.stepTitle}>{step.title}</Text>
              <Body muted style={{ fontSize: 12, lineHeight: 16 }}>
                {notHere ? 'Only needed on Android phones' : onWeb && step.id === 'notifications' ? 'Not needed in the web preview' : step.help}
              </Body>
            </View>
            {ok ? <Icon name="check-circle" size={26} color={colors.success} /> : <Button label={step.action} small onPress={() => void act(step)} style={st.stepButton} />}
          </Card>
        );
      })}

      {onWeb && <Banner>Web preview: the real phone settings are checked in the Android app.</Banner>}

      <Button
        label={ready ? 'All set · go to home' : !verified ? 'Go to home (Available stays locked)' : `Finish the ${left} setting${left === 1 ? '' : 's'} left`}
        kind={ready || !verified ? 'primary' : 'secondary'}
        onPress={onDone}
        disabled={verified && left > 0}
      />
    </Screen>
  );
}

const st = StyleSheet.create({
  kycTitle: { fontFamily: font.bold, fontSize: 16 },
  step: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  stepTitle: { fontFamily: font.semibold, fontSize: 14, color: colors.ink },
  stepButton: { minHeight: 40, paddingHorizontal: 14, borderRadius: radius.pill },
});
