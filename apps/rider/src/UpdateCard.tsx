import { Linking, StyleSheet, Text, View } from 'react-native';
import { colors } from '@momu/tokens';
import { APP_VERSION } from './config';
import type { AppInfo } from './types';
import { Banner, Body, Button, Card, font, IconBadge } from './ui';

/**
 * "Please update" (doc 03 R-APP-01). The app is installed by hand, so Momu tells the rider
 * when a newer one is out. Too old: a big card, and Available stays locked until it is
 * updated. Newer one out but this one still works: a small reminder.
 */
export function UpdateCard({ app }: { app: AppInfo | undefined }) {
  if (!app || (!app.updateRequired && !app.updateAvailable)) return null;
  const open = () => app.downloadUrl && void Linking.openURL(app.downloadUrl);

  if (!app.updateRequired) {
    return (
      <Banner icon="download-circle-outline">
        <Text style={st.small}>
          {`A new Momu Rider (${app.latestVersion}) is out. `}
          {app.downloadUrl ? (
            <Text style={st.link} onPress={open} accessibilityRole="link">
              Download it
            </Text>
          ) : (
            'Ask Momu for it.'
          )}
        </Text>
      </Banner>
    );
  }

  return (
    <Card style={st.card}>
      <View style={st.row}>
        <IconBadge name="cellphone-arrow-down" bg={colors.redTint} color={colors.redInk} />
        <View style={{ flex: 1 }}>
          <Text style={st.title}>Update Momu Rider</Text>
          <Text style={st.sub}>नया ऐप डाउनलोड करें</Text>
        </View>
      </View>
      <Body style={{ fontSize: 14 }}>
        {`This app (${app.version ?? APP_VERSION}) is too old. Install version ${app.minVersion} or newer to go Available. Orders you already have still work.`}
      </Body>
      {app.downloadUrl ? (
        <Button label="Download the new app" icon="download" onPress={open} />
      ) : (
        <Body muted style={{ fontSize: 13 }}>
          Call Momu to get the new app.
        </Body>
      )}
    </Card>
  );
}

const st = StyleSheet.create({
  card: { gap: 10, borderWidth: 1.5, borderColor: colors.red },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { fontFamily: font.bold, fontSize: 17, color: colors.ink },
  sub: { fontFamily: font.regular, fontSize: 13, color: colors.muted },
  small: { fontFamily: font.regular, fontSize: 13, lineHeight: 18, color: colors.amberInk },
  link: { fontFamily: font.bold, textDecorationLine: 'underline' },
});
