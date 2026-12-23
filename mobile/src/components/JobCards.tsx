import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { displayDate } from '../services/displayDate';
import { ecologyJobLabel, statusTone } from '../services/ecologyJobs';
import { reportStatuses, workNames, type Completion, type FieldReport, type WorkItem } from '../services/reportContract';
import { currentWork, dueLine, eventDay, firstReportPhoto, jobFlow, malaysiaDay, plantName, taskSteps, type DueLine } from '../services/workVisit';
import { colors } from '../theme';
import { ActionButton } from './ActionButton';
import { Glyph } from './Glyph';
import { PrivatePhoto, Thumbnail } from './PrivatePhoto';
import { Panel, StatusChip } from './Surface';

/** One label and its value. */
export function Fact({ label, children }: { label: string; children: string }) {
  return <View><Text style={styles.label}>{label}</Text><Text style={styles.strong}>{children}</Text></View>;
}

export function DueRow({ due }: { due: DueLine }) {
  const late = due.state === 'overdue';
  return <View style={styles.row}><Glyph name={due.state === 'locked' ? 'lock' : 'calendar'} color={late ? styles.late.color : colors.green} />
    <Text style={[styles.due, late && styles.late]}>{due.text}</Text></View>;
}

/** Accept, Inspect, Restore, Review. The current step is filled and bold. */
export function StepStrip({ work }: { work: WorkItem }) {
  const { steps, current } = jobFlow(work);
  if (!steps.length) return null;
  return <View style={styles.strip} role="list" accessibilityLabel="Job progress">{steps.map((step, index) => {
    const done = index < current, now = index === current;
    return <View key={step} role="listitem" accessibilityLabel={`${step}, ${done ? 'done' : now ? 'current step' : 'not started'}`} style={styles.step}>
      <View style={[styles.dot, now && styles.dotNow, done && styles.dotDone]}>{done ? <Glyph name="check" size={17} color={colors.surface} /> : now && <View style={styles.dotCentre} />}</View>
      <Text style={[styles.stepText, (now || done) && styles.stepReached, now && styles.stepNow]}>{step}</Text>
    </View>;
  })}</View>;
}

/** Status, place and date at the top of a job. */
export function JobSummary({ report, work, teamId }: { report: FieldReport; work: WorkItem | null; teamId?: string | null }) {
  const label = ecologyJobLabel(report, teamId);
  return <Panel>
    <View style={styles.between}><StatusChip tone={statusTone(label)}>{label}</StatusChip><Text style={styles.reference}>{report.reference}</Text></View>
    <View><Text accessibilityRole="header" style={styles.site}>{report.site}</Text><Text style={styles.muted}>{report.landmark}</Text></View>
    {work && !(work.followup_of && !['verified', 'cancelled'].includes(work.status)) && <DueRow due={dueLine(work, malaysiaDay())} />}
    {work?.priority === 'high' && <StatusChip tone="warning">High priority</StatusChip>}
  </Panel>;
}

export function SpeciesCard({ report, work }: { report: FieldReport; work: WorkItem | null }) {
  const plant = plantName(report, work?.confirmed_species), photo = firstReportPhoto(report);
  const removes = ['restoration', 'removal'].includes(work?.work_type ?? '') && !work?.requires_reassignment;
  return <Panel>
    {photo && <PrivatePhoto key={photo} path={photo} label="Reported plant" />}
    <View><Text style={styles.label}>{!plant.confirmed ? report.prediction ? 'AI suggestion, not confirmed' : 'Species' : work?.followup_of ? 'Species to check for' : removes ? 'Approved species to remove' : 'Approved species'}</Text>
      <Text style={styles.species}>{plant.name}</Text>{!!plant.scientific && <Text style={styles.scientific}>{plant.scientific}</Text>}</View>
    {report.photos.filter(item => !item.work_id && item.url !== photo).map(item => <PrivatePhoto key={item.id} path={item.url} label="Sighting photo" />)}
  </Panel>;
}

export function NumberedList({ items }: { items: string[] }) {
  return <View style={styles.list}>{items.map((item, index) => <View key={item} style={styles.row}><Text style={styles.number}>{index + 1}.</Text><Text style={styles.item}>{item}</Text></View>)}</View>;
}

export function TaskCard({ work }: { work: WorkItem }) {
  const items = taskSteps(work);
  if (!items.length && !work.notes) return null;
  return <Panel title="Your task"><NumberedList items={items} />
    {!!work.notes && <View><Text style={styles.label}>Note from Management</Text><Text style={styles.body}>{work.notes}</Text></View>}
  </Panel>;
}

