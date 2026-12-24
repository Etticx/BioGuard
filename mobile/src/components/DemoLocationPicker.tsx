import {useCallback,useState} from 'react';
import {Modal,Platform,StyleSheet,View} from 'react-native';
import {Text} from 'react-native-paper';
import {SafeAreaView} from 'react-native-safe-area-context';
import {ActionButton as Button} from './ActionButton';
import {ElminaMap} from './ElminaMap';
import {BackHeader} from './ScreenShell';
import {isElminaPoint,type GeoPoint} from '../services/elminaMap';
import {LanguageSwitch} from './LanguageSwitch';
import {useLanguage,useTranslate} from '../i18n';
import {colors} from '../theme';
export function DemoLocationPicker({initial,onDone,onCancel}:{initial?:GeoPoint|null;onDone:(point:GeoPoint)=>void;onCancel:()=>void}){
 const t=useTranslate(),language=useLanguage();const [point,setPoint]=useState<GeoPoint|null>(isElminaPoint(initial)?initial:null);const [ready,setReady]=useState(false);const [error,setError]=useState('');const [attempt,setAttempt]=useState(0);
 // The map opens again in the new language, so it starts from the pin that is on screen now.
 const [start,setStart]=useState({language,point});
 if(start.language!==language){setStart({language,point:point??start.point});setReady(false);}
 const onReady=useCallback(()=>{setReady(true);setError('');},[]);const onError=useCallback((message:string)=>{setError(message);setReady(false);},[]);
 return <Modal visible animationType="slide" onRequestClose={onCancel}><SafeAreaView style={styles.screen}>
  <View style={styles.heading}><BackHeader title={t('Pin plant location')} onBack={onCancel} end={<LanguageSwitch/>}/><Text style={styles.lead}>{t('Drag the map until the red pin is on the plant.')}</Text><Text style={styles.hint}>{t(Platform.OS==='web'?'Pinch or scroll to zoom.':'Pinch to zoom.')}</Text></View>
  <View style={styles.map}><ElminaMap key={language+attempt} initial={start.point} onPoint={setPoint} onReady={onReady} onError={onError}/></View>
  <View style={styles.footer}><Text style={styles.hint}>{t('Elmina Lakeside pilot area only.')}</Text>
   {!!error&&<><Text accessibilityRole="alert" style={styles.error}>{t(error)}</Text><Button onPress={()=>{setError('');setReady(false);setAttempt(value=>value+1);}}>{t('Retry map')}</Button></>}
   <Button mode="contained" disabled={!ready||!isElminaPoint(point)} onPress={()=>{if(isElminaPoint(point))onDone(point);}}>{t('Use this location')}</Button><Button onPress={onCancel}>{t('Cancel')}</Button>
  </View></SafeAreaView></Modal>;
}
const styles=StyleSheet.create({screen:{flex:1,backgroundColor:colors.background},heading:{paddingHorizontal:22,paddingTop:16,paddingBottom:14,gap:4},lead:{marginTop:8,fontSize:17,lineHeight:25,color:colors.text},hint:{color:colors.muted,fontSize:15,lineHeight:22},map:{flex:1,minHeight:200},footer:{paddingHorizontal:22,paddingTop:12,paddingBottom:24,gap:12},error:{color:'#943A31',fontSize:16,lineHeight:24}});
