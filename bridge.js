/* Runs only on the two supported sites. Never reads credentials or cookies. */
(()=>{
'use strict';
const site=location.hostname==='chatgpt.com'?'plan':'build';
let job=null;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const visible=e=>e&&e.isConnected&&e.getClientRects().length>0&&getComputedStyle(e).visibility!=='hidden';
const first=selectors=>selectors.flatMap(s=>[...document.querySelectorAll(s)]).find(visible);
const composer=()=>first(site==='plan'?['#prompt-textarea','[contenteditable="true"][data-placeholder]','textarea[data-id="root"]']:['#chat-input','textarea[placeholder]','textarea','[contenteditable="true"][role="textbox"]']);
const stopButton=()=>first(['button[data-testid="stop-button"]','button[aria-label*="Stop generating" i]','button[aria-label*="Stop response" i]','[role="button"][aria-label*="Stop" i]','[title="Stop generating"]']);
function sendButton(input){
  const selectors=site==='plan'?['button[data-testid="send-button"]','button[aria-label="Send prompt"]','button[aria-label="Send message"]']:['button[aria-label*="Send" i]','[role="button"][aria-label*="Send" i]','[title="Send"]','[data-testid*="send" i]','button[type="submit"]','[role="button"].ds-icon-button--primary','.ds-icon-button--primary'];
  const found=first(selectors); if(!found)return null;
  // DeepSeek's unlabelled primary control must be adjacent to the composer.
  if(site==='build'&&!/send/i.test((found.getAttribute('aria-label')||'')+' '+(found.getAttribute('title')||''))){let p=input.parentElement;for(let i=0;i<5&&p;i++,p=p.parentElement){if(p.contains(found))return found;}return null;}
  return found;
}
const enabled=e=>visible(e)&&!e.disabled&&e.getAttribute('aria-disabled')!=='true'&&!e.classList.contains('ds-icon-button--disabled');
function nodes(){
  const selectors=site==='plan'?'[data-message-author-role="assistant"]':'[data-message-author-role="assistant"], [data-role="assistant"], .ds-markdown';
  const all=[...document.querySelectorAll(selectors)].filter(visible);
  return all.filter(n=>!all.some(p=>p!==n&&p.contains(n)));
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
function type(input,prompt){
  input.focus();
  if(input instanceof HTMLTextAreaElement||input instanceof HTMLInputElement){
    const setter=Object.getOwnPropertyDescriptor(input instanceof HTMLTextAreaElement?HTMLTextAreaElement.prototype:HTMLInputElement.prototype,'value').set;
    setter.call(input,prompt);input.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertText',data:prompt}));input.dispatchEvent(new Event('change',{bubbles:true}));
  }else{
    document.execCommand('selectAll',false,null);
    if(!document.execCommand('insertText',false,prompt)){input.textContent=prompt;input.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertText',data:prompt}));}
  }
}
async function run(j){
  try{
    const input=await waitFor(composer,j);
    if(j.canceled)return;
    if(!input)throw Error('No composer found. Sign in, close any dialogs, or use manual recovery.');
    if(stopButton())throw Error('The page is already generating. Wait for it or start a new flow.');
    if((input.value??input.innerText??'').trim())throw Error('Composer already contains a draft. Clear it or use manual recovery.');
    const baseline=snapshot();
    type(input,j.prompt);
    const button=await waitFor(()=>{const b=sendButton(input);return enabled(b)?b:null;},j,12000);
    if(j.canceled)return;
    if(!button)throw Error('Send control not recognized. Your prompt may be in the input; send it manually and paste the completed reply into Degpt Flow.');
    button.click();await notify(j,'progress',{text:'Prompt submitted to '+(site==='plan'?'ChatGPT.':'DeepSeek.')});
    let previous='',lastChange=Date.now(),changed=false;
    const end=Date.now()+14*60000;
    while(Date.now()<end&&!j.canceled){
      await sleep(900); if(j.canceled)return;
      const candidates=nodes().map(n=>({n,t:read(n)})).filter(({n,t})=>t&&(!baseline.has(n)||baseline.get(n)!==t));
      // Ignore a re-rendered previous message if its text has not changed.
      const oldTexts=new Set(baseline.values());const output=candidates.filter(x=>!oldTexts.has(x.t)).map(x=>x.t).join('\n');
      if(output!==previous){previous=output;lastChange=Date.now();changed=true;}
      const marker=site==='plan'?'<<<END_PLAN>>>':'<<<END_PROJECT>>>';
      if(changed&&output.trimEnd().endsWith(marker)&&!stopButton()&&Date.now()-lastChange>6500){
        await notify(j,'result',{text:output});return;
      }
    }
    if(!j.canceled)throw Error('Completion marker was not detected. Inspect the AI response and paste it manually; do not rerun if the response is already complete.');
  }catch(e){if(!j.canceled)await notify(j,'issue',{error:e.message});}finally{if(job===j)job=null;}
}
chrome.runtime.onMessage.addListener((msg,_sender,respond)=>{
  if(msg.kind==='probe'){respond({ok:true});return;}
  if(msg.kind==='cancel'){if(job?.id===msg.requestId)job.canceled=true;respond({ok:true});return;}
  if(msg.kind==='run'){
    if(msg.stage!==site){respond({ok:false,error:'Wrong AI website.'});return;}
    if(job&&!job.canceled){respond({ok:false,error:'A flow is already running in this tab.'});return;}
    const j={id:msg.requestId,prompt:msg.prompt,canceled:false};job=j;respond({ok:true});void run(j);
  }
});
})();