export function InstructionsCard({ work }: { work: WorkItem }) {
  if (!work.removal_instructions && !work.replacement_species) return null;
  return <Panel title="Instructions">
    {!!work.removal_instructions && <>{!!work.confirmed_species && <Fact label="Approved species to remove">{work.confirmed_species}</Fact>}
      <View><Text style={styles.label}>How to remove it</Text><Text style={styles.body}>{work.removal_instructions}</Text></View></>}
    {!!work.replacement_species && <><Fact label="Approved replacement">{work.replacement_species}</Fact>
      {!!work.replanting_instructions && <View><Text style={styles.label}>How to plant it</Text><Text style={styles.body}>{work.replanting_instructions}</Text></View>}</>}
  </Panel>;
}

const stages: Record<Completion['stage'], string> = { both: 'Removal and planting', removal: 'Removal', replanting: 'Planting', observation: 'Site visit' };
const answers: Record<string, string> = { yes: 'Found', no: 'Not observed', unknown: 'Unable to assess', healthy: 'Healthy', struggling: 'Struggling', dead: 'Dead', unable: 'Unable to assess' };

/** What this team already sent for the job, with its photos. */
export function PreviousEvidence({ work, report }: { work: WorkItem; report: FieldReport }) {
  const photos = report.photos.filter(photo => photo.work_id === work.id);
  const shown = new Set(work.completions.flatMap(item => item.photo_ids ?? []));
  const others = photos.filter(photo => !shown.has(photo.id));
  if (!work.completions.length && !others.length) return null;
  return <Panel title="Previous evidence">
    {work.completions.map((item, index) => <View key={index} style={[styles.entry, index > 0 && styles.divided]}>
      <Text style={styles.strong}>{stages[item.stage] ?? item.stage}, {displayDate(item.observed_on)}</Text>
      <Text style={styles.body}>{item.notes}</Text>
      {!!item.removed_on && <Text style={styles.body}>Removed: {displayDate(item.removed_on)}</Text>}
      {!!item.planted_on && <Text style={styles.body}>Planted: {displayDate(item.planted_on)}, {item.quantity} × {item.planted_species}</Text>}
      {!!item.planting_pending_reason && <Text style={styles.body}>Planting pending: {item.planting_pending_reason}</Text>}
      {!!item.regrowth && <Text style={styles.body}>Invasive plant: {answers[item.regrowth]}</Text>}
      {!!item.replacement_condition && <Text style={styles.body}>Replacement planting: {answers[item.replacement_condition]}</Text>}
      {!!item.other_invasive && <Text style={styles.body}>Other suspected plants: {item.other_invasive === 'yes' ? 'Yes' : 'No'}</Text>}
      {item.checked_count != null && <Text style={styles.body}>Surviving: {item.surviving_count} of {item.checked_count}</Text>}
      {!!item.suggested_species && <Text style={styles.body}>Inspected species: {item.suggested_species}</Text>}
      {!!item.recommended_action && <Text style={styles.body}>Recommended next step: {item.recommended_action === 'none' ? 'No further work' : workNames[item.recommended_action]}</Text>}
      {!!item.removal_recommendation && <Text style={styles.body}>{item.removal_recommendation}</Text>}
      {!!item.replacement_recommendation && <Text style={styles.body}>{item.replacement_recommendation}</Text>}
      {photos.filter(photo => item.photo_ids?.includes(photo.id)).map(photo => <PrivatePhoto key={photo.id} path={photo.url} label="Work evidence photo" />)}
      {!!item.submitted_by && <Text style={styles.muted}>Sent by {item.submitted_by}</Text>}
    </View>)}
    {others.map(photo => <PrivatePhoto key={photo.id} path={photo.url} label={photo.kind === 'inspection_finding' ? 'Extra plant photo' : 'Work evidence photo'} />)}
  </Panel>;
}

/** The restoration that a follow-up visit checks. */
export function EarlierRestoration({ work }: { work: WorkItem }) {
  const earlier = work.restoration_snapshot;
  if (!earlier) return null;
  return <Panel title="Earlier restoration"><Fact label="Planted">{`${earlier.quantity} × ${earlier.planted_species}`}</Fact><Fact label="Date planted">{displayDate(earlier.planted_on)}</Fact></Panel>;
}

