import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { RIDER_RULES } from '@momu/shared';
import { colors, radius } from '@momu/tokens';
import { errorText } from '../api';
import { clock } from '../format';
import { useAreas, useMe, useSetHeading } from '../queries';
import { MapView } from '../map/MapView';
import { Banner, Body, Button, font, Icon, Loading, Screen, shadow, Title, TopBar } from '../ui';

/** Screen 3 (prototype Rider-Heading): "Heading to" — orders on that route are offered first. */
export function HeadingScreen({ onBack }: { onBack: () => void }) {
  const me = useMe();
  const areas = useAreas();
  const setHeading = useSetHeading();
  const current = me.data?.heading ?? null;
  const [pick, setPick] = useState<string | null>(current?.areaId ?? null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => setPick(current?.areaId ?? null), [current?.areaId]);

  const picked = areas.data?.find((a) => a.id === pick);
  const save = (areaId: string | null) =>
    setHeading.mutate(areaId, { onSuccess: onBack, onError: (e) => setError(errorText(e)) });

  return (
    <Screen header={<TopBar title="Heading to" onBack={onBack} />}>
      <Title>
        Where are you going? <Text style={{ fontSize: 18 }}>· किधर?</Text>
      </Title>
      <Body muted>Going somewhere anyway, maybe on a Zomato trip? Pick the area. Momu offers you orders on that route first.</Body>
      {current && <Banner tone="green" icon="navigation-variant">{`Now: ${current.name}, until ${clock(current.until)}`}</Banner>}
      {picked && (
        <MapView marks={[]} area={{ lat: picked.lat, lng: picked.lng, radiusM: picked.radiusM }} style={[st.map, shadow]} />
      )}

      {!areas.data ? (
        areas.error ? <Banner tone="red">{errorText(areas.error)}</Banner> : <Loading />
      ) : (
        <View style={{ gap: 8 }}>
          {areas.data.map((a) => {
            const on = pick === a.id;
            return (
              <Pressable
                key={a.id}
                onPress={() => setPick(a.id)}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                style={[st.row, on && st.rowOn]}
              >
                <Icon name={on ? 'map-marker-radius' : 'map-marker-outline'} size={24} color={on ? colors.green : colors.muted} />
                <Text style={[st.rowText, { flex: 1 }]}>{a.name}</Text>
                <View style={[st.radio, on && st.radioOn]}>{on && <View style={st.radioDot} />}</View>
              </Pressable>
            );
          })}
        </View>
      )}

      <Body muted style={{ fontSize: 12, lineHeight: 17 }}>
        {`Your choice clears by itself after ${RIDER_RULES.headingExpiryMin} minutes. The area names are samples; Momu will set the final list.`}
      </Body>
      {error && <Banner tone="red">{error}</Banner>}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button label="Clear" icon="close" kind="secondary" style={{ flex: 1 }} disabled={!current} busy={setHeading.isPending && !pick} onPress={() => save(null)} />
        <Button
          label="Save"
          icon="check"
          style={{ flex: 2 }}
          disabled={!pick || pick === current?.areaId}
          busy={setHeading.isPending && !!pick}
          onPress={() => save(pick)}
        />
      </View>
    </Screen>
  );
}

const st = StyleSheet.create({
  row: {
    minHeight: 56,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  rowOn: { borderColor: colors.green, backgroundColor: colors.greenTint },
  map: { height: 170, borderRadius: 18 },
  rowText: { fontFamily: font.semibold, fontSize: 16, color: colors.ink },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  radioOn: { borderColor: colors.green },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.green },
});
