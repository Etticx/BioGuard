import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { router } from 'expo-router';
import { useIdentification } from '../hooks/useIdentification';
import { useTeamSession } from '../hooks/useTeamSession';
import { useLanguage, useTranslate } from '../i18n';
import { displayDate } from '../services/displayDate';
import { recoverVisitDraft, requiresVisitReview, visitStage } from '../services/draftRecovery';
import { listDrafts, openDraft, releaseDraft, saveDraft } from '../services/draftStore';
import type { Draft } from '../services/draftTypes';
import { isElminaPoint, type GeoPoint } from '../services/elminaMap';
import { sendDraft } from '../services/outbox';
import { today, workNames, type Completion, type FieldReport, type WorkItem } from '../services/reportContract';
import { progressWork, SessionExpired } from '../services/reports';
import { packVisitPhotos, visitPhotos } from '../services/visitPhotos';
import { malaysiaDay, missingEvidence, needsInspection } from '../services/workVisit';
import { colors } from '../theme';
import { ActionButton as Button } from './ActionButton';
import { CheckField } from './CheckField';
import { DateField } from './DateField';
import { FollowupQuestions } from './FollowupQuestions';
import { Glyph } from './Glyph';
import { InspectionResultForm } from './InspectionResultForm';
import { EarlierRestoration, Fact, HistoryCard, InstructionsCard, JobSummary, PreviousEvidence, SpeciesCard, StepStrip, TaskCard } from './JobCards';
import { RadioOptions } from './RadioOptions';
import { ReportLocationMap } from './ReportLocationMap';
import { Notice, Panel, StatusChip } from './Surface';
import { BeforeSending, FormField, PhotoSlot, translated, VisitMessageView, type VisitMessage } from './VisitFields';

const stageNames: Record<Completion['stage'], string> = { both: 'Removal and planting done', removal: 'Removal done, planting pending', replanting: 'Finish planting', observation: 'Site visit' };
const nextSteps = [['none', 'No further work'], ['inspection', 'Inspection'], ['removal', 'Removal'], ['replanting', 'Replanting']] as const;

