import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { ActivityIndicator, Text } from 'react-native-paper';
import { Redirect, router, useFocusEffect } from 'expo-router';
import { useIdentification } from '../hooks/useIdentification';
import { useReopened } from '../hooks/useReopened';
import { useTeamSession } from '../hooks/useTeamSession';
import { useLanguage, useTranslate } from '../i18n';
import { reportStatuses, type FieldReport } from '../services/reportContract';
import { addInformation, getReports, SessionExpired } from '../services/reports';
import { ecologyJobGroup, statusTone, type EcologyJobGroup } from '../services/ecologyJobs';
import { displayDate } from '../services/displayDate';
import { currentWork } from '../services/workVisit';
import { colors } from '../theme';
import { AccountActions } from './AccountActions';
import { ActionButton as Button } from './ActionButton';
import { Glyph } from './Glyph';
import { VisitReminders } from './HomeMessages';
import { JobCard, JobSummary, SightingCard, SpeciesCard } from './JobCards';
import { Panel, StatusChip } from './Surface';
import { TeamSignIn } from './TeamSignIn';
import { FormField, PhotoSlot, VisitMessageView } from './VisitFields';
import { WorkVisit } from './WorkVisit';

const ended = ['verified', 'cancelled'];
const groups = ['active', 'upcoming', 'review', 'past'] as const;
const groupNames: Record<EcologyJobGroup, string> = { active: 'Active', upcoming: 'Upcoming', review: 'In review', past: 'Past' };
const emptyNames: Record<EcologyJobGroup, string> = { active: 'No active jobs', upcoming: 'No upcoming jobs', review: 'Nothing in review', past: 'No past jobs' };
const emptyHints: Record<EcologyJobGroup, string> = {
  active: 'New jobs from Management will appear here.',
  upcoming: 'Follow-up inspections appear here after Management approves the restoration.',
  review: 'Work you send to Management will appear here.',
  past: 'Approved, closed or cancelled jobs will appear here.',
};
const pageSize = 20;

