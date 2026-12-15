import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, radius } from '@momu/tokens';
import { api, errorText, setToken } from '../api';
import { TEST_MODE } from '../config';
import { Banner, Body, Button, Card, font, Icon, shadowStrong, type IconName } from '../ui';

const PERKS: [IconName, string][] = [
  ['cash-fast', 'Daily pay to your UPI'],
  ['navigation-variant-outline', 'Orders on your route'],
  ['hand-okay', 'Skip any order, no penalty'],
];

/** Screen 1 (prototype Rider-Login): phone number, then the 6-digit OTP. */
export function LoginScreen({ onLoggedIn }: { onLoggedIn: () => void }) {
  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [demoCode, setDemoCode] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [wait, setWait] = useState(0); // seconds before "Resend" works

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  async function sendOtp() {
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ demoCode?: string }>('/auth/otp/request', {
        method: 'POST',
        body: { phone, app: 'rider' },
      });
      setDemoCode(r.demoCode);
      setCode('');
      setStep('otp');
      setWait(30);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  async function verify() {
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ token: string }>('/auth/otp/verify', {
        method: 'POST',
        body: { phone, app: 'rider', code },
      });
      await setToken(r.token);
      onLoggedIn();
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={st.root}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={st.inner}>
        <View style={st.brand}>
          <View style={[st.mark, shadowStrong]}>
            <Icon name="moped" size={40} color={colors.brandDeep} />
          </View>
          <Text style={st.logo}>
            Momu <Text style={{ color: colors.accent }}>Rider</Text>
          </Text>
          <Text style={st.tag}>Extra money on the same roads. Paid every day.</Text>
          <Text style={st.tagHi}>उसी रास्ते पर, ज़्यादा कमाई</Text>
          {step === 'phone' && (
            <View style={st.perks}>
              {PERKS.map(([icon, text]) => (
                <View key={text} style={st.perk}>
                  <Icon name={icon} size={16} color={colors.accent} />
                  <Text style={st.perkText}>{text}</Text>
                </View>
              ))}
            </View>
          )}
        </View>

        <Card style={{ gap: 12 }}>
          {step === 'phone' ? (
            <>
              <Text style={st.label}>Your phone number · मोबाइल नंबर</Text>
              <View style={st.phoneRow}>
                <View style={st.prefixBox}>
                  <Icon name="phone" size={18} color={colors.brandDeep} />
                  <Text style={st.prefix}>+91</Text>
                </View>
                <TextInput
                  value={phone}
                  onChangeText={(t) => setPhone(t.replace(/\D/g, '').slice(0, 10))}
                  keyboardType="number-pad"
                  placeholder="10-digit number"
                  placeholderTextColor="#9B98AE"
                  style={[st.input, { flex: 1, minWidth: 0 }]}
                  autoFocus
                  accessibilityLabel="Phone number"
                />
              </View>
              <Body muted style={{ fontSize: 13 }}>
                Only riders registered with Momu can log in.
              </Body>
              {TEST_MODE && (
                <Banner>
                  {'Test numbers (fake): 9000000031 and 9000000032 (verified) · 9000000033 (documents pending)'}
                </Banner>
              )}
              {error && <Banner tone="red">{error}</Banner>}
              <Button label="Send OTP" icon="message-processing-outline" onPress={sendOtp} busy={busy} disabled={phone.length !== 10} />
            </>
          ) : (
            <>
              <Text style={st.label}>Enter the 6-digit OTP</Text>
              <Body muted style={{ fontSize: 13 }}>
                Sent to +91 {phone} ·{' '}
                <Text style={st.link} onPress={() => setStep('phone')} accessibilityRole="link">
                  Change
                </Text>
              </Body>
              <TextInput
                value={code}
                onChangeText={(t) => setCode(t.replace(/\D/g, '').slice(0, 6))}
                keyboardType="number-pad"
                placeholder="••••••"
                placeholderTextColor="#9B98AE"
                style={[st.input, st.otp]}
                autoFocus
                textContentType="oneTimeCode"
                autoComplete="sms-otp"
                accessibilityLabel="OTP"
              />
              {demoCode && <Banner tone="green">{`Test mode: your OTP is ${demoCode} (no SMS is sent)`}</Banner>}
              {error && <Banner tone="red">{error}</Banner>}
              <Button label="Verify and log in" icon="login" onPress={verify} busy={busy} disabled={code.length !== 6} />
              <Button
                label={wait > 0 ? `Resend OTP in 0:${String(wait).padStart(2, '0')}` : 'Resend OTP'}
                kind="ghost"
                onPress={sendOtp}
                disabled={wait > 0 || busy}
              />
              <Body muted style={{ fontSize: 12, textAlign: 'center' }}>
                OTP works for 5 minutes. You stay logged in, so offers keep coming.
              </Body>
            </>
          )}
        </Card>

        <Text style={st.join}>Want to ride with Momu? Call Momu to join.</Text>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const st = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.brandDeep },
  inner: { flex: 1, padding: 20, justifyContent: 'center', gap: 20 },
  brand: { alignItems: 'center', gap: 4 },
  mark: { width: 76, height: 76, borderRadius: 24, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  perks: { marginTop: 14, gap: 8, alignSelf: 'stretch', paddingHorizontal: 24 },
  perk: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  perkText: { fontFamily: font.semibold, fontSize: 14, color: '#FFFFFF' },
  prefixBox: { flexShrink: 0, flexDirection: 'row', alignItems: 'center', gap: 4, height: 52, paddingHorizontal: 12, borderRadius: radius.md, backgroundColor: colors.brandTint },
  logo: { fontFamily: font.title, fontSize: 38, lineHeight: 46, color: '#FFFFFF' },
  tag: { fontFamily: font.semibold, fontSize: 15, color: '#FFFFFF', textAlign: 'center' },
  tagHi: { fontFamily: font.regular, fontSize: 14, color: '#D6CEFF' },
  label: { fontFamily: font.semibold, fontSize: 14, color: colors.ink },
  phoneRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  prefix: { fontFamily: font.bold, fontSize: 18, color: colors.ink },
  input: {
    height: 52,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    fontFamily: font.bold,
    fontSize: 18,
    color: colors.ink,
    backgroundColor: '#FFFFFF',
  },
  otp: { letterSpacing: 10, textAlign: 'center', fontSize: 24 },
  link: { color: colors.brand, fontFamily: font.bold },
  join: { fontFamily: font.regular, fontSize: 14, color: '#D6CEFF', textAlign: 'center' },
});
