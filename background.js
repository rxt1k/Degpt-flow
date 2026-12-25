importScripts('core.js');
const C=FlowCore, URLs={plan:'https://chatgpt.com/',build:'https://chat.deepseek.com/'};
const fresh=()=>({status:'idle',stage:'plan',logs:[],files:[],plan:'',raw:'',tabs:{},name:'',idea:'',stack:'Any / AI decides',review:false,limits:C.DEFAULT_LIMITS});
let chain=Promise.resolve();
const serial=fn=>{const p=chain.then(fn);chain=p.catch(()=>{});return p;};
async function state(){return (await chrome.storage.local.get('flow')).flow||fresh();}
async function save(s){await chrome.storage.local.set({flow:s});}
function log(s,message,level='info'){s.logs=[...(s.logs||[]),{time:Date.now(),message,level}].slice(-120);}
function pause(s,message){s.status='paused';s.error=message;log(s,message,'warn');}
function prompt(s){return C.checkLength(C.promptFor(s),C.limits(s.limits)[s.stage],s.stage==='plan'?'ChatGPT prompt':'DeepSeek prompt');}
async function openStage(s){
  s.tokens=s.tokens||{};s.tokens[s.stage]=crypto.randomUUID().replace(/-/g,'').slice(0,8);prompt(s);s.mode='auto';s.phase='preparing';s.status='opening';s.error='';s.requestId=crypto.randomUUID();s.started=Date.now();log(s,'Opening '+(s.stage==='plan'?'ChatGPT':'DeepSeek')+' in a fresh tab.');await save(s);
  try{
    const t=await chrome.tabs.create({url:URLs[s.stage],active:true});
    s.tabs[s.stage]=t.id;await save(s);
    if(t.status==='complete')await dispatch(s);
  }catch(e){pause(s,e.message);await save(s);}
}
async function dispatch(s){
  if(s.status!=='opening')return;
  const id=s.tabs[s.stage]; if(!id)return;
  const tab=await chrome.tabs.get(id).catch(()=>null);
  if(!tab){pause(s,'AI tab was closed. Open a new tab or paste the response manually.');return save(s);}
  if(tab.status!=='complete'||!tab.url?.startsWith(URLs[s.stage]))return;
  try{
    const ready=await chrome.tabs.sendMessage(id,{kind:'probe'});
    if(!ready?.ok)return;
    s.status='running';log(s,s.mode==='pick'?'Click the message box in the AI tab.':s.mode==='watch'?'Preparing manual-send watcher.':s.mode==='recover'?'Reconnecting to the conversation.':'Connected to '+(s.stage==='plan'?'ChatGPT':'DeepSeek')+'. Locating message box…');await save(s);
    const response=await chrome.tabs.sendMessage(id,{kind:'run',requestId:s.requestId,stage:s.stage,prompt:prompt(s),mode:s.mode||'auto',markers:C.envelope(s.stage,s.tokens?.[s.stage])});
    if(!response?.ok)throw Error(response?.error||'Page did not accept the request.');
  }catch(e){if(s.status==='running'){pause(s,'Could not start reliably. Check the AI tab, then use recovery controls. '+e.message);await save(s);}}
}
async function accept(s,raw){
  if(typeof raw!=='string'||!raw.trim())throw Error('Paste or capture a non-empty response.');
  if(s.stage==='plan'){
    s.plan=raw.replace(/<<<END_PLAN>>>/g,'').replace(/^DEGPT_PLAN_(?:BEGIN|END)_[a-f0-9]{8}\s*$/gm,'').trim();log(s,'Architecture brief captured.','success');s.status='review';s.error='';await save(s);
    if(!s.review){log(s,'Automatic handoff: preparing DeepSeek prompt.');await save(s);const build=C.buildPrompt(s.plan,s.baseFiles),cap=C.limits(s.limits).build;if(cap&&build.length>cap){s.error='DeepSeek prompt exceeds your limit. Shorten the brief or raise the limit before sending.';log(s,s.error,'warn');await save(s);}else{s.stage='build';await openStage(s);}}
  }else{
    s.raw=raw;try{s.files=C.parseProject(raw);s.status='done';s.error='';delete s.baseFiles;log(s,'Project ready: '+s.files.length+' files.','success');}
    catch(e){pause(s,e.message);}await save(s);
  }
}
async function stopBridge(s){const id=s.tabs[s.stage];if(id)await chrome.tabs.sendMessage(id,{kind:'cancel',requestId:s.requestId}).catch(()=>{});}
async function handle(msg,sender){
  let s=await state();
  if(sender.tab && !(sender.url||"").startsWith(chrome.runtime.getURL("panel.html"))){
    if(sender.tab.id!==s.tabs[s.stage]||msg.requestId!==s.requestId||s.status!=='running')return {ok:false};
    if(msg.kind==='result')await accept(s,msg.text);
    else if(msg.kind==='issue'){pause(s,msg.error);await save(s);}
    else if(msg.kind==='progress'){if(msg.phase)s.phase=msg.phase;log(s,msg.text);await save(s);}
    return {ok:true};
  }
  switch(msg.kind){
    case 'get':return {ok:true,state:s};
    case 'start':{
      if(['opening','running','review'].includes(s.status))throw Error('Stop or finish the current flow first.');
      if(!msg.idea?.trim())throw Error('Enter your idea first.');
      const old=s.files; const revise=!!msg.revision&&old.length>0;
      s={...fresh(),name:msg.name?.trim()||'Untitled project',idea:msg.idea.trim(),stack:msg.stack||'Any / AI decides',review:!!msg.review,limits:C.limits(msg.limits),revision:revise,files:revise?old:[],baseFiles:revise?old:[]};log(s,revise?'Revision started.':'New flow started.');await openStage(s);break;
    }
    case 'approve':if(s.status!=='review')throw Error('No plan awaiting review.');s.plan=msg.plan?.trim()||s.plan;s.limits=C.limits({...s.limits,build:msg.buildLimit??C.limits(s.limits).build});C.checkLength(C.buildPrompt(s.plan,s.baseFiles),s.limits.build,'DeepSeek prompt');s.stage='build';await openStage(s);break;
    case 'stop':if(['opening','running','review'].includes(s.status)){await stopBridge(s);pause(s,'Flow stopped. Existing files were preserved.');await save(s);}break;
    case 'retry':if(s.status!=='paused')throw Error('No paused stage.');await openStage(s);break;
    case 'resume':{
      if(!['paused','running','opening'].includes(s.status))throw Error('There is no active stage.');
      const id=s.tabs[s.stage];const t=id?await chrome.tabs.get(id).catch(()=>null):null;
      if(!t||!t.url?.startsWith(URLs[s.stage]))throw Error('The original AI tab is unavailable. Use Retry in new tab.');
      await stopBridge(s);s.mode=['pick','watch','recover'].includes(msg.mode)?msg.mode:'auto';s.phase=s.mode==='watch'||s.mode==='recover'?'watching':'preparing';s.requestId=crypto.randomUUID();s.started=Date.now();s.status='opening';s.error='';
      log(s,s.mode==='pick'?'Manual message box selection requested.':s.mode==='watch'?'Manual send requested.':s.mode==='recover'?'Reconnecting to existing response.':'Retrying in the same AI tab.');await save(s);
      if(t.windowId)await chrome.windows.update(t.windowId,{focused:true});
      await chrome.tabs.update(id,{active:true});await dispatch(s);break;
    }
    case 'capture':{
      if(!['paused','running'].includes(s.status))throw Error('There is no reply to capture.');
      const id=s.tabs[s.stage];if(!id)throw Error('AI tab missing.');
      const result=await chrome.tabs.sendMessage(id,{kind:'capture',prompt:C.promptFor(s),markers:C.envelope(s.stage,s.tokens?.[s.stage]),selection:!!msg.selection}).catch(()=>null);
      if(!result?.ok)throw Error(result?.error||'AI tab not connected. Copy the reply manually.');
      await stopBridge(s);await accept(s,result.text);break;
    }
    case 'manual':if(!['paused','running','opening','review'].includes(s.status))throw Error('No stage to recover.');await stopBridge(s);await accept(s,msg.text);break;
    case 'focus':{const id=s.tabs[msg.stage||s.stage];if(id){const tab=await chrome.tabs.get(id).catch(()=>null);if(tab){await chrome.windows.update(tab.windowId,{focused:true});await chrome.tabs.update(id,{active:true});break;}}await chrome.tabs.create({url:URLs[msg.stage||s.stage],active:true});break;}
    case 'saveFile':if(!['done','paused'].includes(s.status))throw Error('Wait for the active stage.');s.files=C.validateFiles(s.files.map(f=>f.path===msg.path?{...f,content:msg.content}:f));log(s,'Saved '+msg.path);await save(s);break;
    case 'reset':if(['opening','running','review'].includes(s.status))await stopBridge(s);s=fresh();await save(s);break;
    default:throw Error('Unknown action.');
  }
  return {ok:true,state:s};
}
chrome.runtime.onMessage.addListener((msg,sender,respond)=>{serial(()=>handle(msg,sender)).then(respond,e=>respond({ok:false,error:e.message}));return true;});
async function reconnect(s){
  if(s.status!=='running'||!['sending','watching'].includes(s.phase))return;
  const id=s.tabs[s.stage],t=await chrome.tabs.get(id).catch(()=>null);
  if(!t||t.status!=='complete'||!t.url?.startsWith(URLs[s.stage]))return;
  const ready=await chrome.tabs.sendMessage(id,{kind:'probe'}).catch(()=>null);
  if(!ready?.ok||ready.active)return;
  log(s,'Chat page changed. Reconnecting without resending the prompt.');await save(s);
  const reply=await chrome.tabs.sendMessage(id,{kind:'run',requestId:s.requestId,stage:s.stage,prompt:prompt(s),mode:'recover',markers:C.envelope(s.stage,s.tokens?.[s.stage])}).catch(()=>null);
  if(!reply?.ok){pause(s,'Could not reconnect. Capture the latest reply or use manual recovery.');await save(s);}
}
chrome.tabs.onUpdated.addListener((id,change)=>{if(change.status==='complete')serial(async()=>{const s=await state();if(s.tabs[s.stage]!==id)return;if(s.status==='opening')await dispatch(s);else await reconnect(s);});});
chrome.tabs.onRemoved.addListener(id=>serial(async()=>{const s=await state();if(['opening','running'].includes(s.status)&&s.tabs[s.stage]===id){pause(s,'AI tab closed. Retry or paste a response.');await save(s);}}));
chrome.alarms.onAlarm.addListener(a=>{if(a.name!=='flow-watch')return;serial(async()=>{const s=await state();if(s.status==='opening'){if(Date.now()-s.started>120000){pause(s,'Page not ready. Sign in or check the AI site, then retry.');await save(s);}else await dispatch(s);}else if(s.status==='running'&&Date.now()-s.started>15*60000){await stopBridge(s);pause(s,'Response timed out. Recover manually or retry.');await save(s);}else if(s.status==='running')await reconnect(s);});});
async function setup(){await chrome.sidePanel.setPanelBehavior({openPanelOnActionClick:true});await chrome.alarms.create('flow-watch',{periodInMinutes:0.5});}
chrome.runtime.onInstalled.addListener(setup);chrome.runtime.onStartup.addListener(setup);
