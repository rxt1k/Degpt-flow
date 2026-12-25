/* Shared pure functions. Generated source is treated as data, never executed. */
(function(root){
'use strict';
const END='<<<END_PROJECT>>>', PLAN='<<<END_PLAN>>>';
const slug=s=>String(s||'project').normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,64)||'project';
function safePath(p){
  if(typeof p!=='string') throw Error('Invalid filename');
  p=p.trim().replace(/\\/g,'/');
  if(p.length>240||p.startsWith('/')||/[:\x00-\x1f<>|" ?*]/.test(p)||p.split('/').some(x=>!x||x==='.'||x==='..'||/[. ]$/.test(x)||/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(x))) throw Error('Unsafe path: '+p);
  return p;
}
function validateFiles(files){
  if(!Array.isArray(files)||!files.length||files.length>500) throw Error('Expected 1–500 files.');
  const seen=new Set(); let size=0;
  const output=files.map(f=>{ const path=safePath(f.path); const key=path.toLowerCase(); if(seen.has(key)) throw Error('Duplicate file: '+path); seen.add(key);
  if(typeof f.content!=='string') throw Error('Missing text for '+path);
  size+=new TextEncoder().encode(f.content).length; return {path,content:f.content}; });
  if(size>20*1024*1024) throw Error('Project exceeds 20 MB.');
  for(const key of seen){const parts=key.split('/');parts.pop();let prefix='';for(const part of parts){prefix+=(prefix?'/':'')+part;if(seen.has(prefix))throw Error('File/folder conflict: '+prefix);}}
  return output;
}
function parseProject(raw){
  raw=String(raw).replace(/\r\n/g,'\n').trim();
  const files=[]; const re=/^<<<FILE:\s*([^\n>]+)>>>[ \t]*\n([\s\S]*?)^<<<END_FILE>>>[ \t]*$/gm; let m; let lastEnd=0;
  while((m=re.exec(raw))){let c=m[2]; if(c.endsWith('\n'))c=c.slice(0,-1); files.push({path:m[1].trim(),content:c});lastEnd=re.lastIndex;}
  if(files.length){
    if((raw.match(/^<<<FILE:/gm)||[]).length!==files.length||!/^<<<END_PROJECT>>>[ \t]*$/m.test(raw.slice(lastEnd)))throw Error('Incomplete project response. Ask DeepSeek to return the full package or use manual recovery.');
    return validateFiles(files);
  }
  // Manual JSON import alternative.
  let clean=raw.trim().replace(/^\`\`\`(?:json)?\s*/i,'').replace(/\s*\`\`\`$/,'');
  try { const data=JSON.parse(clean); return validateFiles(Array.isArray(data)?data:data.files); } catch(e){throw Error('No complete file package found. '+e.message);}
}
function planPrompt(idea, name, stack, revision){
  return 'You are the software architect for Degpt Flow. Produce a detailed implementation brief addressed to a coding AI, not code. Include concrete requirements, architecture, file tree, UI/UX, edge cases, security, testing and acceptance criteria. Keep the scope feasible for one generated text project; no external binary assets unless clearly optional. End on a separate line with '+PLAN+'.\n\nProject: '+name+'\nStack preference: '+stack+'\nIdea / requirements:\n'+idea+(revision?'\nThis is a revision of an existing project; preserve working features.':'');
}
function buildPrompt(plan, currentFiles){
  return 'Implement the following project specification. Return the complete runnable project, not an explanation. Provide all required text files, with no placeholders or omitted code. Include a README with run instructions and honestly state limitations. Wrap the entire response in ONE five-backtick plaintext Markdown fence so literal source survives rendering. Within it output EACH file using exactly these standalone delimiters (no separate Markdown fencing around file bodies):\n<<<FILE: relative/path.ext>>>\nactual source code\n<<<END_FILE>>>\nRepeat for every file. Finish on its own line with '+END+'. Do not emit '+END+' before the last complete file. If output is limited, prioritize a smaller working implementation. Never use absolute paths or binary data.\n\nSPECIFICATION:\n'+plan+(currentFiles?.length?'\n\nCURRENT PROJECT (return entire updated project):\n'+currentFiles.map(f=>'<<<FILE: '+f.path+'>>>\n'+f.content+'\n<<<END_FILE>>>').join('\n'):'');
}
const table=Uint32Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=(n&1)?0xedb88320^(n>>>1):n>>>1;return n>>>0;});
function crc32(bytes){let c=0xffffffff;for(const b of bytes)c=table[(c^b)&255]^(c>>>8);return(c^0xffffffff)>>>0;}
function zipBytes(files, folder){
  files=validateFiles(files); const enc=new TextEncoder(), parts=[], central=[]; let offset=0, centralSize=0;
  const header=(n)=>{const a=new Uint8Array(n);return [a,new DataView(a.buffer)];};
  const date=new Date(), dosDate=((Math.max(1980,date.getFullYear())-1980)<<9)|((date.getMonth()+1)<<5)|date.getDate(), dosTime=(date.getHours()<<11)|(date.getMinutes()<<5)|(date.getSeconds()>>1);
  for(const f of files){
    const name=enc.encode(slug(folder)+'/'+f.path), data=enc.encode(f.content), crc=crc32(data);
    const [a,v]=header(30);v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(6,0x800,true);v.setUint16(10,dosTime,true);v.setUint16(12,dosDate,true);v.setUint32(14,crc,true);v.setUint32(18,data.length,true);v.setUint32(22,data.length,true);v.setUint16(26,name.length,true);
    const [b,w]=header(46);w.setUint32(0,0x02014b50,true);w.setUint16(4,20,true);w.setUint16(6,20,true);w.setUint16(8,0x800,true);w.setUint16(12,dosTime,true);w.setUint16(14,dosDate,true);w.setUint32(16,crc,true);w.setUint32(20,data.length,true);w.setUint32(24,data.length,true);w.setUint16(28,name.length,true);w.setUint32(42,offset,true);
    parts.push(a,name,data);central.push(b,name);offset+=a.length+name.length+data.length;centralSize+=b.length+name.length;
  }
  const [e,v]=header(22);v.setUint32(0,0x06054b50,true);v.setUint16(8,files.length,true);v.setUint16(10,files.length,true);v.setUint32(12,centralSize,true);v.setUint32(16,offset,true);
  return new Blob([...parts,...central,e],{type:'application/zip'});
}
root.FlowCore={slug,safePath,validateFiles,parseProject,planPrompt,buildPrompt,zipBytes,PLAN,END};
})(globalThis);
