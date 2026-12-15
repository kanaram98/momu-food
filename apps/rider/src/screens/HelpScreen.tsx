import { useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, radius } from '@momu/tokens';
import { errorText } from '../api';
import { MOMU_HELPLINE, TEST_MODE } from '../config';
import { currentLocation } from '../location';
import { useMe, useSos } from '../queries';
import { Banner, Body, Button, Card, font, Icon, IconBadge, Screen, TopBar } from '../ui';

/** Phone calls go out only in the real app; test builds never dial (the numbers are fake). */
function call(number: string, setNote: (n: string) => void) {
  if (TEST_MODE) return setNote(`Test mode: no call is made (would call ${number}).`);
  if (!number) return setNote('Momu’s helpline number is not set yet.');
  void Linking.openURL(`tel:${number}`);
}

/** Screen 14 (prototype Rider-Help): report an accident, call Momu, report a problem. */
export function HelpScreen({ onBack }: { onBack: () => void }) {
  const me = useMe();
  const sos = useSos();
  const [sentAt, setSentAt] = useState<string | null>(null);
  const [problem, setProblem] = useState('');
  const [problemSent, setProblemSent] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function report(kind: 'accident' | 'problem') {
    setError(null);
    const fix = await currentLocation(); // send even without a location: Momu calls back
    const location = 'fix' in fix ? { lat: fix.fix.lat, lng: fix.fix.lng } : undefined;
    sos.mutate(
      { kind, location, note: kind === 'problem' ? problem : undefined },
      {
        onSuccess: (r) => {
          if (kind === 'accident') setSentAt(new Date(r.at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }));
          else {
            setProblem('');
            setProblemSent(true);
          }
        },
        onError: (e) => setError(`${errorText(e)}. Please call Momu.`),
      },
    );
  }

  const emergency = me.data?.emergencyPhone ?? '';

  return (
    <Screen header={<TopBar title="Help and SOS · मदद" onBack={onBack} />}>
      {sentAt ? (
        <Card style={{ backgroundColor: colors.redTint }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Icon name="shield-alert" size={26} color={colors.redInk} />
            <Text style={[st.big, { color: colors.redInk }]}>Momu has been alerted</Text>
          </View>
          <Body style={{ color: colors.redInk }}>
            Your report and location were sent at {sentAt}. Someone will call you. Stay safe.
          </Body>
          <Button label="Sent by mistake? Call Momu" kind="secondary" onPress={() => call(MOMU_HELPLINE, setNote)} />
        </Card>
      ) : (
        <Pressable
          onPress={() => void report('accident')}
          disabled={sos.isPending}
          accessibilityRole="button"
          style={({ pressed }) => [st.sos, { opacity: sos.isPending ? 0.6 : pressed ? 0.85 : 1 }]}
        >
          <View style={st.sosIcon}>
            <Icon name="alarm-light" size={30} color={colors.red} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={st.sosTitle}>{sos.isPending ? 'Sending…' : 'Report accident'}</Text>
            <Text style={st.sosSub}>दुर्घटना की खबर दें · Momu gets your location at once</Text>
          </View>
        </Pressable>
      )}

      {TEST_MODE && <Banner>Test mode: reports go to the test server’s log. Admin alerts come with the admin app.</Banner>}

      <Pressable style={st.row} onPress={() => call(MOMU_HELPLINE, setNote)} accessibilityRole="button">
        <IconBadge name="headset" />
        <View style={{ flex: 1 }}>
          <Text style={st.rowText}>Call Momu</Text>
          <Body muted style={{ fontSize: 12 }}>Order problems, payments, anything else</Body>
        </View>
        <Icon name="chevron-right" size={24} color={colors.muted} />
      </Pressable>
      <Pressable style={st.row} onPress={() => call(emergency, setNote)} accessibilityRole="button">
        <IconBadge name="account-heart-outline" bg={colors.redTint} color={colors.redInk} />
        <View style={{ flex: 1 }}>
          <Text style={st.rowText}>Call emergency contact</Text>
          {emergency ? <Body muted style={{ fontSize: 12 }}>{`••••${emergency.slice(-4)}`}</Body> : null}
        </View>
        <Icon name="chevron-right" size={24} color={colors.muted} />
      </Pressable>
      {note && <Banner>{note}</Banner>}

      <Card style={{ gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Icon name="message-alert-outline" size={22} color={colors.brandDeep} />
          <Text style={st.rowText}>Report a problem</Text>
        </View>
        <TextInput
          value={problem}
          onChangeText={(t) => {
            setProblem(t.slice(0, 300));
            setProblemSent(false);
          }}
          placeholder="What happened? (shop closed, bike problem …)"
          placeholderTextColor="#9B98AE"
          multiline
          style={st.input}
        />
        {problemSent && <Banner tone="green">Sent to Momu.</Banner>}
        <Button
          label="Send to Momu"
          icon="send-outline"
          kind="secondary"
          onPress={() => void report('problem')}
          disabled={problem.trim().length < 3}
          busy={sos.isPending}
        />
      </Card>
      {error && <Banner tone="red">{error}</Banner>}
    </Screen>
  );
}

const st = StyleSheet.create({
  sos: { backgroundColor: colors.red, borderRadius: 20, padding: 18, flexDirection: 'row', alignItems: 'center', gap: 14 },
  sosIcon: { width: 56, height: 56, borderRadius: 28, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  sosTitle: { fontFamily: font.bold, fontSize: 20, color: '#FFFFFF' },
  sosSub: { fontFamily: font.regular, fontSize: 13, color: '#FFE4E0' },
  big: { fontFamily: font.bold, fontSize: 18 },
  row: {
    minHeight: 68,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    boxShadow: '0 2px 12px rgba(42, 27, 110, 0.10)',
  },
  rowText: { fontFamily: font.bold, fontSize: 16, color: colors.ink },
  input: {
    minHeight: 80,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: 12,
    fontFamily: font.regular,
    fontSize: 14,
    color: colors.ink,
    textAlignVertical: 'top',
  },
});
