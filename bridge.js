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
  if(site==='plan'&&e.id==='pending-home-input')return -1;
  // DeepSeek's real chat textarea uses name="search" on the current homepage.
  // The provider-specific placeholder is authoritative, not the misleading name.
  const placeholder=e.getAttribute('placeholder')||e.getAttribute('data-placeholder')||'';
  const deepSeekChat=site==='build'&&e.matches('textarea')&&/^(?:message|ask)\s+deepseek\b/i.test(placeholder.trim());
  if(deepSeekChat)return 1000;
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
function deepSeekSend(input){
  if(site!=='build'||!input||!input.isConnected)return null;
  const field=input.getBoundingClientRect();
  // The observed DeepSeek composer uses ._77cefa5; also allow semantic
  // composer/form ancestors and a bounded proximity search if the hash changes.
  const scopes=[];
  const known=input.closest('._77cefa5,[data-testid*="composer" i],form');
  if(known)scopes.push(known);
  for(let p=input.parentElement,i=0;p&&i<6;p=p.parentElement,i++)if(!scopes.includes(p))scopes.push(p);
  for(const scope of scopes){
    const frame=scope.getBoundingClientRect();
    if(frame.width<180||frame.height<65||frame.width>field.width+250||frame.height>Math.max(650,field.height+220))continue;
    const options=[...scope.querySelectorAll('button,[role="button"],.ds-icon-button,[tabindex][class*="icon-button"]')];
    // Some builds render clickable icon wrappers without a semantic button role.
    for(const icon of scope.querySelectorAll('svg')){
      for(let p=icon.parentElement,i=0;p&&p!==scope&&i<4;p=p.parentElement,i++){
        const r=p.getBoundingClientRect(),style=p.ownerDocument.defaultView.getComputedStyle(p);
        if(r.width>=20&&r.width<=85&&r.height>=20&&r.height<=85&&style.cursor==='pointer'){
          if(!options.includes(p))options.push(p);break;
        }
      }
    }
    const eligible=options.filter(b=>{
      if(!enabled(b)||b===input||!b.querySelector('svg')||b.getAttribute('aria-pressed')!==null||b.closest('[aria-disabled="true"],[disabled],.ds-icon-button--disabled'))return false;
      const style=b.ownerDocument.defaultView.getComputedStyle(b);if(style.cursor==='not-allowed'||style.pointerEvents==='none')return false;
      const meta=attrs(b)+' '+(b.innerText||'')+' '+[...b.querySelectorAll('svg title')].map(x=>x.textContent).join(' ');
      if(/stop|voice|search|deepthink|attach|upload|feedback|share|settings|close|log in|sign in|microphone/i.test(meta))return false;
      const r=b.getBoundingClientRect(),gap=frame.right-r.right;
      return r.width>=20&&r.width<=85&&r.height>=20&&r.height<=85&&gap>=-3&&gap<=48&&r.left>field.left+field.width*.55&&r.top>=field.top-6&&r.bottom<=frame.bottom+3&&frame.bottom-r.bottom<=48;
    }).sort((a,b)=>b.getBoundingClientRect().right-a.getBoundingClientRect().right);
    // Nested icon wrappers are sometimes both matched; prefer their outer clickable node.
    const unique=eligible.filter(b=>!eligible.some(p=>p!==b&&p.contains(b)));
    if(unique.length===1)return unique[0];
    if(unique.length>1&&unique[0].getBoundingClientRect().right-unique[1].getBoundingClientRect().right>18)return unique[0];
  }
  return null;
}
function sendButton(input){
  const exact=['#composer-submit-button[data-testid="send-button"]','#composer-submit-button[aria-label*="Send" i]','[data-testid="send-button"]','[data-testid="composer-send-button"]','[data-testid="send-message-button"]','button[aria-label*="Send" i]','[role="button"][aria-label*="Send" i]','button[title*="Send" i]','[role="button"][title*="Send" i]'];
  for(const selector of exact){
    const match=all(selector).find(b=>enabled(b)&&!(/stop|voice|feedback|share/i.test(attrs(b)))&&(near(input,b)||/composer-submit-button|send-button|send-message-button/i.test(attrs(b))));if(match)return match;
  }
  const generic=all('button[type="submit"],[role="button"].ds-icon-button--primary,.ds-icon-button--primary,#composer-submit-button').filter(b=>enabled(b)&&near(input,b)&&!/stop|voice|search|upload|feedback|share|log in|sign in/i.test(attrs(b)));
  if(site==='build'){const selected=deepSeekSend(input);if(selected)return selected;}
  return generic.length===1?generic[0]:null;
}
function userNodes(){return all(site==='plan'?'[data-message-author-role="user"],[data-role="user"],[data-turn="user"],[data-author="user"],[data-testid*="user-message"],[data-message-role="user"]':'[data-message-author-role="user"],[data-role="user"],[data-turn="user"],.fbb737a4').filter(visible);}
function matchingUser(prompt){const target=normalized(prompt);return userNodes().findLast(n=>{const text=normalized(n.innerText||n.textContent||'');return text===target||(target.length>100&&text.includes(target.slice(0,90))&&text.includes(target.slice(-90)));});}
function followingReplies(user){return nodes().filter(n=>user&&(user.compareDocumentPosition(n)&4));}
async function readyComposer(j){
  if(site==='plan'){
    // ChatGPT initially renders a temporary home textarea while its actual editor mounts.
    // Focus it to trigger hydration, but never insert into this ephemeral element.
    const pending=first(['#pending-home-input']);if(pending){pending.focus();await notify(j,'progress',{text:'Temporary home input detected. Waiting for the real ChatGPT editor…'});}
  }
  const real=await waitFor(composer,j,18000);
  if(real||j.canceled)return real;
  const pending=site==='plan'?first(['#pending-home-input']):null;
  if(pending&&editable(pending)){await notify(j,'progress',{text:'Only the home input is available. Trying it with navigation-aware submission tracking.'});return pending;}
  return null;
}
function describe(e){return e?e.tagName.toLowerCase()+(e.id?'#'+e.id:'')+(e.getAttribute('role')?' [role='+e.getAttribute('role')+']':'')+(e.getAttribute('placeholder')?' [placeholder='+e.getAttribute('placeholder').slice(0,80)+']':'')+(e.getAttribute('name')?' [name='+e.getAttribute('name')+']':''):'none';}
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
  const selectors='[data-message-author-role="assistant"],[data-role="assistant"],[data-turn="assistant"],[data-author="assistant"],[data-message-role="assistant"],[data-testid*="assistant-message"],[aria-label="Assistant response"]'+(site==='build'?',.ds-markdown':'');
  const candidates=all(selectors).filter(visible);
  return candidates.filter(n=>!candidates.some(p=>p!==n&&p.contains(n)));
}
function markdownNodes(){return all('main .markdown,main .prose,main [class*="markdown"],[role="main"] .markdown,[role="main"] .prose,.ds-markdown').filter(visible).filter(n=>!n.closest('[data-message-author-role="user"],[data-role="user"],[data-turn="user"],[contenteditable="true"],form,nav,aside'));}
function cleanMarker(line){return line.trim().replace(/^[`*_~]+|[`*_~]+$/g,'').trim();}
function extractEnvelope(raw,markers){
  if(!markers?.begin||!markers?.end||!raw?.includes(markers.begin)||!raw.includes(markers.end))return '';
  const lines=String(raw).replace(/\r\n/g,'\n').split('\n');let begin=-1,last='';
  for(let i=0;i<lines.length;i++){
    const line=cleanMarker(lines[i]);
    if(line===markers.begin)begin=i;
    else if(line===markers.end&&begin>=0){const content=lines.slice(begin+1,i).join('\n').trim();if(content)last=content;begin=-1;}
  }
  if(!last){
    // Some Markdown renderers collapse single newlines into one paragraph.
    // Read the most recent marker pair, but never mistake our own instruction
    // (which mentions both markers inline) for generated content.
    const end=raw.lastIndexOf(markers.end),begin=raw.lastIndexOf(markers.begin,end-1);
    if(begin>=0&&end>begin){
      const middle=raw.slice(begin+markers.begin.length,end).trim().replace(/^[`*_~]+|[`*_~]+$/g,'').trim();
      if(middle.length>30&&!/^(?:[;,.\s]*last line|[;,.\s]*and finish with|[;,.\s]*and end with)/i.test(middle)&&!middle.includes('DEGPT_'))last=middle;
    }
  }
  return last.replace(/^`{3,}(?:[a-zA-Z]+)?[ \t]*\n/,'').replace(/\n`{3,}[ \t]*$/,'').trim();
}
function markedReply(markers){
  if(!markers)return '';
  // A per-run pair of standalone markers lets us read an answer even when a
  // provider replaces every message class. The prompt mentions them inline.
  // Prefer exact pre/code content so source indentation survives.
  for(const el of [...all('pre').filter(visible).reverse(),...nodes().reverse(),...markdownNodes().reverse()]){
    if(!el.textContent?.includes(markers.end))continue;
    const text=extractEnvelope(read(el),markers);if(text)return text;
  }
  for(const root of roots()){
    const body=root.body||root.host||root.documentElement;
    if(!body||!body.textContent?.includes(markers.end))continue;
    const text=extractEnvelope(body.innerText||body.textContent||'',markers);if(text)return text;
  }
  return '';
}
function turnFinished(node){
  if(!node)return false;
  let p=node;for(let i=0;p&&i<5;i++,p=p.parentElement){
    if(p.querySelector('[data-testid="copy-turn-action-button"],[data-testid="good-response-turn-action-button"],[data-testid="bad-response-turn-action-button"],[data-testid="regenerate-turn-action-button"],button[aria-label="Good response"],button[aria-label="Bad response"]'))return true;
  }
  return false;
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
function snapshot(){return new Map([...new Set([...nodes(),...markdownNodes()])].map(n=>[n,read(n)]));}
const notify=(j,kind,extra={})=>chrome.runtime.sendMessage({kind,requestId:j.id,...extra}).catch(()=>{});
async function waitFor(fn,j,ms=45000){const end=Date.now()+ms;while(Date.now()<end&&!j.canceled){const result=fn();if(result)return result;await sleep(400);}return null;}
const textOf=e=>String(e?.value??e?.innerText??e?.textContent??'');
const normalized=t=>String(t).replace(/\r\n/g,'\n').replace(/\u00a0/g,' ').replace(/\s+/g,' ').trim();
function type(input,prompt){
  const doc=input.ownerDocument, win=doc.defaultView;
  input.focus();
  if(input.matches('textarea,input')){
    // Prefer Chrome's text insertion path for DeepSeek, which fires the normal
    // editing events. If the browser declines, use the native value setter.
    let inserted=false;
    if(site==='build'){try{input.setSelectionRange(0,input.value.length);inserted=doc.execCommand('insertText',false,prompt)&&input.value===prompt;}catch{}}
    if(!inserted){
      const proto=input.matches('textarea')?win.HTMLTextAreaElement.prototype:win.HTMLInputElement.prototype;
      const setter=Object.getOwnPropertyDescriptor(proto,'value').set;
      setter.call(input,prompt);
      input.dispatchEvent(new win.InputEvent('input',{bubbles:true,composed:true,inputType:'insertText',data:prompt}));
      input.dispatchEvent(new win.Event('change',{bubbles:true,composed:true}));
    }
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
    let confirmed=false;
    const hasReply=()=>nodes().some(n=>!baseline.has(n)||baseline.get(n)!==read(n));
    const submitted=()=>!!matchingUser(j.prompt)||!!stopButton()||hasReply();
    if(j.mode==='watch'||j.mode==='recover'){
      await notify(j,'progress',{phase:'watching',text:j.mode==='recover'?'Watching the existing conversation without re-sending.':'Watching for a new '+model+' reply. Paste and send the copied prompt.'});
      if(j.mode==='recover'){confirmed=!!matchingUser(j.prompt);}
    }else{
      let input=j.mode==='pick'?await chooseInput(j):await readyComposer(j);
      if(j.canceled)return;
      if(j.mode==='pick'&&input?.id==='pending-home-input'){input.focus();input=await readyComposer(j);}
      if(!input)throw Error('Real message box not detected. '+diagnostic());
      if(stopButton())throw Error('The page is already generating. Wait before retrying.');
      await notify(j,'progress',{text:'Found '+model+' editor: '+describe(input)});
      const existing=normalized(textOf(input));
      if(existing&&existing!==normalized(j.prompt))throw Error('Composer already contains a different draft. Clear it before retrying.');
      if(!existing)type(input,j.prompt);
      // React may replace the editor after first focus/typing. Reacquire it.
      const filled=await waitFor(()=>{const current=input.isConnected?input:composer();if(!current)return null;input=current;return normalized(textOf(input))===normalized(j.prompt)?input:null;},j,5000);
      if(j.canceled)return;
      if(!filled)throw Error('The live editor did not retain the prompt. Use Choose message box or manual send.');
      await notify(j,'progress',{text:'Prompt entered ('+j.prompt.length+' characters).'});
      const button=await waitFor(()=>sendButton(input),j,8000);
      if(j.canceled)return;
      const enterFallback=site==='build'&&!button&&input.isConnected&&normalized(textOf(input))===normalized(j.prompt);
      // Persist a checkpoint before either submission method. Never click AND
      // send Enter for the same prompt if the outcome is uncertain.
      const method=button?'Send control':enterFallback?'DeepSeek Enter fallback':'manual send';
      await notify(j,'progress',{phase:button||enterFallback?'sending':'watching',text:button?'Submitting prompt to '+model+' via detected '+describe(button)+'…':enterFallback?'DeepSeek Send icon not recognized. Trying Enter once.':'Send control not recognized. Click Send in the AI tab; watching for the reply.'});
      if(button||enterFallback){
        if(button)button.click();
        else{
          const win=input.ownerDocument.defaultView;input.focus();
          const options={key:'Enter',code:'Enter',keyCode:13,which:13,bubbles:true,cancelable:true,composed:true};
          input.dispatchEvent(new win.KeyboardEvent('keydown',options));
          input.dispatchEvent(new win.KeyboardEvent('keyup',options));
        }
        const accepted=await waitFor(()=>submitted()||!input.isConnected||!normalized(textOf(input)),j,20000);
        if(j.canceled)return;
        if(accepted){confirmed=submitted();await notify(j,'progress',{phase:'watching',text:confirmed?'Submission confirmed. Watching for reply.':'Editor changed or cleared. Watching the conversation; no duplicate submission.'});}
        else{throw Error(method+' did not confirm submission. The prompt is still in the editor. Click Send yourself, then use “Reconnect / watch reply”.');}
      }

    }
    let previous='',lastChange=Date.now(),changed=false,sawStop=false,reportedReply=false,lastLog=Date.now();
    const monitorStart=Date.now(),end=monitorStart+14*60000;
    const oldTexts=new Set(baseline.values());
    while(Date.now()<end&&!j.canceled){
      await sleep(850);if(j.canceled)return;
      const user=matchingUser(j.prompt),stop=!!stopButton();
      if(stop)sawStop=true;
      let roleCandidates=user?followingReplies(user):j.mode==='recover'?[]:nodes().filter(n=>!baseline.has(n)||baseline.get(n)!==read(n));
      if(!roleCandidates.length){
        const possible=markdownNodes().filter(n=>user?(user.compareDocumentPosition(n)&4):j.mode!=='recover'&&(!baseline.has(n)||baseline.get(n)!==read(n)));
        roleCandidates=possible.filter(n=>!possible.some(p=>p!==n&&p.contains(n)));
      }
      const roleOutput=roleCandidates.map(n=>read(n)).filter(t=>t&&(user||!oldTexts.has(t))).join('\n').trim();
      const marked=markedReply(j.markers);
      // Marked response does not depend on ChatGPT's current DOM selectors or
      // on the user bubble being recognized after a route transition.
      const output=marked||roleOutput;
      if(!confirmed&&(user||output||stop)){confirmed=true;await notify(j,'progress',{phase:'watching',text:'Conversation activity detected.'});}
      if(output!==previous){previous=output;lastChange=Date.now();changed=true;}
      if(output&&!reportedReply){reportedReply=true;await notify(j,'progress',{phase:'watching',text:'Assistant response detected ('+output.length+' characters). Waiting for completion…'});}
      const oldMarker=site==='plan'?'<<<END_PLAN>>>':'<<<END_PROJECT>>>';
      const legacyFinished=output.trimEnd().replace(/\n`{3,}\s*$/,'').trimEnd().endsWith(oldMarker);
      const stable=Date.now()-lastChange;
      // A unique terminal marker is stronger evidence than a possibly stale
      // stop button. Fallback requires assistant-specific content and stability.
      const completePlan=site==='plan'&&!stop&&roleOutput.length>30&&((sawStop&&stable>9000)||(turnFinished(roleCandidates.at(-1))&&stable>5000)||(stable>25000&&confirmed&&(!!user||nodes().some(n=>roleCandidates.includes(n)))));
      if(changed&&output&&((marked&&stable>1800)||(legacyFinished&&!stop&&stable>4500)||completePlan)){
        await notify(j,'progress',{phase:'watching',text:'Reply captured ('+output.length+' characters) using '+(marked?'unique completion markers':legacyFinished?'legacy completion marker':'stable assistant response')+'.'});
        await notify(j,'result',{text:output});return;
      }
      if(Date.now()-lastLog>15000){lastLog=Date.now();await notify(j,'progress',{phase:'watching',text:'Watching '+model+': '+(output?output.length+' reply characters observed':stop?'generation in progress':'no recognized reply yet')+'.'});}
      if(!output&&!stop&&Date.now()-monitorStart>95000)throw Error('No reply detected after 95 seconds (user bubbles: '+userNodes().length+', assistant bubbles: '+nodes().length+', markdown blocks: '+markdownNodes().length+'). If the AI answered, use Capture latest reply or copy its text manually. No prompt was re-sent.');
    }
    if(!j.canceled)throw Error('Completion not detected. Inspect the AI response and use Capture latest reply or paste it manually.');
  }catch(e){if(!j.canceled)await notify(j,'issue',{error:e.message});}finally{if(job===j)job=null;}
}
chrome.runtime.onMessage.addListener((msg,_sender,respond)=>{
  if(msg.kind==='probe'){respond({ok:true,editor:describe(composer()),active:!!job&&!job.canceled,diagnostic:diagnostic()});return;}
  if(msg.kind==='capture'){
    if(msg.selection){const text=roots().map(r=>r.getSelection?.()?.toString()||'').find(t=>t.trim());respond(text?{ok:true,text}:{ok:false,error:'Select the assistant reply text on the AI page first.'});return;}
    const marked=markedReply(msg.markers||job?.markers);if(marked){respond({ok:true,text:marked});return;}
    if(stopButton()){respond({ok:false,error:'The AI is still generating. Wait for it to finish.'});return;}
    const user=msg.prompt?matchingUser(msg.prompt):null;
    let replies=user?followingReplies(user):nodes();
    if(!replies.length){const candidates=markdownNodes().filter(n=>!user||(user.compareDocumentPosition(n)&4));replies=candidates.filter(n=>!candidates.some(p=>p!==n&&p.contains(n)));}
    let text=replies.length?read(replies.at(-1)):'';
    if(site==='build'&&text.includes('<<<END_PROJECT>>>')&&!text.includes('<<<FILE:')){for(let i=replies.length-2;i>=0;i--){const part=read(replies[i]);if(part.includes('<<<END_PROJECT>>>'))break;text=part+'\n'+text;if(part.includes('<<<FILE:'))break;}}
    respond(text?{ok:true,text}:{ok:false,error:'No assistant reply was detected. Select the reply text and use Capture selection, or copy and paste it manually.'});return;
  }
  if(msg.kind==='cancel'){if(job?.id===msg.requestId)job.canceled=true;respond({ok:true});return;}
  if(msg.kind==='run'){
    if(msg.stage!==site){respond({ok:false,error:'Wrong AI website.'});return;}
    if(job&&!job.canceled){respond({ok:false,error:'A flow is already running in this tab.'});return;}
    const j={id:msg.requestId,prompt:msg.prompt,markers:msg.markers,mode:msg.mode||'auto',canceled:false};job=j;respond({ok:true});void run(j);
  }
});
})();