export function TeamReports({ onBack, initialReportId, draftId, home = false }: { onBack: () => void; initialReportId?: string; draftId?: string; home?: boolean }) {
  const t = useTranslate(), language = useLanguage();
  const { session, endSession } = useTeamSession();
  const [reports, setReports] = useState<FieldReport[]>([]), [selected, setSelected] = useState<FieldReport | null>(null);
  const [group, setGroup] = useState<EcologyJobGroup>('active'), [limit, setLimit] = useState(pageSize);
  const [loading, setLoading] = useState(true), [loaded, setLoaded] = useState(false), [loadError, setLoadError] = useState(''), [error, setError] = useState('');
  const extra = useIdentification();
  const [notes, setNotes] = useState(''), [sending, setSending] = useState(false);
  const keepSelection = (items: FieldReport[]) => setSelected(previous => previous ? items.find(item => item.id === previous.id) ?? null : null);

  async function refresh() {
    if (!session || session.user.must_change_password) return;
    setLoading(true); setError('');
    try { const items = await getReports(session); setReports(items); setLoaded(true); setLoadError(''); keepSelection(items); }
    catch (failure) { if (failure instanceof SessionExpired) endSession(session); setLoadError(failure instanceof Error ? failure.message : 'Could not load reports.'); }
    finally { setLoading(false); }
  }
  useFocusEffect(useCallback(() => {
    if (!session || session.user.must_change_password) return;
    let cancelled = false;
    void getReports(session).then(items => {
      if (cancelled) return;
      setReports(items); setLoaded(true); setLoadError('');
      if (initialReportId) {
        const report = items.find(item => item.id === initialReportId); setSelected(report ?? null);
        if (!report) setError('This report is no longer available to your account. Your local draft has been kept.');
      } else keepSelection(items);
    }).catch(failure => {
      if (cancelled) return;
      if (failure instanceof SessionExpired) endSession(session);
      setLoadError(failure instanceof Error ? failure.message : 'Could not load reports.');
    }).finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [session, endSession, initialReportId]));

  // Reminders count days and a removal can be withdrawn, so both load again. An open Ecology job is left alone, because its form may be half filled.
  useReopened(() => { if (session?.user.role === 'ground' ? !sending : home && !selected) void refresh(); });

  async function sendMore() {
    if (!session || !selected || !extra.photo || sending) return;
    setSending(true); setError('');
    try { const updated = await addInformation(session, selected, extra.photo.uri, notes); setSelected(updated); extra.reset(); setNotes(''); await refresh(); }
    catch (failure) { if (failure instanceof SessionExpired) endSession(session); setError(failure instanceof Error ? failure.message : 'Could not add information.'); }
    finally { setSending(false); }
  }
  function goBack() {
    if (selected && !initialReportId) { setSelected(null); extra.reset(); setNotes(''); setError(''); } else onBack();
  }
  if (!session) return <Redirect href="/" />;
  if (session.user.must_change_password) return <TeamSignIn />;

  const ecology = session.user.role === 'ecology', teamId = session.user.team_id;
  const counts = { active: 0, review: 0, past: 0, upcoming: 0 };
  if (ecology) for (const report of reports) counts[ecologyJobGroup(report, teamId)]++;
  const visible = ecology ? reports.filter(report => ecologyJobGroup(report, teamId) === group) : reports;
  const jobs = selected && ecology ? selected.work_items.filter(work => work.team_id === teamId).sort((a, b) => Number(ended.includes(a.status)) - Number(ended.includes(b.status))) : [];
  const open = jobs.some(work => !ended.includes(work.status));
  const canAdd = !!selected && selected.status === 'needs_info' && selected.reporter_id === session.user.id;
  const title = selected ? ecology ? 'Job details' : 'Sighting details' : ecology ? 'Jobs' : 'My sightings';

  return <View style={styles.body}>
    <View style={styles.top}>
      {(!home || !!selected) && <Pressable accessibilityRole="button" accessibilityLabel={t('Back')} accessibilityState={{ disabled: sending }} disabled={sending} onPress={goBack} style={styles.back}><Glyph name="back" /></Pressable>}
      <Text accessibilityRole="header" style={[styles.title, (!home || !!selected) && styles.detailTitle]}>{t(title)}</Text>
      {(ecology ? home && !selected : !home) && <AccountActions disabled={sending} />}
    </View>
    {!!loadError && <View style={styles.group}><VisitMessageView message={{ text: loadError }} />
      <Button mode={loaded ? 'outlined' : 'contained'} loading={loading} disabled={loading || sending} onPress={() => { void refresh(); }}>{t('Try again')}</Button></View>}
    <VisitMessageView message={error ? { text: error } : null} />

    {selected ? <>
      {ecology ? <>
        {!open && <><JobSummary report={selected} work={currentWork(selected, teamId)} teamId={teamId} /><SpeciesCard report={selected} work={currentWork(selected, teamId)} /></>}
        {!jobs.length && !!selected.review && <Panel title={t('Management review')}><Text style={styles.text}>{selected.review.notes}</Text></Panel>}
        {jobs.map(work => <WorkVisit key={work.id + ':' + work.revision + ':' + (draftId ?? '')} work={work} report={selected} draftId={draftId}
          onUpdate={updated => { setSelected(updated); setReports(previous => previous.map(item => item.id === updated.id ? updated : item)); }} />)}
      </> : <>
        <Panel>
          <View style={styles.between}><StatusChip tone={statusTone(reportStatuses[selected.status])}>{t(reportStatuses[selected.status])}</StatusChip><Text style={styles.hint}>{selected.reference}</Text></View>
          <View><Text style={styles.site}>{selected.site}</Text><Text style={styles.hint}>{selected.landmark}</Text></View>
          <Text style={styles.text}>{t('Seen on {date}', { date: displayDate(selected.observed_on, language) })}</Text>
          {!!selected.removal?.removed_on && <View style={styles.removed}><Glyph name="check" /><Text style={styles.removedText}>{t('Plant removed on {date}', { date: displayDate(selected.removal.removed_on, language) })}</Text></View>}
        </Panel>
        {!!selected.review && !selected.work_items.length && <Panel title={t('Message from Management')}><Text style={styles.text}>{selected.review.notes}</Text></Panel>}
        {canAdd && <Panel title={t('Add the requested information')}>
          <PhotoSlot title={t('New photo')} uri={extra.photo?.uri} empty={t('No photo yet')} preview={t('Additional evidence preview')} name="additional photo" disabled={sending || extra.selecting} error={extra.error} onSelect={source => { void extra.selectPhoto(source); }} />
          <FormField note label={t('Note (optional)')} value={notes} onChange={setNotes} max={1200} disabled={sending} />
          <Button mode="contained" disabled={sending || !extra.photo || extra.selecting} loading={sending} onPress={() => { void sendMore(); }}>{t('Send for review')}</Button>
        </Panel>}
        <SpeciesCard report={selected} work={null} />
      </>}
      <Button mode="text" icon={({ size, color }) => <Glyph name="refresh" size={size} color={color} />} disabled={loading || sending} onPress={() => { void refresh(); }}>{t('Refresh')}</Button>
    </> : <>
      {!ecology && <Button mode="contained" icon={({ size, color }) => <Glyph name="camera" size={size} color={color} />} onPress={() => router.dismissTo('/')}>{t('Report a plant')}</Button>}
      {ecology && loaded && <VisitReminders reports={reports} teamId={teamId} onOpen={report => { setSelected(report); setError(''); }} onShowAll={() => { setGroup('upcoming'); setLimit(pageSize); }} />}
      {ecology && loaded && <View style={styles.tabs} accessibilityLabel={t('Job groups')}>{groups.map(value => {
        const chosen = group === value;
        return <Pressable key={value} accessibilityRole="button" accessibilityLabel={t('{group}, {count} jobs', { group: t(groupNames[value]), count: counts[value] })} accessibilityState={{ selected: chosen }} aria-pressed={chosen}
          onPress={() => { setGroup(value); setLimit(pageSize); }} style={[styles.tab, chosen && styles.tabChosen]}>
          <Text style={[styles.count, chosen && styles.chosenText]}>{counts[value]}</Text><Text style={[styles.tabText, chosen && styles.chosenText]}>{t(groupNames[value])}</Text>
        </Pressable>;
      })}</View>}
      {loading && !loaded && <ActivityIndicator color={colors.green} />}
      {loaded && !loadError && !visible.length && <Panel title={t(ecology ? emptyNames[group] : 'No sightings yet')}><Text style={styles.text}>{t(ecology ? emptyHints[group] : 'Plants reported by your team will appear here.')}</Text></Panel>}
      {visible.slice(0, limit).map(report => {
        const show = () => { setSelected(report); setError(''); };
        return ecology ? <JobCard key={report.id} report={report} teamId={teamId} onOpen={show} /> : <SightingCard key={report.id} report={report} onOpen={show} />;
      })}
      {visible.length > limit && <Button onPress={() => setLimit(limit + pageSize)}>{t('Show more ({count} left)', { count: visible.length - limit })}</Button>}
      <View style={styles.tools}>
        <Button mode="text" compact icon={({ size, color }) => <Glyph name="drafts" size={size} color={color} />} onPress={() => router.push('/drafts')}>{t('Drafts')}</Button>
        <Button mode="text" compact icon={({ size, color }) => <Glyph name="updates" size={size} color={color} />} onPress={() => router.push('/updates')}>{t('Updates')}</Button>
        <Button mode="text" compact icon={({ size, color }) => <Glyph name="refresh" size={size} color={color} />} disabled={loading} onPress={() => { void refresh(); }}>{t('Refresh')}</Button>
      </View>
    </>}
  </View>;
}

const styles = StyleSheet.create({
  body: { gap: 18, paddingBottom: 8 },
  group: { gap: 12 },
  top: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 },
  back: { width: 48, height: 48, borderRadius: 12, borderWidth: 1, borderColor: colors.controlBorder, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  title: { flexGrow: 1, fontSize: 28, lineHeight: 36, fontWeight: '700', color: colors.text },
  detailTitle: { flexShrink: 1, fontSize: 24, lineHeight: 32 },
  tabs: { flexDirection: 'row', gap: 6 },
  tab: { flex: 1, minHeight: 60, paddingVertical: 6, paddingHorizontal: 2, borderRadius: 12, borderWidth: 1, borderColor: colors.controlBorder, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  tabChosen: { borderColor: colors.green, backgroundColor: colors.green },
  count: { fontSize: 19, lineHeight: 26, fontWeight: '700', color: colors.green },
  tabText: { fontSize: 14, lineHeight: 20, fontWeight: '600', textAlign: 'center', color: colors.green },
  chosenText: { color: colors.surface },
  tools: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 4 },
  removed: { flexDirection: 'row', gap: 8 },
  removedText: { flex: 1, fontSize: 16, lineHeight: 24, fontWeight: '600', color: colors.green },
  between: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  site: { fontSize: 24, lineHeight: 31, fontWeight: '700', color: colors.text },
  hint: { fontSize: 15, lineHeight: 23, color: colors.muted },
  text: { fontSize: 16, lineHeight: 24, color: colors.text },
});
