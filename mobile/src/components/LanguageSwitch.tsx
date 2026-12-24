import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { setLanguage, useLanguage, useTranslate, type Language } from '../i18n';
import { colors } from '../theme';

// Each language is named in its own words, so people can always find theirs.
const choices: { key: Language; short: string; name: string }[] = [{ key: 'en', short: 'EN', name: 'English' }, { key: 'ms', short: 'MY', name: 'Bahasa Melayu' }];

/** Small switch at the top right of every screen. */
export function LanguageSwitch() {
  const language = useLanguage(), t = useTranslate();
  return <View accessibilityRole="radiogroup" accessibilityLabel={t('Language')} style={styles.group}>
    {choices.map(({ key, short, name }) => {
      const selected = key === language;
      return <Pressable key={key} accessibilityRole="radio" accessibilityLabel={`${short}, ${name}`} accessibilityState={{ checked: selected }} aria-checked={selected}
        onPress={() => setLanguage(key)} style={[styles.choice, selected && styles.selected]}>
        <Text maxFontSizeMultiplier={1.3} style={[styles.label, selected && styles.selectedLabel]}>{short}</Text>
      </Pressable>;
    })}
  </View>;
}
const styles = StyleSheet.create({
  group: { flexDirection: 'row', flexShrink: 0, height: 48, borderRadius: 12, borderWidth: 1, borderColor: colors.controlBorder, backgroundColor: colors.surface, overflow: 'hidden' },
  choice: { minWidth: 48, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center', outlineOffset: -5, outlineColor: colors.green },
  selected: { backgroundColor: colors.green, outlineColor: colors.surface },
  label: { fontSize: 15, lineHeight: 20, fontWeight: '600', color: colors.green },
  selectedLabel: { color: colors.surface },
});
