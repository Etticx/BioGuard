import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Image, Platform, StyleSheet, View, type ScrollView } from 'react-native';
import { ActivityIndicator, Text } from 'react-native-paper';
import { Glyph } from '../components/Glyph';
import { PlantSketch } from '../components/PlantSketch';
import { PlantResult } from '../components/PlantResult';
import { resultPresentation } from '../services/resultPresentation';
import { useScan } from '../hooks/useScan';
import { router } from 'expo-router';
import { TeamReports } from '../components/TeamReports';
import { TeamSignIn } from '../components/TeamSignIn';
import { ScreenShell } from '../components/ScreenShell';
import { useTeamSession } from '../hooks/useTeamSession';
import { colors } from '../theme';
import { ActionButton as Button } from '../components/ActionButton';
import { RemovalNews } from '../components/HomeMessages';
import { AccountActions } from '../components/AccountActions';
import { useTranslate } from '../i18n';

export default function IdentifyScreen() {
  const {session,endSession}=useTeamSession(),t=useTranslate();
  const privateBeta=process.env.EXPO_PUBLIC_PRIVATE_BETA==='1';
  const { photo, result, busy, selecting, error, selectPhoto, identify, clearResult, reset } = useScan();
  const [fade] = useState(() => new Animated.Value(1));
  const [news, setNews] = useState(false);
  const scroll = useRef<ScrollView>(null);
  const disabled = busy || selecting;

  useEffect(() => {
    let cancelled = false;
    void AccessibilityInfo.isReduceMotionEnabled().then((reduced) => {
      if (cancelled || reduced) return;
      fade.setValue(0);
      Animated.timing(fade, { toValue: 1, duration: 180, useNativeDriver: Platform.OS !== 'web' }).start();
    }).catch(() => {});
    scroll.current?.scrollTo({ y: 0, animated: false });
    return () => { cancelled = true; fade.stopAnimation(); };
  }, [photo, result, fade]);

  if(privateBeta&&(!session||session.user.must_change_password))return <ScreenShell><View style={{gap:16}}><TeamSignIn/><Button mode="text" labelStyle={{textDecorationLine:'underline'}} onPress={()=>router.push('/beta-information')}>{t('About this beta')}</Button></View></ScreenShell>;

  if(session?.user.role==='ecology')return <ScreenShell><TeamReports onBack={()=>router.replace('/')} home/></ScreenShell>;

  const heading = t(result ? resultPresentation(result).heading : photo ? 'Check your photo' : 'Identify a plant');
  return (
    <ScreenShell scrollRef={scroll} title={result ? heading : undefined} onBack={result ? clearResult : undefined}
      right={<>
        <Button compact disabled={disabled} contentStyle={styles.headerButton} labelStyle={styles.headerLabel}
          onPress={() => router.push('/team')}>{t('My sightings')}</Button>
        <AccountActions disabled={disabled} />
      </>}>
      {!photo && <RemovalNews key={session?.user.id} onShown={setNews} />}
      <Animated.View style={{ opacity: fade }}>
        {!result && <View style={styles.intro}>
          <Text accessibilityRole="header" style={styles.title}>{heading}</Text>
          <Text style={styles.subtitle}>{t(photo ? 'Make sure the leaves are clear and in focus.' : 'Take or choose a clear photo of one plant.')}</Text>
        </View>}
        {!photo ? !news && <View style={styles.illustration}><PlantSketch /></View>
          : result ? <>
            <Image source={{ uri: photo.uri }} style={styles.resultPhoto} resizeMode="cover" accessibilityLabel={t('Selected plant photo')} />
            <PlantResult result={result} />
          </> : <View style={styles.photoFrame}>
            <Image source={{ uri: photo.uri }} style={styles.photo} resizeMode="contain" accessibilityLabel={t('Selected plant photo')} />
          </View>}
        <View style={styles.actions}>
          {error && <View style={styles.error} accessibilityLiveRegion="assertive">
            <Glyph name="info" size={20} color="#943A31" />
            <Text style={styles.errorText}>{t(error)}</Text>
          </View>}
          {!photo ? <>
            <Button mode="contained" onPress={() => { void selectPhoto('camera'); }} disabled={disabled}
              icon={({ color, size }) => <Glyph name="camera" color={color} size={size} />}>{t('Take photo')}</Button>
            <Button onPress={() => { void selectPhoto('gallery'); }} disabled={disabled}
              icon={({ color, size }) => <Glyph name="gallery" color={color} size={size} />}>{t('Choose photo')}</Button>
            {selecting && <ActivityIndicator size="small" style={styles.selectionSpinner} />}
            <Text style={styles.footer}>{t('Works best with {count} known species', { count: KNOWN_SPECIES })}</Text>
          </> : result ? <>
            <Button mode="contained" onPress={() => router.push('/report')}>{t('Report sighting')}</Button>
            <Button onPress={reset}>{t('Try another photo')}</Button>
          </> : <>
            <Button mode="contained" onPress={() => { void identify(session??undefined,()=>{if(session)endSession(session);}); }}
              loading={busy} disabled={disabled} accessibilityLabel={t(busy ? 'Identifying plant' : 'Identify plant')}
              accessibilityState={{ busy }}>{t(busy ? 'Identifying…' : 'Identify plant')}</Button>
            <Button disabled={disabled} onPress={reset}
              icon={({ color, size }) => <Glyph name="camera" color={color} size={size} />}>{t('Change photo')}</Button>
            <Button mode="text" disabled={disabled} labelStyle={styles.link} onPress={() => router.push('/report')}>{t('Skip AI and report')}</Button>
          </>}
        </View>
      </Animated.View>
    </ScreenShell>
  );
}

// Before a scan there is no server answer to read the count from. Results show the count the server sends.
const KNOWN_SPECIES = 9;

const styles = StyleSheet.create({
  headerButton: { minHeight: 46, paddingVertical: 0 },
  headerLabel: { marginHorizontal: 12 },
  intro: { gap: 4, marginBottom: 20 },
  title: { fontSize: 28, lineHeight: 36, fontWeight: '700', color: colors.text, letterSpacing: -0.4 },
  subtitle: { fontSize: 16, lineHeight: 24, color: colors.muted },
  illustration: { height: 280, marginBottom: 24 },
  photoFrame: { width: '100%', height: 290, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: colors.border,
    backgroundColor: colors.paleGreen, marginBottom: 20 },
  photo: { width: '100%', height: '100%', borderRadius: 8 },
  resultPhoto: { width: '100%', height: 170, borderRadius: 12, marginBottom: 18 },
  actions: { gap: 12 },
  link: { textDecorationLine: 'underline' },
  footer: { marginTop: 4, textAlign: 'center', color: colors.muted, fontSize: 15, lineHeight: 22 },
  selectionSpinner: { marginTop: 4 },
  error: { flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: '#F7EBE8', padding: 14, borderRadius: 12 },
  errorText: { flex: 1, color: '#943A31', fontSize: 16, lineHeight: 24 },
});
