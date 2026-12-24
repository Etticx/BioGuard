const $=s=>document.querySelector(s);
const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
const statusNames={submitted:'New',needs_info:'More info needed',assigned:'Assigned',closed:'Closed',in_progress:'In progress',blocked:'Problem reported',awaiting_verification:'Ready for review',follow_up:'Follow-up scheduled',completed:'Closed',cancelled:'Cancelled',duplicate:'Linked duplicate'};
const workNames={restoration:'Restoration',inspection:'Inspection',monitoring:'Monitoring',removal:'Removal',replanting:'Replanting',removal_replanting:'Removal & replanting',follow_up:'Follow-up'};
const plantName=plant=>window.BioGuardLanguage?.plantName(plant)??plant?.common_name;
function otherName(plant){const language=window.BioGuardLanguage,malay=language?.malayName(plant);return !malay?'':language.language==='ms'?t('English name: {name}',{name:plant.common_name}):t('Malay name: {name}',{name:malay});}
// The server writes this note on every follow-up. Other notes are typed by staff and stay as written.
const followupNote='Inspect the restored location for invasive regrowth and check replacement planting. Report findings and photographs to management; removal is not authorised by this inspection.';
let currentUser,reports=[],teams=[],notices=[],selectedId,filter='all',loading=false,view='reports',fieldId=0;
const months=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const niceDate=value=>{const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(value??'');return m?`${Number(m[3])} ${t(months[m[2]-1])} ${m[1]}`:value??'-';};
const niceTime=value=>{const d=new Date(value);return `${d.getDate()} ${t(months[d.getMonth()])} ${d.getFullYear()}, ${d.getHours()%12||12}:${String(d.getMinutes()).padStart(2,'0')} ${t(d.getHours()<12?'AM':'PM')}`;};
const today=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;};
async function api(path,options={}){const response=await fetch(path,{credentials:'same-origin',...options,headers:{Accept:'application/json',...options.headers}});if(!response.ok){let message='Could not complete this action.';try{const body=await response.json();message=typeof body.detail==='string'?body.detail:'Check the fields and try again.';}catch{}if(response.status===401)showLogin(true);const failure=new Error(message);failure.status=response.status;failure.localBackup=response.headers.get('X-BioGuard-Local-Backup')==='available';throw failure;}return response.status===204?null:response.json();}
const post=(path,body,options={})=>api(path,{...options,method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
function showLogin(ended=false){inspectionRequests.clear();currentUser=undefined;reports=[];teams=[];notices=[];selectedId=undefined;$('#workspace').hidden=true;$('#account').hidden=true;$('#inbox').replaceChildren();$('#detail').replaceChildren();$('#manage-panel').replaceChildren();$('#entry-panel').hidden=false;entryStatus('Opening sign in...');$('#entry-retry').hidden=true;if(window.ReactNativeWebView){if(ended)window.ReactNativeWebView.postMessage('bioguard:session-ended');}else window.location.replace('/');}
function badge(status){return node('span',t(statusNames[status]||status.replaceAll('_',' ')),'badge '+(['submitted','needs_info','blocked','awaiting_verification'].includes(status)?'warning':''));}
let entryMessage='Opening management…',lastFeedback=['',false];
function entryStatus(message){entryMessage=message;$('#entry-message').textContent=t(message);}
function feedback(message,failed=false){lastFeedback=[message,failed];const e=$('#feedback');e.textContent=t(message);e.className=message?(failed?'error':'success'):'';}
function field(form,label,name,kind='input',value=''){const wrap=node('label',label);const input=node(kind);input.name=name;input.id=name+'_'+(++fieldId);wrap.htmlFor=input.id;input.value=value??'';wrap.append(input);form.append(wrap);return input;}
function option(select,value,label){const e=node('option',label);e.value=value;select.append(e);}
function select(form,label,name,options,value){const input=field(form,label,name,'select');for(const [v,l] of options)option(input,v,l);if(value!==undefined)input.value=value??'';return input;}
function text(form,label,name,value='',max=1600){const input=field(form,label,name,'textarea',value);input.maxLength=max;return input;}
function check(form,label,checked=false){const wrap=node('label',undefined,'check');const input=node('input');input.type='checkbox';input.checked=checked;wrap.append(input,node('span',label));form.append(wrap);return input;}
function button(label,run,cls='secondary'){const b=node('button',label,cls);b.type='button';b.addEventListener('click',()=>{b.disabled=true;Promise.resolve().then(run).catch(e=>feedback(e.message,true)).finally(()=>{b.disabled=false;});});return b;}
function fact(label,value){const e=node('div');e.append(node('span',label,'fact-label'),node('span',value??'-'));return e;}
function photoImage(photo,alt){const image=node('img');image.src=photo.url;image.alt=alt;image.loading='lazy';return image;}
function openPhoto(photo,alt){const dialog=node('dialog',undefined,'photo-viewer');dialog.setAttribute('aria-label',alt);dialog.append(photoImage(photo,alt),button(t('Close photo'),()=>dialog.close(),'primary'));dialog.addEventListener('close',()=>dialog.remove());document.body.append(dialog);dialog.showModal();}
const photoNames={identification:'Reported plant',overview:'Wider view',additional:'Extra photo',work_evidence:'Evidence photo',inspection_finding:'Additional plant'};
function photos(container,report,ids,labels={}){const grid=node('div',undefined,'photos work');for(const id of ids){const photo=report.photos.find(p=>p.id===id);if(!photo)continue;const label=labels[photo.id]??photoNames[photo.kind]??photo.kind.replaceAll('_',' '),alt=t('{label} for {reference}',{label:t(label),reference:report.reference}),fig=node('figure');fig.append(node('figcaption',t(label)),photoImage(photo,alt),button(t('View full photo'),()=>openPhoto(photo,alt),'text-button'));grid.append(fig);}container.append(grid);}
async function enter(user){if(!['ground','ecology','management'].includes(user.role))throw new Error('Could not read your account.');if(user.role!=='management'||user.must_change_password){showLogin(true);return;}currentUser=user;$('#entry-panel').hidden=true;$('#workspace').hidden=false;$('#account').hidden=false;$('#account-name').textContent=user.display_name;teams=await api('/teams');showView('reports');await loadReports();await loadNotices();}
async function loadReports(){if(loading)return;loading=true;$('#refresh').disabled=true;try{reports=await api('/reports');teams=await api('/teams');drawInbox();if(selectedId){const item=reports.find(r=>r.id===selectedId);if(item)drawDetail(item);}}catch(e){feedback(e.message,true);}finally{loading=false;$('#refresh').disabled=false;}}
async function loadNotices(){if(!currentUser||currentUser.must_change_password)return;try{notices=await api('/notifications');const count=notices.filter(n=>!n.read_at).length;$('#unread').textContent=count?`(${count})`:'';if(view==='updates')drawNotices();}catch{}}
// A species confirmed by Management replaces the AI suggestion as the ticket name.
function plantOf(report){const r=report.review;return r?.confirmed_species&&r.confirmed_invasive===true&&r.confirmed_species!==report.prediction?.predicted_species?{common_name:r.confirmed_species}:report.prediction;}
function inFilter(r,filter){return filter==='all'||(filter==='upcoming'?r.work_items.some(w=>w.followup_of&&!['verified','cancelled','awaiting_verification'].includes(w.status)):filter==='assigned'?['assigned','accepted','in_progress','blocked','follow_up'].includes(r.status):filter==='completed'?['completed','closed','cancelled','duplicate'].includes(r.status):filter==='submitted'?['submitted','needs_info'].includes(r.status):r.status===filter);}
const filterNames={all:'All',submitted:'New',assigned:'Assigned',awaiting_verification:'Ready for review',upcoming:'Upcoming inspections',completed:'Closed'};
function drawFilters(){for(const b of $('#filters').querySelectorAll('button'))b.textContent=t(filterNames[b.dataset.filter])+' '+reports.filter(r=>inFilter(r,b.dataset.filter)).length;}
function drawInbox(){const inbox=$('#inbox');inbox.replaceChildren();drawFilters();const visible=reports.filter(r=>inFilter(r,filter));if(!visible.length)inbox.append(node('p',t('No tickets here.'),'empty'));for(const report of visible){const b=node('button',undefined,'report-row'+(report.id===selectedId?' selected':''));const name=plantName(plantOf(report))??t('Plant to be reviewed');b.setAttribute('aria-label',`${report.reference}: ${report.site}, ${name}`);b.setAttribute('aria-pressed',String(report.id===selectedId));b.append(badge(report.status),node('span',name,'row-title'),node('span',report.site,'row-site'),node('span',`${report.reference} · ${niceDate(report.observed_on)}`,'row-sub'));if(report.work_items.some(w=>w.overdue))b.append(node('span',t('Visit overdue'),'overdue'));if(report.identification_questioned)b.append(node('span',t('Reporter is not sure the AI is right'),'row-sub'));b.addEventListener('click',()=>{selectedId=report.id;drawInbox();drawDetail(report);});inbox.append(b);}}
function drawLocation(container,report){
 const {t=text=>text,language}=globalThis.BioGuardLanguage??{};
 const section=node('section',undefined,'report-location');section.setAttribute('aria-label',t('Reported plant location'));
 section.append(node('h3',t('Plant location')),node('p',t('Any outline on the map marks the mapped area around the pin. It does not predict spread.')));
 if(report.location_mode==='osm'){
  if(report.map_id!=='elmina-lakeside-v1'||!Number.isFinite(report.latitude)||!Number.isFinite(report.longitude)){
   section.append(node('p',t('This map location cannot be displayed.'),'compact-note'));container.append(section);return;
  }
  const map=node('iframe',undefined,'report-location-live');map.title=t('Reported plant location near Elmina Lakeside Mall');
  map.src='/maps/elmina?mode=view&latitude='+encodeURIComponent(report.latitude)+'&longitude='+encodeURIComponent(report.longitude)+(language?'&lang='+language:'');
  map.referrerPolicy='strict-origin-when-cross-origin';section.append(map,node('p',t('Red pin: reported plant. Drag to move, scroll or pinch to zoom.'),'compact-note'));container.append(section);return;
 }

 const pin=report.demo_pin;
 const valid=pin&&pin.map_id==='elmina-city-centre-v1'&&typeof pin.x==='number'&&typeof pin.y==='number'&&Number.isFinite(pin.x)&&Number.isFinite(pin.y)&&pin.x>=0&&pin.x<=1&&pin.y>=0&&pin.y<=1;
 if(!valid){section.append(node('p',t(pin?'This map location cannot be displayed.':'No map pin was saved with this report.'),'compact-note'));container.append(section);return;}
 const layout=node('div',undefined,'report-location-layout'),figure=node('figure',undefined,'report-location-figure');
 const frame=node('div',undefined,'report-location-map'),image=node('img',undefined,'report-location-image');
 image.src='/officer-assets/elmina-city-centre-demo.png';image.alt=t('Elmina City Centre demo map');image.width=642;image.height=453;image.draggable=false;
 const marker=node('img',undefined,'report-location-pin');marker.src='/officer-assets/location-pin.svg';marker.alt=t('Plant location selected by the reporter');marker.style.left=(pin.x*100)+'%';marker.style.top=(pin.y*100)+'%';
 image.addEventListener('error',()=>{frame.hidden=true;figure.append(node('p',t('The location map could not load. Refresh to try again.'),'compact-note'));});
 frame.append(image,marker);enableLocationGestures(frame,image,marker,pin);figure.append(frame,node('figcaption',t('Scroll or pinch to zoom. Drag to move. Older demo image. Red pin: reported plant location.'),'compact-note'));
 layout.append(figure);section.append(layout);container.append(section);
}
function enableLocationGestures(frame,image,marker,pin){
 const {t=text=>text}=globalThis.BioGuardLanguage??{};
 let zoom=1,x=0,y=0,start=null;const pointers=new Map();
 frame.tabIndex=0;frame.setAttribute('aria-label',t('Plant location map. Scroll or pinch to zoom; drag to move.'));
 const limit=value=>Math.max(1,Math.min(5,value));
 function render(){
  const box=frame.getBoundingClientRect();if(!box.width||!box.height)return;
  x=Math.max(box.width*(1-zoom),Math.min(0,x));y=Math.max(box.height*(1-zoom),Math.min(0,y));
  image.style.transform=`translate(${x}px, ${y}px) scale(${zoom})`;
  marker.style.left=(pin.x*zoom+x/box.width)*100+'%';marker.style.top=(pin.y*zoom+y/box.height)*100+'%';
 }
 function zoomAt(next,anchor){const ratio=next/zoom;x=anchor.x-(anchor.x-x)*ratio;y=anchor.y-(anchor.y-y)*ratio;zoom=next;render();}
 function sample(){const points=[...pointers.values()];if(!points.length)return null;const [a,b]=points;return b?{x:(a.x+b.x)/2,y:(a.y+b.y)/2,distance:Math.hypot(a.x-b.x,a.y-b.y)}:{...a,distance:0};}
 function begin(){const point=sample();start=point?{...point,zoom,xOffset:x,yOffset:y}:null;}
 function local(event){const box=frame.getBoundingClientRect();return{x:event.clientX-box.left,y:event.clientY-box.top};}
 frame.addEventListener('wheel',event=>{
  event.preventDefault();const box=frame.getBoundingClientRect();const pixels=event.deltaY*(event.deltaMode===1?16:event.deltaMode===2?box.height:1);
  zoomAt(limit(zoom*Math.exp(-pixels*0.002)),local(event));begin();
 },{passive:false});
 frame.addEventListener('pointerdown',event=>{
  if(event.button!==0)return;event.preventDefault();pointers.set(event.pointerId,local(event));frame.setPointerCapture(event.pointerId);frame.style.cursor='grabbing';begin();
 });
 frame.addEventListener('pointermove',event=>{
  if(!pointers.has(event.pointerId)||!start)return;event.preventDefault();pointers.set(event.pointerId,local(event));const current=sample();
  const next=limit(start.distance>0?start.zoom*current.distance/start.distance:start.zoom),ratio=next/start.zoom;
  x=current.x-(start.x-start.xOffset)*ratio;y=current.y-(start.y-start.yOffset)*ratio;zoom=next;render();
 });
 function end(event){pointers.delete(event.pointerId);begin();frame.style.cursor=pointers.size?'grabbing':'grab';}
 frame.addEventListener('pointerup',end);frame.addEventListener('pointercancel',end);frame.addEventListener('lostpointercapture',end);
 frame.addEventListener('keydown',event=>{
  const box=frame.getBoundingClientRect();if(['+','=','-'].includes(event.key)){event.preventDefault();zoomAt(limit(zoom*(event.key==='-'?1/1.2:1.2)),{x:box.width/2,y:box.height/2});}
  else if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key)){event.preventDefault();x+=event.key==='ArrowLeft'?30:event.key==='ArrowRight'?-30:0;y+=event.key==='ArrowUp'?30:event.key==='ArrowDown'?-30:0;render();}
 });
}
const stages=['Reported','Confirmed','Assigned','Evidence review','Follow-up','Closed'];
function stageOf(report){
 if(['cancelled','duplicate'].includes(report.status)||(report.status==='closed'&&!report.work_items.length))return -1;
 if(['completed','closed'].includes(report.status))return stages.length;
 const open=report.work_items.filter(w=>!['verified','cancelled'].includes(w.status));
 if(open.some(w=>w.followup_of))return 4;
 if(open.some(w=>w.status==='awaiting_verification'))return 3;
 return open.length?2:0;
}
function drawProgress(container,report){
 const current=stageOf(report);if(current<0)return;
 const list=node('ol',undefined,'progress');list.setAttribute('aria-label',t('Case progress'));
 stages.forEach((label,index)=>{const step=node('li',t(label),index<current?'done':index===current?'now':'');if(index===current)step.setAttribute('aria-current','step');list.append(step);});
 container.append(list);
}
function drawHistory(container,report){const list=node('ol',undefined,'history');for(const event of report.history){const li=node('li');li.append(node('time',niceTime(event.at)),node('span',t(historyNames[event.action]??readable(event.action))+(historyNames[event.action]?'':' · '+event.by)));if(event.notes)li.append(node('p',event.notes,'note'));list.append(li);}container.append(list);}
function drawOutcome(detail,report){
 const done=report.work_items.filter(w=>w.status==='verified'),restored=done.filter(w=>w.work_type==='restoration'),follow=done.findLast(w=>w.followup_of),check=follow?.completions.at(-1);
 const banner=node('p',t('Case closed. {reference} is complete.',{reference:report.reference}),'success');banner.setAttribute('role','status');detail.append(banner);
 if(!restored.length)return false;
 const section=node('section',undefined,'visit'),labels=restorationPhotos(report,restored),visit=check?.photo_ids?.[0];if(visit)labels[visit]='Follow-up';
 section.append(node('h3',t('Outcome')),tiles(tile(t('Invasive plant'),restored.some(w=>w.completions.some(c=>c.removal_complete))?t('Removed'):t('See job record'),'',true),check&&tile(t('Replacement plants'),t(conditionNames[check.replacement_condition]??'-'),'',check.replacement_condition==='healthy'),check&&tile(t('Regrowth'),t(regrowthNames[check.regrowth]??'-'),'',check.regrowth==='no')),node('h3',t('Photo record')));
 photos(section,report,Object.keys(labels),labels);section.append(node('h3',t('What happened')));drawHistory(section,report);detail.append(section);return true;
}
function drawDetail(report){const detail=$('#detail');detail.replaceChildren();delete detail.dataset.edited;const plant=plantOf(report);const top=node('div',undefined,'detail-top');top.append(node('span',report.reference,'reference'),badge(report.status));if(report.completion_pdf_available){const download=node('a',t('Download case report (PDF)'),'download');download.href='/reports/'+encodeURIComponent(report.id)+'/completion.pdf';download.download='BioGuard-'+report.reference+'-completion.pdf';top.append(download);}const title=node('h2',plantName(plant)??t('Plant to be reviewed'));if(plant?.predicted_species)title.append(' ',node('em',plant.predicted_species));detail.append(top,title,node('p',[report.site,report.block_name,report.landmark].filter(Boolean).join(', '),'detail-location'));drawProgress(detail,report);const historyShown=report.status==='completed'&&drawOutcome(detail,report);const overview=node('div',undefined,'overview'),about=node('div',undefined,'about');photos(overview,report,report.photos.filter(p=>!p.work_id).map(p=>p.id));overview.append(about);detail.append(overview);
 const confirmed=report.review?.confirmed_invasive===true,suggestion=node('div',undefined,'suggestion');if(report.prediction){const p=report.prediction;suggestion.append(node('span',t('AI suggestion'),'eyebrow'),node('strong',t('{percent}% match',{percent:Math.round(p.confidence*100)}),'confidence'));if(p.uncertain_identification)suggestion.append(node('p',t('The AI is not confident about this photo.'),'caution'));const other=otherName(p);if(other)suggestion.append(node('p',other,'compact-note'));suggestion.append(node('p',t(p.sdp_listed_invasive?'On the SDP invasive species list':'Not on the SDP invasive species list')),node('p',t(invasiveMeaning),'compact-note'));if(!confirmed)suggestion.append(node('p',t('Not confirmed. A manager must check this plant.'),'caution'));}else if(!confirmed)suggestion.append(node('strong',t('Not identified yet')),node('p',t('Confirm the plant from the photos, or ask for clearer ones.')));if(confirmed)suggestion.append(node('p',t('Confirmed by Management: {species}',{species:report.review.confirmed_species}),'confirmed'));if(report.identification_questioned)suggestion.append(node('p',t('The reporter is not sure the AI is right.'),'caution'));about.append(suggestion);
 const facts=node('div',undefined,'facts');facts.append(fact(t('Reported by'),report.reporter_name),fact(t('Reported'),niceTime(report.created_at)),fact(t('Date seen'),niceDate(report.observed_on)),fact(t('Amount seen'),t({one:'One plant',few:'A few plants',patch:'A patch',unsure:'Not sure'}[report.extent])));if(report.latitude!=null)facts.append(fact(t('Coordinates'),`${Number(report.latitude).toFixed(5)}, ${Number(report.longitude).toFixed(5)}`));about.append(facts);if(report.notes)about.append(fact(t('Reporter note'),report.notes));
 const site=node('div',undefined,'site');drawLocation(site,report);
 const inspectionHost=node("section",undefined,"inspection-guidance");inspectionHost.id="inspection-guidance";inspectionHost.dataset.reportId=report.id;site.append(inspectionHost);void loadInspectionGuidance(report,inspectionHost);
 const ended=w=>['verified','cancelled'].includes(w.status),active=report.work_items.some(w=>!ended(w));
 for(const work of report.work_items.filter(w=>!ended(w)))drawWork(detail,report,work);
 if(!active&&!['cancelled','duplicate','completed','closed'].includes(report.status))drawReview(detail,report);
 detail.append(site);
 for(const work of report.work_items.filter(ended))drawWork(detail,report,work);
 if(report.review)detail.append(fact(t('Management note, {name}',{name:report.review.reviewer_name}),report.review.notes));
 const actions=node('details');actions.append(node('summary',t('Cancel, link or reopen this case')));const form=node('form',undefined,'review-form');const decision=select(form,t('What do you want to do?'),'case_action',[['cancel',t('Cancel the case and its open jobs')],['duplicate',t('Link to an earlier report of the same plant')],...(!active?[['reopen',t('Reopen for review')]]:[])]);const candidates=reports.filter(r=>r.id!==report.id&&r.status!=='duplicate');const original=select(form,t('Original report'),'duplicate_of',[['',t('Choose original')],...candidates.map(r=>[r.id,`${r.reference} · ${r.site} · ${r.landmark}`])]);original.parentElement.hidden=true;decision.addEventListener('change',()=>{original.parentElement.hidden=decision.value!=='duplicate';original.required=decision.value==='duplicate';});const note=text(form,t('Reason'),'case_reason');note.required=true;const err=node('p','','error');const submit=node('button',t('Save change'),'secondary');submit.type='submit';form.append(err,submit);form.addEventListener('submit',async e=>{e.preventDefault();submit.disabled=true;try{await post(`/reports/${report.id}/review`,{revision:report.revision,decision:decision.value,notes:note.value,duplicate_of:decision.value==='duplicate'?original.value:null});feedback('Case updated.');await loadReports();}catch(f){err.textContent=t(f.message);submit.disabled=false;}});actions.append(form);detail.append(actions);
 if(!historyShown){const activity=node('details');activity.append(node('summary',t('What has happened so far')));drawHistory(activity,report);detail.append(activity);}
}
function appendResearchLinks(container,sources){
 const list=node('ul',undefined,'research-links');
 for(const source of sources){if(typeof source.url!=='string'||!source.url.startsWith('https://'))continue;const row=node('li'),link=node('a',source.title||source.url);link.href=source.url;link.target='_blank';link.rel='noopener noreferrer';row.append(link);list.append(row);}
 container.append(list);
}
const inspectionRequests=new Map();
/* Text stays in English in code and data. t() translates it when it is shown, and only fills in the values when language.js is missing. */
function t(english,values={}){const language=globalThis.BioGuardLanguage;return language?language.t(english,values):typeof english==='string'?english.replace(/\{(\w+)\}/g,(whole,name)=>values[name]??whole):english;}
const invasiveMeaning='Invasive means a plant that spreads and harms native plants. It does not tell you whether the plant is dangerous to people.';
function renderInspectionCard(host,result,confirmed=false){
 const guide=result.inspection;host.replaceChildren();host.hidden=false;
 host.append(node('h3',t('Inspection guidance')));
 const place=guide.location?.block_ids?.length?t('Block {ids}',{ids:guide.location.block_ids.join(' / ')}):guide.location?.kind==='water'?(guide.location.water_names?.join(' / ')||t('Mapped water')):t('Reported location');
 host.append(node('p',guide.species+' · '+place+(confirmed?'':' · '+t('Suggested species')),'inspection-meta'));
 const copy=node('p',result.template_only?guide.actions.join(' '):result.inspection_brief,'inspection-copy');
 host.inspectionDraft={species:guide.species,requestedSpecies:guide.species,brief:copy.textContent};host.inspectionLoading=false;
 const edit=node('button',t('Edit guidance'),'secondary');edit.type='button';edit.addEventListener('click',()=>{copy.contentEditable='plaintext-only';copy.setAttribute('role','textbox');copy.setAttribute('aria-label',t('Approved inspection guidance'));copy.focus?.();edit.hidden=true;host.append(node('p',t('Your edits are saved when you assign or change the job.'),'inspection-note'));});
 copy.addEventListener('input',()=>{host.inspectionDraft.brief=(copy.innerText??copy.textContent).trim();});host.append(copy,edit);
 if(guide.source){const source=node('p',undefined,'inspection-source');source.append(node('span',t('Source:')+' '));const link=node('a',guide.source.title);link.href=guide.source.url;link.target='_blank';link.rel='noopener noreferrer';source.append(link);host.append(source);}
 host.append(node('p',t('Inspection advice only. It does not predict spread.'),'inspection-note'));
}
async function loadInspectionGuidance(report,host,correction=null){
 const species=correction??(report.review?.confirmed_species||report.prediction?.predicted_species||'');
 const key=[report.id,report.revision,species].join('|');host.dataset.inspectionKey=key;host.hidden=false;host.inspectionDraft=null;host.inspectionLoading=true;
 host.replaceChildren(node('h3',t('Inspection guidance')),node('p',t('Preparing inspection guidance...'),'compact-note'));
 if(species.trim().length<3){host.replaceChildren(node('h3',t('Inspection guidance')),node('p',t('Identify the plant first to receive species-specific inspection guidance.')));return;}
 const saved=[...(report.work_items??[])].reverse().find(work=>work.inspection&&work.inspection.species.toLowerCase()===species.toLowerCase())?.inspection;
 if(saved){renderInspectionCard(host,{inspection:saved,inspection_brief:saved.brief},true);host.inspectionDraft.requestedSpecies=species;return;}
 if(!inspectionRequests.has(key)){
  const task=post(`/reports/${report.id}/inspection-draft`,{revision:report.revision,species}).catch(()=>api(`/reports/${report.id}/inspection-guidance?confirmed_species=${encodeURIComponent(species)}`));
  inspectionRequests.set(key,task);if(inspectionRequests.size>100)inspectionRequests.delete(inspectionRequests.keys().next().value);
 }
 try{const result=await inspectionRequests.get(key);if(host.isConnected===false||host.dataset.inspectionKey!==key)return;renderInspectionCard(host,result,report.review?.confirmed_invasive===true&&report.review?.confirmed_species===species);host.inspectionDraft.requestedSpecies=species;}
 catch{inspectionRequests.delete(key);if(host.isConnected!==false&&host.dataset.inspectionKey===key)host.replaceChildren(node('h3',t('Inspection guidance')),node('p',t('Guidance could not be loaded. Refresh when connected.')));}
}
function formatSteps(value){
 const text=String(value??'').replaceAll('\\n','\n').trim();
 const markers=[...text.matchAll(/(?:^|\s)([0-9]{1,2})[.)]\s+/g)];
 if(markers.length<2||markers[0][1]!=='1')return text;
 const prefix=text.slice(0,markers[0].index).trim();
 const steps=markers.map((match,index)=>text.slice(match.index+match[0].length,markers[index+1]?.index??text.length).trim().replace(/\s+/g,' ')).filter(Boolean).map((body,index)=>`${index+1}. ${body}`);
 return (prefix?prefix+'\n':'')+steps.join('\n');
}
function draftText(key,value){return ['removal_instructions','replanting_instructions'].includes(key)?formatSteps(value):String(value??'');}
function planFields(form,initial={},report=null,reviewNotes=null){
 if(!report||(initial.id&&initial.work_type!=='restoration'))return legacyPlanFields(form,initial);
 const confirmStep=node('section',undefined,'step confirm-step'),panel=node('section',undefined,'restoration-draft-panel'),assignStep=node('section',undefined,'step');
 confirmStep.append(node('h3',t('1. Confirm the plant')),node('p',t('Compare the photo with the suggested species. Nobody can be sent to remove it until you confirm.')),node('p',t(invasiveMeaning),'compact-note'));
 panel.append(node('h3',t('2. Check the plan')),node('p',t('Drafted by AI. Read and edit all four parts before you assign.')));
 assignStep.append(node('h3',t('3. Assign the team')));
 const teamFields=node('div',undefined,'field-row');assignStep.append(teamFields);
 const crew=select(teamFields,t('Ecology team'),'assigned_team_id',[['',t('Choose a team')],...teams.filter(item=>item.members>0).map(item=>[item.id,t(item.name)])],initial.team_id??initial.assigned_team_id);crew.required=true;
 const due=field(teamFields,t('Due date'),'due_on','input',initial.due_on??'');due.type='date';due.min=today();due.required=true;
 const classified=report.prediction?.predicted_species??report.review?.confirmed_species??'';
 const species=field(confirmStep,t('Scientific name'),'species_correction','input',initial.confirmed_species||classified);species.maxLength=160;species.parentElement.hidden=true;
 const correction=button(t('Change plant name'),()=>{species.parentElement.hidden=!species.parentElement.hidden;species.required=!species.value.trim();if(!species.parentElement.hidden)species.focus?.();},'secondary');
 if(!species.value.trim())species.parentElement.hidden=false;
 const confirmation=()=>t('I confirm this plant is {species}, it is invasive, and it may be removed at this site.',{species:species.value.trim()||t('the species named above')});
 const approved=check(confirmStep,confirmation(),initial.confirmed_invasive===true);approved.required=true;
 const hint=node('p',t('Tick the box to prepare the plan.'),'caution');confirmStep.append(hint,correction);
 const later=node('div',undefined,'later-steps');later.append(node('p',t('2. Check the plan'),'later'),node('p',t('3. Assign the team'),'later'),node('p',t('These open after you confirm the plant.'),'compact-note'));
 panel.hidden=true;form.append(confirmStep,later,panel,assignStep);
 const status=node('p','','compact-note');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 const editor=node('div',undefined,'restoration-document');editor.hidden=true;
 const content=body=>body.innerText??body.textContent;
 const sections={};const labels={removal_instructions:'Removal',replacement_species:'Replacement species',replanting_instructions:'Replanting',review_notes:'Note to the Ecology team'};
 for(const [key,label] of Object.entries(labels)){
  const heading=node('h4',t(label));const body=node('div','','draft-paragraph');body.contentEditable='plaintext-only';body.setAttribute('role','textbox');body.setAttribute('aria-label',t(label));body.setAttribute('aria-multiline','true');body.dataset.placeholder=t(key==='replacement_species'?'Enter the management-approved replacement species':'Edit this section');
  body.addEventListener('input',()=>{if(reviewNotes&&key==='review_notes')reviewNotes.value=content(body);});
  sections[key]=body;editor.append(heading,body);
 }
 const researchPanel=node('div',undefined,'replacement-research');researchPanel.hidden=true;
 let lastProvider='groq';const retry=button(t('Retry draft'),()=>generate(lastProvider));retry.hidden=true;
 panel.append(status,editor,researchPanel,retry);
 let researchSources=(initial.research_sources??[]).map(url=>({url,title:url})),lastPlanting='';
 function renderResearch(result){
  researchPanel.replaceChildren();researchPanel.hidden=false;researchSources=result.sources??[];
  researchPanel.append(node('h4',t('Replacement guidance')),node('p',t(result.research_notice??'Check site conditions before approving a replacement.'),'compact-note'));
  for(const candidate of result.candidates??[]){
   const card=node('div',undefined,'replacement-candidate');card.append(node('strong',candidate.common_name?`${candidate.common_name} · ${candidate.scientific_name}`:candidate.scientific_name),node('p',candidate.reason),node('p',t('Check: {checks}',{checks:candidate.site_checks}),'compact-note'));
   card.append(button(t('Use {species}',{species:candidate.scientific_name}),()=>{sections.replacement_species.textContent=candidate.scientific_name;
    if(content(sections.replanting_instructions)===lastPlanting){sections.replanting_instructions.textContent=candidate.planting_instructions;lastPlanting=candidate.planting_instructions;}
    status.textContent=t('Replacement selected. Review its site checks and edit the plan before saving.');
   }));appendResearchLinks(card,candidate.sources??[]);researchPanel.append(card);
  }
  const receipt=node('details');receipt.append(node('summary',t('How this draft was made')));if(result.provider)receipt.append(node('p',t('Draft provider: {provider}',{provider:t(result.provider==='local'?'Local backup':'Groq')+' · '+(result.model??'')}),'compact-note'));
  if(result.request_receipt){const usage=result.request_receipt;receipt.append(node('p',t(usage.cached?'Groq requests this action: {groq} (cached draft). Local requests: {local}':'Groq requests this action: {groq}. Local requests: {local}',{groq:usage.groq_requests,local:usage.local_requests??0}),'compact-note'),node('p',t('Pipeline: {value}',{value:usage.pipeline}),'compact-note'),node('p',t('Action: {value}',{value:usage.action_id}),'compact-note'));if(usage.provider_request_id)receipt.append(node('p',t('Provider request: {value}',{value:usage.provider_request_id}),'compact-note'));}
  if(result.provider||result.request_receipt)researchPanel.append(receipt);
  if(researchSources.length){const details=node('details');details.append(node('summary',t('Research sources')));appendResearchLinks(details,researchSources);researchPanel.append(details);}
 }
 let version=0,controller=null;
 function show(){approved.parentElement.lastChild.textContent=confirmation();panel.hidden=assignStep.hidden=!approved.checked;later.hidden=hint.hidden=approved.checked;if(reviewNotes)reviewNotes.parentElement.hidden=true;}
 function cancel(){version++;if(controller)controller.abort();controller=null;if(approved.checked&&editor.hidden){status.textContent=t('Draft preparation interrupted. Retry to prepare the plan.');retry.hidden=false;}}
 async function generate(provider='groq',previousSnapshot=null){
  cancel();if(!approved.checked)return;lastProvider=provider;const confirmed=species.value.trim();show();retry.hidden=true;
  if(confirmed.length<3){status.textContent=t('Enter the confirmed species first.');retry.hidden=false;return;}
  const current=version;controller=new AbortController();status.textContent=t(provider==='local'?'Groq is unavailable. Preparing your draft with local Qwen...':'Preparing the plan. This can take a moment...');
  const snapshot=previousSnapshot??Object.fromEntries(Object.entries(sections).map(([key,body])=>[key,content(body)]));
  try{
   const result=await post(`/reports/${report.id}/restoration-draft`,{revision:report.revision,confirmed_species:confirmed,confirmed_invasive:true,...(provider==='local'?{provider:'local'}:{})},{signal:controller.signal});
   if(current!==version||!approved.checked||species.value.trim()!==confirmed||form.hidden||form.isConnected===false)return;
   for(const [key,body] of Object.entries(sections))if(content(body)===snapshot[key])body.textContent=draftText(key,result[key]);
   if(reviewNotes)reviewNotes.value=content(sections.review_notes);
   lastPlanting=content(sections.replanting_instructions);renderResearch(result);
   editor.hidden=false;status.textContent=t(provider==='local'?'Local backup draft ready. Draft ready. You can edit any part.':'Draft ready. You can edit any part.');
  }catch(error){
   if(current!==version||error.name==='AbortError'||!approved.checked||species.value.trim()!==confirmed||form.hidden||form.isConnected===false)return;
   if(provider==='groq'&&error.localBackup)return generate('local',snapshot);
   status.textContent=t(error.message);retry.hidden=false;

  }
 }
 approved.addEventListener('change',()=>{cancel();show();if(approved.checked&&editor.hidden)void generate();});
 species.addEventListener('input',()=>{cancel();approved.checked=false;editor.hidden=true;for(const body of Object.values(sections))body.textContent='';researchPanel.hidden=true;researchSources=[];if(reviewNotes)reviewNotes.value='';show();});
 species.addEventListener('change',()=>{const host=document.getElementById?.('inspection-guidance');if(host&&host.dataset.reportId===report.id)void loadInspectionGuidance(report,host,species.value.trim());});
 const initialValues={...initial,review_notes:reviewNotes?.value||initial.notes||''};
 if(initial.removal_instructions||initial.replanting_instructions){for(const [key,body] of Object.entries(sections))body.textContent=draftText(key,initialValues[key]);editor.hidden=false;status.textContent=t('This is the current plan. You can edit any part.');lastPlanting=content(sections.replanting_instructions);if(researchSources.length)renderResearch({sources:researchSources,candidates:[],research_notice:'Sources retained from the approved plan.'});}
 show();
 const values=()=>{
  if(!approved.checked)throw new Error('Confirm the plant first.');
  if(editor.hidden)throw new Error('Wait for the plan to finish, or press Retry draft.');
  const plan=Object.fromEntries(Object.entries(sections).map(([key,body])=>[key,draftText(key,content(body)).trim()]));
  for(const [key,value] of Object.entries(plan)){if(!value)throw new Error('Complete '+labels[key].toLowerCase()+' in the draft.');if(value.length>(key==='replacement_species'?160:1600))throw new Error(labels[key]+' is too long.');}
  const inspectionHost=document.getElementById?.('inspection-guidance');
  const inspected=inspectionHost?.dataset.reportId===report.id?inspectionHost.inspectionDraft:null;
  if(inspectionHost&&inspectionHost.dataset.reportId===report.id&&(!inspected||inspected.requestedSpecies.toLowerCase()!==species.value.trim().toLowerCase()))throw new Error('Wait for inspection guidance for the current species before saving.');
  const inspectionBrief=inspected?.brief??initial.inspection?.brief??'';
  if(inspectionBrief.length>1600)throw new Error('Keep inspection guidance under 1600 characters.');
  if(inspected&&!inspectionBrief.trim())throw new Error('Complete the inspection guidance before saving.');
  return {inspection_brief:inspectionBrief,work_type:'restoration',assigned_team_id:crew.value,due_on:due.value,priority:initial.priority??'normal',confirmed_species:species.value.trim(),confirmed_invasive:true,removal_instructions:plan.removal_instructions,replacement_species:plan.replacement_species,replanting_instructions:plan.replanting_instructions,notes:plan.review_notes,research_sources:researchSources.map(source=>source.url).slice(0,8)};
 };
 values.cancel=cancel;values.assignStep=assignStep;return values;
}
function legacyPlanFields(form,initial={},report=null,reviewNotes=null){
 const kind={value:initial.id?initial.work_type:'restoration'};form.append(node('h3',t(kind.value==='restoration'?'Restoration job':workNames[kind.value])),node('p',t(kind.value==='restoration'?'Remove the invasive plant and replant with the approved replacement.':'Existing assignment · original instructions retained.'),'compact-note'));
 const crew=select(form,t('Assign ecology team'),'assigned_team_id',[['',t('Choose ecology team')],...teams.filter(item=>item.members>0).map(item=>[item.id,t(item.name)])],initial.team_id??initial.assigned_team_id);crew.required=true;
 const due=field(form,t('Due date'),'due_on','input',initial.due_on??'');due.type='date';due.min=today();due.required=true;
 const species=field(form,t('Confirmed species'),'confirmed_species','input',initial.confirmed_species??'');species.maxLength=160;
 const approved=check(form,t('I confirmed this invasive species and approve removal at this site.'),initial.confirmed_invasive===true);
 const removal=text(form,t('Approved removal instructions'),'removal_instructions',initial.removal_instructions);
 const replacement=field(form,t('Approved replacement species'),'replacement_species','input',initial.replacement_species);replacement.maxLength=160;
 const planting=text(form,t('Replanting instructions'),'replanting_instructions',initial.replanting_instructions);
 function adjust(){const removes=['restoration','removal'].includes(kind.value),plants=['restoration','replanting'].includes(kind.value);species.parentElement.hidden=!removes;species.required=removes;approved.parentElement.hidden=!removes;approved.required=removes;removal.parentElement.hidden=!removes;removal.required=removes;replacement.parentElement.hidden=!plants;planting.parentElement.hidden=!plants;replacement.required=planting.required=plants;}
 adjust();
 return ()=>({work_type:kind.value,assigned_team_id:crew.value,due_on:due.value,priority:initial.priority??'normal',confirmed_species:species.value.trim(),confirmed_invasive:['restoration','removal'].includes(kind.value)?approved.checked:null,removal_instructions:['restoration','removal'].includes(kind.value)?removal.value.trim():'',replacement_species:['restoration','replanting'].includes(kind.value)?replacement.value.trim():'',replanting_instructions:['restoration','replanting'].includes(kind.value)?planting.value.trim():''});
}
function drawReview(detail,report){
 const form=node('form',undefined,'review-form'),work=node('div',undefined,'work-fields'),other=node('section',undefined,'step');
 const otherTitle=node('h3'),notes=text(other,t('Reason or question'),'review_notes');other.prepend(otherTitle);
 const values=planFields(work,{},report,notes);
 const links=node('div',undefined,'other-decisions'),err=node('p','','error'),submit=node('button','','primary');submit.type='submit';
 const choices={assign:{label:'Assign removal and replanting'},request_info:{label:'Send request',title:'Request more information',done:'Request sent to the reporter.'},no_action:{label:'Close ticket',title:'Close, no work needed',done:'Ticket closed.'}};
 let decision='assign';
 function choose(next){
  if(next!=='assign')values.cancel?.();decision=next;const assigning=next==='assign';err.textContent='';
  work.hidden=links.hidden=!assigning;other.hidden=assigning;notes.parentElement.hidden=assigning;notes.required=!assigning;if(!assigning)otherTitle.textContent=t(choices[next].title);
  for(const input of work.querySelectorAll('input,select,textarea'))input.disabled=!assigning;
  submit.textContent=t(choices[next].label);if(assigning)values.assignStep.append(err,submit);else{other.append(err,submit,back);notes.focus();}
 }
 const back=button(t('Back to the plant check'),()=>choose('assign'),'text-button');
 links.append(node('p',t('No removal needed?')),button(t(choices.request_info.title),()=>choose('request_info'),'text-button'),button(t(choices.no_action.title),()=>choose('no_action'),'text-button'));
 form.append(work,links,other);choose('assign');
 form.addEventListener('submit',async e=>{e.preventDefault();submit.disabled=true;try{await post(`/reports/${report.id}/review`,{revision:report.revision,decision,notes:notes.value.trim(),...(decision==='assign'?values():{})});feedback(choices[decision].done??'Job assigned to the Ecology team.');await loadReports();await loadNotices();}catch(f){err.textContent=t(f.message);submit.disabled=false;}});detail.append(form);
}
const readable=value=>value?value[0].toUpperCase()+value.slice(1).replaceAll('_',' '):'-';
const inspectionNames={found:'More plants found',none:'No more plants found',unable:'Unable to inspect'};
const regrowthNames={yes:'Found',no:'None seen',unknown:'Unable to assess'};
const conditionNames={healthy:'Healthy',struggling:'Struggling',dead:'Dead',unable:'Unable to assess'};
const otherNames={yes:'Found',no:'None seen'};
function tile(label,value,note='',good=false){const e=node('div',undefined,'tile'+(good?' good':''));e.append(node('span',label,'fact-label'),node('strong',value));if(note)e.append(node('span',note,'tile-note'));return e;}
function tiles(...items){const grid=node('div',undefined,'tiles');grid.append(...items.filter(Boolean));return grid;}
function restorationPhotos(report,works){
 const before=report.photos.find(p=>!p.work_id)?.id,labels={};if(before)labels[before]='Before';
 let removal,planting;
 for(const c of works.filter(w=>w.work_type==='restoration').flatMap(w=>w.completions)){const [first,second]=c.photo_ids??[];if(c.stage==='both'){removal=first;planting=second;}else if(c.stage==='removal')removal=first;else planting=first;}
 if(removal)labels[removal]='After removal';if(planting)labels[planting]='After replanting';
 return labels;
}
function drawInspectionResult(container,report,work,item){
 const result=node('section',undefined,'inspection-result');
 result.append(node('h3',t('Inspection result: {result}',{result:t(inspectionNames[item.outcome])})),node('p',item.notes),node('p',`${item.submitted_by} · ${niceDate(item.observed_on)}`,'compact-note'));
 if(item.outcome==='found')result.append(node('p',t('Additional plants need a Management decision. Removal is not approved for them.'),'caution'));
 for(const [index,finding] of item.findings.entries()){
  result.append(node('p',t('Plant {number}: {place}',{number:index+1,place:`${finding.latitude.toFixed(5)}, ${finding.longitude.toFixed(5)}`})+(finding.notes?' · '+finding.notes:'')));photos(result,report,[finding.photo_id]);
  const map=node('div');map.hidden=true;result.append(button(t('View plant {number} on the map',{number:index+1}),()=>{map.hidden=!map.hidden;if(!map.hidden&&!map.childNodes.length)drawLocation(map,{...report,latitude:finding.latitude,longitude:finding.longitude,location_mode:'osm',map_id:'elmina-lakeside-v1'});},'text-button'));result.append(map);
 }
 if(item.review_status==='reviewed')result.append(node('p',t('Reviewed by {name}: {notes}',{name:item.reviewed_by,notes:item.review_notes}),'compact-note'));
 else{const review=node('form');const note=text(review,t('Inspection review note'),'inspection_review_'+item.id);note.required=true;const err=node('p','','error'),save=node('button',t('Mark inspection reviewed'),'primary');save.type='submit';review.append(err,save);review.addEventListener('submit',async event=>{event.preventDefault();save.disabled=true;try{await post(`/reports/${report.id}/work/${work.id}/inspection/review`,{revision:work.revision,inspection_id:item.id,notes:note.value.trim()});await loadReports();await loadNotices();}catch(error){err.textContent=t(error.message);save.disabled=false;}});result.append(review);}
 container.append(result);
}
const historyNames={submitted:'Grounds staff reported the plant',assigned:'Management confirmed the plant and assigned the Ecology team',management_review:'Management reviewed the report',needs_info:'Management asked for more information',information_added:'Grounds staff added information',closed:'Management closed the ticket',reopened:'Management reopened the ticket',cancel:'Management cancelled the case',cancelled:'Job cancelled',duplicate:'Linked to another report',accepted:'Ecology accepted the job',job_accepted:'Ecology accepted the job',in_progress:'Work started',job_in_progress:'Work started',blocked:'Ecology reported a problem',job_blocked:'Ecology reported a problem',inspection_submitted:'Ecology sent the inspection result',inspection_reviewed:'Management reviewed the inspection',removal_recorded:'Ecology recorded the removal',evidence_submitted:'Ecology sent evidence for review',verification_accept:'Management approved the work',verification_corrections:'Management requested changes',work_revised:'Management changed the job',instructions_revised:'Management changed the instructions',legacy_assignment_imported:'Earlier job imported',verified:'Work approved',correction_requested:'Changes requested',awaiting_verification:'Sent for review'};
function radio(container,name,labels){let checked=0;const watchers=[];labels.forEach((label,index)=>{const wrap=node('label',undefined,'option'),input=node('input');input.type='radio';input.name=name;input.checked=index===0;input.addEventListener('change',()=>{checked=index;for(const run of watchers)run();});wrap.append(input,node('span',t(label)));container.append(wrap);});return{get checked(){return checked===1;},addEventListener:(_,run)=>watchers.push(run)};}
function drawEvidence(card,report,work,c,pending){
 for(const item of pending)drawInspectionResult(card,report,work,item);if(!c)return;
 if(work.work_type==='restoration'){
  const labels=restorationPhotos(report,[work]),inspected=work.inspections?.at(-1);
  card.append(node('h3',t('Compare the photos')));photos(card,report,Object.keys(labels),labels);
  card.append(node('h3',t('What the team recorded')),tiles(inspected&&tile(t('Inspected'),t(inspectionNames[inspected.outcome]),niceDate(inspected.observed_on)),tile(t('Removed'),c.removal_complete||work.completions.some(x=>x.removal_complete)?t('As instructed'):t('Not recorded'),niceDate(c.removed_on??work.completions.findLast(x=>x.removed_on)?.removed_on)),tile(t('Planted'),c.planted_on?t(c.quantity===1?'{count} plant':'{count} plants',{count:c.quantity}):t('Not yet'),c.planted_on?`${c.planted_species}, ${niceDate(c.planted_on)}`:c.planting_pending_reason)));
 }else if(work.followup_of){
  const good={healthy:1,no:1};card.append(node('p',t('Visited on {date}',{date:niceDate(c.observed_on)})),tiles(tile(t('Invasive plant regrowth'),t(regrowthNames[c.regrowth]??'-'),'',good[c.regrowth]),tile(t('Replacement plants'),t(conditionNames[c.replacement_condition]??'-'),'',good[c.replacement_condition]),tile(t('Other invasive plants'),t(otherNames[c.other_invasive]??'-'),'',good[c.other_invasive])));
  const [visit,plant]=c.photo_ids??[];photos(card,report,c.photo_ids??[],{[visit]:'Follow-up photo',[plant]:'Other suspected plant'});
 }else photos(card,report,c.photo_ids??[]);
 card.append(fact(t('Team note, {name}',{name:c.submitted_by}),c.notes));
}
function drawWork(detail,report,work){
 const card=node('section',undefined,'visit'),record=node('div',undefined,'record'),latest=work.completions.at(-1);
 const reviewing=work.status==='awaiting_verification'&&!work.legacy&&!work.requires_reassignment,pending=reviewing?(work.inspections??[]).filter(item=>item.review_status!=='reviewed'):[];
 const heading=node('div',undefined,'detail-top');heading.append(node('h3',t(work.followup_of?'Follow-up inspection':workNames[work.work_type]??work.work_type)),badge(work.status));card.append(heading);
 if(work.status==='blocked'){const note=[...work.history,...report.history].findLast(event=>event.action.endsWith('blocked')&&event.notes)?.notes;if(note)card.append(fact(t('Problem reported by the team'),note));}
 if(reviewing)drawEvidence(card,report,work,latest,pending);
 record.append(tiles(tile(t('Ecology team'),t(work.team_name)),tile(t('Due'),work.due_on?niceDate(work.due_on):t('Date needs review'))));if(work.notes)record.append(fact(t('Note to the team'),work.notes===followupNote?t(followupNote):work.notes));
 if(work.followup_of){record.append(node('p',t('This visit checks earlier restoration work. Any new removal needs Management approval.')));const original=report.work_items.find(item=>item.id===work.followup_of);const snap=work.restoration_snapshot;record.append(fact(t('Replanted on'),snap?.planted_on?niceDate(snap.planted_on):t('Recorded in previous work')));if(original)record.append(button(t('View previous restoration'),()=>{const host=node('div');drawWork(host,report,original);record.append(host);},'text-button'));if(snap)photos(record,report,snap.completions.flatMap(item=>item.photo_ids??[]));}
 if(work.overdue)record.append(node('p',t('This visit is overdue.'),'overdue'));
 if(work.legacy)record.append(node('p',t('This is an older type of job, kept as a record. To create a new job, cancel this case and reopen it.'),'compact-note'));
 if(work.requires_reassignment)record.append(node('p',t('This older job must be assigned to an Ecology team again.'),'error'));
 for(const [label,key] of [['Confirmed species','confirmed_species'],['Approved removal instructions','removal_instructions'],['Approved replacement','replacement_species'],['Replanting instructions','replanting_instructions']])if(work[key])record.append(fact(t(label),draftText(key,work[key])));
 if(work.research_sources?.length){const references=node('details');references.append(node('summary',t('Plan research sources')));appendResearchLinks(references,work.research_sources.map(url=>({url,title:url})));record.append(references);}
 if(work.inspection){record.append(node('h4',t('Approved inspection guidance')),node('p',work.inspection.brief,'note'),node('p',t('Inspection area: {place}',{place:work.inspection.location.block_ids?.length?t('Block {ids}',{ids:work.inspection.location.block_ids.join(' / ')}):t('Reported location')}),'compact-note'));if(work.inspection.source)appendResearchLinks(record,[work.inspection.source]);}
 for(const item of work.inspections??[])if(!pending.includes(item))drawInspectionResult(record,report,work,item);
 for(const [index,c] of work.completions.entries()){
  const evidence=node('div',undefined,'evidence-record');evidence.append(node('h4',t('Visit {number}',{number:index+1})),fact(t('Visit date'),niceDate(c.observed_on)),node('p',c.notes,'note'));
  for(const [label,key] of [['Plant identified by ecology team','suggested_species'],['Recommended next step','recommended_action'],['Suggested removal method','removal_recommendation'],['Suggested replacement','replacement_recommendation'],['Removed on','removed_on']])if(c[key])evidence.append(fact(t(label),key==='removed_on'?niceDate(c[key]):key==='recommended_action'?t(c[key]):c[key]));
  if(c.planted_on)evidence.append(fact(t('Planted'),`${c.quantity} × ${c.planted_species} · ${niceDate(c.planted_on)}`));
  if(c.planting_pending_reason)evidence.append(fact(t('Replanting pending'),c.planting_pending_reason));
  if(c.replacement_condition)evidence.append(fact(t('Replacement plants'),t(conditionNames[c.replacement_condition]??c.replacement_condition)));if(c.other_invasive)evidence.append(fact(t('Other invasive plants'),t(otherNames[c.other_invasive]??c.other_invasive)));if(c.finding_latitude!=null){evidence.append(fact(t('Additional plant pin'),`${c.finding_latitude}, ${c.finding_longitude}`));drawLocation(evidence,{...report,location_mode:'osm',map_id:'elmina-lakeside-v1',latitude:c.finding_latitude,longitude:c.finding_longitude});}
  if(c.regrowth)evidence.append(fact(t('Regrowth'),t(regrowthNames[c.regrowth]??c.regrowth)));if(c.checked_count!=null)evidence.append(fact(t('Plants surviving'),`${c.surviving_count} / ${c.checked_count}`));
  evidence.append(node('p',`${c.submitted_by} · ${niceTime(c.submitted_at)}`,'compact-note'));const labels={};if(work.work_type==='restoration')for(const [i,id] of (c.photo_ids??[]).entries())labels[id]=c.stage==='both'?(i===0?'After removal':'After replanting'):c.stage==='removal'?'After removal':'After replanting';photos(evidence,report,c.photo_ids??[],labels);record.append(evidence);
 }
 if(work.verification)record.append(fact(t('Management review'),work.verification.notes));
 if(reviewing){const details=node('details');details.append(node('summary',t('Full job record')),record);
  const form=node('form',undefined,'step');form.append(node('h3',t('Your decision')));if(pending.length)form.append(node('p',t('Review the inspection result above first.'),'caution'));
  const options=node('div',undefined,'options');if(work.work_type!=='restoration')form.append(options);
  const notes=text(form,t('Review note'),'verification_notes');notes.required=true;
  let followupDate=null;if(work.work_type==='restoration'||work.work_type==='replanting'){const planted=work.completions.at(-1)?.planted_on;if(planted){const due=new Date(planted+'T00:00:00Z');due.setUTCDate(due.getUTCDate()+14);followupDate=field(form,t('Follow-up inspection date'),'followup_due','input',due.toISOString().slice(0,10));followupDate.type='date';followupDate.required=true;followupDate.min=planted;form.append(node('p',t('Suggested: 14 days after planting. The same Ecology team will visit.'),'compact-note'));}}

  const more=work.work_type==='restoration'?{checked:false,addEventListener:()=>{}}:radio(options,'work_outcome',['Close the case','Assign more work']);const next=node('div',undefined,'work-fields');next.hidden=true;form.append(next);
  const values=work.work_type==='restoration'?()=>({}):planFields(next,{work_type:latest?.recommended_action==='replanting'?'replanting':latest?.recommended_action==='removal'?'removal':'inspection',team_id:work.team_id,confirmed_species:latest?.suggested_species??work.confirmed_species,removal_instructions:latest?.removal_recommendation??'',replacement_species:latest?.replacement_recommendation??work.replacement_species});
  const err=node('p','','error');const approve=node('button',t('Approve and close'),'primary');approve.type='submit';approve.disabled=pending.length>0;approve.value='accept';approve.name='decision';
  const changes=node('button',t('Request changes'),'secondary');changes.type='submit';changes.value='corrections';changes.name='decision';changes.formNoValidate=true;const actions=node('div',undefined,'decision-row');actions.append(approve,changes);form.append(err,actions);
  function toggle(){next.hidden=!more.checked;for(const input of next.querySelectorAll('input,select,textarea'))input.disabled=!more.checked;approve.textContent=t(followupDate?'Approve and schedule inspection':more.checked?'Approve and assign next step':'Approve and close');}more.addEventListener('change',toggle);toggle();
  form.addEventListener('submit',async e=>{e.preventDefault();const decision=e.submitter?.value??'accept';if(!notes.value.trim()){err.textContent=t('Add a review note.');return;}approve.disabled=changes.disabled=true;try{const body={revision:work.revision,decision,notes:notes.value.trim()};if(decision==='accept'&&followupDate&&!more.checked)body.next_visit_on=followupDate.value;if(decision==='accept'&&more.checked)body.next_plan={revision:report.revision,decision:'assign',notes:notes.value.trim(),...values()};await post(`/reports/${report.id}/work/${work.id}/verify`,body);feedback(decision==='corrections'?'Changes requested.':'Evidence approved.');await loadReports();await loadNotices();}catch(f){err.textContent=t(f.message);approve.disabled=pending.length>0;changes.disabled=false;}});card.append(form,details);
 }else card.append(record);
 if(!work.legacy&&['assigned','accepted','in_progress','blocked','correction_requested'].includes(work.status)){
  const revise=node('details');revise.append(node('summary',t('Change the plan or team')));const form=node('form');const values=planFields(form,work,report),note=text(form,t('Reason for change'),'change_reason');note.required=true;const err=node('p','','error'),submit=node('button',t('Save changes'),'secondary');submit.type='submit';form.append(err,submit);
  form.addEventListener('submit',async e=>{e.preventDefault();submit.disabled=true;try{const plan=values();const handover=plan.notes?plan.notes+'\n\nChange reason: '+note.value.trim():note.value.trim();if(handover.length>1600)throw new Error('Shorten the handover note and change reason to 1600 characters.');await post(`/reports/${report.id}/work/${work.id}/revise`,{revision:work.revision,decision:'assign',...plan,notes:handover});feedback('Job updated.');await loadReports();}catch(f){err.textContent=t(f.message);submit.disabled=false;}});revise.append(form);card.append(revise);
 }
 const history=node('details');history.append(node('summary',t('Job history')));for(const event of work.history)history.append(node('p',`${t(historyNames[event.action]??readable(event.action))} · ${event.by??t('System')}${event.notes?' · '+event.notes:''}`,'compact-note'));card.append(history);
 if(['verified','cancelled'].includes(work.status)){const past=node('details');past.append(node('summary',`${t(work.followup_of?'Follow-up inspection':workNames[work.work_type]??work.work_type)}, ${t(work.status==='verified'?'approved':'cancelled')}, ${work.due_on?niceDate(work.due_on):t('earlier job')}`),card);detail.append(past);}else detail.append(card);
}
async function showView(next){if(currentUser?.must_change_password)next='password';if(next!==view)feedback('');view=next;$('.page-title h1').textContent=t({reports:'Tickets',updates:'Updates',staff:'Staff and sites',backups:'Backups',password:'Change password'}[next]);$('#reports-panel').hidden=next!=='reports';$('#manage-panel').hidden=next==='reports';for(const b of $('#views').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.view===next));const panel=$('#manage-panel');panel.replaceChildren();delete panel.dataset.edited;if(next==='updates'){drawNotices();return;}if(next==='password'){drawPassword(panel);return;}if(next==='staff')await drawAdmin(panel);if(next==='backups')await drawBackups(panel);}
function drawNotices(){const panel=$('#manage-panel');panel.replaceChildren();if(!notices.length)panel.append(node('p',t('No updates yet.')));for(const notice of notices){const row=node('div',undefined,'notice'+(notice.read_at?'':' unread'));if(!notice.read_at)row.append(node('span',t('New'),'badge warning'));row.append(node('p',t(notice.message)),node('time',niceTime(notice.created_at),'compact-note'));if(!notice.read_at)row.append(button(t('Mark as read'),async()=>{await post(`/notifications/${notice.id}/read`,{});await loadNotices();},'text-button'));if(notice.report_id)row.append(button(t('Open ticket'),()=>{selectedId=notice.report_id;showView('reports');drawInbox();const report=reports.find(r=>r.id===selectedId);if(report)drawDetail(report);},'text-button'));panel.append(row);}}
function drawPassword(panel){const form=node('form',undefined,'admin-form login');const current=field(form,t('Current password'),'current_password');current.type='password';current.autocomplete='current-password';const next=field(form,t('New password'),'new_password');next.type='password';next.minLength=10;next.autocomplete='new-password';const confirm=field(form,t('Confirm new password'),'confirm_password');confirm.type='password';for(const input of [current,next,confirm])input.required=true;const err=node('p','','error');const submit=node('button',t('Save password'),'primary');submit.type='submit';form.append(err,submit);form.addEventListener('submit',async e=>{e.preventDefault();if(next.value!==confirm.value){err.textContent=t('Passwords do not match.');return;}submit.disabled=true;try{await post('/auth/password',{current_password:current.value,new_password:next.value});showLogin(true);}catch(f){err.textContent=t(f.message);submit.disabled=false;}});panel.append(form);}
function temporary(panel,value){const box=node('div',undefined,'temporary-password');box.setAttribute('role','status');box.append(node('h3',t('Temporary password')),node('p',t('Copy it now and share it privately with this staff member. They must change it at sign-in.')));const input=node('input');input.readOnly=true;input.value=value;input.setAttribute('aria-label',t('Temporary password'));box.append(input,button(t('Hide password'),()=>box.remove(),'text-button'));panel.prepend(box);}
const catalogNames={teams:{title:'Teams',field:'New team name',add:'Add team'},sites:{title:'Sites',field:'New site name',add:'Add site'},blocks:{title:'Blocks',field:'New block name',add:'Add block'}};
async function drawAdmin(panel){let users,catalog;try{[users,catalog]=await Promise.all([api('/admin/users'),api('/admin/catalog')]);}catch(e){panel.append(node('p',t(e.message),'error'));return;}if(view!=='staff')return;panel.replaceChildren(...panel.querySelectorAll('.temporary-password'));const grid=node('div',undefined,'admin-grid');panel.append(grid);const staff=node('section',undefined,'admin-card');staff.append(node('h3',t('Staff accounts')));const form=node('form',undefined,'admin-form');const name=field(form,t('Staff name'),'display_name'),username=field(form,t('Username'),'username');name.required=username.required=true;username.pattern='[a-zA-Z0-9_.-]+';const role=select(form,t('Role'),'role',[['ground',t('Ground team')],['ecology',t('Ecology field team')],['management',t('Management')]]);const team=select(form,t('Team'),'team_id',[['',t('Choose team')],...catalog.teams.filter(item=>item.active&&item.role==='ground').map(item=>[item.id,t(item.name)])]);team.required=true;role.addEventListener('change',()=>{team.replaceChildren();option(team,'',t('Choose team'));for(const item of catalog.teams.filter(item=>item.active&&item.role===role.value))option(team,item.id,t(item.name));team.required=role.value!=='management';team.disabled=role.value==='management';});const err=node('p','','error');const add=node('button',t('Create staff account'),'primary');add.type='submit';form.append(err,add);form.addEventListener('submit',async e=>{e.preventDefault();add.disabled=true;try{const result=await post('/admin/users',{username:username.value.trim(),display_name:name.value.trim(),role:role.value,team_id:role.value==='management'?null:team.value});await showView('staff');temporary($('#manage-panel'),result.temporary_password);}catch(f){err.textContent=t(f.message);add.disabled=false;}});staff.append(form);
 for(const user of users){const row=node('div',undefined,'staff-row');row.append(node('strong',user.display_name),node('p',`${user.username} · ${t(user.role==='management'?'Management':catalog.teams.find(item=>item.id===user.team_id)?.name??'Ground team')} · ${t(user.active?'Active':'Disabled')}`,'compact-note'));const actions=node('div',undefined,'inline-actions');actions.append(button(t('Reset password'),async()=>{const result=await post(`/admin/users/${user.id}/reset`,{});temporary(panel,result.temporary_password);},'text-button'),button(t(user.active?'Disable':'Enable'),async()=>{await post(`/admin/users/${user.id}/active`,{active:!user.active});await showView('staff');},'text-button'));row.append(actions);staff.append(row);}grid.append(staff);
 const lists=node('section',undefined,'admin-card');lists.append(node('h3',t('Teams, sites and blocks')));for(const [kind,names] of Object.entries(catalogNames)){const section=node('details');section.open=true;section.append(node('summary',t(names.title)));const f=node('form',undefined,'admin-form');const n=field(f,t(names.field),kind+'_name');n.required=true;n.maxLength=100;const teamRole=kind==='teams'?select(f,t('Team role'),'team_role',[['ecology',t('Ecology field team')],['ground',t('Ground team')]]):null;const site=kind==='blocks'?select(f,t('Site for block'),'block_site',[['',t('Choose site')],...catalog.sites.filter(s=>s.active).map(s=>[s.id,s.name])]):null;if(site)site.required=true;const error=node('p','','error');const add=node('button',t(names.add),'secondary');add.type='submit';f.append(error,add);f.addEventListener('submit',async e=>{e.preventDefault();add.disabled=true;try{await post('/admin/catalog/'+kind,{name:n.value.trim(),site_id:site?.value??null,...(teamRole?{role:teamRole.value}:{})});await showView('staff');}catch(f){error.textContent=t(f.message);add.disabled=false;}});section.append(f);for(const item of catalog[kind]){const row=node('div',undefined,'staff-row');row.append(node('p',(kind==='teams'?t(item.name)+' · '+t(item.role):item.name)+(kind==='blocks'?' · '+catalog.sites.find(s=>s.id===item.site_id)?.name:'')),button(t(item.active?'Disable':'Enable'),async()=>{await post(`/admin/catalog/${kind}/${item.id}/active`,{active:!item.active});await showView('staff');},'text-button'));section.append(row);}lists.append(section);}grid.append(lists);}
