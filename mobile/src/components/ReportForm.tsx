import { ActionButton } from './ActionButton';
import { useEffect, useRef, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { router } from 'expo-router';
import { useIdentification } from '../hooks/useIdentification';
import { useTeamSession } from '../hooks/useTeamSession';
import type { Identification } from '../services/contract';
import { type Catalog, type Extent, type FieldReport, type ReportDetails, today, validateReportDetails } from '../services/reportContract';
import { getCatalog, SessionExpired } from '../services/reports';
import { saveDraft } from '../services/draftStore';
import type { Draft } from '../services/draftTypes';
import { sendDraft } from '../services/outbox';
import { colors } from '../theme';
import { DemoLocationPicker } from './DemoLocationPicker';
import { isElminaPoint, ELMINA_MAP_ID, type GeoPoint } from '../services/elminaMap';
import { CheckField } from './CheckField';
import { DateField } from './DateField';
import { Glyph } from './Glyph';
import { RadioOptions } from './RadioOptions';
import { SelectField } from './SelectField';
import { Panel } from './Surface';
import { TextField } from './TextField';
import { resultPresentation } from '../services/resultPresentation';
import { TeamSignIn } from './TeamSignIn';
import { ReportNotSent, ReportSent } from './ReportSent';
import { ScreenShell } from './ScreenShell';
import { plantName } from '../services/plantNames';
import { useLanguage, useTranslate } from '../i18n';
import { RequestError } from '../services/requestErrors';
export function ReportForm({uri,prediction,initial,onDone,onCancel}:{uri:string;prediction:Identification|null;initial?:Draft;onDone:()=>void;onCancel:()=>void}){
 const t=useTranslate(),language=useLanguage();const {session,endSession}=useTeamSession();const overview=useIdentification();const original=initial?.details as ReportDetails|undefined;
 const [site,setSite]=useState(original?.site??'');const [siteId,setSiteId]=useState(original?.site_id??'');const [blockId,setBlockId]=useState(original?.block_id??'');const [catalog,setCatalog]=useState<Catalog>({sites:[],blocks:[]});
 const [landmark,setLandmark]=useState(original?.landmark??'');const [extent,setExtent]=useState<Extent>(original?.extent??'unsure');const [notes,setNotes]=useState(original?.notes??'');const [date,setDate]=useState(original?.observed_on??today());const [questioned,setQuestioned]=useState(original?.identification_questioned??false);
 const [mapPoint,setMapPoint]=useState<GeoPoint|null>(original?.location_mode==='osm'&&isElminaPoint(original)?{latitude:original.latitude,longitude:original.longitude}:null);const [pickerOpen,setPickerOpen]=useState(false);
 const [busy,setBusy]=useState(false);const [error,setError]=useState('');const [saved,setSaved]=useState('');const [receipt,setReceipt]=useState<FieldReport|null>(null);const [queued,setQueued]=useState(false);const [rejected,setRejected]=useState(false);
 const [requestKey]=useState(()=>initial?.id??`report_${Date.now()}_${Math.random().toString(36).slice(2)}`);const chain=useRef<Promise<unknown>>(Promise.resolve());const pending=useRef(false);
 const overviewUri=overview.photo?.uri??initial?.uris[1];
 const details:ReportDetails={site:site.trim(),landmark:landmark.trim(),extent,observed_on:date,notes:notes.trim(),request_key:requestKey,identify_requested:original?.identify_requested??Boolean(prediction),identification_questioned:questioned,site_id:siteId||null,block_id:blockId||null,latitude:mapPoint?.latitude??null,longitude:mapPoint?.longitude??null,location_mode:'osm',map_id:ELMINA_MAP_ID,demo_pin:null};
 const serialized=JSON.stringify(details);
 useEffect(()=>{if(session&&!session.user.must_change_password)void getCatalog(session).then(setCatalog).catch(()=>{});},[session]);
 useEffect(()=>{if(!session||session.user.must_change_password||busy||receipt||queued)return;let active=true;const timer=setTimeout(()=>{const task=chain.current.catch(()=>{}).then(()=>saveDraft({id:requestKey,owner:session.user.id,kind:'report',state:'saved',label:site||'Sighting draft',details:JSON.parse(serialized) as ReportDetails,prediction,uris:[uri,...(overviewUri?[overviewUri]:[])]}));chain.current=task;void task.then(()=>{if(active)setSaved('Draft saved on this device.');}).catch(()=>{if(active)setSaved('Draft could not be saved. Keep this screen open.');});},700);return()=>{active=false;clearTimeout(timer);};},[serialized,uri,overviewUri,session,busy,receipt,queued,requestKey,prediction,site]);
 async function persist(state:'saved'|'queued'){if(!session)return;await chain.current.catch(()=>{});return saveDraft({id:requestKey,owner:session.user.id,kind:'report',state,label:site||'Sighting draft',details,prediction,uris:[uri,...(overviewUri?[overviewUri]:[])]});}
 async function submit(){if(!session||pending.current||overview.selecting)return;const invalid=validateReportDetails(details);if(invalid){setError(invalid);return;}
  pending.current=true;setBusy(true);setError('');try{await persist('queued');try{setReceipt(await sendDraft(session,requestKey));}catch(failure){setQueued(true);setRejected(failure instanceof RequestError&&failure.status>=400&&failure.status<500);if(failure instanceof SessionExpired)endSession(session);setError(failure instanceof Error?failure.message:'Not sent yet. Retry from Drafts.');}}catch{setError('Could not save your report for upload. Check device storage.');}finally{pending.current=false;setBusy(false);}}
 if(receipt)return <ReportSent reference={receipt.reference} onView={onDone}/>;
 if(queued)return <ReportNotSent reason={error} rejected={rejected} signedOut={!session} onView={onDone}/>;
 if(!session||session.user.must_change_password)return <ScreenShell><View style={styles.body}><TeamSignIn/><ActionButton onPress={onCancel}>{t('Back')}</ActionButton></View></ScreenShell>;
 const suggestion=prediction&&resultPresentation(prediction);
 return <ScreenShell title={t('Report sighting')} onBack={onCancel} backDisabled={busy}><View style={styles.body}>
 <Panel title={t('Plant')}><View style={styles.plant}><Image source={{uri}} style={styles.thumbnail} resizeMode="cover" accessibilityLabel={t('Sighting photo')}/>
   <View style={styles.plantText}><Text style={styles.name}>{prediction?plantName(prediction,language):t('Plant to be reviewed')}</Text>
    {prediction&&suggestion?<><Text style={styles.scientific}>{prediction.predicted_species}</Text><Text style={styles.hint}>{t(suggestion.matchLabel)} · {suggestion.confidence}</Text></>
     :<Text style={styles.hint}>{t('Management will identify this plant.')}</Text>}</View></View>
  {prediction&&<CheckField label={t("I'm not sure the AI is right")} checked={questioned} onChange={setQuestioned} disabled={busy}/>}
 </Panel>
 <Panel title={t('Where')}>
  {(catalog.sites.length>0||!!siteId)&&<SelectField label={t('Site')} value={siteId} disabled={busy} options={[{value:'',label:t('Other site')},...catalog.sites.map(item=>({value:item.id,label:item.name}))]} onChange={id=>{setSiteId(id);setBlockId('');setSite(catalog.sites.find(item=>item.id===id)?.name??'');}}/>}
  {!siteId&&<TextField label={t('Site or block')} value={site} onChangeText={setSite} maxLength={100} disabled={busy}/>}
  {siteId&&(!!blockId||catalog.blocks.some(item=>item.site_id===siteId))&&<SelectField label={t('Block (optional)')} value={blockId} disabled={busy} options={[{value:'',label:t('No block')},...catalog.blocks.filter(item=>item.site_id===siteId).map(item=>({value:item.id,label:item.name}))]} onChange={setBlockId}/>}
  <TextField label={t('Nearby landmark')} value={landmark} onChangeText={setLandmark} maxLength={200} disabled={busy}/>
  <View style={styles.location}><Text style={styles.label}>{t('Plant location')}</Text>
   {mapPoint?<View style={styles.pinned}><Glyph name="check" size={20}/><Text style={styles.pinnedText}>{t('Location pinned')}</Text></View>
    :<Text style={styles.hint}>{t(original?.demo_pin?'This older draft used a picture map. Pin the plant again on the live map.':'Pin where the plant was found.')}</Text>}
   <ActionButton disabled={busy} icon={({size,color})=><Glyph name="pin" size={size} color={color}/>} onPress={()=>setPickerOpen(true)}>{t(mapPoint?'Change pin':'Pin plant location')}</ActionButton></View>
 </Panel>
 <Panel title={t('Details')}>
  <RadioOptions label={t('How much is there?')} columns={2} options={amounts.map(([key,label])=>[key,t(label)] as const)} value={extent} onChange={setExtent} disabled={busy}/>
  <DateField label={t('Date seen')} value={date} max={today()} onChange={setDate} disabled={busy}/>
  <TextField label={t('Note (optional)')} value={notes} onChangeText={setNotes} maxLength={1200} multiline disabled={busy}/>
  {overviewUri&&<Image source={{uri:overviewUri}} style={styles.overview} accessibilityLabel={t('Overview photo')} resizeMode="contain"/>}
  <ActionButton disabled={busy||overview.selecting} icon={({size,color})=><Glyph name="gallery" size={size} color={color}/>} onPress={()=>{void overview.selectPhoto('gallery');}}>{t(overviewUri?'Change overview photo':'Add overview photo (optional)')}</ActionButton>
 </Panel>
 {pickerOpen&&<DemoLocationPicker initial={mapPoint} onCancel={()=>setPickerOpen(false)} onDone={pin=>{setMapPoint(pin);setPickerOpen(false);setError('');}}/>}
 <View style={styles.send}>{!!(error||overview.error)&&<Text accessibilityLiveRegion="assertive" style={styles.error}>{t(error||overview.error||'')}</Text>}
  {!mapPoint&&<Text style={styles.reason}>{t('Pin the plant location to submit.')}</Text>}
  <ActionButton mode="contained" loading={busy} disabled={busy||overview.selecting||!mapPoint} onPress={()=>{void submit();}}>{t('Submit report')}</ActionButton>
  <Text style={styles.note}>{t('Submitting saves these photos and details for Management to review.')}</Text>
  <ActionButton mode="text" disabled={busy} onPress={()=>{setBusy(true);void persist('saved').then(()=>router.replace('/drafts')).catch(()=>setError('Could not save draft.')).finally(()=>setBusy(false));}}>{t('Save and finish later')}</ActionButton>
  <Text accessibilityLiveRegion="polite" style={styles.note}>{t(saved||'A draft will be saved on this device.')}</Text></View></View></ScreenShell>;
}
const amounts:[Extent,string][]=[['one','One plant'],['few','A few plants'],['patch','A patch'],['unsure','Not sure']];
const styles=StyleSheet.create({body:{gap:16},plant:{flexDirection:'row',alignItems:'center',gap:14},thumbnail:{width:88,height:88,borderRadius:12},plantText:{flex:1,gap:2},
 name:{fontSize:19,lineHeight:27,fontWeight:'700',color:colors.text},scientific:{fontSize:16,lineHeight:24,fontStyle:'italic',color:colors.muted},hint:{fontSize:15,lineHeight:22,color:colors.muted},
 label:{fontSize:15,lineHeight:21,fontWeight:'600',color:colors.text},location:{gap:8},pinned:{flexDirection:'row',alignItems:'center',gap:8},pinnedText:{fontSize:16,lineHeight:24,fontWeight:'600',color:colors.green},
 overview:{width:'100%',height:180},send:{gap:10},reason:{fontSize:16,lineHeight:24,fontWeight:'600',textAlign:'center',color:colors.warning},note:{fontSize:15,lineHeight:22,textAlign:'center',color:colors.muted},error:{color:'#943A31',fontSize:16,lineHeight:24}});
