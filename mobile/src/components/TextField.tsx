import type { ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text, TextInput } from 'react-native-paper';
import { colors } from '../theme';

/** Text box with its label above, so the label stays readable after typing. The label is also the accessible name. */
export function TextField({ label, style, multiline, ...props }: Omit<ComponentProps<typeof TextInput>, 'label' | 'mode'> & { label: string }) {
  return <View style={styles.group}>
    <Text style={styles.label} aria-hidden>{label}</Text>
    <TextInput {...props} mode="outlined" accessibilityLabel={label} multiline={multiline}
      outlineStyle={styles.outline} style={[styles.field, multiline && styles.notes, style]} />
  </View>;
}
const styles = StyleSheet.create({
  group: { gap: 6 }, label: { fontSize: 15, lineHeight: 21, fontWeight: '600', color: colors.text },
  field: { backgroundColor: colors.surface, fontSize: 16, lineHeight: 24 }, notes: { minHeight: 112, paddingVertical: 8 }, outline: { borderRadius: 10 },
});
