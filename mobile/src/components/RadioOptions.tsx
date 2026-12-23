import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { colors } from '../theme';

type Props<T extends string> = {
  label: string; options: readonly (readonly [T, string])[]; value: T | null | undefined;
  onChange: (value: T) => void; disabled?: boolean; columns?: 1 | 2;
};

/** In a browser, Space chooses an answer the same way Enter does. */
const spaceKey = (choose: () => void) => Platform.OS !== 'web' ? {} : {
  onKeyDown: (event: { key: string; preventDefault: () => void }) => { if (event.key === ' ') { event.preventDefault(); choose(); } },
};

/** One question with visible choices. The chosen row has a filled mark, a thicker border and a tint. */
export function RadioOptions<T extends string>({ label, options, value, onChange, disabled = false, columns = 1 }: Props<T>) {
  return <View style={styles.group} accessibilityRole="radiogroup" accessibilityLabel={label}>
    <Text style={styles.label}>{label}</Text>
    <View style={styles.options}>{options.map(([key, title]) => {
      const checked = value === key;
      return <Pressable key={key} accessibilityRole="radio" accessibilityLabel={title}
        accessibilityState={{ checked, disabled }} aria-checked={checked} aria-disabled={disabled} disabled={disabled}
        onPress={() => onChange(key)} {...spaceKey(() => { if (!disabled) onChange(key); })}
        style={[styles.option, columns === 2 && styles.half, checked && styles.checked, disabled && styles.disabled]}>
        <View style={[styles.mark, checked && styles.markChecked]}>{checked && <View style={styles.dot} />}</View>
        <Text style={[styles.title, checked && styles.titleChecked]}>{title}</Text>
      </Pressable>;
    })}</View>
  </View>;
}

const styles = StyleSheet.create({
  group: { gap: 10 },
  label: { fontSize: 17, lineHeight: 24, fontWeight: '600', color: colors.text },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  option: { flexGrow: 1, flexBasis: '100%', minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12, borderWidth: 2, borderColor: colors.controlBorder,
    backgroundColor: colors.surface },
  half: { flexBasis: '46%' },
  checked: { borderColor: colors.green, backgroundColor: colors.paleGreen },
  disabled: { opacity: 0.55 },
  mark: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: colors.controlBorder,
    alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  markChecked: { borderColor: colors.green },
  dot: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.green },
  title: { flex: 1, fontSize: 16, lineHeight: 22, color: colors.text },
  titleChecked: { fontWeight: '600' },
});
