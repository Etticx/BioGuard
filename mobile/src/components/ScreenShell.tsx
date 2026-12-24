import type { ReactNode, Ref } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Text } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslate } from '../i18n';
import { colors } from '../theme';
import { Glyph } from './Glyph';
import { HeaderButton } from './HeaderButton';
import { LanguageSwitch } from './LanguageSwitch';

/** On a wide window the switch sits at the edge of the page, in the same place as on the Management page. */
function useSwitchEdge() {
  const { width } = useWindowDimensions();
  const wide = width >= 760;
  return { wide, edge: wide && { position: 'absolute' as const, top: 0, right: 210 - Math.min(width / 2 - 26, 640) }, small: width < 360 };
}

/** Back button and screen title in one row, with an optional control at the end. */
export function BackHeader({ title, onBack, disabled = false, end }: { title: string; onBack: () => void; disabled?: boolean; end?: ReactNode }) {
  const t = useTranslate(), { small } = useSwitchEdge();
  return <View style={[styles.header, styles.top]}><HeaderButton icon="back" label={t('Back')} disabled={disabled} onPress={onBack} />
    <Text accessibilityRole="header" maxFontSizeMultiplier={1.3} style={[styles.title, small && styles.smallTitle]}>{title}</Text>{end}</View>;
}

/** Every screen has the language switch at the top right. Shows the BioGuard name with optional controls below it, or a back button and title when `title` and `onBack` are given. */
export function ScreenShell({ children, right, title, onBack, backDisabled, scrollRef }: {
  children: ReactNode; right?: ReactNode; title?: string; onBack?: () => void; backDisabled?: boolean; scrollRef?: Ref<ScrollView>;
}) {
  const { wide, edge } = useSwitchEdge();
  const language = <View style={[styles.end, edge]}><LanguageSwitch /></View>;
  return <SafeAreaView style={styles.screen}><ScrollView ref={scrollRef} contentContainerStyle={styles.scroll}
    keyboardShouldPersistTaps="handled"><View style={styles.content}>
    {title && onBack ? <BackHeader title={title} onBack={onBack} disabled={backDisabled} end={language} /> : <><View style={styles.header}>
      <View style={styles.mark}><Glyph name="leaf" size={23}/></View>
      <Text style={styles.name}>BioGuard</Text>
      {wide && !!right && <View style={[styles.right, styles.end]}>{right}</View>}
      {language}
    </View>{!wide && !!right && <View style={styles.right}>{right}</View>}</>}{children}
  </View></ScrollView></SafeAreaView>;
}
const styles=StyleSheet.create({screen:{flex:1,backgroundColor:colors.background},scroll:{paddingHorizontal:22,paddingTop:16,paddingBottom:32,flexGrow:1},
  content:{gap:20,width:'100%',maxWidth:420,alignSelf:'center'},header:{flexDirection:'row',alignItems:'center',gap:10,minHeight:48},
  mark:{width:40,height:40,borderRadius:12,backgroundColor:colors.paleGreen,alignItems:'center',justifyContent:'center'},
  name:{fontSize:21,lineHeight:28,fontWeight:'700',color:colors.text,letterSpacing:-0.3},
  top:{alignItems:'flex-start'},end:{marginLeft:'auto'},
  right:{flexDirection:'row',alignItems:'center',justifyContent:'flex-end',gap:8},
  title:{flex:1,minWidth:0,paddingTop:8,fontSize:24,lineHeight:32,fontWeight:'700',color:colors.text,letterSpacing:-0.4},smallTitle:{fontSize:20}});
