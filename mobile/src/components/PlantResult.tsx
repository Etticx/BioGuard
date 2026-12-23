import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import type { Identification } from '../services/contract';
import { resultPresentation } from '../services/resultPresentation';
import { colors } from '../theme';
import { Glyph } from './Glyph';
import { Notice, Panel, StatusChip } from './Surface';

export function PlantResult({ result }: { result: Identification }) {
  const presentation = resultPresentation(result);
  const listed = result.sdp_listed_invasive;
  return (
    <View style={styles.result} accessibilityLiveRegion="polite">
      {result.uncertain_identification && <Notice>The AI is not confident. Try a clearer photo of one plant.</Notice>}
      <Panel style={styles.card}>
        <StatusChip tone={result.uncertain_identification ? 'warning' : 'neutral'}>{presentation.matchLabel}</StatusChip>
        <View>
          <Text accessibilityRole="header" selectable style={styles.commonName}>{result.common_name}</Text>
          <Text selectable style={styles.scientificName}>{result.predicted_species}</Text>
        </View>
        <View style={[styles.status, listed && styles.invasiveStatus]}>
          <Glyph name={listed ? 'info' : 'leaf'} size={18} color={listed ? colors.warning : colors.muted} />
          <Text style={[styles.statusText, listed && styles.invasiveText]}>{presentation.invasiveLabel}</Text>
        </View>
        <Text style={styles.source}>Source: SDP species list</Text>
        <View style={styles.confidence}>
          <Text style={styles.confidenceLabel}>AI confidence</Text>
          <Text style={[styles.confidenceValue, result.uncertain_identification && styles.invasiveText]}>{presentation.confidence}</Text>
        </View>
      </Panel>
      <Notice>
        An AI suggestion is not a confirmation. It knows only {result.supported_species_count} species, so other plants may be misidentified. Management will confirm.
      </Notice>
    </View>
  );
}

const styles = StyleSheet.create({
  result: { gap: 18, marginBottom: 18 },
  card: { gap: 12 },
  commonName: { fontSize: 30, fontWeight: '700', color: colors.text, lineHeight: 38, letterSpacing: -0.4 },
  scientificName: { fontSize: 17, color: colors.muted, lineHeight: 25, fontStyle: 'italic' },
  status: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 6, maxWidth: '100%',
    backgroundColor: colors.paleGreen, paddingHorizontal: 11, paddingVertical: 5, borderRadius: 8 },
  invasiveStatus: { backgroundColor: colors.paleWarning },
  statusText: { flexShrink: 1, fontSize: 15, lineHeight: 21, fontWeight: '600', color: colors.muted },
  invasiveText: { color: colors.warning },
  source: { fontSize: 14, lineHeight: 21, color: colors.muted },
  confidence: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    gap: 12, borderTopWidth: 1, borderColor: colors.border, paddingTop: 12, flexWrap: 'wrap' },
  confidenceLabel: { fontSize: 16, lineHeight: 24, color: colors.text },
  confidenceValue: { fontSize: 22, lineHeight: 30, fontWeight: '700', color: colors.text },
});
