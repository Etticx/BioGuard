import { useCallback, useEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { router, useFocusEffect } from 'expo-router';
import { useReopened } from '../hooks/useReopened';
import { useTeamSession } from '../hooks/useTeamSession';
import { useLanguage, useTranslate } from '../i18n';
import { displayDate } from '../services/displayDate';
import { isRemovalNotice, reminderText, removalMessages, visitReminders, type RemovalMessage } from '../services/homeMessages';
import type { FieldReport } from '../services/reportContract';
import { getNotices, getReports, readNotice, SessionExpired } from '../services/reports';
import { malaysiaDay, shownPlant } from '../services/workVisit';
import { colors } from '../theme';
import { ActionButton as Button } from './ActionButton';
import { Glyph } from './Glyph';

const tones = {
  good: { box: { backgroundColor: colors.paleGreen, borderColor: '#B5C9AC' }, ink: colors.green, icon: 'check' },
  soon: { box: { backgroundColor: colors.paleWarning, borderColor: '#D9C79B' }, ink: colors.warning, icon: 'calendar' },
  late: { box: { backgroundColor: '#F7EBE8', borderColor: '#DDB4AD' }, ink: '#943A31', icon: 'calendar' },
} satisfies Record<string, { box: object; ink: string; icon: ComponentProps<typeof Glyph>['name'] }>;

function Message({ tone, title, children, action, onAction, onClose, announce = false }: {
  announce?: boolean; tone: keyof typeof tones; title: string; children: ReactNode; action: string; onAction: () => void; onClose?: () => void;
}) {
  const t = useTranslate(), { box, ink, icon } = tones[tone];
  return <View style={[styles.box, box]}>
    <View style={styles.row}>
      <View style={styles.icon}><Glyph name={icon} size={24} color={ink} /></View>
      <View style={styles.words}><Text accessibilityRole="header" accessibilityLiveRegion={announce ? 'polite' : 'none'} style={[styles.title, { color: ink }]}>{title}</Text>{children}</View>
      {onClose && <Pressable accessibilityRole="button" accessibilityLabel={t('Close message')} hitSlop={4} onPress={onClose} style={styles.close}><Glyph name="close" size={22} color={ink} /></Pressable>}
    </View>
    <Button onPress={onAction}>{action}</Button>
  </View>;
}

/** Tells the person who reported a plant that it has been removed, until they open or close the message. */
export function RemovalNews({ onShown }: { onShown: (shown: boolean) => void }) {
  const t = useTranslate(), language = useLanguage();
  const { session, endSession } = useTeamSession();
  const [messages, setMessages] = useState<RemovalMessage[]>([]);
  // A check that started before a message was closed must not bring it back.
  const closed = useRef(new Set<string>());
  // Only the newest check counts, so a slow older one cannot bring back withdrawn news.
  const latest = useRef(0);
  const load = useCallback(() => {
    const check = ++latest.current;
    async function run() {
      if (!session || session.user.role !== 'ground' || session.user.must_change_password) return;
      const notices = await getNotices(session);
      const reports = notices.some(notice => isRemovalNotice(notice) && !notice.read_at) ? await getReports(session) : [];
      if (check === latest.current) setMessages(removalMessages(notices.filter(notice => !closed.current.has(notice.id)), reports));
    }
    // The same news stays in Updates, so a failed check does not interrupt the person.
    void run().catch(failure => { if (session && failure instanceof SessionExpired) endSession(session); });
    return () => { latest.current++; };
  }, [session, endSession]);
  useFocusEffect(load);
  useReopened(load);

  const message = messages[0], shown = !!message;
  useEffect(() => { onShown(shown); return () => onShown(false); }, [shown, onShown]);
  if (!session || !message?.report.removal) return null;
  const { report, noticeIds } = message;
  const done = () => {
    setMessages(previous => previous.filter(item => item !== message));
    // If saving fails, the message comes back the next time it is checked.
    for (const id of noticeIds) { closed.current.add(id); void readNotice(session, id).catch(() => { closed.current.delete(id); }); }
  };
  const { species } = message.report.removal;
  return <Message announce tone="good" title={t('Good news! The {plant} you reported has been removed.', { plant: shownPlant(report, species, language, t).name })}
    action={t('See my report')} onAction={() => { done(); router.push({ pathname: '/team', params: { reportId: report.id } }); }} onClose={done}>
    <Text style={styles.text}>{report.site}</Text>
  </Message>;
}

/** Reminds the Ecology team of the most urgent follow-up visit, close or missed, until it is recorded. The rest are one tap away, so the job tabs stay in view. */
export function VisitReminders({ reports, teamId, onOpen, onShowAll }: { reports: FieldReport[]; teamId?: string | null; onOpen: (report: FieldReport) => void; onShowAll: () => void }) {
  const t = useTranslate(), language = useLanguage();
  const [, setToday] = useState(() => malaysiaDay());
  // The words count days, so they change at midnight even if the list stays open.
  useEffect(() => { const timer = setInterval(() => setToday(malaysiaDay()), 60_000); return () => clearInterval(timer); }, []);
  const reminders = visitReminders(reports, teamId, malaysiaDay());
  if (!reminders.length) return null;
  return <View style={styles.list}>
    {reminders.slice(0, 1).map(({ report, work, days }) => {
      const { text, values } = reminderText(days);
      return <Message key={work.id} tone={days < 0 ? 'late' : 'soon'} title={t(text, values)} action={t('Open job')} onAction={() => onOpen(report)}>
        <Text style={styles.text}>{report.site}, {displayDate(work.due_on, language)}</Text>
        {days < 0 && <Text style={styles.text}>{t('Ask Management for a new visit date.')}</Text>}
      </Message>;
    })}
    {reminders.length > 1 && <Button mode="text" onPress={onShowAll}>{t('See all follow-up visits')}</Button>}
  </View>;
}

const styles = StyleSheet.create({
  list: { gap: 12 },
  box: { gap: 12, padding: 16, borderRadius: 14, borderWidth: 1 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  icon: { paddingTop: 1 },
  words: { flex: 1, gap: 4 },
  title: { fontSize: 18, lineHeight: 26, fontWeight: '700' },
  text: { fontSize: 16, lineHeight: 24, color: colors.text },
  close: { width: 44, height: 44, marginTop: -8, marginRight: -8, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
