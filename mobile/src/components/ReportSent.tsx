import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { router } from 'expo-router';
import { colors } from '../theme';
import { useTranslate } from '../i18n';
import { ActionButton as Button } from './ActionButton';
import { Glyph } from './Glyph';
import { ScreenShell } from './ScreenShell';
import { Notice, Panel } from './Surface';

const nextSteps = ['Management checks your photo and location.', 'If it is confirmed, the Ecology team removes the plant and replants.', 'You can follow progress in My sightings.'];

export function ReportSent({ reference, onView }: { reference: string; onView: () => void }) {
  const t = useTranslate();
  return <ScreenShell><View style={styles.body}>
    <View style={styles.top}><View style={styles.tick}><Glyph name="check" size={40} color={colors.surface} /></View>
      <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={styles.title}>{t('Report sent')}</Text></View>
    <Panel style={styles.reference}><Text style={styles.label}>{t('Reference number')}</Text><Text selectable style={styles.number}>{reference}</Text></Panel>
    <Panel title={t('What happens next')}>{nextSteps.map((step, index) => <View key={step} style={styles.step}>
      <Text style={[styles.text, styles.stepNumber]}>{index + 1}.</Text><Text style={[styles.text, styles.stepText]}>{t(step)}</Text></View>)}</Panel>
    <Button mode="contained" onPress={onView}>{t('View my sightings')}</Button>
  </View></ScreenShell>;
}

/** The server has not confirmed this report. `rejected` means it will not be sent again until it is corrected. */
export function ReportNotSent({ reason, rejected, signedOut, onView }: { reason: string; rejected: boolean; signedOut: boolean; onView: () => void }) {
  const t = useTranslate();
  return <ScreenShell><View style={styles.body}>
    <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={styles.title}>{t(rejected ? 'Report needs a change' : 'Not sent yet')}</Text>
    <Notice>{t('Your report has not been confirmed as received. It is saved on this device.')}</Notice>
    <Panel title={t('What to do next')}>{!!reason && <Text style={styles.text}>{t(reason)}</Text>}
      <Text style={styles.text}>{t(rejected ? 'Open Drafts to correct the report and submit it again.'
        : signedOut ? 'Sign in again. It will retry while the app is open, or you can retry it from Drafts.'
          : 'Keep the app open and it will retry. You can also retry it from Drafts.')}</Text></Panel>
    <Button mode="contained" onPress={() => router.replace('/drafts')}>{t('Open drafts')}</Button>
    <Button onPress={onView}>{t('View my sightings')}</Button>
  </View></ScreenShell>;
}

const styles = StyleSheet.create({
  body: { gap: 20 },
  top: { alignItems: 'center', gap: 14, paddingTop: 20 },
  tick: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.green },
  title: { fontSize: 28, lineHeight: 36, fontWeight: '700', color: colors.text, letterSpacing: -0.4 },
  reference: { alignItems: 'center', gap: 2 },
  label: { fontSize: 15, lineHeight: 22, color: colors.muted },
  number: { fontSize: 24, lineHeight: 34, fontWeight: '700', color: colors.text },
  step: { flexDirection: 'row', gap: 8 },
  text: { fontSize: 16, lineHeight: 24, color: colors.text },
  stepText: { flex: 1 },
  stepNumber: { minWidth: 18 },
});