export function WorkVisit({work,report,onUpdate,draftId}:{work:WorkItem;report:FieldReport;onUpdate:(report:FieldReport)=>void;draftId?:string}){
 const t=useTranslate(),language=useLanguage();
 const {session,endSession}=useTeamSession();
 const photo=useIdentification();
 const plantingPhoto=useIdentification();
 const selecting=photo.selecting||plantingPhoto.selecting;
 const followup=Boolean(work.followup_of);
 const [calendarDay,setCalendarDay]=useState(()=>malaysiaDay());
 useEffect(()=>{const timer=setInterval(()=>setCalendarDay(malaysiaDay()),30000);return()=>clearInterval(timer);},[]);
 const dateLocked=followup&&work.due_on!==calendarDay;
 const [regrowth,setRegrowth]=useState<Completion['regrowth']>(null),[condition,setCondition]=useState<Completion['replacement_condition']>(),[other,setOther]=useState<Completion['other_invasive']>();
 const [finding,setFinding]=useState<GeoPoint|null>(null);
 const restoration=work.work_type==='restoration';
 const removalRecorded=work.completions.some(item=>item.removal_complete&&item.removed_on);
 const initialStage=visitStage(work.work_type,restoration&&removalRecorded?'replanting':undefined);
 const [restored,setRestored]=useState<Draft|null>(null);
 const [loadedKey,setLoadedKey]=useState(''),[queued,setQueued]=useState(false);
 const workKey=`${session?.user.id}:${work.id}:${work.revision}:${work.work_type}`;
 const loading=loadedKey!==workKey;
 const [requestKey,setRequestKey]=useState(()=>`evidence_${Date.now()}_${Math.random().toString(36).slice(2)}`);
 const [reviewed,setReviewed]=useState(false);
 const needsReview=requiresVisitReview(restored,work,reviewed);
 const [stage,setStage]=useState<Completion['stage']>(initialStage);
 const [observed,setObserved]=useState(today()),[removed,setRemoved]=useState(today()),[planted,setPlanted]=useState(today());
 const [pendingReason,setPendingReason]=useState('');
 const [quantity,setQuantity]=useState(''),[notes,setNotes]=useState(''),[confirmed,setConfirmed]=useState(false);
 const [suggested,setSuggested]=useState('');
 const [recommendation,setRecommendation]=useState<NonNullable<Completion['recommended_action']>>('none');
 const [removalPlan,setRemovalPlan]=useState(''),[replacementPlan,setReplacementPlan]=useState('');
 const [expanded,setExpanded]=useState(false),[problem,setProblem]=useState(false),[problemNote,setProblemNote]=useState(''),[early,setEarly]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState<VisitMessage>(null);
 const setError=(text:string)=>setMessage(text?{text}:null);
 const pending=useRef(false);
 const mine=session?.user.role==='ecology'&&session.user.team_id===work.team_id;
 const legacy=Boolean(work.legacy)||!['restoration','inspection','removal','replanting'].includes(work.work_type);
 const ready=mine&&!legacy&&!work.requires_reassignment;
 const editable=ready&&!dateLocked&&['accepted','in_progress','blocked','correction_requested'].includes(work.status);

 useEffect(()=>{
  if(!session||!mine)return;
  let alive=true;let loaded:Draft|null=null;
  void recoverVisitDraft(session.user.id,{id:work.id,report_id:work.report_id},{list:listDrafts,open:openDraft},draftId).then(item=>{
   if(!alive){if(item)releaseDraft(item);return;}setLoadedKey(workKey);setReviewed(false);setRestored(null);setQueued(false);setStage(initialStage);loaded=item;if(!loaded)return;
   if(loaded.state==='queued'){setQueued(true);return;}
   const d=loaded.details as Completion;setRestored(loaded);setRequestKey(loaded.id);setStage(visitStage(work.work_type,d.stage));
   setObserved(d.observed_on);setRemoved(d.removed_on??today());setPlanted(d.planted_on??today());setQuantity(d.quantity?.toString()??'');setNotes(d.notes);setConfirmed(d.removal_complete);setPendingReason(d.planting_pending_reason??'');
   setRegrowth(d.regrowth);setCondition(d.replacement_condition);setOther(d.other_invasive);setFinding(d.finding_latitude!=null&&d.finding_longitude!=null?{latitude:d.finding_latitude,longitude:d.finding_longitude}:null);setSuggested(d.suggested_species??'');setRecommendation(d.recommended_action??'none');setRemovalPlan(d.removal_recommendation??'');setReplacementPlan(d.replacement_recommendation??'');
  }).catch(()=>{if(alive)setMessage({text:'Could not open saved evidence. Reopen this job to retry.'});});
  return()=>{alive=false;if(loaded)releaseDraft(loaded);};
 },[session,mine,work.id,work.report_id,work.revision,work.work_type,workKey,initialStage,draftId]);
 if(!session)return null;
 const ended=['verified','cancelled'].includes(work.status);
 const name=work.followup_of?'Follow-up inspection':workNames[work.work_type]??work.work_type.replaceAll('_',' ');
 if(ended&&!expanded)return <Panel title={t(name)}>
  <StatusChip tone={work.status==='verified'?'green':'neutral'}>{t(work.status==='verified'?'Approved':'Cancelled')}</StatusChip>
  {!!work.due_on&&<Text style={styles.text}>{t('Due {date}',{date:displayDate(work.due_on,language)})}</Text>}
  {!!work.verification&&<Text style={styles.text}>{t('Management: {notes}',{notes:work.verification.notes})}</Text>}
  <Button onPress={()=>setExpanded(true)}>{t('View earlier job')}</Button>
 </Panel>;
 const savedPhotos=visitPhotos(restored);
 const removalUri=photo.photo?.uri??savedPhotos.removal;
 const plantingUri=plantingPhoto.photo?.uri??savedPhotos.planting;
 const visitUri=photo.photo?.uri??savedPhotos.visit;
 const uri=stage==='replanting'?plantingUri:stage==='observation'?visitUri:removalUri;
 const photos=packVisitPhotos({...savedPhotos,...(stage==='observation'?{visit:visitUri,...(followup&&other==='yes'?{planting:plantingUri}:{})}:{removal:removalUri,planting:plantingUri})});
 const details:Completion={revision:work.revision,request_key:requestKey,stage,observed_on:followup?(work.due_on??observed):observed,notes:notes.trim(),removal_complete:['removal','both'].includes(stage)&&confirmed,removed_on:['removal','both'].includes(stage)?removed:null,planted_on:['replanting','both'].includes(stage)?planted:null,planted_species:['replanting','both'].includes(stage)?work.replacement_species:'',quantity:['replanting','both'].includes(stage)?Number(quantity):null,...(restoration?{planting_pending_reason:stage==='removal'?pendingReason.trim():''}:{}),
  ...(followup?{regrowth,replacement_condition:condition,other_invasive:other,...(other==='yes'&&finding?{finding_latitude:finding.latitude,finding_longitude:finding.longitude}:{})}:{}),
  ...(work.work_type==='inspection'&&!followup?{suggested_species:suggested.trim(),recommended_action:recommendation,removal_recommendation:removalPlan.trim(),replacement_recommendation:replacementPlan.trim()}:{})};
 async function persist(state:'saved'|'queued'){
  if(needsReview)throw new Error('Review the latest instructions and saved evidence before continuing.');
  if(!session||!uri)throw new Error('Add an evidence photo.');
  if(state==='queued'&&restoration&&stage==='both'&&!plantingUri)throw new Error('Add the replanting photo.');
  await saveDraft({id:requestKey,owner:session.user.id,kind:'completion',state,label:workNames[work.work_type]+' evidence',details,reportId:work.report_id,workId:work.id,...(restored?.continuationOf?{continuationOf:restored.continuationOf}:{}),...photos});
 }
 async function run(action:'accept'|'blocked'|'send'|'save'){
  if(!session||pending.current||selecting)return;
  if(followup&&work.due_on!==malaysiaDay()){setError('This inspection can only be updated on its scheduled date. Ask management to reschedule a missed visit.');return;}
  if(action==='blocked'&&!problemNote.trim()){setError('Describe the problem first.');return;}
  if(action==='send'&&followup&&(!regrowth||!condition||!other||(other==='yes'&&(!finding||!plantingUri)))){setError('Complete all inspection findings and add a plant photo and pin when other suspected plants are found.');return;}
  if(action==='send'&&work.work_type==='inspection'&&!followup&&(!suggested.trim()||(recommendation==='removal'&&!removalPlan.trim())||(recommendation==='replanting'&&!replacementPlan.trim()))){setError('Add the inspected species and the recommended plan.');return;}
  if(action==='send'&&restoration&&stage==='removal'&&!pendingReason.trim()){setError('Explain why replanting is pending.');return;}
  pending.current=true;setBusy(true);setError('');
  try{
   if(action==='send'||action==='save'){
    await persist(action==='send'?'queued':'saved');
    if(action==='save'){setMessage({text:'Evidence draft saved.',good:true});return;}
    try{const result=await sendDraft(session,requestKey);photo.reset();plantingPhoto.reset();onUpdate(result);}catch(e){setQueued(true);throw e;}
   }else{
    if(uri&&action!=='accept')await persist('saved');
    onUpdate(await progressWork(session,work,action,action==='blocked'?problemNote.trim():notes.trim()));
   }
  }catch(e){if(e instanceof SessionExpired)endSession(session);setError(e instanceof Error?e.message:'Could not update this job.');}
  finally{pending.current=false;setBusy(false);}
 }

 const inspecting=needsInspection(work),locked=busy||selecting;
 const showWork=editable&&(!inspecting||early||!!restored||queued);
 const removes=['removal','both'].includes(stage),plants=['replanting','both'].includes(stage);
 const missing=missingEvidence({stage,restoration,followup,inspection:work.work_type==='inspection',needsReview,inspectionPending:inspecting,removalPhoto:removalUri,plantingPhoto:plantingUri,visitPhoto:visitUri,notes,pendingReason,confirmed,quantity,regrowth,condition,other,pinned:!!finding,species:suggested,recommendation,removalPlan,replacementPlan});
 const saved=restored?.details as Completion|undefined;
 const plantingStep=removes?2:1,visitStep=followup?5:restoration&&stage==='removal'?3:[removes,plants,work.work_type==='inspection'].filter(Boolean).length+1;
 const point=isElminaPoint(work.inspection?.point)?work.inspection.point:report.location_mode==='osm'&&isElminaPoint(report)?report:null;
 const showMessage=<VisitMessageView message={message}/>;

 const problemForm=<Panel title={t('Report a problem')}>
  <Text style={styles.text}>{t('Tell Management what is stopping the work.')}</Text>
  <FormField note label={t('Problem or obstacle')} value={problemNote} onChange={setProblemNote} disabled={busy}/>
  {!!notes.trim()&&!uri&&<Text style={styles.hint}>{t('Your visit note has no photo yet, so it cannot be saved as a draft. Copy it before you send this problem.')}</Text>}
  {showMessage}
  <Button mode="contained" loading={busy} disabled={locked||needsReview} onPress={()=>{void run('blocked');}}>{t('Send problem to Management')}</Button>
  <Button disabled={locked} onPress={()=>{setProblem(false);setMessage(null);}}>{t('Back to the job')}</Button>
 </Panel>;

 const visitFields=<>
  {followup?null:<DateField label={t('Date visited')} value={observed} onChange={setObserved} max={calendarDay} disabled={busy}/>}
  <FormField note label={t('Visit note')} value={notes} onChange={setNotes} disabled={busy}/>
 </>;
 const sitePhoto=<PhotoSlot title={t(followup?'4. Site photo':'Site photo')} uri={visitUri} empty={t('No site photo yet')} preview={t('Removal or visit evidence preview')} name="evidence photo" disabled={locked} error={photo.error} onSelect={source=>{void photo.selectPhoto(source);}}/>;

 const workForm=<>
  <Text accessibilityRole="header" style={styles.heading}>{t(followup?'Follow-up inspection':work.work_type==='inspection'?'Record your findings':'Record your work')}</Text>
  {restoration&&<Panel><RadioOptions label={t('What did you finish?')} options={(['both','removal',...(removalRecorded?['replanting'] as const:[])] as Completion['stage'][]).map(value=>[value,t(stageNames[value])] as const)} value={stage} onChange={setStage} disabled={busy}/></Panel>}
  {followup&&<FollowupQuestions answers={{regrowth,condition,other,finding}} onChange={next=>{if('regrowth' in next)setRegrowth(next.regrowth);if('condition' in next)setCondition(next.condition);if('other' in next)setOther(next.other);if('finding' in next)setFinding(next.finding??null);}} photo={plantingPhoto} photoUri={plantingUri} initialPin={isElminaPoint(report)?report:null} disabled={locked}/>}
  {work.work_type==='inspection'&&!followup&&<Panel title={t('1. Findings')}>
   <FormField label={t('Inspected species')} value={suggested} onChange={setSuggested} max={160} disabled={busy}/>
   <RadioOptions label={t('What should happen next?')} options={translated(nextSteps,t)} value={recommendation} onChange={setRecommendation} disabled={busy}/>
   {(recommendation==='removal'||!!removalPlan)&&<FormField note label={t('Recommended removal plan')} value={removalPlan} onChange={setRemovalPlan} disabled={busy}/>}
   {(recommendation==='replanting'||recommendation==='removal'||!!replacementPlan)&&<FormField note label={t('Replacement recommendation')} value={replacementPlan} onChange={setReplacementPlan} disabled={busy}/>}
   <Text style={styles.hint}>{t('Management approves the next plan before work begins.')}</Text>
  </Panel>}
  {removes&&<Panel title={t('1. Removal')}>
   <CheckField label={t('Removal completed as instructed')} checked={confirmed} onChange={setConfirmed} disabled={busy}/>
   <DateField label={t('Date removed')} value={removed} onChange={setRemoved} max={calendarDay} disabled={busy}/>
   <PhotoSlot title={t('Removal photo')} uri={removalUri} empty={t('No removal photo yet')} preview={t('Removal or visit evidence preview')} name="removal photo" disabled={locked} error={photo.error} onSelect={source=>{void photo.selectPhoto(source);}}/>
  </Panel>}
  {plants&&<Panel title={`${plantingStep}. ${t('Planting')}`}>
   <Fact label={t('Approved replacement')}>{work.replacement_species}</Fact>
   <DateField label={t('Date planted')} value={planted} onChange={setPlanted} max={calendarDay} disabled={busy}/>
   <FormField numeric label={t('Quantity planted')} value={quantity} onChange={setQuantity} disabled={busy}/>
   <PhotoSlot title={t('Planting photo')} uri={plantingUri} empty={t('No planting photo yet')} preview={t('Replanting evidence preview')} name="replanting photo" disabled={locked} error={plantingPhoto.error} onSelect={source=>{void plantingPhoto.selectPhoto(source);}}/>
  </Panel>}
  {restoration&&stage==='removal'&&<Panel title={t('2. Planting')}>
   <Text style={styles.text}>{t('Planting stays open. Come back to this job when it is done.')}</Text>
   <FormField note label={t('Why is planting pending?')} value={pendingReason} onChange={setPendingReason} disabled={busy}/>
  </Panel>}
  {followup?<><Panel>{sitePhoto}</Panel><Panel title={t('5. What did you see?')}>{visitFields}</Panel></>
   :<Panel title={`${visitStep}. ${t('Visit')}`}>{visitFields}{stage==='observation'&&sitePhoto}</Panel>}
  <View style={styles.actions}>
   <BeforeSending items={[...missing.check,...missing.required]}/>
   {showMessage}
   <Button mode="contained" loading={busy} disabled={locked||!!missing.required.length} onPress={()=>{void run('send');}}>{t('Send to Management')}</Button>
   <Button disabled={locked||needsReview||!uri} onPress={()=>{void run('save');}}>{t('Save draft')}</Button>
   {!uri&&<Text style={styles.hint}>{t('Add a photo to save a draft.')}</Text>}
  </View>
 </>;

 return <View style={styles.body}>
  {ended?<Panel title={t(name)}><Button onPress={()=>setExpanded(false)}>{t('Hide earlier job')}</Button></Panel>:<>
   {followup&&<Notice><Text style={styles.bold}>{t('Inspection only.')}</Text> {t('Do not remove plants during this visit. Management must approve any removal.')}</Notice>}
   <StepStrip work={work}/>
   <JobSummary report={report} work={work} teamId={work.team_id}/>
  </>}
  {followup&&!ended&&!!work.due_on&&(!dateLocked||work.status==='awaiting_verification')&&<View style={styles.row}><Glyph name="calendar"/><Text style={styles.date}>{t('Visit date: {date} (Malaysia time)',{date:displayDate(work.due_on,language)})}</Text></View>}
  {(legacy||work.requires_reassignment)&&!ended&&<Notice>{t('This earlier assignment is read-only. Management needs to assign an ecology job.')}</Notice>}
  {!!work.verification&&<Panel title={t(work.status==='correction_requested'?'Management asked for changes':'Message from Management')}><Text style={styles.text}>{work.verification.notes}</Text></Panel>}
  {work.status==='awaiting_verification'&&<Panel title={t('Sent to Management')}><Text style={styles.text}>{t('Management will review this evidence. You do not need to do anything now.')}</Text></Panel>}
  {dateLocked&&!ended&&work.status!=='awaiting_verification'&&<Panel>
   <View style={styles.row}><Glyph name="lock"/><Text style={styles.lock}>{work.due_on?t(work.due_on<calendarDay?'Visit date passed on {date}':'Opens on {date}',{date:displayDate(work.due_on,language)}):t('No visit date yet')}</Text></View>
   <Text style={styles.text}>{t(!work.due_on||work.due_on<calendarDay?'Ask Management for a new visit date before you record findings.':'You can accept and record findings from that date (Malaysia time).')} {t('The map and earlier work are open now.')}</Text>
  </Panel>}

  {ready&&!dateLocked&&work.status==='assigned'&&<>
   <SpeciesCard report={report} work={work}/><TaskCard work={work}/>{showMessage}
   <Button mode="contained" loading={busy} disabled={locked||loading} onPress={()=>{void run('accept');}}>{t('Accept job')}</Button>
  </>}

  {editable&&loading&&(message?showMessage:<ActivityIndicator color={colors.green}/>)}
  {editable&&!loading&&<>
   {inspecting&&<InspectionResultForm work={work} report={report} onUpdate={onUpdate}/>}
   {queued?<Panel title={t('Waiting to upload')}><Text style={styles.text}>{t('Evidence saved for retry. Wait for the upload receipt.')}</Text>{showMessage}<Button onPress={()=>router.push('/drafts')}>{t('Open drafts and uploads')}</Button></Panel>:<>
    {!!saved&&saved.revision!==work.revision&&<Panel title={t('Check your saved evidence')}><Text accessibilityLiveRegion="polite" style={styles.text}>{t('This job changed after the evidence was saved. Check the current instructions, photo, dates and notes.')}</Text>
     {!!saved.planted_species&&<Fact label={t('Saved planting species')}>{saved.planted_species}</Fact>}
     <CheckField boxed label={t('I reviewed this evidence against the current job instructions')} checked={reviewed} onChange={setReviewed} disabled={busy}/></Panel>}
    {showWork&&!inspecting&&!followup&&<InstructionsCard work={work}/>}
    {problem?problemForm:<>
     {showWork&&workForm}
     {inspecting&&!showWork&&<Text style={styles.hint}>{t('After you send the inspection result, you can record your work here.')}</Text>}
     <View style={styles.links}>
      {inspecting&&!showWork&&<Button mode="text" onPress={()=>setEarly(true)}>{t('Prepare a work draft now')}</Button>}
      <Button mode="text" textColor={styles.problem.color} disabled={locked} onPress={()=>{setProblem(true);setMessage(null);}}>{t('Report a problem')}</Button>
     </View>
    </>}
   </>}
  </>}
  {!!saved&&!editable&&<Panel title={t('Saved evidence draft')}><Text style={styles.text}>{saved.notes}</Text><Text style={styles.text}>{t('Date visited: {date}',{date:displayDate(saved.observed_on,language)})}</Text>{!!restored?.uris[0]&&<Image source={{uri:restored.uris[0]}} resizeMode="contain" style={styles.photo} accessibilityLabel={t('Saved evidence preview')}/>}<Text style={styles.hint}>{t('Your local draft has been kept.')}</Text></Panel>}

  <ReportLocationMap point={point} location={work.inspection?.location}/>
  {!!work.inspection&&!followup&&!(editable&&inspecting)&&<InspectionResultForm work={work} report={report} onUpdate={onUpdate}/>}
  {!(showWork&&!queued&&!loading&&!inspecting&&!followup)&&<InstructionsCard work={work}/>}
  {!ended&&(!ready||dateLocked||work.status!=='assigned')&&<><SpeciesCard report={report} work={work}/><TaskCard work={work}/></>}
  <EarlierRestoration work={work}/>
  <PreviousEvidence work={work} report={report}/>
  <HistoryCard work={work}/>
  {!editable&&!(ready&&!dateLocked&&work.status==='assigned')&&showMessage}
 </View>;
}

const styles=StyleSheet.create({
 body:{gap:18},actions:{gap:12},links:{gap:4,alignItems:'center'},
 row:{flexDirection:'row',alignItems:'flex-start',gap:10},
 heading:{fontSize:24,lineHeight:32,fontWeight:'700',color:colors.text},
 date:{flex:1,fontSize:17,lineHeight:24,fontWeight:'600',color:colors.text},
 lock:{flex:1,fontSize:19,lineHeight:26,fontWeight:'700',color:colors.text},
 text:{fontSize:16,lineHeight:24,color:colors.text},hint:{fontSize:15,lineHeight:23,color:colors.muted},
 bold:{fontWeight:'700',color:colors.text},problem:{color:'#943A31'},
 photo:{width:'100%',height:180,borderRadius:12,backgroundColor:colors.paleGreen},
});
