'use strict';
const $=id=>document.getElementById(id), C=FlowCore;
let s=null,selected='',view='run',timer,initial=true,lastPlan='',lastFileKey='',busy=false;
const show=(id,yes)=>$(id).classList.toggle('hidden',!yes);
function toast(text){$('toast').textContent=text;$('toast').classList.add('show');clearTimeout(timer);timer=setTimeout(()=>$('toast').classList.remove('show'),3500);}
async function send(kind,extra={}){const result=await chrome.runtime.sendMessage({kind,...extra});if(!result?.ok)throw Error(result?.error||'Extension service unavailable.');return result.state;}
async function act(kind,extra={}){if(busy)return;busy=true;try{const next=await send(kind,extra);if(next)render(next);}catch(e){toast(e.message);}finally{busy=false;}}
function navigate(next){view=next;document.querySelectorAll('.nav-item').forEach(b=>b.classList.toggle('active',b.dataset.view===next));for(const id of ['run','files','activity'])show('view-'+id,id===next);if(s&&next==='files')renderFiles();}
function setStep(id,state,label){const el=$('step-'+id);el.classList.toggle('active',state==='active');el.classList.toggle('complete',state==='complete');el.querySelector('.step-state').textContent=label;}
function valueLimit(id){const el=$(id),n=Number(el.value);if(!el.value||!Number.isInteger(n)||n<0||(n>0&&n<300)||n>1000000)throw Error('Enter 0 (unlimited) or a character limit from 300 to 1,000,000.');return n;}
function limitsFromForm(){return {plan:valueLimit('plan-limit'),build:valueLimit('build-limit')};}
function previewBudget(){try{const config=limitsFromForm(),n=C.planPrompt($('idea').value.trim(),$('project-name').value.trim()||'Untitled project',$('stack').value,$('revision').checked,config).length;const el=$('budget-preview');el.textContent='ChatGPT: '+n+' / '+(config.plan||'unlimited')+' characters';el.classList.toggle('over-budget',!!config.plan&&n>config.plan);}catch(e){$('budget-preview').textContent=e.message;$('budget-preview').classList.add('over-budget');}}
function reviewBudget(){try{const cap=valueLimit('review-limit'),n=C.buildPrompt($('plan-edit').value.trim(),s?.baseFiles).length,over=!!cap&&n>cap;$('review-count').textContent='DeepSeek: '+n+' / '+(cap||'unlimited')+' characters'+(over?' — shorten brief or raise the limit.':'');$('review-count').classList.toggle('over-budget',over);$('approve').disabled=over;}catch(e){$('review-count').textContent=e.message;$('approve').disabled=true;}}
function render(next){
  s=next;
  if(initial){$('project-name').value=s.name||'';$('idea').value=s.idea||'';$('stack').value=s.stack||'Any / AI decides';$('review').checked=!!s.tokens&&s.review===true;const config=C.limits(s.limits);$('plan-limit').value=config.plan;$('build-limit').value=config.build;initial=false;}
  $('char-count').textContent=$('idea').value.length.toLocaleString()+' chars';
  const ongoing=['opening','running','review'].includes(s.status);
  $('start').disabled=ongoing;$('start').querySelector('span').textContent=ongoing?'Flow in progress':'Start flow';
  $('state-label').textContent=s.status==='done'?'Complete':s.status;
  $('state-label').className='status-pill '+s.status;
  show('revise-row',s.files.length>0);show('active-controls',['opening','running','review'].includes(s.status));show('active-capture',s.status==='running');show('review-box',s.status==='review');show('recovery',s.status==='paused');show('done-box',s.status==='done');
  const planDone=!!s.plan,buildDone=s.status==='done';
  setStep('plan',planDone?'complete':s.stage==='plan'&&ongoing?'active':'',planDone?'Done':s.stage==='plan'&&ongoing?'Working':s.stage==='plan'&&s.status==='paused'?'Paused':'Ready');
  setStep('build',buildDone?'complete':s.stage==='build'&&ongoing?'active':'',buildDone?'Done':s.stage==='build'&&ongoing?'Working':s.stage==='build'&&s.status==='paused'?'Paused':'Waiting');
  setStep('done',buildDone?'complete':'',buildDone?'Ready':'Waiting');
  if(s.status==='review'&&s.plan!==lastPlan){$('plan-edit').value=s.plan;$('review-limit').value=C.limits(s.limits).build;lastPlan=s.plan;}if(s.status==='review')reviewBudget();previewBudget();
  $('error').textContent=s.error||'';
  $('done-note').textContent=s.files.length+' files are ready to inspect and download.';
  $('file-count').textContent=s.files.length;
  $('project-summary').textContent=s.files.length?s.name+' · '+s.files.length+' files':'No project yet.';
  $('download').disabled=!s.files.length;$('copy-raw').disabled=!s.raw;
  const key=s.files.map(f=>f.path+':'+f.content.length).join('|');
  if(key!==lastFileKey){lastFileKey=key;if(!s.files.some(f=>f.path===selected)){selected='';show('editor',false);}renderFiles();}
  renderLogs();
}
function renderFiles(){
  const list=$('file-list');list.replaceChildren();if(!s)return;
  const query=$('search').value.toLowerCase();const files=s.files.filter(f=>f.path.toLowerCase().includes(query)).sort((a,b)=>a.path.localeCompare(b.path));
  if(!files.length){const el=document.createElement('div');el.className='empty';el.textContent=s.files.length?'No matching files.':'Run a flow to generate your project.';list.append(el);return;}
  for(const f of files){
    const row=document.createElement('button');row.className='file-row'+(f.path===selected?' selected':'');row.type='button';
    const ext=document.createElement('span');ext.className='ext';ext.textContent=(f.path.split('.').pop()||'file').slice(0,5).toUpperCase();
    const path=document.createElement('span');path.className='path';path.textContent=f.path;
    const size=document.createElement('span');size.className='size';const bytes=new TextEncoder().encode(f.content).length;size.textContent=bytes<1024?bytes+' B':(bytes/1024).toFixed(1)+' KB';
    row.append(ext,path,size);row.addEventListener('click',()=>{if(selected&&selected!==f.path&&$('code').value!==s.files.find(x=>x.path===selected)?.content&&!confirm('Discard unsaved changes?'))return;selected=f.path;$('editor-path').textContent=f.path;$('code').value=f.content;$('save-file').disabled=!['done','paused'].includes(s.status);show('editor',true);renderFiles();});list.append(row);
  }
}
function renderLogs(){const list=$('log-list');list.replaceChildren();if(!s.logs.length){const el=document.createElement('div');el.className='empty';el.textContent='No activity yet.';list.append(el);return;}for(const l of [...s.logs].reverse()){const el=document.createElement('div');el.className='log '+l.level;const time=document.createElement('time');time.textContent=new Date(l.time).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit',second:'2-digit'});const p=document.createElement('p');p.textContent=l.message;el.append(time,p);list.append(el);}}
async function copy(text){try{await navigator.clipboard.writeText(text);toast('Copied to clipboard.');}catch{toast('Clipboard unavailable. Select and copy the text manually.');}}
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>navigate(b.dataset.view));
document.querySelectorAll('[data-focus]').forEach(b=>b.onclick=()=>act('focus',{stage:b.dataset.focus}));
$('idea').addEventListener('input',()=>{$('char-count').textContent=$('idea').value.length.toLocaleString()+' chars';previewBudget();});for(const id of ['project-name','stack','plan-limit','build-limit','revision'])$(id).addEventListener('input',previewBudget);for(const id of ['plan-edit','review-limit'])$(id).addEventListener('input',reviewBudget);
$('example').onclick=()=>{$('project-name').value='Orbit Dashboard';$('idea').value='Build a responsive personal productivity dashboard with tasks, a Pomodoro timer, a weekly calendar, and local storage. Use a polished dark UI, accessible keyboard navigation and subtle animations. Provide the complete project and README.';$('stack').value='HTML / CSS / JavaScript';$('idea').dispatchEvent(new Event('input'));};
$('start-form').onsubmit=e=>{e.preventDefault();if(s?.files.length&&!$('revision').checked&&!confirm('Starting a new project replaces the current local project. Continue?'))return;lastPlan='';selected='';show('editor',false);try{act('start',{name:$('project-name').value,idea:$('idea').value,stack:$('stack').value,review:$('review').checked,revision:$('revision').checked,limits:limitsFromForm()});}catch(e){toast(e.message);}};
$('approve').onclick=()=>{try{act('approve',{plan:$('plan-edit').value,buildLimit:valueLimit('review-limit')});}catch(e){toast(e.message);}};
$('stop').onclick=()=>act('stop');$('recover-active').onclick=()=>act('stop');
$('retry').onclick=()=>act('retry');
$('retry-same').onclick=()=>act('resume',{mode:'auto'});
$('pick-input').onclick=()=>act('resume',{mode:'pick'});
$('manual-watch').onclick=async()=>{await copy(C.promptFor(s));await act('resume',{mode:'watch'});};
$('reconnect-watch').onclick=()=>act('resume',{mode:'recover'});
$('capture-reply').onclick=()=>act('capture');
$('capture-now').onclick=()=>act('capture');
$('capture-selection').onclick=()=>act('capture',{selection:true});
$('copy-prompt').onclick=()=>copy(C.promptFor(s));
$('submit-manual').onclick=async()=>{await act('manual',{text:$('manual').value});if(s.status!=='paused')$('manual').value='';};
$('to-files').onclick=()=>navigate('files');
$('search').oninput=renderFiles;
$('copy-file').onclick=()=>copy($('code').value);
$('save-file').onclick=()=>act('saveFile',{path:selected,content:$('code').value});
$('copy-raw').onclick=()=>copy(s.raw||'');
$('copy-logs').onclick=()=>copy(s.logs.map(l=>new Date(l.time).toISOString()+' '+l.message).join('\n'));
$('download').onclick=async()=>{try{const blob=C.zipBytes(s.files,s.name);const url=URL.createObjectURL(blob);try{await chrome.downloads.download({url,filename:C.slug(s.name)+'.zip',saveAs:true});toast('Download requested.');}finally{setTimeout(()=>URL.revokeObjectURL(url),60000);}}catch(e){toast(e.message);}};
$('reset').onclick=async()=>{if(confirm('Clear the local project, plan and activity? This does not delete AI chats.')){initial=true;selected='';lastPlan='';show('editor',false);$('manual').value='';await act('reset');navigate('run');}};
$('help').onclick=()=>$('help-dialog').showModal();$('close-help').onclick=()=>$('help-dialog').close();
chrome.storage.onChanged.addListener((changes,area)=>{if(area==='local'&&changes.flow?.newValue)render(changes.flow.newValue);});
send('get').then(render).catch(e=>toast(e.message));
