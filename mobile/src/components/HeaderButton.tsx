import type { ComponentProps } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { colors } from '../theme';
import { Glyph } from './Glyph';

/** Square icon button for the top of a screen. */
export function HeaderButton({ icon, label, onPress, disabled = false }: {
  icon: ComponentProps<typeof Glyph>['name']; label: string; onPress: () => void; disabled?: boolean;
}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} aria-disabled={disabled}
    disabled={disabled} onPress={onPress} android_ripple={{ color: colors.border }} style={[styles.button, disabled && styles.disabled]}>
    <Glyph name={icon} size={22} />
  </Pressable>;
}
const styles = StyleSheet.create({
  button: { width: 48, height: 48, flexShrink: 0, borderRadius: 12, borderWidth: 1, borderColor: colors.controlBorder,
    backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  disabled: { opacity: 0.5 },
});
