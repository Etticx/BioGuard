import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { setLanguage, useLanguage, useTranslate, type Language } from '../i18n';
import { colors } from '../theme';

// Each language is written in its own words, so people can always find theirs.
const choices: { key: Language; label: string }[] = [{ key: 'en', label: 'English' }, { key: 'ms', label: 'Bahasa Melayu' }];

export function LanguageSwitch() {
  const language = useLanguage(), t = useTranslate();
  return <View accessibilityRole="radiogroup" accessibilityLabel={t('Language')} style={styles.group}>
    {choices.map(({ key, label }) => {
      const selected = key === language;
      return <Pressable key={key} accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{ checked: selected }} aria-checked={selected}
        onPress={() => setLanguage(key)} style={[styles.choice, selected && styles.selected]}>
        <Text style={[styles.label, selected && styles.selectedLabel]}>{label}</Text>
      </Pressable>;
    })}
  </View>;
}
const styles = StyleSheet.create({
  group: { flexDirection: 'row', padding: 4, gap: 4, borderRadius: 12, borderWidth: 1, borderColor: colors.controlBorder, backgroundColor: colors.surface },
  choice: { flex: 1, minHeight: 48, paddingHorizontal: 10, alignItems: 'center', justifyContent: 'center', borderRadius: 9 },
  selected: { backgroundColor: colors.green },
  label: { fontSize: 16, lineHeight: 22, fontWeight: '600', color: colors.green, textAlign: 'center' },
  selectedLabel: { color: colors.surface },
});
