import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { router } from 'expo-router';
import { ScreenShell } from '../components/ScreenShell';
import { Panel } from '../components/Surface';
import { colors } from '../theme';
import { useTranslate } from '../i18n';

const sections = [
  { title: 'What this is', text: ['This is a private test of BioGuard. Management reviews sightings and assigns an Ecology team. Removal and replanting need approval from Management.'] },
  { title: 'The AI can be wrong', text: ['It knows nine species only. It can be wrong, even with a high score.', 'Test photos are not automatically used to train it.'] },
  { title: 'What is saved', text: ['Photos you identify are processed temporarily. Saving a draft keeps a copy on this device.', 'Sending a report saves photos, staff details, location, notes and AI suggestions for authorised staff.'] },
  { title: 'Location', text: ['Each new report needs a map pin that you place near Elmina Lakeside Mall. The pin saves real coordinates. Your phone location is not requested.', 'The map needs internet.'] },
  { title: 'Please take care', text: ['Use test accounts. Avoid photos of people or private documents.', 'Ask the beta organiser to correct or remove test data you sent. Deleting a draft on this device does not delete a report you sent.'] },
];

export default function BetaInformation() {
  const t = useTranslate();
  return <ScreenShell title={t('About this beta')} onBack={() => { if (router.canGoBack()) router.back(); else router.replace('/'); }}>
    <View style={styles.body}>{sections.map(section => <Panel key={section.title} title={t(section.title)}>
      {section.text.map(text => <Text key={text} style={styles.text}>{t(text)}</Text>)}</Panel>)}</View>
  </ScreenShell>;
}
const styles = StyleSheet.create({ body: { gap: 16 }, text: { fontSize: 16, lineHeight: 24, color: colors.text } });
