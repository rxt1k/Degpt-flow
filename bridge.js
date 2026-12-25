/* Runs only on the two supported sites. Never reads credentials or cookies. */
(()=>{
'use strict';
const site=location.hostname==='chatgpt.com'?'plan':'build';
let job=null;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
// Search the rendered editor, not a single site-specific ID. Open shadow roots
// and same-origin embedded documents are included; cross-origin frames are not accessed.
let rootCache=null,rootChecked=0;
function roots(){
  if(rootCache&&Date.now()-rootChecked<700)return rootCache;
  const result=[document];
  for(let i=0;i<result.length&&i<40;i++){
    for(const el of result[i].querySelectorAll('*')){
      if(el.shadowRoot&&!result.includes(el.shadowRoot))result.push(el.shadowRoot);
      if(el.tagName==='IFRAME'){try{if(el.contentDocument&&!result.includes(el.contentDocument))result.push(el.contentDocument);}catch{}}
    }
  }
  rootCache=result;rootChecked=Date.now();return result;
}
const all=selector=>[...new Set(roots().flatMap(r=>[...r.querySelectorAll(selector)]))];
const visible=e=>{
  if(!e||!e.isConnected||!e.getClientRects().length)return false;
  const win=e.ownerDocument.defaultView,style=win.getComputedStyle(e);
  return style.visibility!=='hidden'&&style.display!=='none'&&style.opacity!=='0'&&!e.closest('[inert],[aria-hidden="true"]');
};
const first=selectors=>selectors.flatMap(s=>all(s)).find(visible);
const attrs=e=>['id','class','name','placeholder','data-placeholder','data-testid','aria-label','role','title'].map(k=>e.getAttribute(k)||'').join(' ');
function editable(e){
  if(!e||e.nodeType!==1||!visible(e)||e.disabled||e.readOnly||e.getAttribute('aria-disabled')==='true'||e.getAttribute('aria-readonly')==='true')return false;
  return e.matches('textarea,input:not([type]),input[type="text"],[contenteditable="true"],[contenteditable="plaintext-only"],[contenteditable=""]')||e.isContentEditable;
}
const editSelector='textarea,input:not([type]),input[type="text"],[contenteditable="true"],[contenteditable="plaintext-only"],[contenteditable=""],[role="textbox"]';
function inputScore(e){
  if(!editable(e))return -1;
  const meta=attrs(e);
  const known=/prompt-textarea|chat-input|composer-input|composer-textarea/i.test(meta);
  if(!known&&(/search|filter|rename|password|e-mail|email|one.time|verification|coupon/i.test(meta)||e.closest('nav,aside,[role="search"],[role="dialog"]')))return -1;
  let score=0;
  if(known)score+=150;
  if(/prosemirror|tiptap|lexical/i.test(meta))score+=70;
  if(/ask|message|prompt|composer|chat.input|type here|send a message|how can/i.test(meta))score+=70;
  if(e.matches('textarea'))score+=45;
  if(e.isContentEditable)score+=45;
  if(e.getAttribute('role')==='textbox')score+=15;
  if(e.closest('main,[role="main"],form'))score+=15;
  if(e.matches('input')&&score<70)return -1;
  // A generic editable on a non-chat page is not a safe target.
  if(score<45)return -1;
  return score;
}
function composer(){
  const candidates=all(editSelector).map(el=>({el,score:inputScore(el)})).filter(x=>x.score>=45).sort((a,b)=>b.score-a.score);
  if(candidates.length>1&&candidates[0].score===candidates[1].score&&candidates[0].score<100)return null;
  return candidates[0]?.el||null;
}
const stopButton=()=>first(['#composer-submit-button[data-testid="stop-button"]','button[data-testid="stop-button"]','button[aria-label*="Stop generating" i]','button[aria-label*="Stop response" i]','[role="button"][aria-label*="Stop" i]','[title="Stop generating"]']);
const enabled=e=>visible(e)&&!e.disabled&&e.getAttribute('aria-disabled')!=='true'&&!e.classList.contains('ds-icon-button--disabled');
function near(input,button){
  let p=input.parentElement;for(let i=0;i<6&&p;i++,p=p.parentElement){if(p.contains(button))return true;}return false;
}
function sendButton(input){
  const exact=['#composer-submit-button[data-testid="send-button"]','#composer-submit-button[aria-label*="Send" i]','[data-testid="send-button"]','[data-testid="composer-send-button"]','[data-testid="send-message-button"]','button[aria-label*="Send" i]','[role="button"][aria-label*="Send" i]','button[title*="Send" i]','[role="button"][title*="Send" i]'];
  for(const selector of exact){
    const match=all(selector).find(b=>enabled(b)&&!(/stop|voice|feedback|share/i.test(attrs(b)))&&(near(input,b)||/composer-submit-button|send-button|send-message-button/i.test(attrs(b))));if(match)return match;
  }
  const generic=all('button[type="submit"],[role="button"].ds-icon-button--primary,.ds-icon-button--primary,#composer-submit-button').filter(b=>enabled(b)&&near(input,b)&&!/stop|voice|search|upload|feedback|share|log in|sign in/i.test(attrs(b)));
  return generic.length===1?generic[0]:null;
}
function describe(e){return e?e.tagName.toLowerCase()+(e.id?'#'+e.id:'')+(e.getAttribute('role')?' [role='+e.getAttribute('role')+']':''):'none';}
function diagnostic(){
  const candidates=all(editSelector).filter(editable);
  const auth=!!first(['input[type="password"]','input[autocomplete="one-time-code"]']);
  return (auth?'Sign-in form detected. ': '')+'Visible editables: '+candidates.length+(candidates.length?' ('+candidates.slice(0,5).map(describe).join(', ')+')':'')+'. Click “Choose message box” to teach Degpt Flow the target, or use manual send.';
}
function chooseInput(j){
  return new Promise(resolve=>{
    const doc=document,box=doc.createElement('div');
    box.setAttribute('role','status');
    box.textContent='Degpt Flow: click the chat message box (Esc to cancel).';
    Object.assign(box.style,{position:'fixed',top:'12px',left:'50%',transform:'translateX(-50%)',padding:'12px 18px',background:'#d5f484',color:'#172211',font:'bold 13px system-ui',borderRadius:'8px',zIndex:'2147483647',pointerEvents:'none',boxShadow:'0 3px 18px #0004'});
    doc.documentElement.append(box);
    const docs=roots().filter(r=>r.nodeType===9);let interval;
    const cleanup=()=>{clearInterval(interval);box.remove();for(const d of docs){d.removeEventListener('click',click,true);d.removeEventListener('keydown',key,true);}};
    const finish=e=>{cleanup();resolve(e);};
    const click=ev=>{
      const leaf=ev.composedPath().find(el=>el?.nodeType===1&&editable(el));
      if(leaf){const target=leaf.closest(editSelector)||leaf;ev.preventDefault();ev.stopImmediatePropagation();finish(target);}
    };
    const key=ev=>{if(ev.key==='Escape'){ev.preventDefault();finish(null);}};
    for(const d of docs){d.addEventListener('click',click,true);d.addEventListener('keydown',key,true);}
    const started=Date.now();interval=setInterval(()=>{if(j.canceled||Date.now()-started>90000)finish(null);},300);
  });
}
function nodes(){
  const selectors=site==='plan'?'[data-message-author-role="assistant"]':'[data-message-author-role="assistant"], [data-role="assistant"], .ds-markdown';
  const candidates=all(selectors).filter(visible);
  return candidates.filter(n=>!candidates.some(p=>p!==n&&p.contains(n)));
}
function read(n){
  // Preserve code text rather than rendered syntax spans or toolbar buttons.
  const clone=n.cloneNode(true);clone.querySelectorAll('button, [role="button"], svg, [aria-hidden="true"], .code-block-header, .ds-code-block-banner').forEach(x=>x.remove());
  const result=[];
  function walk(e){
    if(e.nodeType===3){result.push(e.nodeValue);return;}
    if(e.nodeType!==1)return;
    if(e.tagName==='PRE'){result.push('\n'+(e.querySelector('code')||e).textContent+'\n');return;}
    if(e.tagName==='BR'){result.push('\n');return;}
    const block=/^(DIV|P|SECTION|ARTICLE|LI|H[1-6]|BLOCKQUOTE|TR)$/.test(e.tagName);
    if(block&&result.length&&!result.at(-1).endsWith('\n'))result.push('\n');
    for(const c of e.childNodes)walk(c);
    if(block)result.push('\n');
  } walk(clone);return result.join('').trim();
}
function snapshot(){return new Map(nodes().map(n=>[n,read(n)]));}
const notify=(j,kind,extra={})=>chrome.runtime.sendMessage({kind,requestId:j.id,...extra}).catch(()=>{});
async function waitFor(fn,j,ms=45000){const end=Date.now()+ms;while(Date.now()<end&&!j.canceled){const result=fn();if(result)return result;await sleep(400);}return null;}
const textOf=e=>String(e?.value??e?.innerText??e?.textContent??'');
const normalized=t=>String(t).replace(/\r\n/g,'\n').replace(/\u00a0/g,' ').replace(/\s+/g,' ').trim();
function type(input,prompt){
  const doc=input.ownerDocument, win=doc.defaultView;
  input.focus();
  if(input.matches('textarea,input')){
    const proto=input.matches('textarea')?win.HTMLTextAreaElement.prototype:win.HTMLInputElement.prototype;
    const setter=Object.getOwnPropertyDescriptor(proto,'value').set;
    setter.call(input,prompt);
    input.dispatchEvent(new win.InputEvent('input',{bubbles:true,composed:true,inputType:'insertText',data:prompt}));
  }else{
    const sel=doc.getSelection(),range=doc.createRange();range.selectNodeContents(input);sel.removeAllRanges();sel.addRange(range);
    let inserted=false;try{inserted=doc.execCommand('insertText',false,prompt);}catch{}
    if(!inserted||!normalized(textOf(input))){
      // Let editors handle paste normally. Do not overwrite editor internals.
      try{const data=new win.DataTransfer();data.setData('text/plain',prompt);input.dispatchEvent(new win.ClipboardEvent('paste',{clipboardData:data,bubbles:true,cancelable:true,composed:true}));}catch{}
    }
  }
}
async function run(j){
  try{
    const model=site==='plan'?'ChatGPT':'DeepSeek';
    const baseline=snapshot();
    if(j.mode==='watch'){
      await notify(j,'progress',{text:'Watching for a new '+model+' reply. Paste the copied prompt into the chat, then send it yourself.'});
    }else{
      const input=j.mode==='pick'?await chooseInput(j):await waitFor(composer,j,15000);
      if(j.canceled)return;
      if(!input)throw Error((j.mode==='pick'?'No message box was selected. ':'Message box not detected. ')+diagnostic());
      if(stopButton())throw Error('The page is already generating. Wait before retrying.');
      await notify(j,'progress',{text:'Found '+model+' editor: '+describe(input)});
      const existing=normalized(textOf(input));
      if(existing&&existing!==normalized(j.prompt))throw Error('Composer already contains a different draft. Clear it before retrying.');
      if(!existing)type(input,j.prompt);
      const filled=await waitFor(()=>normalized(textOf(input))===normalized(j.prompt),j,3500);
      if(j.canceled)return;
      if(!filled)throw Error('The editor did not accept the full prompt. Use manual send; the extension can still capture the reply.');
      await notify(j,'progress',{text:'Prompt entered and verified ('+j.prompt.length+' characters).'});
      const button=await waitFor(()=>sendButton(input),j,6000);
      if(j.canceled)return;
      if(button){button.click();await notify(j,'progress',{text:'Send clicked. Waiting for '+model+' to confirm submission.'});}
      else{
        // Safe fallback: leave the verified prompt in place and let the user send.
        await notify(j,'progress',{text:'Send control not recognized. Click Send or press Enter in the AI tab; Degpt Flow is watching.'});
      }
      if(button){
        const accepted=await waitFor(()=>!normalized(textOf(input))||stopButton()||nodes().some(n=>!baseline.has(n)),j,8000);
        if(j.canceled)return;
        await notify(j,'progress',{text:accepted?'Submission detected. Watching for reply.':'Submission not confirmed. Check the AI tab and click Send if the prompt is still there.'});
      }
    }
    let previous='',lastChange=Date.now(),changed=false;
    const end=Date.now()+14*60000;
    while(Date.now()<end&&!j.canceled){
      await sleep(900);if(j.canceled)return;
      const candidates=nodes().map(n=>({n,t:read(n)})).filter(({n,t})=>t&&(!baseline.has(n)||baseline.get(n)!==t));
      const oldTexts=new Set(baseline.values());const output=candidates.filter(x=>!oldTexts.has(x.t)).map(x=>x.t).join('\n');
      if(output!==previous){previous=output;lastChange=Date.now();changed=true;}
      const marker=site==='plan'?'<<<END_PLAN>>>':'<<<END_PROJECT>>>';
      const finished=output.trimEnd().replace(/\n`{3,}\s*$/,'').trimEnd().endsWith(marker);
      if(changed&&finished&&!stopButton()&&Date.now()-lastChange>6500){await notify(j,'result',{text:output});return;}
    }
    if(!j.canceled)throw Error('Completion marker was not detected. Inspect the AI response and use Capture latest reply or paste the response manually.');
  }catch(e){if(!j.canceled)await notify(j,'issue',{error:e.message});}finally{if(job===j)job=null;}
}
chrome.runtime.onMessage.addListener((msg,_sender,respond)=>{
  if(msg.kind==='probe'){respond({ok:true,editor:describe(composer()),diagnostic:diagnostic()});return;}
  if(msg.kind==='capture'){if(stopButton()){respond({ok:false,error:'The AI is still generating. Wait for it to finish.'});return;}const replies=nodes();let text=replies.length?read(replies.at(-1)):'';if(site==='build'&&text.includes('<<<END_PROJECT>>>')&&!text.includes('<<<FILE:')){for(let i=replies.length-2;i>=0;i--){const part=read(replies[i]);if(part.includes('<<<END_PROJECT>>>'))break;text=part+'\n'+text;if(part.includes('<<<FILE:'))break;}}respond(text?{ok:true,text}:{ok:false,error:'No assistant reply was detected. Copy and paste it manually.'});return;}
  if(msg.kind==='cancel'){if(job?.id===msg.requestId)job.canceled=true;respond({ok:true});return;}
  if(msg.kind==='run'){
    if(msg.stage!==site){respond({ok:false,error:'Wrong AI website.'});return;}
    if(job&&!job.canceled){respond({ok:false,error:'A flow is already running in this tab.'});return;}
    const j={id:msg.requestId,prompt:msg.prompt,mode:msg.mode||'auto',canceled:false};job=j;respond({ok:true});void run(j);
  }
});
})();
