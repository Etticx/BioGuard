import { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { monthGrid, shiftMonth } from '../services/calendar';
import { displayDate } from '../services/displayDate';
import { today } from '../services/reportContract';
import { useLanguage, useTranslate } from '../i18n';
import { colors } from '../theme';
import { ActionButton } from './ActionButton';
import { Glyph } from './Glyph';

/** Shows a date in plain words and opens a small calendar to change it. `value` stays YYYY-MM-DD. */
export function DateField({ label, value, onChange, max, disabled = false }: {
  label: string; value: string; onChange: (value: string) => void; max?: string; disabled?: boolean;
}) {
  const t = useTranslate(), language = useLanguage();
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState({ year: 2026, month: 1 });
  function show() {
    const [year, month] = (/^\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(value) ? value : today()).split('-').map(Number);
    setShown({ year, month }); setOpen(true);
  }
  const title = displayDate(`${shown.year}-${String(shown.month).padStart(2, '0')}-01`, language).slice(2);
  return <View style={styles.group}>
    <Text style={styles.label}>{label}</Text>
    <Pressable accessibilityRole="button" accessibilityLabel={value ? t('{label}, {date}. Change date', { label, date: displayDate(value, language) }) : t('{label}, not set. Change date', { label })}
      accessibilityState={{ disabled }} disabled={disabled} onPress={show} style={[styles.field, disabled && styles.disabled]}>
      <Text style={styles.value}>{displayDate(value, language) || t('Choose a date')}</Text><Glyph name="calendar" size={22} />
    </Pressable>
    <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
      <View style={styles.backdrop}><View style={styles.sheet} accessibilityViewIsModal>
        <Text accessibilityRole="header" style={styles.heading}>{label}</Text>
        <View style={styles.months}>
          <ActionButton compact style={styles.step} accessibilityLabel={t('Previous month')} onPress={() => setShown(shiftMonth(shown.year, shown.month, -1))}>‹</ActionButton>
          <Text style={styles.month} accessibilityLiveRegion="polite">{title}</Text>
          <ActionButton compact style={styles.step} accessibilityLabel={t('Next month')} onPress={() => setShown(shiftMonth(shown.year, shown.month, 1))}>›</ActionButton>
        </View>
        <View style={styles.week}>{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(day => <Text key={day} style={styles.weekday}>{t(day)}</Text>)}</View>
        {monthGrid(shown.year, shown.month).map((week, index) => <View key={index} style={styles.week}>{week.map((day, cell) => {
          if (!day) return <View key={cell} style={styles.day} />;
          const selected = day === value, blocked = !!max && day > max;
          return <Pressable key={cell} accessibilityRole="button" accessibilityLabel={displayDate(day, language)}
            accessibilityState={{ selected, disabled: blocked }} disabled={blocked}
            onPress={() => { onChange(day); setOpen(false); }} style={[styles.day, selected && styles.selected]}>
            <Text style={[styles.dayText, blocked && styles.blocked, selected && styles.selectedText]}>{Number(day.slice(8))}</Text>
          </Pressable>;
        })}</View>)}
        <ActionButton onPress={() => setOpen(false)}>{t('Close calendar')}</ActionButton>
      </View></View>
    </Modal>
  </View>;
}

const styles = StyleSheet.create({
  group: { gap: 6 },
  label: { fontSize: 15, lineHeight: 21, fontWeight: '600', color: colors.text },
  field: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10,
    paddingHorizontal: 14, borderRadius: 10, borderWidth: 1, borderColor: colors.controlBorder, backgroundColor: colors.surface },
  disabled: { opacity: 0.55 },
  value: { fontSize: 16, lineHeight: 24, color: colors.text },
  backdrop: { flex: 1, padding: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(30,40,34,0.55)' },
  sheet: { width: '100%', maxWidth: 380, padding: 18, gap: 10, borderRadius: 16, backgroundColor: colors.surface },
  heading: { fontSize: 19, lineHeight: 26, fontWeight: '600', color: colors.text },
  step: { width: 56 },
  months: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  month: { fontSize: 17, lineHeight: 24, fontWeight: '600', color: colors.text },
  week: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', fontSize: 13, lineHeight: 20, color: colors.muted },
  day: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 10 },
  dayText: { fontSize: 16, lineHeight: 22, color: colors.text },
  blocked: { color: '#A3ADA5' },
  selected: { backgroundColor: colors.green },
  selectedText: { color: colors.surface, fontWeight: '700' },
});
