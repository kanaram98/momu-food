import { useEffect, useMemo, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Animated,
  PanResponder,
  Platform,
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
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, radius } from '@momu/tokens';

/** Font names loaded in App.tsx (Baloo 2 for titles, Inter for text, as in the prototypes). */
export const font = {
  title: 'Baloo2_700Bold',
  regular: 'Inter_400Regular',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
} as const;

/** Soft card shadow (works on Android, iPhone and the web preview). */
export const shadow = { boxShadow: '0 2px 12px rgba(42, 27, 110, 0.10)' } as const;
export const shadowStrong = { boxShadow: '0 6px 24px rgba(42, 27, 110, 0.22)' } as const;

export type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

/** Material icons (free, part of Expo). */
export function Icon({ name, size = 22, color = colors.ink, style }: { name: IconName; size?: number; color?: string; style?: StyleProp<TextStyle> }) {
  return <MaterialCommunityIcons name={name} size={size} color={color} style={style} />;
}

/** An icon in a soft round background, e.g. in a list row or a card title. */
export function IconBadge({ name, bg = colors.brandTint, color = colors.brandDeep, size = 40 }: { name: IconName; bg?: string; color?: string; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={name} size={size * 0.55} color={color} />
    </View>
  );
}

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

/** White bar at the top with a title, and an optional back arrow and right-hand item. */
export function TopBar({ title, sub, onBack, right }: { title: string; sub?: string; onBack?: () => void; right?: ReactNode }) {
  return (
    <View style={s.topBar}>
      {onBack && <RoundButton icon="arrow-left" label="Back" onPress={onBack} />}
      <View style={{ flex: 1 }}>
        <Text style={s.title} numberOfLines={1}>
          {title}
        </Text>
        {sub && (
          <Text style={s.topSub} numberOfLines={1}>
            {sub}
          </Text>
        )}
      </View>
      {right}
    </View>
  );
}

/** Round icon button (back arrow, map buttons). */
export function RoundButton({
  icon,
  label,
  onPress,
  bg = colors.surface,
  color = colors.ink,
  size = 40,
  raised,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  bg?: string;
  color?: string;
  size?: number;
  raised?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      style={({ pressed }) => [
        { width: size, height: size, borderRadius: size / 2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.75 : 1 },
        raised && shadowStrong,
      ]}
    >
      <Icon name={icon} size={size * 0.55} color={color} />
    </Pressable>
  );
}

/** The red SOS button, on every screen where the rider is working. */
export function SosButton({ onPress, raised }: { onPress: () => void; raised?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Help and SOS"
      style={({ pressed }) => [s.sos, raised && shadowStrong, { opacity: pressed ? 0.8 : 1 }]}
    >
      <Icon name="alarm-light" size={16} color="#FFFFFF" />
      <Text style={s.sosText}>SOS</Text>
    </Pressable>
  );
}

export function Title({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[s.title, style]}>{children}</Text>;
}

export function Body({ children, style, muted }: { children: ReactNode; style?: StyleProp<TextStyle>; muted?: boolean }) {
  return <Text style={[s.text, muted && { color: colors.muted }, style]}>{children}</Text>;
}

/** Small grey caps label above a card's content, e.g. "PICK UP FROM". */
export function Label({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[s.label, style]}>{children}</Text>;
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.card, shadow, style]}>{children}</View>;
}

type BannerTone = 'amber' | 'green' | 'red';
const BANNER: Record<BannerTone, { bg: string; fg: string; icon: IconName }> = {
  amber: { bg: colors.amberTint, fg: colors.amberInk, icon: 'information-outline' },
  green: { bg: colors.brandTint, fg: colors.brandDeep, icon: 'check-circle-outline' },
  red: { bg: colors.redTint, fg: colors.redInk, icon: 'alert-circle-outline' },
};

export function Banner({ tone = 'amber', children, icon }: { tone?: BannerTone; children: ReactNode; icon?: IconName }) {
  const c = BANNER[tone];
  return (
    <View style={[s.banner, { backgroundColor: c.bg }]}>
      <Icon name={icon ?? c.icon} size={18} color={c.fg} style={{ marginTop: 1 }} />
      <View style={{ flex: 1 }}>{typeof children === 'string' ? <Text style={[s.small, { color: c.fg }]}>{children}</Text> : children}</View>
    </View>
  );
}

type ButtonKind = 'primary' | 'secondary' | 'danger' | 'ghost' | 'yellow';

