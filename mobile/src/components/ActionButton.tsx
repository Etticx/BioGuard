import type { ComponentProps } from 'react';
import { StyleSheet } from 'react-native';
import { Button } from 'react-native-paper';
import { colors } from '../theme';

export function ActionButton({ mode = 'outlined', style, contentStyle, labelStyle, ...props }: ComponentProps<typeof Button>) {
  return <Button {...props} mode={mode} style={[styles.button, mode === 'outlined' && styles.outline, mode === 'contained-tonal' && styles.tonal, style]}
    contentStyle={[styles.content, mode === 'contained' && styles.primary, contentStyle]} labelStyle={[styles.label, mode === 'contained' && styles.primaryLabel, labelStyle]} />;
}
const styles = StyleSheet.create({
  button: { borderRadius: 12 },
  outline: { borderColor: colors.controlBorder, backgroundColor: colors.surface },
  tonal: { borderWidth: 1, borderColor: colors.controlBorder, backgroundColor: colors.paleGreen },
  content: { minHeight: 50, paddingVertical: 2 },
  primary: { minHeight: 54 },
  primaryLabel: { fontSize: 17 },
  label: { fontSize: 16, lineHeight: 22, fontWeight: '600', letterSpacing: 0 },
});
