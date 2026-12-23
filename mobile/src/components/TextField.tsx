import type { ComponentProps } from 'react';
import { StyleSheet } from 'react-native';
import { TextInput } from 'react-native-paper';
import { colors } from '../theme';

/** Text box with a white background. The label is also the accessible name. */
export function TextField({ label, style, multiline, ...props }: Omit<ComponentProps<typeof TextInput>, 'label' | 'mode'> & { label: string }) {
  return <TextInput {...props} mode="outlined" label={label} accessibilityLabel={label} multiline={multiline}
    outlineStyle={styles.outline} style={[styles.field, multiline && styles.notes, style]} />;
}
const styles = StyleSheet.create({
  field: { backgroundColor: colors.surface, fontSize: 16 }, notes: { minHeight: 112 }, outline: { borderRadius: 10 },
});
