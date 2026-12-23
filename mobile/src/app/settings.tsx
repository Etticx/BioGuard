import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { Redirect, router } from 'expo-router';
import { ScreenShell } from '../components/ScreenShell';
import { ActionButton } from '../components/ActionButton';
import { LogOutButton } from '../components/AccountActions';
import { PasswordChange } from '../components/PasswordChange';
import { Panel } from '../components/Surface';
import { useTeamSession } from '../hooks/useTeamSession';
import { colors } from '../theme';

export default function SettingsScreen() {
  const { session } = useTeamSession();
  const [changing, setChanging] = useState(false);
  if (!session) return <Redirect href="/" />;
  if (changing) return <PasswordChange onCancel={() => setChanging(false)} />;
  return <ScreenShell title="Settings" onBack={() => { if (router.canGoBack()) router.back(); else router.replace('/'); }}><View style={styles.body}>
    <Panel title="Your account"><View><Text style={styles.name}>{session.user.display_name}</Text>
      <Text style={styles.hint}>Username: {session.user.username}</Text></View></Panel>
    <ActionButton onPress={() => setChanging(true)}>Change password</ActionButton>
    <LogOutButton />
  </View></ScreenShell>;
}
const styles = StyleSheet.create({ body: { gap: 16 }, name: { fontSize: 17, lineHeight: 25, fontWeight: '600', color: colors.text }, hint: { fontSize: 16, lineHeight: 24, color: colors.muted } });
