import { ActionButton as Button } from '../components/ActionButton';
import { useCallback, useState } from 'react';

import { StyleSheet, View } from 'react-native';

import { Text } from 'react-native-paper';

import { router, useFocusEffect } from 'expo-router';

import { ScreenShell } from '../components/ScreenShell';

import { TeamSignIn } from '../components/TeamSignIn';

import { useTeamSession } from '../hooks/useTeamSession';

import { listDrafts, removeDraft } from '../services/draftStore';

import { sendDraft } from '../services/outbox';

import { SessionExpired } from '../services/reports';

import type { Draft } from '../services/draftTypes';
import { displayTime } from '../services/displayTime';
import { Panel, StatusChip } from '../components/Surface';
import { colors } from '../theme';
import { mayEditReport } from '../services/draftRecovery';

export default function DraftsScreen(){const {session,endSession}=useTeamSession();const [items,setItems]=useState<Draft[]>([]);const [message,setMessage]=useState(none);const [busy,setBusy]=useState('');const [discard,setDiscard]=useState('');const refresh=useCallback(async()=>{if(session)setItems(await listDrafts(session.user.id));},[session]);useFocusEffect(useCallback(()=>{void refresh().catch(()=>setMessage({text:'Could not open drafts.',failed:true}));const timer=setInterval(()=>{void refresh().catch(()=>{});},5000);return()=>clearInterval(timer);},[refresh]));

 if(!session||session.user.must_change_password)return <ScreenShell><TeamSignIn/></ScreenShell>;

 const own=items.filter(item=>item.owner===session.user.id);

 const fail=(text:string)=>setMessage({text,failed:true});

 return <ScreenShell title="Drafts" onBack={()=>router.dismissTo(session.user.role==='ecology'?'/':'/team')}><View style={styles.body}>
  <Text style={styles.hint}>Saved on this device for your account.</Text>
  {!!message.text&&<Text accessibilityLiveRegion="polite" style={message.failed?styles.error:styles.success}>{message.text}</Text>}
  {!own.length&&<Panel><Text style={styles.name}>No saved drafts</Text></Panel>}
  {own.map(item=><Panel key={item.id}>
   <StatusChip tone={item.state==='saved'?'neutral':'warning'}>{item.state==='queued'?'Waiting to send':item.state==='attention'?'Needs attention':'Draft saved'}</StatusChip>
   <View><Text style={styles.name}>{item.label}</Text><Text style={styles.small}>{displayTime(item.updated)}</Text></View>
   {!!item.error&&<Text style={item.state==='attention'?styles.error:styles.text}>{item.error}</Text>}
   {item.state==='attention'&&<Text style={styles.text}>{item.kind==='report'?'Check My sightings first in case it was already received. If not, open the report, correct it and submit it again.':'Check the job first in case your work was already received. If not, open the saved evidence and check it against the latest instructions.'}</Text>}
   {mayEditReport(item)&&<Button mode="contained" disabled={!!busy} onPress={()=>router.push({pathname:'/report',params:{id:item.id}})}>Continue report</Button>}
   {item.state==='queued'&&<Button disabled={!!busy} loading={busy===item.id} mode="contained" onPress={()=>{setBusy(item.id);setMessage(none);void sendDraft(session,item.id).then(sent=>setMessage({text:`Sent. Reference number ${sent.reference}.`,failed:false})).catch(e=>{if(e instanceof SessionExpired)endSession(session);fail(e instanceof Error?e.message:'Not sent yet.');}).finally(()=>{setBusy('');void refresh();});}}>Retry now</Button>}
   {item.kind==='completion'&&item.state!=='queued'&&<Button mode="contained" onPress={()=>router.push({pathname:'/team',params:{reportId:item.reportId,draftId:item.id}})}>Open saved evidence</Button>}
   {discard===item.id?<><Text style={styles.text}>Discard this draft and its copied photos? This cannot be undone.</Text><Button disabled={!!busy} textColor="#943A31" onPress={()=>{void removeDraft(session.user.id,item.id).then(()=>{setDiscard('');void refresh();}).catch(()=>fail('Could not discard draft.'));}}>Discard draft</Button><Button onPress={()=>setDiscard('')}>Keep draft</Button></>
    :<Button mode="text" disabled={!!busy} accessibilityLabel={`Discard ${item.label}`} onPress={()=>setDiscard(item.id)}>Discard</Button>}
  </Panel>)}
  <Text style={styles.small}>Drafts that are waiting to send retry while the app is open and you are signed in. Keep a draft until you see its reference number.</Text>
 </View></ScreenShell>;

}

const none={text:'',failed:false};
const styles=StyleSheet.create({body:{gap:16},hint:{fontSize:16,lineHeight:24,color:colors.muted},text:{fontSize:16,lineHeight:24,color:colors.text},small:{fontSize:15,lineHeight:22,color:colors.muted},
 name:{fontSize:17,lineHeight:25,fontWeight:'600',color:colors.text},error:{fontSize:16,lineHeight:24,color:'#943A31'},
 success:{fontSize:16,lineHeight:24,fontWeight:'600',color:colors.green,backgroundColor:colors.paleGreen,padding:14,borderRadius:12,overflow:'hidden'}});
