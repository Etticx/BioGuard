import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Text } from 'react-native-paper';
import { colors } from '../theme';
import { Glyph } from './Glyph';

/** White card that groups one topic. */
export function Panel({ title, children, style }: { title?: string; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.panel, style]}>
    {!!title && <Text accessibilityRole="header" style={styles.heading}>{title}</Text>}{children}
  </View>;
}

/** Short status label. */
export function StatusChip({ children, tone = 'green' }: { children: string; tone?: 'green' | 'warning' | 'neutral' }) {
  return <View style={[styles.chip, tone === 'warning' && styles.chipWarning, tone === 'neutral' && styles.chipNeutral]}>
    <Text style={[styles.chipText, tone === 'warning' && styles.chipWarningText, tone === 'neutral' && styles.chipNeutralText]}>{children}</Text>
  </View>;
}

/** Message the reader must not miss. */
export function Notice({ children }: { children: ReactNode }) {
  return <View style={styles.notice}><Glyph name="info" size={22} color={colors.warning} />
    <Text style={styles.noticeText}>{children}</Text></View>;
}

const styles = StyleSheet.create({
  panel: { padding: 18, gap: 14, borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  heading: { fontSize: 19, lineHeight: 26, fontWeight: '600', color: colors.text },
  chip: { alignSelf: 'flex-start', paddingHorizontal: 11, paddingVertical: 5, borderRadius: 8, backgroundColor: colors.paleGreen },
  chipWarning: { backgroundColor: colors.paleWarning },
  chipNeutral: { backgroundColor: '#EEF0EC' },
  chipText: { fontSize: 15, lineHeight: 21, fontWeight: '600', color: colors.green },
  chipWarningText: { color: colors.warning },
  chipNeutralText: { color: '#4E5750' },
  notice: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', paddingHorizontal: 16, paddingVertical: 14, borderRadius: 12,
    borderWidth: 1, borderColor: '#D9C79B', backgroundColor: colors.paleWarning },
  noticeText: { flex: 1, fontSize: 15, lineHeight: 23, color: colors.text },
});
