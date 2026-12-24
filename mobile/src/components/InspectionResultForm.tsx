import { useEffect, useRef, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { useIdentification } from '../hooks/useIdentification';
import { useTeamSession } from '../hooks/useTeamSession';
import { useLanguage, useTranslate, type Translate } from '../i18n';
import { displayDate } from '../services/displayDate';
import { isElminaPoint, type GeoPoint } from '../services/elminaMap';
import { submitInspection, SessionExpired } from '../services/reports';
import { today, type FieldReport, type InspectionResult, type InspectionSubmission, type WorkItem } from '../services/reportContract';
import { malaysiaDay, missingInspection } from '../services/workVisit';
import { colors } from '../theme';
import { ActionButton as Button } from './ActionButton';
import { DateField } from './DateField';
import { DemoLocationPicker } from './DemoLocationPicker';
import { Glyph } from './Glyph';
import { RadioOptions } from './RadioOptions';
import { Panel, StatusChip } from './Surface';
import { BeforeSending, FormField, PhotoSlot, translated, VisitMessageView } from './VisitFields';

type FindingDraft = { id: string; point: GeoPoint | null; uri?: string; notes: string; selecting?: boolean };
const outcomes = [['found', 'Yes, more plants found'], ['none', 'No more plants found'], ['unable', 'Unable to inspect']] as const;

/** The fixed guidance from the server is shown in the chosen language. A brief written by AI or by Management stays as written. */
function briefText(brief: string, t: Translate): string {
  const [head, ...steps] = brief.split('\n');
  if (!/^Inspection at .+ — .+\.$/.test(head) || !steps.length) return brief;
  const actions = steps.map(step => /^(\d+\. )(.+)$/.exec(step));
  if (actions.some(action => !action || t(action[2]) === action[2])) return brief;
  return [t(head), ...actions.map(action => action![1] + t(action![2]))].join('\n');
}

function FindingEditor({ value, number, initial, onChange, onRemove, disabled }: {
  value: FindingDraft; number: number; initial: GeoPoint | null; onChange: (value: FindingDraft) => void; onRemove: () => void; disabled: boolean;
}) {
  const t = useTranslate(); const photo = useIdentification(); const [pinning, setPinning] = useState(false);
  useEffect(() => {
    if ((photo.photo?.uri && photo.photo.uri !== value.uri) || Boolean(photo.selecting) !== Boolean(value.selecting)) onChange({ ...value, uri: photo.photo?.uri ?? value.uri, selecting: photo.selecting });
  }, [photo.photo?.uri, photo.selecting, value, onChange]);
  const blocked = disabled || photo.selecting;
  return <Panel title={t('Extra plant {number}', { number })}>
    <PhotoSlot title={t('Plant photo')} uri={value.uri} empty={t('No photo yet')} preview={t('Additional plant photo')} name={`photo of extra plant ${number}`} disabled={blocked} error={photo.error} onSelect={source => { void photo.selectPhoto(source); }} />
    <View style={styles.between}><Text style={styles.strong}>{t('Plant pin')}</Text><StatusChip tone={value.point ? 'green' : 'warning'}>{t(value.point ? 'Added' : 'Needed')}</StatusChip></View>
    <Button disabled={blocked} icon={({ size, color }) => <Glyph name="pin" size={size} color={color} />} onPress={() => setPinning(true)}>{t(value.point ? 'Change plant pin' : 'Pin extra plant')}</Button>
    <FormField label={t('Plant location note (optional)')} value={value.notes} onChange={notes => onChange({ ...value, notes })} max={500} disabled={disabled} />
    <Button mode="text" disabled={blocked} onPress={onRemove}>{t('Remove this plant from the list')}</Button>
    {pinning && <DemoLocationPicker initial={value.point ?? initial} onDone={point => { onChange({ ...value, point }); setPinning(false); }} onCancel={() => setPinning(false)} />}
  </Panel>;
}

function SentInspection({ item }: { item: InspectionResult }) {
  const t = useTranslate(), language = useLanguage();
  const reviewed = item.review_status === 'reviewed';
  return <Panel title={t('Inspection result sent')}>
    <StatusChip tone={reviewed ? 'green' : 'warning'}>{t(reviewed ? 'Reviewed by Management' : 'Waiting for review')}</StatusChip>
    <Text style={styles.strong}>{t(outcomes.find(([key]) => key === item.outcome)?.[1] ?? '')}, {displayDate(item.observed_on, language)}</Text>
    <Text style={styles.text}>{item.notes}</Text>
    {!!item.review_notes && <Text style={styles.text}>{t('Management: {notes}', { notes: item.review_notes })}</Text>}
    {item.findings.map((finding, index) => <Text key={index} style={styles.text}>{t('Extra plant {number}', { number: index + 1 })}: {finding.latitude.toFixed(6)}, {finding.longitude.toFixed(6)}{finding.notes ? `. ${finding.notes}` : ''}</Text>)}
  </Panel>;
}

export function InspectionResultForm({ work, report, onUpdate }: { work: WorkItem; report: FieldReport; onUpdate: (report: FieldReport) => void }) {
  const t = useTranslate();
  const { session, endSession } = useTeamSession();
  const [outcome, setOutcome] = useState<InspectionSubmission['outcome'] | null>(null), [notes, setNotes] = useState(''), [date, setDate] = useState(today());
  const [findings, setFindings] = useState<FindingDraft[]>([]), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const pending = useRef(false);
  const [recording, setRecording] = useState(!(work.inspections ?? []).length);
  const [requestKey] = useState(() => `inspection_${Date.now()}_${Math.random().toString(36).slice(2)}`);
  const plan = work.inspection; const p = plan?.point; const initial = isElminaPoint(p) ? p : isElminaPoint(report) ? report : null;
  const editable = !!session && session.user.role === 'ecology' && session.user.team_id === work.team_id && ['accepted', 'in_progress', 'blocked', 'correction_requested'].includes(work.status);
  const selecting = findings.some(f => f.selecting);
  if (!plan) return null;
  const missing = missingInspection({ outcome, notes, findings: findings.map(f => ({ photo: !!f.uri, pin: isElminaPoint(f.point) })) });

  async function send() {
    if (!session || pending.current || !outcome || selecting) return;
    if (!notes.trim()) { setError(outcome === 'unable' ? 'Explain why inspection was not possible.' : 'Add a short inspection note.'); return; }
    const selected = outcome === 'found' ? findings : [];
    if (outcome === 'found' && (!selected.length || selected.some(f => !isElminaPoint(f.point) || !f.uri))) { setError('Add a photo and pin for each additional plant.'); return; }
    pending.current = true; setBusy(true); setError('');
    try {
      const details: InspectionSubmission = { revision: work.revision, request_key: requestKey, outcome, observed_on: date, notes: notes.trim(), findings: selected.map(f => ({ ...f.point!, notes: f.notes.trim() })) };
      onUpdate(await submitInspection(session, work, details, selected.map(f => f.uri!)));
    } catch (e) {
      if (e instanceof SessionExpired) endSession(session);
      setError(e instanceof Error ? e.message : 'Could not send the inspection. Your photos and pins remain here for retry.');
    } finally { pending.current = false; setBusy(false); }
  }

  return <View style={styles.form}>
    {editable && recording && <Text accessibilityRole="header" style={styles.heading}>{t('Inspect the site')}</Text>}
    <Panel title={t('What to check')}>
      <Text style={styles.strong}>{plan.species}, {plan.location.block_ids.length ? t('Block {blocks}', { blocks: plan.location.block_ids.join(' / ') }) : t('reported location')}</Text>
      <Text style={styles.text}>{briefText(plan.brief, t)}</Text>
      <Text accessibilityRole="link" style={styles.link} onPress={() => { void Linking.openURL(plan.source.url); }}>{t('Source: {title}', { title: plan.source.title })}</Text>
      {work.status === 'assigned' && <Text style={styles.hint}>{t('Accept this job to record the inspection result.')}</Text>}
    </Panel>
    {(work.inspections ?? []).map(item => <SentInspection key={item.id} item={item} />)}
    {editable && !recording && <Button onPress={() => setRecording(true)}>{t('Record another inspection')}</Button>}
    {editable && recording && <>
      <Panel>
        <RadioOptions label={t('Did you find any additional plants?')} options={translated(outcomes, t)} value={outcome} onChange={setOutcome} disabled={busy || selecting} />
        <Text style={styles.hint}>{t('Additional plants need Management review before removal.')}</Text>
      </Panel>
      {outcome === 'found' && <>
        {findings.map((value, index) => <FindingEditor key={value.id} value={value} number={index + 1} initial={initial} disabled={busy} onChange={next => setFindings(previous => previous.map(f => f.id === next.id ? next : f))} onRemove={() => setFindings(previous => previous.filter(f => f.id !== value.id))} />)}
        <Button disabled={busy || selecting || findings.length >= 5} onPress={() => setFindings(previous => [...previous, { id: `finding_${Date.now()}_${Math.random()}`, point: null, notes: '' }])}>{t(findings.length ? 'Add another plant' : 'Add plant photo and pin')}</Button>
      </>}
      <Panel>
        <DateField label={t('Date inspected')} value={date} onChange={setDate} max={malaysiaDay()} disabled={busy} />
        <FormField note label={t(outcome === 'unable' ? 'Why unable to inspect?' : 'Inspection note')} value={notes} onChange={setNotes} disabled={busy} />
      </Panel>
      <BeforeSending items={missing} />
      <VisitMessageView message={error ? { text: error } : null} />
      <Button mode="contained" disabled={busy || selecting || !!missing.length} loading={busy} onPress={() => { void send(); }}>{t('Send inspection result')}</Button>
    </>}
  </View>;
}

const styles = StyleSheet.create({
  form: { gap: 18 },
  heading: { fontSize: 24, lineHeight: 32, fontWeight: '700', color: colors.text },
  between: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  strong: { fontSize: 16, lineHeight: 24, fontWeight: '600', color: colors.text },
  text: { fontSize: 16, lineHeight: 24, color: colors.text },
  hint: { fontSize: 15, lineHeight: 23, color: colors.muted },
  link: { fontSize: 16, lineHeight: 24, paddingVertical: 10, fontWeight: '600', color: colors.green, textDecorationLine: 'underline' },
});
