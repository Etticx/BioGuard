const {test}=require('node:test');const assert=require('node:assert/strict');
const fs=require('node:fs');const path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
const {ms,plants,api}=require('../language.js');
const app=read('app.js'),map=read('elmina-map.js'),pages=['index.html','elmina-map.html','beta-information.html'];
const literal=/(?<=^|[(?:,[]|\?\?)'((?:[^'\\]|\\.)+)'/g;
/** The English inside every t(...) call, also when it chooses between texts. */
function translated(source){
 const found=[];
 for(const call of source.matchAll(/(?<![\w.])t\(/g)){
  let depth=1,end=call.index+2,quote='';const start=end;
  for(;depth;end++){const c=source[end];if(quote){if(c==='\\')end++;else if(c===quote)quote='';}else if(c==="'"||c==='`')quote=c;else if(c==='(')depth++;else if(c===')')depth--;}
  const inside=source.slice(start,end-1);
  // t({one:'One plant'}[key]) shows one of the values.
  const options=/^\{(.*)\}\[/s.exec(inside);if(options){for(const m of options[1].matchAll(/:'((?:[^'\\]|\\.)+)'/g))found.push(m[1]);continue;}
  if(/^'/.test(inside)||/[?:]'/.test(inside))for(const m of inside.replace(/\{\w+:.*$/s,'').matchAll(literal))found.push(m[1]);
 }
 return found;
}
/** English that is kept in maps, errors and feedback and translated when it is shown. */
function labels(source){
 const found=[];
 for(const [,body] of source.matchAll(/const (?:\w+Names|stages|months|choices|labels)=([[{].*?[\]}]);/g))for(const m of body.matchAll(/(?:(?:label|title|done|field|add|\w+):|[[,])'([^']+)'/g))found.push(m[1]);
 for(const m of source.matchAll(/(?:new Error|feedback|entryStatus)\('((?:[^'\\]|\\.)+)'[,)]/g))found.push(m[1]);
 for(const m of source.matchAll(/(?:invasiveMeaning|let message|textContent)='((?:[^'\\]|\\.)+)'/g))found.push(m[1]);
 for(const [,inside] of source.matchAll(/feedback\(([^;]*)\);/g))for(const m of inside.matchAll(/(?:\?\??|:)'((?:[^'\\]|\\.)+)'/g))found.push(m[1]);
 return found;
}
const attributes=source=>[...source.matchAll(/data-t(?:-label|-alt)?="([^"]+)"/g)].map(m=>m[1]);
const slots=text=>[...text.matchAll(/\{(\w+)\}/g)].map(m=>m[1]).sort();
test('every text on the management page and the map has a Malay entry',()=>{
 const texts=[...translated(app),...labels(app),...translated(map),...pages.flatMap(name=>attributes(read(name)))];
 assert.ok(texts.length>300,'Only '+texts.length+' texts were found');
 assert.deepEqual([...new Set(texts)].filter(text=>/[A-Za-z]/.test(text)&&!Object.hasOwn(ms,text)),[]);
});
test('the check also reads texts chosen from a list or a condition',()=>{
 const found=new Set([...translated(app),...labels(app)]);
 for(const text of ['One plant','A few plants','A patch','Not sure','Changes requested.','Evidence approved.','Job assigned to the Ecology team.'])assert.ok(found.has(text),text);
});
test('staff names are shown as entered',()=>{
 assert.doesNotMatch(app,/(?<![\w.])t\([\w.]*(?:display_name|submitted_by|reporter_name)\)/);
});
test('Malay entries keep the same placeholders',()=>{
 for(const [english,malay] of Object.entries(ms)){assert.ok(malay.trim(),english);assert.deepEqual(slots(malay),slots(english),english);}
});
test('each page loads the language before its other scripts',()=>{
 for(const name of pages){const scripts=[...read(name).matchAll(/<script src="([^"]+)" defer>/g)].map(m=>m[1]);assert.equal(scripts[0],'/officer-assets/language.js',name);}
});
test('the language switch reads EN and MY on every page that has one, and is never translated',()=>{
 for(const name of ['index.html','beta-information.html']){
  const buttons=[...read(name).matchAll(/<button[^>]*data-language="(\w+)"[^>]*>[^<]*<\/button>/g)];assert.deepEqual(buttons.map(m=>m[1]),['en','ms'],name);
  assert.match(buttons[0][0],/lang="en" title="English" aria-label="EN, English".*>EN</);assert.match(buttons[1][0],/lang="ms" title="Bahasa Melayu" aria-label="MY, Bahasa Melayu".*>MY</);
  for(const [button] of buttons)assert.doesNotMatch(button,/data-t/);
 }
 // Only the management page asks before it clears typed text, so it must not switch directly.
 assert.doesNotMatch(read('index.html'),/data-direct/);assert.match(read('beta-information.html'),/data-direct/);
});
test('plant names match the phone app and the species the server knows',()=>{
 const phone=fs.readFileSync(path.join(__dirname,'../../mobile/src/services/plantNames.ts'),'utf8');
 const names=Object.fromEntries([...phone.matchAll(/'([A-Z][a-z]+ [a-z]+)': '([^']+)'/g)].map(m=>[m[1],m[2]]));
 assert.deepEqual(plants,names);
 const catalog=JSON.parse(fs.readFileSync(path.join(__dirname,'../../backend/species_catalog.json'),'utf8'));
 assert.deepEqual(Object.keys(plants).sort(),Object.keys(catalog).sort());
});
test('Management still has to confirm the plant itself, in both languages',()=>{
 const sentence='I confirm this plant is {species}, it is invasive, and it may be removed at this site.';
 assert.ok(app.includes("t('"+sentence+"'"));assert.ok(app.includes("if(!approved.checked)throw new Error('Confirm the plant first.')"));
 api.setLanguage('ms');
 assert.equal(api.t(sentence,{species:'Mimosa pudica'}),'Saya sahkan tumbuhan ini ialah Mimosa pudica, ia invasif, dan ia boleh dibuang di tapak ini.');
 api.setLanguage('en');
 assert.equal(api.t(sentence,{species:'Mimosa pudica'}),'I confirm this plant is Mimosa pudica, it is invasive, and it may be removed at this site.');
});
test('messages that already contain their values are translated and unknown text is left alone',()=>{
 api.setLanguage('ms');
 assert.equal(api.t('Complete replacement species in the draft.'),'Lengkapkan spesies gantian dalam draf.');
 assert.equal(api.t('Please wait 12 seconds before generating another draft. No extra API request was made.'),'Sila tunggu 12 saat sebelum menghasilkan draf lain. Tiada permintaan API tambahan dibuat.');
 assert.equal(api.t('Choose a new gate for this path.'),'Choose a new gate for this path.');
 assert.equal(api.plantName({predicted_species:'Mimosa pudica',common_name:'Touch-me-not'}),'Semalu');
 assert.equal(api.plantName({common_name:'Another plant'}),'Another plant');
 api.setLanguage('en');
 assert.equal(api.plantName({predicted_species:'Mimosa pudica',common_name:'Touch-me-not'}),'Touch-me-not');
});
