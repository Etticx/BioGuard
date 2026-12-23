import { Image, StyleSheet, View } from 'react-native';
import { Text, TextInput } from 'react-native-paper';
import { joinList } from '../services/workVisit';
import { colors } from '../theme';
import { ActionButton } from './ActionButton';
import { Glyph } from './Glyph';
import { Notice, StatusChip } from './Surface';

export type VisitMessage = { text: string; good?: boolean } | null;

/** One evidence photo with its state and both ways to add it. */
export function PhotoSlot({ title, uri, empty, preview, name, disabled, error, onSelect }: {
  title: string; uri?: string; empty: string; preview: string; name: string; disabled: boolean; error?: string | null;
  onSelect: (source: 'camera' | 'gallery') => void;
}) {
  return <View style={styles.group}>
    <View style={styles.between}><Text style={styles.heading}>{title}</Text><StatusChip tone={uri ? 'green' : 'warning'}>{uri ? 'Added' : 'Needed'}</StatusChip></View>
    {uri ? <Image source={{ uri }} resizeMode="contain" style={styles.photo} accessibilityLabel={preview} />
      : <View style={[styles.photo, styles.empty]}><Text style={styles.emptyText}>{empty}</Text></View>}
    <View style={styles.pair}>
      <ActionButton style={styles.half} compact disabled={disabled} accessibilityLabel={`Take ${name}`} onPress={() => onSelect('camera')}>Take photo</ActionButton>
      <ActionButton style={styles.half} compact disabled={disabled} accessibilityLabel={`Choose ${name}`} onPress={() => onSelect('gallery')}>Choose photo</ActionButton>
    </View>
    {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
  </View>;
}

export function FormField({ label, value, onChange, note = false, numeric = false, max = 1600, disabled = false }: {
  label: string; value: string; onChange: (value: string) => void; note?: boolean; numeric?: boolean; max?: number; disabled?: boolean;
}) {
  return <TextInput mode="outlined" label={label} accessibilityLabel={label} value={value} onChangeText={onChange} maxLength={max} disabled={disabled}
    multiline={note} keyboardType={numeric ? 'number-pad' : 'default'} style={[styles.input, note && styles.note]} />;
}

/** Says what is still missing before a visit can be sent. */
export function BeforeSending({ items }: { items: string[] }) {
  if (!items.length) return null;
  return <View accessibilityLiveRegion="polite"><Notice><Text style={styles.bold}>Before you send:</Text> {joinList(items)}.</Notice></View>;
}

/** A result in plain sight. Good news is green, a failure is red. */
export function VisitMessageView({ message }: { message: VisitMessage }) {
  if (!message) return null;
  return <View accessibilityLiveRegion="polite" style={[styles.message, !message.good && styles.bad]}>
    <Glyph name={message.good ? 'check' : 'info'} color={message.good ? colors.green : styles.error.color} />
    <Text style={[styles.messageText, !message.good && styles.error]}>{message.text}</Text>
  </View>;
}

const styles = StyleSheet.create({
  group: { gap: 10 },
  between: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  heading: { fontSize: 17, lineHeight: 24, fontWeight: '600', color: colors.text },
  photo: { width: '100%', height: 180, borderRadius: 12, backgroundColor: colors.paleGreen },
  empty: { height: 120, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.controlBorder, alignItems: 'center', justifyContent: 'center', padding: 12 },
  emptyText: { fontSize: 15, lineHeight: 22, fontWeight: '600', color: colors.green, textAlign: 'center' },
  pair: { flexDirection: 'row', gap: 10 },
  half: { flex: 1 },
  input: { backgroundColor: colors.surface, fontSize: 16 },
  note: { minHeight: 112 },
  bold: { fontWeight: '700', color: colors.text },
  message: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', padding: 14, borderRadius: 12, borderWidth: 1, borderColor: colors.green, backgroundColor: colors.paleGreen },
  bad: { borderColor: '#943A31', backgroundColor: '#F7EBE8' },
  messageText: { flex: 1, fontSize: 16, lineHeight: 24, fontWeight: '600', color: colors.green },
  error: { color: '#943A31', fontSize: 15, lineHeight: 23 },
});
