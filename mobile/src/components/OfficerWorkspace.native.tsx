import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Text } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { useTeamSession } from '../hooks/useTeamSession';
import { base, SessionExpired, signOut } from '../services/reports';
import { isOfficerPage, officerUrl, sessionHeaders } from '../services/roleAccess';
import { isElminaMapPage } from '../services/elminaMap';
import { setLanguage, useLanguage, useTranslate } from '../i18n';
import { colors } from '../theme';

export function OfficerWorkspace() {
  const { session, endSession } = useTeamSession();
  const t = useTranslate(), language = useLanguage();
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [attempt, setAttempt] = useState(0);
  // The page switches language by itself. Its address changes only when it is opened again, so typed text is not lost.
  const [opened, setOpened] = useState(language);
  const url = officerUrl(base) + (opened === 'ms' ? '?lang=ms' : '');
  const source = useMemo(() => ({ uri: url, headers: sessionHeaders(session ?? undefined) }), [url, session]);
  if (!session) return null;
  return <SafeAreaView style={styles.screen}>
    <View style={styles.header}><Text variant="titleMedium">{t('BioGuard · Ecology Management')}</Text><Button onPress={() => {
      void signOut(session).then(() => endSession(session)).catch(failure => { if(failure instanceof SessionExpired)endSession(session);else setError('Could not sign out. Check your connection and retry.'); });
    }}>{t('Log out')}</Button></View>
    {!!notice && <View style={styles.error}><Text accessibilityLiveRegion="polite">{t(notice)}</Text><Button onPress={() => setNotice('')}>{t('Dismiss')}</Button></View>}
    {error ? <View style={styles.error}><Text>{t(error)}</Text><Button onPress={() => { setError(''); setOpened(language); setAttempt(value => value + 1); }}>{t('Retry')}</Button></View> :
      <WebView key={attempt} source={source} style={styles.web} incognito cacheEnabled={false}
        originWhitelist={['*']}
        onShouldStartLoadWithRequest={request => {
          if (isOfficerPage(request.url, url)) return true;
          if (!request.isTopFrame && isElminaMapPage(request.url,new URL('/maps/elmina',url).href)) return true;
          try {
            const target = new URL(request.url);
            if (target.origin === new URL(url).origin && target.pathname.startsWith('/admin/backups/')) {
              setNotice('Download backups from the management dashboard on your laptop.');
            }
          } catch { /* Unrecognised navigation stays blocked. */ }
          return false;
        }}
        onMessage={event => {
          if (!isOfficerPage(event.nativeEvent.url, url)) return;
          const message = event.nativeEvent.data;
          if (message === 'bioguard:session-ended') endSession(session);
          else if (message === 'bioguard:language:en') setLanguage('en');
          else if (message === 'bioguard:language:ms') setLanguage('ms');
        }}
        onHttpError={event => {
          if (isOfficerPage(event.nativeEvent.url, url) && [401, 403].includes(event.nativeEvent.statusCode)) endSession(session);
          else setError('Could not open management. Please retry.');
        }}
        onError={() => setError('Could not open management. Check your connection and retry.')}
        startInLoadingState />}
  </SafeAreaView>;
}
const styles = StyleSheet.create({screen:{flex:1,backgroundColor:colors.background},header:{paddingHorizontal:16,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},web:{flex:1,backgroundColor:colors.background},error:{padding:24,gap:16}});
