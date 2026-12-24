import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { isElminaPoint, type GeoPoint } from '../services/elminaMap';
import type { InspectionPlan } from '../services/reportContract';
import { useTranslate } from '../i18n';
import { colors } from '../theme';
import { ElminaMap } from './ElminaMap';
import { Panel } from './Surface';

const ignore = () => {};
/** Shows the reported pin and the block to inspect. The outline is never a spread prediction. */
export function ReportLocationMap({ point, location }: { point: GeoPoint | null | undefined; location?: InspectionPlan['location'] }) {
  const t = useTranslate();
  const [error, setError] = useState(''); const ready = useCallback(() => setError(''), []);
  const blocks = location?.block_ids ?? [];
  const note = location?.kind === 'water' ? 'The blue outline is mapped water. It does not predict spread.'
    : !location ? 'Any outline on the map marks the mapped area around the red pin. It does not predict spread.'
    : !blocks.length ? 'No inspection block is mapped here. Look around the red pin.'
    : 'The orange outline is the area to inspect. It does not predict spread.';
  return <Panel title={blocks.length ? t('Location: Block {ids}', { ids: blocks.join(' / ') }) : t('Location')}>
    {isElminaPoint(point) ? <>
      <View style={styles.map}><ElminaMap mode="view" initial={point} onPoint={ignore} onReady={ready} onError={setError} /></View>
      <Text style={styles.note}>{t(note)}</Text>
      {!!error && <Text accessibilityRole="alert" style={styles.error}>{t(error)}</Text>}
    </> : <Text style={styles.note}>{t('This report has no map location. Use the site and landmark above.')}</Text>}
  </Panel>;
}
const styles = StyleSheet.create({
  map: { height: 310, borderRadius: 12, overflow: 'hidden' },
  note: { fontSize: 15, lineHeight: 23, color: colors.text },
  error: { fontSize: 15, lineHeight: 23, color: '#943A31' },
});
