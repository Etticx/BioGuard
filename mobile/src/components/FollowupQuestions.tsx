import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import type { useIdentification } from '../hooks/useIdentification';
import { useTranslate } from '../i18n';
import type { GeoPoint } from '../services/elminaMap';
import type { Completion } from '../services/reportContract';
import { colors } from '../theme';
import { ActionButton as Button } from './ActionButton';
import { DemoLocationPicker } from './DemoLocationPicker';
import { Glyph } from './Glyph';
import { RadioOptions } from './RadioOptions';
import { Panel, StatusChip } from './Surface';
import { PhotoSlot, translated } from './VisitFields';

export type FollowupAnswers = { regrowth: Completion['regrowth']; condition: Completion['replacement_condition']; other: Completion['other_invasive']; finding: GeoPoint | null };

/** Questions 1 to 3 of a follow-up inspection. It records findings only and never approves removal. */
export function FollowupQuestions({ answers, onChange, photo, photoUri, initialPin, disabled }: {
  answers: FollowupAnswers; onChange: (value: Partial<FollowupAnswers>) => void; photo: ReturnType<typeof useIdentification>; photoUri?: string; initialPin: GeoPoint | null; disabled: boolean;
}) {
  const t = useTranslate();
  const [pinning, setPinning] = useState(false);
  const { regrowth, condition, other, finding } = answers;
  return <>
    <Panel><RadioOptions label={t('1. Has the invasive plant come back?')} options={translated([['yes', 'Found'], ['no', 'Not observed'], ['unknown', 'Unable to assess']] as const, t)} value={regrowth} onChange={value => onChange({ regrowth: value })} disabled={disabled} /></Panel>
    <Panel><RadioOptions columns={2} label={t('2. How is the replacement planting?')} options={translated([['healthy', 'Healthy'], ['struggling', 'Struggling'], ['dead', 'Dead'], ['unable', 'Unable to assess']] as const, t)} value={condition} onChange={value => onChange({ condition: value })} disabled={disabled} /></Panel>
    <Panel><RadioOptions columns={2} label={t('3. Any other suspected invasive plants nearby?')} options={translated([['yes', 'Yes'], ['no', 'No']] as const, t)} value={other} onChange={value => onChange({ other: value })} disabled={disabled} />
      {other === 'yes' && <>
        <PhotoSlot title={t('Photo of the other plant')} uri={photoUri} empty={t('No photo yet')} preview={t('Additional suspected plant')} name="additional plant photo" disabled={disabled} error={photo.error} onSelect={source => { void photo.selectPhoto(source); }} />
        <View style={styles.between}><Text style={styles.strong}>{t('Pin of the other plant')}</Text><StatusChip tone={finding ? 'green' : 'warning'}>{t(finding ? 'Added' : 'Needed')}</StatusChip></View>
        <Button disabled={disabled} icon={({ size, color }) => <Glyph name="pin" size={size} color={color} />} onPress={() => setPinning(true)}>{t(finding ? 'Change additional plant pin' : 'Pin additional plant')}</Button>
        {pinning && <DemoLocationPicker initial={finding ?? initialPin} onDone={point => { onChange({ finding: point }); setPinning(false); }} onCancel={() => setPinning(false)} />}
      </>}
    </Panel>
  </>;
}
const styles = StyleSheet.create({
  between: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  strong: { flexShrink: 1, fontSize: 17, lineHeight: 24, fontWeight: '600', color: colors.text },
});