export function Button({
  label,
  onPress,
  kind = 'primary',
  icon,
  disabled,
  busy,
  small,
  style,
}: {
  label: string;
  onPress: () => void;
  kind?: ButtonKind;
  icon?: IconName;
  disabled?: boolean;
  busy?: boolean;
  small?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const look = {
    primary: { bg: colors.brand, fg: '#FFFFFF', border: colors.brand },
    secondary: { bg: colors.surface, fg: colors.brandDeep, border: colors.border },
    danger: { bg: colors.red, fg: '#FFFFFF', border: colors.red },
    ghost: { bg: 'transparent', fg: colors.brand, border: 'transparent' },
    yellow: { bg: colors.accent, fg: colors.ink, border: colors.accent },
  }[kind];
  const off = disabled || busy;
  return (
    <Pressable
      onPress={onPress}
      disabled={off}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!off, busy: !!busy }}
      style={({ pressed }) => [
        s.button,
        small && { minHeight: 44, paddingHorizontal: 12 },
        { backgroundColor: look.bg, borderColor: look.border, opacity: off ? 0.45 : pressed ? 0.85 : 1 },
        style,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={look.fg} />
      ) : (
        <>
          {icon && <Icon name={icon} size={small ? 18 : 20} color={look.fg} />}
          <Text style={[s.buttonText, small && { fontSize: 14 }, { color: look.fg }]} numberOfLines={2}>
            {label}
          </Text>
        </>
      )}
    </Pressable>
  );
}

/**
 * "Slide to confirm" for the big steps (Arrived, Picked up, Delivered), as real rider apps
 * do: a tap in the pocket can't trigger it. Screen readers get a normal button.
 */
export function SlideButton({
  label,
  onConfirm,
  disabled,
  busy,
  color = colors.brand,
}: {
  label: string;
  onConfirm: () => void;
  disabled?: boolean;
  busy?: boolean;
  color?: string;
}) {
  const KNOB = 52;
  const [width, setWidth] = useState(0);
  const x = useRef(new Animated.Value(0)).current;
  const max = Math.max(0, width - KNOB - 8);
  const off = !!disabled || !!busy;
  const latest = useRef({ max, off, onConfirm });
  latest.current = { max, off, onConfirm };

  // Back to the start when the step is finished or fails.
  useEffect(() => {
    if (!busy) Animated.spring(x, { toValue: 0, useNativeDriver: false, bounciness: 4 }).start();
  }, [busy, x]);

  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => !latest.current.off,
        onMoveShouldSetPanResponder: () => !latest.current.off,
        onPanResponderTerminationRequest: () => false,
        onPanResponderMove: (_, g) => x.setValue(Math.max(0, Math.min(latest.current.max, g.dx))),
        onPanResponderRelease: (_, g) => {
          const { max: m, onConfirm: go } = latest.current;
          if (m > 0 && g.dx >= m * 0.8) {
            Animated.timing(x, { toValue: m, duration: 90, useNativeDriver: false }).start(() => go());
          } else {
            Animated.spring(x, { toValue: 0, useNativeDriver: false, bounciness: 6 }).start();
          }
        },
      }),
    [x],
  );

  const fade = x.interpolate({ inputRange: [0, Math.max(1, max * 0.6)], outputRange: [1, 0], extrapolate: 'clamp' });
  const fill = Animated.add(x, KNOB + 4);

  return (
    <View
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={[s.slide, { backgroundColor: color, opacity: disabled ? 0.45 : 1 }]}
      accessible
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint="Slide right to confirm"
      accessibilityState={{ disabled: off, busy: !!busy }}
      accessibilityActions={[{ name: 'activate' }]}
      onAccessibilityAction={() => !off && onConfirm()}
    >
      <Animated.View style={[s.slideFill, { width: fill }]} />
      <Animated.Text style={[s.slideText, { opacity: fade }]} numberOfLines={1}>
        {label}
      </Animated.Text>
      <Animated.View
        {...pan.panHandlers}
        style={[s.knob, { transform: [{ translateX: x }] }, Platform.OS === 'web' && ({ cursor: off ? 'default' : 'grab', touchAction: 'none' } as object)]}
        testID="slide-knob"
      >
        {busy ? <ActivityIndicator color={color} /> : <Icon name="chevron-double-right" size={28} color={color} />}
      </Animated.View>
    </View>
  );
}

