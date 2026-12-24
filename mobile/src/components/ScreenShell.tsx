import type { ReactNode, Ref } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslate } from '../i18n';
import { colors } from '../theme';
import { Glyph } from './Glyph';
import { HeaderButton } from './HeaderButton';

/** Back button and screen title in one row. */
export function BackHeader({ title, onBack, disabled = false }: { title: string; onBack: () => void; disabled?: boolean }) {
  const t = useTranslate();
  return <View style={styles.header}><HeaderButton icon="back" label={t('Back')} disabled={disabled} onPress={onBack} />
    <Text accessibilityRole="header" style={styles.title}>{title}</Text></View>;
}

/** Shows the BioGuard name with optional controls on the right, or a back button and title when `title` and `onBack` are given. */
export function ScreenShell({ children, right, title, onBack, backDisabled, scrollRef }: {
  children: ReactNode; right?: ReactNode; title?: string; onBack?: () => void; backDisabled?: boolean; scrollRef?: Ref<ScrollView>;
}) {
  return <SafeAreaView style={styles.screen}><ScrollView ref={scrollRef} contentContainerStyle={styles.scroll}
    keyboardShouldPersistTaps="handled"><View style={styles.content}>
    {title && onBack ? <BackHeader title={title} onBack={onBack} disabled={backDisabled} /> : <View style={styles.header}>
      <View style={styles.mark}><Glyph name="leaf" size={23}/></View>
      <Text style={styles.name}>BioGuard</Text>
      {!!right && <View style={styles.right}>{right}</View>}
    </View>}{children}
  </View></ScrollView></SafeAreaView>;
}
const styles=StyleSheet.create({screen:{flex:1,backgroundColor:colors.background},scroll:{paddingHorizontal:22,paddingTop:16,paddingBottom:32,flexGrow:1},
  content:{gap:20,width:'100%',maxWidth:420,alignSelf:'center'},header:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',alignContent:'center',gap:10,minHeight:48},
  mark:{width:40,height:40,borderRadius:12,backgroundColor:colors.paleGreen,alignItems:'center',justifyContent:'center'},
  name:{fontSize:21,lineHeight:28,fontWeight:'700',color:colors.text,letterSpacing:-0.3},
  right:{marginLeft:'auto',flexDirection:'row',alignItems:'center',gap:8},
  title:{flex:1,fontSize:24,lineHeight:32,fontWeight:'700',color:colors.text,letterSpacing:-0.4}});
