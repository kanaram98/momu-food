import { useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, radius } from '@momu/tokens';
import { errorText } from '../api';
import { MOMU_HELPLINE, TEST_MODE } from '../config';
import { currentLocation } from '../location';
import { useMe, useSos } from '../queries';
import { Banner, Body, Button, Card, font, Screen, TopBar } from '../ui';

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
          <Text style={[st.big, { color: colors.redInk }]}>Momu has been alerted</Text>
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
          <Text style={st.sosTitle}>{sos.isPending ? 'Sending…' : 'Report accident'}</Text>
          <Text style={st.sosSub}>दुर्घटना की खबर दें · Momu gets your location at once</Text>
        </Pressable>
      )}

      {TEST_MODE && <Banner>Test mode: reports go to the test server’s log. Admin alerts come with the admin app.</Banner>}

      <Pressable style={st.row} onPress={() => call(MOMU_HELPLINE, setNote)} accessibilityRole="button">
        <Text style={st.rowText}>Call Momu</Text>
      </Pressable>
      <Pressable style={st.row} onPress={() => call(emergency, setNote)} accessibilityRole="button">
        <View>
          <Text style={st.rowText}>Call emergency contact</Text>
          {emergency ? <Body muted style={{ fontSize: 12 }}>{`••••${emergency.slice(-4)}`}</Body> : null}
        </View>
      </Pressable>
      {note && <Banner>{note}</Banner>}

      <Card style={{ gap: 10 }}>
        <Text style={st.rowText}>Report a problem</Text>
        <TextInput
          value={problem}
          onChangeText={(t) => {
            setProblem(t.slice(0, 300));
            setProblemSent(false);
          }}
          placeholder="What happened? (shop closed, bike problem …)"
          placeholderTextColor="#9AA59E"
          multiline
          style={st.input}
        />
        {problemSent && <Banner tone="green">Sent to Momu.</Banner>}
        <Button
          label="Send to Momu"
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
  sos: { backgroundColor: colors.red, borderRadius: radius.lg, padding: 18, gap: 4 },
  sosTitle: { fontFamily: font.bold, fontSize: 20, color: '#FFFFFF' },
  sosSub: { fontFamily: font.regular, fontSize: 13, color: '#FFE4E0' },
  big: { fontFamily: font.bold, fontSize: 18 },
  row: {
    minHeight: 64,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    justifyContent: 'center',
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