/** Where the rider is in the order: Shop › Pick up › Drop › Deliver. */
export function StepBar({ steps, current }: { steps: string[]; current: number }) {
  return (
    <View style={s.steps} accessibilityLabel={`Step ${current + 1} of ${steps.length}: ${steps[current]}`}>
      {steps.map((label, i) => {
        const done = i < current;
        const now = i === current;
        return (
          <View key={label} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', width: '100%' }}>
              <View style={[s.stepLine, { backgroundColor: i === 0 ? 'transparent' : done || now ? colors.brand : colors.line }]} />
              <View style={[s.stepDot, done && { backgroundColor: colors.brand, borderColor: colors.brand }, now && { borderColor: colors.brand, backgroundColor: colors.surface }]}>
                {done ? <Icon name="check" size={13} color="#FFFFFF" /> : <Text style={[s.stepNo, now && { color: colors.brand }]}>{i + 1}</Text>}
              </View>
              <View style={[s.stepLine, { backgroundColor: i === steps.length - 1 ? 'transparent' : done ? colors.brand : colors.line }]} />
            </View>
            <Text style={[s.stepText, (done || now) && { color: colors.ink }, now && { fontFamily: font.bold }]} numberOfLines={1}>
              {label}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

/** One label / value line, as on the Profile screen. */
export function Line({ label, value, last, icon }: { label: string; value: ReactNode; last?: boolean; icon?: IconName }) {
  return (
    <View style={[s.line, last && { borderBottomWidth: 0 }]}>
      {icon && <Icon name={icon} size={20} color={colors.muted} />}
      <Text style={[s.text, { flex: 1 }]}>{label}</Text>
      {typeof value === 'string' ? <Text style={[s.text, { fontFamily: font.semibold }]}>{value}</Text> : value}
    </View>
  );
}

/** Small green, amber or red pill, e.g. "Verified". */
export function Pill({ label, tone = 'green', icon }: { label: string; tone?: 'green' | 'amber' | 'red' | 'dark'; icon?: IconName }) {
  const c = tone === 'dark' ? { bg: colors.brandDeep, fg: '#FFFFFF' } : BANNER[tone];
  return (
    <View style={[s.pill, { backgroundColor: c.bg }]}>
      {icon && <Icon name={icon} size={14} color={c.fg} />}
      <Text style={[s.pillText, { color: c.fg }]}>{label}</Text>
    </View>
  );
}

export function Loading() {
  return (
    <View style={s.center}>
      <ActivityIndicator color={colors.brand} size="large" />
    </View>
  );
}

export const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  body: { padding: 16, gap: 12, flexGrow: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
  topBar: {
    backgroundColor: colors.surface,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  topSub: { fontFamily: font.regular, fontSize: 12, color: colors.muted, marginTop: -2 },
  title: { fontFamily: font.title, fontSize: 22, lineHeight: 28, color: colors.ink },
  text: { fontFamily: font.regular, fontSize: 14, lineHeight: 20, color: colors.ink },
  small: { fontFamily: font.regular, fontSize: 13, lineHeight: 18 },
  label: { fontFamily: font.semibold, fontSize: 11, letterSpacing: 0.6, color: colors.muted, textTransform: 'uppercase' },
  card: { backgroundColor: colors.surface, borderRadius: 18, padding: 16, gap: 8 },
  banner: { borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 10, flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  button: {
    minHeight: 52,
    borderRadius: 14,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
  },
  buttonText: { fontFamily: font.bold, fontSize: 16, textAlign: 'center', flexShrink: 1 },
  sos: {
    height: 36,
    borderRadius: radius.pill,
    backgroundColor: colors.red,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  sosText: { fontFamily: font.bold, fontSize: 13, color: '#FFFFFF', letterSpacing: 0.5 },
  slide: { height: 60, borderRadius: 30, justifyContent: 'center', overflow: 'hidden' },
  slideFill: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 30, backgroundColor: 'rgba(255,255,255,0.18)' },
  slideText: { fontFamily: font.bold, fontSize: 17, color: '#FFFFFF', textAlign: 'center', paddingLeft: 56, paddingRight: 16 },
  knob: {
    position: 'absolute',
    left: 4,
    top: 4,
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  steps: { flexDirection: 'row' },
  stepLine: { flex: 1, height: 3, borderRadius: 2 },
  stepDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colors.line,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNo: { fontFamily: font.bold, fontSize: 11, color: colors.muted },
  stepText: { fontFamily: font.semibold, fontSize: 11, color: colors.muted },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 50,
    borderBottomWidth: 1,
    borderBottomColor: '#EFEDF6',
    gap: 12,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  pillText: { fontFamily: font.bold, fontSize: 12 },
});
