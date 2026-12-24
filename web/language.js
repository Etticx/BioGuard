/* English and Malay for the management page and the map. Text stays in English in code and data, and t() changes it when it is shown. */
(root=>{
 const KEY='bioguard-language';
 const ms={
  'Language':'Bahasa',
  'Management':'Pengurusan',
  'Ecology team':'Pasukan Ekologi',
  'Ecology field team':'Pasukan Ekologi',
  'Ground team':'Pasukan Lapangan',
  'Invasive means the plant spreads and harms native plants. It does not tell you whether the plant is dangerous to people.':'Invasif bermaksud tumbuhan ini merebak dan menjejaskan tumbuhan asli. Ia tidak menunjukkan sama ada tumbuhan ini berbahaya kepada manusia.',
 };
 // Malay names for the nine species the AI knows, by scientific name.
 const plants={'Mimosa pudica':'Semalu','Leucaena leucocephala':'Petai belalang','Psidium guajava':'Jambu batu','Commelina diffusa':'Rumput aur','Imperata cylindrica':'Lalang','Muntingia calabura':'Kerukup siam','Cleome rutidosperma':'Maman ungu','Ficus microcarpa':'Jejawi','Macaranga tanarius':'Mahang'};
 const slot=/\{(\w+)\}/g,has=(object,key)=>Object.prototype.hasOwnProperty.call(object,key);
 const fill=(text,values)=>values?text.replace(slot,(whole,name)=>has(values,name)?String(values[name]):whole):text;
 // Sentences that already contain their values, such as server replies, match the entries that have {placeholders}.
 const patterns=Object.keys(ms).filter(key=>/\{\w+\}/.test(key)).map(key=>{const names=[];const source=key.split(slot).map((part,index)=>{if(index%2){names.push(part);return '(.+?)';}return part.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');}).join('');return {match:new RegExp('^'+source+'$','s'),names,text:ms[key]};});
 function malay(english,values){
  if(has(ms,english))return fill(ms[english],values);
  for(const {match,names,text} of patterns){const found=match.exec(english);if(found)return fill(text,Object.fromEntries(names.map((name,index)=>[name,has(ms,found[index+1])?ms[found[index+1]]:found[index+1]])));}
  return fill(english,values);
 }
 let language='en';
 try{const asked=new URLSearchParams(root.location?.search??'').get('lang')??root.localStorage?.getItem(KEY);if(asked==='ms')language='ms';}catch{/* English works without storage. */}
 const api={
  get language(){return language;},
  t(english,values){return typeof english!=='string'?english:language==='ms'?malay(english,values):fill(english,values);},
  plantName(plant){return language==='ms'&&has(plants,plant?.predicted_species??'')?plants[plant.predicted_species]:plant?.common_name;},
  setLanguage(next){language=next==='ms'?'ms':'en';if(root.document?.documentElement)root.document.documentElement.lang=language;try{root.localStorage?.setItem(KEY,language);}catch{/* The choice still works on this page. */}root.dispatchEvent?.(new Event('bioguard:language'));},
 };
 if(root.document?.documentElement)root.document.documentElement.lang=language;
 root.BioGuardLanguage=api;
 if(typeof module!=='undefined')module.exports={ms,plants,api};
})(typeof window==='undefined'?globalThis:window);
