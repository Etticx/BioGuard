import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { useTeamSession } from '../hooks/useTeamSession';
import { privatePhoto } from '../services/reports';
import { useTranslate } from '../i18n';
import { colors } from '../theme';
import { ActionButton } from './ActionButton';
import { Glyph } from './Glyph';

/** Loads one private report photo. Give it a key when the path can change. */
function usePrivatePhoto(path: string | null) {
  const { session } = useTeamSession();
  const [uri, setUri] = useState(''), [failed, setFailed] = useState(false);
  useEffect(() => {
    let cancelled = false;
    if (session && path) void privatePhoto(session, path).then(value => { if (!cancelled) setUri(value); }).catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  }, [session, path]);
  return { uri, failed: failed || !path };
}

export function Thumbnail({ path }: { path: string | null }) {
  const { uri, failed } = usePrivatePhoto(path), t = useTranslate();
  return <View style={styles.thumbnail}>{uri ? <Image source={{ uri }} style={styles.fill} resizeMode="cover" accessibilityLabel={t('Reported plant')} />
    : failed ? <Glyph name="leaf" size={30} /> : <ActivityIndicator color={colors.green} />}</View>;
}

export function PrivatePhoto({ path, label }: { path: string; label: string }) {
  const { uri, failed } = usePrivatePhoto(path), t = useTranslate();
  const [full, setFull] = useState(false);
  if (failed) return <Text style={styles.note}>{t('Photo unavailable.')}</Text>;
  return <View style={styles.group}>
    <View style={[styles.frame, full && styles.fullFrame]}>{uri ? <Image source={{ uri }} style={styles.fill} resizeMode={full ? 'contain' : 'cover'} accessibilityLabel={label} />
      : <ActivityIndicator color={colors.green} />}</View>
    {!!uri && <ActionButton mode="text" compact style={styles.link} onPress={() => setFull(!full)}>{t(full ? 'Show smaller photo' : 'View full photo')}</ActionButton>}
  </View>;
}

const styles = StyleSheet.create({
  thumbnail: { width: 88, height: 88, borderRadius: 12, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: colors.paleGreen },
  fill: { width: '100%', height: '100%' },
  group: { gap: 4 },
  frame: { height: 180, borderRadius: 12, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: colors.paleGreen },
  fullFrame: { height: 400 },
  link: { alignSelf: 'flex-start' },
  note: { fontSize: 15, lineHeight: 23, color: colors.muted },
});