async function drawBackups(panel){const intro=node('p',t('Includes staff accounts, private photos and report history. Store downloaded copies securely.'),'muted');panel.append(intro);panel.append(button(t('Create backup'),async()=>{await post('/admin/backups',{});await showView('backups');},'primary'));try{const list=await api('/admin/backups');if(!intro.isConnected)return;for(const item of list){const row=node('div',undefined,'staff-row');const link=node('a',item.name);link.href='/admin/backups/'+encodeURIComponent(item.name);link.download=item.name;row.append(link,node('span',`${(item.bytes/1024/1024).toFixed(1)} MB`,'compact-note'));panel.append(row);}panel.append(node('p',t('Daily backups run while the backend is running. Restoring a backup is done by the operator. See the pilot guide.'),'compact-note'));}catch(e){panel.append(node('p',t(e.message),'error'));}}
$('#signout').addEventListener('click',async()=>{try{await api('/auth/logout',{method:'POST'});showLogin(true);selectedId=undefined;}catch(e){feedback(e.message,true);}});
$('#password-button').addEventListener('click',()=>{void showView('password');});
$('#refresh').addEventListener('click',()=>{void loadReports();void loadNotices();});
$('#filters').addEventListener('click',e=>{const b=e.target.closest('[data-filter]');if(!b)return;filter=b.dataset.filter;for(const item of $('#filters').querySelectorAll('button'))item.setAttribute('aria-pressed',String(item===b));drawInbox();});
$('#views').addEventListener('click',e=>{const b=e.target.closest('[data-view]');if(b)void showView(b.dataset.view).catch(f=>feedback(f.message,true));});
setInterval(()=>{void loadNotices();},30000);
function openWorkspace(){entryStatus('Opening management...');$('#entry-retry').hidden=true;api('/auth/me').then(enter).catch(error=>{if(error.status===401)return;$('#entry-panel').hidden=false;entryStatus(error.message||'Could not open management. Please retry.');$('#entry-retry').hidden=false;});}
$('#entry-retry').addEventListener('click',openWorkspace);
$('#entry-signin').addEventListener('click',event=>{event.preventDefault();showLogin(true);});
// Typed text is only on the page, so a redraw in the other language asks first.
const editable=[$('#detail'),$('#manage-panel')];
for(const host of editable)for(const type of ['input','change'])host.addEventListener(type,()=>{host.dataset.edited='true';});
const unsaved=()=>editable.some(host=>host.dataset.edited);
function drawLanguage(){for(const b of $('#language').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.language===(window.BioGuardLanguage?.language??'en')));}
function redraw(){
 drawLanguage();entryStatus(entryMessage);feedback(...lastFeedback);if(!currentUser)return;$('#account-name').textContent=currentUser.display_name;
 drawInbox();const report=reports.find(r=>r.id===selectedId);if(report)drawDetail(report);
 // A temporary password is shown only once, so it stays on the page in the new language.
 const panel=$('#manage-panel'),issued=[...panel.querySelectorAll('.temporary-password input')].map(input=>input.value);
 void showView(view).catch(f=>feedback(f.message,true));
 for(const value of issued.reverse())temporary(panel,value);
}
$('#language').addEventListener('click',event=>{
 const next=event.target.closest('[data-language]')?.dataset.language,language=window.BioGuardLanguage;if(!next||!language||next===language.language)return;
 if(unsaved()&&!window.confirm(t('Changing the language clears anything you typed but did not save. Continue?')))return;
 language.setLanguage(next);
 // The phone app keeps the choice, because its page view does not save anything.
 window.ReactNativeWebView?.postMessage('bioguard:language:'+next);
});
window.addEventListener('bioguard:language',redraw);
drawLanguage();
openWorkspace();
