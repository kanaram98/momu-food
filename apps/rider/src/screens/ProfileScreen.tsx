import { StyleSheet, Text, View } from 'react-native';
import Constants from 'expo-constants';
import { colors } from '@momu/tokens';
import { errorText, logout } from '../api';
import { firstName, maskPhone } from '../format';
import { useMe } from '../queries';
import { Banner, Body, Button, Card, font, Line, Loading, Pill, Screen, TopBar } from '../ui';

/** Hides most of a value: "RJ14 TS 0031" -> "RJ14 •• ••31". */
const maskEnd = (v: string, keep = 2) => `${v.slice(0, 4)} •• ••${v.slice(-keep)}`;
const maskUpi = (v: string) => {
  const [name, bank] = v.split('@');
  return `${(name ?? '').slice(0, 5)}••@${bank ?? ''}`;
};

/** Screen 15 (prototype Rider-Profile): documents, bike, UPI. Changes are made by Momu. */
export function ProfileScreen({ onSetup }: { onSetup: () => void }) {
  const me = useMe();
  if (!me.data) return me.error ? <Banner tone="red">{errorText(me.error)}</Banner> : <Loading />;
  const r = me.data;
  const kyc =
    r.kycStatus === 'verified' ? (
      <Pill label="Verified" />
    ) : r.kycStatus === 'rejected' ? (
      <Pill label="Not accepted" tone="red" />
    ) : (
      <Pill label="Being checked" tone="amber" />
    );

  return (
    <Screen header={<TopBar title="Profile" />}>
      <Card style={st.head}>
        <View style={st.avatar}>
          <Text style={st.avatarText}>{firstName(r.name).charAt(0)}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={st.name}>{r.name ?? 'Rider'}</Text>
          <Body muted style={{ fontSize: 13 }}>
            Rider {r.code} · {maskPhone(r.phone)}
          </Body>
        </View>
      </Card>

      <Card style={{ gap: 0, paddingVertical: 4 }}>
        <Line label="Documents (licence, Aadhaar)" value={kyc} />
        <Line label="Police verification" value="Not decided yet" />
        <Line label="Bike number" value={maskEnd(r.bikeNo)} />
        <Line label="UPI for daily pay" value={maskUpi(r.upiId)} />
        <Line label="Emergency contact" value={`••••${r.emergencyPhone.slice(-4)}`} last />
      </Card>
      <Body muted style={{ fontSize: 13 }}>
        To change any of these, call Momu. Momu checks and updates them.
      </Body>

      <Card>
        <Text style={st.cardTitle}>How Momu uses your location</Text>
        <Body muted style={{ fontSize: 13 }}>
          Only while Available (about every 45 seconds) or on a Momu order (more often). Never while Busy or Offline.
        </Body>
      </Card>

      <Button label="Phone settings for offers" kind="secondary" onPress={onSetup} />
      <Body muted style={{ fontSize: 12, textAlign: 'center' }}>
        App version {Constants.expoConfig?.version ?? '?'} · Hindi screens come later
      </Body>
      <Button label="Log out" kind="ghost" onPress={() => void logout()} />
    </Screen>
  );
}

const st = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.greenTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontFamily: font.bold, fontSize: 22, color: colors.deepGreen },
  name: { fontFamily: font.title, fontSize: 22, lineHeight: 26, color: colors.ink },
  cardTitle: { fontFamily: font.semibold, fontSize: 14, color: colors.ink },
});
