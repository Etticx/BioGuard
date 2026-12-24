import { ActionButton as Button } from '../components/ActionButton';
import { useEffect, useState } from 'react';

import { StyleSheet, View } from 'react-native';

import { Text } from 'react-native-paper';

import { router } from 'expo-router';

import { ScreenShell } from '../components/ScreenShell';

import { TeamSignIn } from '../components/TeamSignIn';

import { useTeamSession } from '../hooks/useTeamSession';

import { getNotices, readNotice, SessionExpired } from '../services/reports';

import { displayTime } from '../services/displayTime';

import { Panel } from '../components/Surface';

import { colors } from '../theme';

import { useLanguage, useTranslate } from '../i18n';

import type { Notice } from '../services/reportContract';

export default function UpdatesScreen(){const t=useTranslate(),language=useLanguage();const {session,endSession}=useTeamSession();const [items,setItems]=useState<Notice[]>([]);const [owner,setOwner]=useState('');const [error,setError]=useState('');useEffect(()=>{if(!session||session.user.must_change_password)return;let alive=true;const run=()=>{void getNotices(session).then(value=>{if(alive){setItems(value);setOwner(session.user.id);}}).catch(e=>{if(e instanceof SessionExpired)endSession(session);if(alive)setError('Could not load updates.');});};run();const timer=setInterval(run,30000);return()=>{alive=false;clearInterval(timer);};},[session,endSession]);if(!session||session.user.must_change_password)return <ScreenShell><TeamSignIn/></ScreenShell>;
 const own=owner===session.user.id?items:[];const ecology=session.user.role==='ecology';
 return <ScreenShell title={t('Updates')} onBack={()=>router.dismissTo(ecology?'/':'/team')}><View style={styles.body}>
  <Text style={styles.hint}>{t(ecology?'New jobs, changed plans and overdue visits.':'News about your sightings.')}</Text>
  {!!error&&<Text accessibilityLiveRegion="polite" style={styles.error}>{t(error)}</Text>}
  {!own.length&&!error&&<Panel><Text style={styles.message}>{t('No updates yet')}</Text></Panel>}
  {own.map(item=><Panel key={item.id}>
   <View style={styles.row}>{!item.read_at&&<View style={styles.dot}/>}
    <View style={styles.words}><Text style={[styles.message,!item.read_at&&styles.unread]}>{t(item.message)}</Text><Text style={styles.small}>{displayTime(item.created_at,language)}{!item.read_at?` · ${t('Unread')}`:''}</Text></View></View>
   {item.report_id&&<Button onPress={()=>router.push({pathname:'/team',params:{reportId:item.report_id!}})}>{t(ecology?'Open job':'Open sighting')}</Button>}
   {!item.read_at&&<Button mode="text" onPress={()=>{void readNotice(session,item.id).then(()=>setItems(previous=>previous.map(n=>n.id===item.id?{...n,read_at:new Date().toISOString()}:n))).catch(()=>setError('Could not mark as read.'));}}>{t('Mark as read')}</Button>}
  </Panel>)}
 </View></ScreenShell>;}

const styles=StyleSheet.create({body:{gap:16},hint:{fontSize:16,lineHeight:24,color:colors.muted},error:{fontSize:16,lineHeight:24,color:'#943A31'},row:{flexDirection:'row',gap:10},
 dot:{width:10,height:10,borderRadius:5,marginTop:7,backgroundColor:colors.green},words:{flex:1,gap:4},message:{fontSize:16,lineHeight:24,color:colors.text},unread:{fontWeight:'700'},small:{fontSize:15,lineHeight:22,color:colors.muted}});