const actions: Record<string, string> = { assigned: 'Job assigned', accepted: 'Job accepted', in_progress: 'Work started', blocked: 'Problem reported', inspection_submitted: 'Inspection result sent', instructions_revised: 'Instructions changed', cancelled: 'Job cancelled', legacy_assignment_imported: 'Earlier job added' };
export function HistoryCard({ work }: { work: WorkItem }) {
  const history = work.history ?? [];
  if (!history.length) return null;
  return <Panel title="History">{history.map((item, index) => <View key={index} style={index > 0 && styles.divided}>
    <Text style={styles.strong}>{actions[item.action] ?? item.action.replaceAll('_', ' ')}</Text>
    <Text style={styles.muted}>{[eventDay(item.at), item.by].filter(Boolean).join(', ')}</Text>{!!item.notes && <Text style={styles.body}>{item.notes}</Text>}
  </View>)}</Panel>;
}

/** One job in the list. */
export function JobCard({ report, teamId, onOpen }: { report: FieldReport; teamId?: string | null; onOpen: () => void }) {
  const work = currentWork(report, teamId), label = ecologyJobLabel(report, teamId);
  const due = work && dueLine(work, malaysiaDay()), locked = due?.state === 'locked';
  return <Panel>
    <CardTop report={report} label={label} name={plantName(report, work?.confirmed_species).name} />
    {due && <View style={locked && styles.divided}><DueRow due={due} /></View>}
    {locked && <Text style={styles.body}>You can accept and record findings from that date (Malaysia time). The map and earlier work are open now.</Text>}
    {!!work?.followup_of && due?.state === 'overdue' && <Text style={styles.body}>Ask Management for a new visit date.</Text>}
    <ActionButton mode={locked ? 'outlined' : 'contained'} onPress={onOpen}>Open job</ActionButton>
  </Panel>;
}

/** One sighting in the Grounds list. */
export function SightingCard({ report, onOpen }: { report: FieldReport; onOpen: () => void }) {
  return <Panel>
    <CardTop report={report} label={reportStatuses[report.status]} name={plantName(report).name} />
    <View style={[styles.between, styles.divided]}><Text style={styles.reference}>{report.reference}</Text><Text style={styles.reference}>{displayDate(report.observed_on)}</Text></View>
    <ActionButton onPress={onOpen}>Open sighting</ActionButton>
  </Panel>;
}

function CardTop({ report, label, name }: { report: FieldReport; label: string; name: string }) {
  return <View style={styles.top}><Thumbnail path={firstReportPhoto(report)} /><View style={styles.topText}>
    <StatusChip tone={statusTone(label)}>{label}</StatusChip><Text style={styles.name}>{name}</Text><Text style={styles.body}>{report.site}</Text>
  </View></View>;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  between: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  top: { flexDirection: 'row', gap: 14 },
  topText: { flex: 1, gap: 4 },
  name: { fontSize: 19, lineHeight: 26, fontWeight: '700', color: colors.text },
  due: { flex: 1, fontSize: 17, lineHeight: 24, fontWeight: '600', color: colors.text },
  late: { color: '#943A31' },
  reference: { fontSize: 15, lineHeight: 22, color: colors.muted },
  label: { fontSize: 14, lineHeight: 21, color: colors.muted },
  strong: { fontSize: 16, lineHeight: 24, fontWeight: '600', color: colors.text },
  body: { fontSize: 16, lineHeight: 24, color: colors.text },
  muted: { fontSize: 15, lineHeight: 23, color: colors.muted },
  site: { fontSize: 24, lineHeight: 31, fontWeight: '700', color: colors.text },
  species: { fontSize: 22, lineHeight: 30, fontWeight: '700', color: colors.text },
  scientific: { fontSize: 16, lineHeight: 24, fontStyle: 'italic', color: colors.muted },
  list: { gap: 8 },
  number: { width: 20, fontSize: 16, lineHeight: 24, color: colors.text },
  item: { flex: 1, fontSize: 16, lineHeight: 24, color: colors.text },
  entry: { gap: 6 },
  divided: { paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.border },
  strip: { flexDirection: 'row', gap: 6 },
  step: { flex: 1, alignItems: 'center', gap: 6 },
  dot: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: colors.controlBorder, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  dotNow: { borderWidth: 3, borderColor: colors.green },
  dotDone: { borderColor: colors.green, backgroundColor: colors.green },
  dotCentre: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.green },
  stepText: { fontSize: 14, lineHeight: 19, textAlign: 'center', color: colors.muted },
  stepReached: { color: colors.text },
  stepNow: { fontWeight: '700' },
});
