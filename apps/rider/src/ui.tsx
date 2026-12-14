import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, radius } from '@momu/tokens';

/** Font names loaded in App.tsx (Baloo 2 for titles, Inter for text, as in the prototypes). */
export const font = {
  title: 'Baloo2_700Bold',
  regular: 'Inter_400Regular',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
} as const;

/** A screen: safe area, light background, scrolls when it is taller than the phone. */
export function Screen({ children, header, footer }: { children: ReactNode; header?: ReactNode; footer?: ReactNode }) {
  return (
    <SafeAreaView style={s.screen} edges={['top', 'left', 'right']}>
      {header}
      <ScrollView contentContainerStyle={s.body} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
      {footer}
    </SafeAreaView>
  );
}

/** White bar at the top with a title, and an optional back link and right-hand item. */
export function TopBar({ title, onBack, right }: { title: string; onBack?: () => void; right?: ReactNode }) {
  return (
    <View style={s.topBar}>
      {onBack && (
        <Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel="Back" style={s.back} hitSlop={10}>
          <Text style={s.backText}>‹</Text>
        </Pressable>
      )}
      <Text style={[s.title, { flex: 1 }]} numberOfLines={1}>
        {title}
      </Text>
      {right}
    </View>
  );
}

export function Title({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[s.title, style]}>{children}</Text>;
}

export function Body({ children, style, muted }: { children: ReactNode; style?: StyleProp<TextStyle>; muted?: boolean }) {
  return <Text style={[s.text, muted && { color: colors.muted }, style]}>{children}</Text>;
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.card, style]}>{children}</View>;
}

type BannerTone = 'amber' | 'green' | 'red';
const BANNER: Record<BannerTone, { bg: string; fg: string }> = {
  amber: { bg: colors.amberTint, fg: colors.amberInk },
  green: { bg: colors.greenTint, fg: colors.deepGreen },
  red: { bg: colors.redTint, fg: colors.redInk },
};

export function Banner({ tone = 'amber', children }: { tone?: BannerTone; children: ReactNode }) {
  const c = BANNER[tone];
  return (
    <View style={[s.banner, { backgroundColor: c.bg }]}>
      {typeof children === 'string' ? <Text style={[s.small, { color: c.fg }]}>{children}</Text> : children}
    </View>
  );
}

type ButtonKind = 'primary' | 'secondary' | 'danger' | 'ghost';

export function Button({
  label,
  onPress,
  kind = 'primary',
  disabled,
  busy,
  style,
}: {
  label: string;
  onPress: () => void;
  kind?: ButtonKind;
  disabled?: boolean;
  busy?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const look = {
    primary: { bg: colors.green, fg: '#FFFFFF', border: colors.green },
    secondary: { bg: colors.surface, fg: colors.green, border: colors.border },
    danger: { bg: colors.red, fg: '#FFFFFF', border: colors.red },
    ghost: { bg: 'transparent', fg: colors.green, border: 'transparent' },
  }[kind];
  const off = disabled || busy;
  return (
    <Pressable
      onPress={onPress}
      disabled={off}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!off, busy: !!busy }}
      style={({ pressed }) => [
        s.button,
        { backgroundColor: look.bg, borderColor: look.border, opacity: off ? 0.5 : pressed ? 0.85 : 1 },
        style,
      ]}
    >
      {busy ? <ActivityIndicator color={look.fg} /> : <Text style={[s.buttonText, { color: look.fg }]}>{label}</Text>}
    </Pressable>
  );
}

/** One label / value line, as on the Profile screen. */
export function Line({ label, value, last }: { label: string; value: ReactNode; last?: boolean }) {
  return (
    <View style={[s.line, last && { borderBottomWidth: 0 }]}>
      <Text style={s.text}>{label}</Text>
      {typeof value === 'string' ? <Text style={[s.text, { fontFamily: font.semibold }]}>{value}</Text> : value}
    </View>
  );
}

/** Small green or amber pill, e.g. "Verified". */
export function Pill({ label, tone = 'green' }: { label: string; tone?: 'green' | 'amber' | 'red' }) {
  const c = BANNER[tone];
  return <Text style={[s.pill, { backgroundColor: c.bg, color: c.fg }]}>{label}</Text>;
}

export function Loading() {
  return (
    <View style={s.center}>
      <ActivityIndicator color={colors.green} size="large" />
    </View>
  );
}

export const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  body: { padding: 16, gap: 12, flexGrow: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
  topBar: {
    backgroundColor: colors.surface,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  back: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  backText: { fontSize: 30, lineHeight: 32, color: colors.ink },
  title: { fontFamily: font.title, fontSize: 22, lineHeight: 28, color: colors.ink },
  text: { fontFamily: font.regular, fontSize: 14, lineHeight: 20, color: colors.ink },
  small: { fontFamily: font.regular, fontSize: 13, lineHeight: 18 },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: 14, gap: 8 },
  banner: { borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 10 },
  button: {
    minHeight: 52,
    borderRadius: radius.md,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  buttonText: { fontFamily: font.bold, fontSize: 16 },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 46,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF1EE',
    gap: 12,
  },
  pill: {
    fontFamily: font.bold,
    fontSize: 12,
    borderRadius: radius.pill,
    paddingHorizontal: 9,
    paddingVertical: 3,
    overflow: 'hidden',
  },
});
