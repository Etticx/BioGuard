import { Redirect, usePathname } from 'expo-router';
import { useEffect, useState } from 'react';

import { Platform, StyleSheet, View } from 'react-native';

import { Text } from 'react-native-paper';

import { useTeamSession } from '../hooks/useTeamSession';

import { ActionButton as Button } from './ActionButton';
import { LanguageSwitch } from './LanguageSwitch';
import { PasswordChange } from './PasswordChange';
import { TextField } from './TextField';

import { base, signIn } from '../services/reports';

import { colors } from '../theme';
import { useTranslate } from '../i18n';
import { canonicalWebEntry } from '../services/roleAccess';

export function TeamSignIn() {

  const { session, setSession, restoring } = useTeamSession(), t = useTranslate();

  const [username, setUsername] = useState(''); const [password, setPassword] = useState('');

  const [busy, setBusy] = useState(false); const [error, setError] = useState('');

  const pathname = usePathname();
  const entry = Platform.OS === 'web' && typeof window !== 'undefined' ? canonicalWebEntry(base, window.location.origin, process.env.EXPO_PUBLIC_PRIVATE_BETA === '1') : null;
  useEffect(() => { if (entry) window.location.replace(entry); }, [entry]);

  async function submit() {

    if (busy) return; setBusy(true); setError('');

    try { setSession(await signIn(username.trim(), password)); setPassword(''); }

    catch (failure) { setError(failure instanceof Error ? failure.message : 'Could not sign in.'); }

    finally { setBusy(false); }

  }

  if(!restoring && !session && pathname !== '/')return <Redirect href="/"/>;

  if(entry)return <Text>{t('Opening BioGuard sign in…')}</Text>;

  if(restoring)return <Text>{t('Opening your team session…')}</Text>;

  if(session?.user.must_change_password)return <PasswordChange/>;

  return <View style={styles.body}>

    <LanguageSwitch />

    <View style={styles.intro}><Text accessibilityRole="header" style={styles.title}>{t('Sign in to BioGuard')}</Text>

      <Text style={styles.hint}>{t('Report and track invasive plant sightings.')}</Text></View>

    <TextField label={t('Username')} value={username} onChangeText={setUsername}

      autoCapitalize="none" autoCorrect={false} autoComplete="username" disabled={busy} />

    <TextField label={t('Password')} value={password} onChangeText={setPassword}

      secureTextEntry autoComplete="current-password" disabled={busy} onSubmitEditing={() => { void submit(); }} />

    {error ? <Text accessibilityLiveRegion="polite" style={styles.error}>{t(error)}</Text> : null}

    <Button mode="contained" disabled={busy || !username.trim() || !password} loading={busy}

      onPress={() => { void submit(); }}>{t('Sign in')}</Button>

  </View>;

}

const styles = StyleSheet.create({body:{gap:18},intro:{gap:8,paddingTop:28},title:{fontSize:28,lineHeight:36,fontWeight:'700',color:colors.text,letterSpacing:-0.4},

  hint:{fontSize:16,lineHeight:24,color:colors.muted},error:{color:'#943A31',fontSize:16,lineHeight:24}});
