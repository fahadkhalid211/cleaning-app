import { ActivityIndicator, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { COLORS } from './config';

export function Button({
  title,
  onPress,
  variant = 'primary',
  disabled,
  busy,
  style,
}: {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger';
  disabled?: boolean;
  busy?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const off = disabled || busy;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!off }}
      onPress={off ? undefined : onPress}
      style={({ pressed }) => [
        s.btn,
        variant === 'primary' && s.btnPrimary,
        variant === 'secondary' && s.btnSecondary,
        variant === 'danger' && s.btnDanger,
        off && { opacity: 0.45 },
        pressed && { opacity: 0.8 },
        style,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={variant === 'primary' ? COLORS.ink : COLORS.brandDark} />
      ) : (
        <Text style={[s.btnText, variant === 'primary' ? { color: COLORS.ink } : variant === 'danger' ? { color: COLORS.white } : { color: COLORS.brandDark }]}>{title}</Text>
      )}
    </Pressable>
  );
}

export function ErrorBox({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <View style={s.errorBox} accessibilityRole="alert">
      <Text style={s.errorText}>{message}</Text>
    </View>
  );
}

export function Card({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.card, style]}>{children}</View>;
}

export const text = StyleSheet.create({
  h1: { fontSize: 26, fontWeight: '800', color: COLORS.ink, letterSpacing: -0.5 },
  h2: { fontSize: 18, fontWeight: '700', color: COLORS.ink },
  body: { fontSize: 16, color: COLORS.ink },
  muted: { fontSize: 14, color: COLORS.muted },
  label: { fontSize: 13, fontWeight: '600', color: COLORS.muted, textTransform: 'uppercase', letterSpacing: 0.6 },
});

const s = StyleSheet.create({
  btn: { minHeight: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18 },
  btnPrimary: { backgroundColor: COLORS.brand },
  btnSecondary: { backgroundColor: COLORS.white, borderWidth: 1.5, borderColor: COLORS.brandDark },
  btnDanger: { backgroundColor: COLORS.error },
  btnText: { fontSize: 17, fontWeight: '700' },
  errorBox: { backgroundColor: COLORS.errorBg, borderRadius: 12, padding: 12, marginBottom: 12 },
  errorText: { color: COLORS.error, fontSize: 15 },
  card: { backgroundColor: COLORS.white, borderRadius: 18, padding: 16, borderWidth: 1, borderColor: COLORS.line },
});
