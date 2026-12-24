import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { router } from 'expo-router';
import { useTeamSession } from '../hooks/useTeamSession';
import { useScan } from '../hooks/useScan';
import { SessionExpired, signOut } from '../services/reports';
import { useTranslate } from '../i18n';
import { ActionButton } from './ActionButton';
import { HeaderButton } from './HeaderButton';

/** Settings button for the top of a screen. Log out is inside Settings. */
export function AccountActions({ disabled = false }: { disabled?: boolean }) {
  const { session } = useTeamSession(), t = useTranslate();
  if (!session) return null;
  return <HeaderButton icon="settings" label={t('Settings')} disabled={disabled} onPress={() => router.push('/settings')} />;
}

export function LogOutButton() {
  const { session, endSession } = useTeamSession();
  const { reset } = useScan(), t = useTranslate();
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  async function logout() {
    if (!session || busy) return;
    setBusy(true); setError('');
    try { await signOut(session); if (endSession(session)) { reset(); router.dismissTo('/'); } }
    catch (failure) {
      if (failure instanceof SessionExpired) { if (endSession(session)) { reset(); router.dismissTo('/'); } }
      else setError('Could not log out. Check your connection and try again.');
    } finally { setBusy(false); }
  }
  if (!session) return null;
  return <View style={styles.group}>
    <ActionButton disabled={busy} loading={busy} onPress={() => { void logout(); }}>{t('Log out')}</ActionButton>
    {!!error && <Text accessibilityLiveRegion="polite" style={styles.error}>{t(error)}</Text>}
  </View>;
}
const styles = StyleSheet.create({ group: { gap: 8 }, error: { color: '#943A31', fontSize: 16, lineHeight: 24 } });
