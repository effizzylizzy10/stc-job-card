const $=s=>document.querySelector(s),f=$('#f'),cv=$('#sig'),cx=cv.getContext('2d'),KEY='stc-jobs';
let photos=[],set={},timer,jobs=[],cur,signed=false,down=false,dirty=false;
try{jobs=JSON.parse(localStorage.getItem(KEY))||[]}catch(e){}
try{set=JSON.parse(localStorage.getItem('stc-set'))||{}}catch(e){}
function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(timer);timer=setTimeout(()=>t.classList.remove('on'),2500)}
const money=n=>(set.cur||'')+n.toFixed(2);
function sums(){const sub=parts().reduce((s,p)=>s+(+p.q||0)*(+p.p||0),+f.labour.value||0),tax=sub*(+f.tax.value||0)/100,t=sub+tax;return{sub,tax,t,bal:t-(+f.deposit.value||0)}}
function showPhotos(){const b=$('#photos');b.textContent='';photos.forEach((s,i)=>{const d=document.createElement('div'),im=new Image(),x=document.createElement('button');im.src=s;im.alt='Job photo '+(i+1);x.type='button';x.className='noprint';x.textContent='Remove';x.onclick=()=>{photos.splice(i,1);dirty=true;showPhotos()};d.append(im,x);b.append(d)})}
function brand(){$('#biz').textContent=set.name||'Smart Tech Job Card';$('#bizinfo').textContent=set.info||'';for(const k of['name','info','cur','tax'])$('#s'+k).value=set[k]||''}
const store=()=>{try{localStorage.setItem(KEY,JSON.stringify(jobs));return true}catch(e){return false}};
function part(p={}){const r=document.createElement('div');r.className='row part';
r.innerHTML='<input placeholder="Item" aria-label="Item"><input class="q" type="number" min="0" placeholder="Qty" aria-label="Quantity"><input type="number" min="0" step="0.01" placeholder="Price" aria-label="Unit price"><button type="button" class="noprint" aria-label="Remove part">×</button>';
const i=r.querySelectorAll('input');i[0].value=p.n||'';i[1].value=p.q||'';i[2].value=p.p||'';
r.querySelector('button').onclick=()=>{r.classList.add('out');r.classList.remove('part');dirty=true;total();setTimeout(()=>r.remove(),200)};$('#parts').append(r)}
const parts=()=>[...document.querySelectorAll('.part')].map(r=>{const i=r.querySelectorAll('input');return{n:i[0].value,q:i[1].value,p:i[2].value}});
function total(){const s=sums();$('#total').textContent=`Subtotal: ${money(s.sub)}\nTax: ${money(s.tax)}\nTotal: ${money(s.t)}\nBalance due: ${money(s.bal)}`}
const next=()=>'JC-'+String(jobs.reduce((m,j)=>Math.max(m,+j.no.slice(3)||0),0)+1).padStart(4,'0');
function load(j){cur=j?j.no:null;f.reset();$('#parts').textContent='';cx.clearRect(0,0,600,140);signed=false;photos=j?[...(j.photos||[])]:[];showPhotos();
$('#no').textContent=j?j.no:next();
if(j){for(const[k,v]of Object.entries(j.data))if(f.elements[k])f.elements[k].value=v;j.parts.forEach(part);
if(j.sig){const im=new Image();im.onload=()=>cx.drawImage(im,0,0);im.src=j.sig;signed=true}}
else{const d=new Date();f.date.value=new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,10);f.tax.value=set.tax||'';part()}
total();dirty=false}
function list(){const q=$('#find').value.toLowerCase(),st=$('#filter').value,l=$('#list');l.textContent='';
$('#stats').textContent=['Open','In progress','Completed'].map(x=>x+': '+jobs.filter(j=>j.data.status===x).length).join(', ');
jobs.filter(j=>(!st||j.data.status===st)&&(j.no+' '+j.data.client+' '+j.data.phone).toLowerCase().includes(q)).reverse().forEach((j,n)=>{const d=document.createElement('div'),b=document.createElement('button'),x=document.createElement('button');
d.style.animationDelay=Math.min(n,10)*40+'ms';
b.textContent=`${j.no}, ${j.data.client} (${j.data.status}, ${j.data.date})${j.data.priority==='Urgent'?' Urgent':''}`;
b.onclick=()=>{if(!dirty||confirm('Discard unsaved changes?')){load(j);scrollTo({top:0,behavior:'smooth'})}};
x.textContent='Delete';x.onclick=()=>{if(!confirm('Delete '+j.no+' permanently?'))return;const old=jobs;jobs=jobs.filter(y=>y!==j);if(!store()){jobs=old;return toast('Could not delete.')}if(cur===j.no)load();list();toast(j.no+' deleted.')};
d.append(b,x);l.append(d)});
if(!l.children.length)l.textContent='No job cards found.'}
f.onsubmit=e=>{e.preventDefault();const j={no:cur||next(),data:Object.fromEntries(new FormData(f)),parts:parts().filter(p=>p.n||p.q||p.p),sig:signed?cv.toDataURL():'',photos:[...photos]};
const i=jobs.findIndex(x=>x.no===j.no),old=[...jobs];i<0?jobs.push(j):jobs[i]=j;
if(store()){cur=j.no;dirty=false;$('#no').textContent=j.no;const m=$('#stamp');m.classList.remove('on');void m.offsetWidth;m.classList.add('on');toast('Job card saved.');list()}
else{jobs=old;toast('Could not save. Storage is full or blocked. Try fewer photos.')}};
f.oninput=()=>{dirty=true;total()};
const pos=e=>{const r=cv.getBoundingClientRect();return[(e.clientX-r.left)*600/r.width,(e.clientY-r.top)*140/r.height]};
cv.onpointerdown=e=>{down=true;cv.setPointerCapture(e.pointerId);cx.lineWidth=2;cx.strokeStyle='#173a8a';cx.beginPath();cx.moveTo(...pos(e))};
cv.onpointermove=e=>{if(down){cx.lineTo(...pos(e));cx.stroke();signed=dirty=true}};
cv.onpointerup=cv.onpointercancel=()=>down=false;
$('#clear').onclick=()=>{cx.clearRect(0,0,600,140);signed=false;dirty=true};
$('#add').onclick=()=>part();
$('#new').onclick=()=>{if(!dirty||confirm('Discard unsaved changes?'))load()};
$('#print').onclick=()=>print();
$('#find').oninput=list;
$('#exp').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(jobs)],{type:'application/json'}));a.download='job-cards-backup.json';a.click()};
$('#imp').onclick=()=>$('#file').click();
$('#file').onchange=async e=>{try{const d=JSON.parse(await e.target.files[0].text());
if(!d.every(j=>typeof j.no==='string'&&j.data&&Array.isArray(j.parts)))throw 0;
const have=new Set(jobs.map(j=>j.no)),add=d.filter(j=>!have.has(j.no));jobs.push(...add);
if(!store())throw 0;list();if(!dirty&&!cur)load();alert(add.length+' job cards imported.')}catch(x){alert('That file could not be imported.')}e.target.value=''};
if('serviceWorker'in navigator)navigator.serviceWorker.register('/sw.js');
$('#filter').onchange=list;
$('#photo').onchange=async e=>{for(const file of[...e.target.files].slice(0,4-photos.length)){try{const b=await createImageBitmap(file),r=Math.min(1,800/Math.max(b.width,b.height)),c=document.createElement('canvas');c.width=b.width*r;c.height=b.height*r;c.getContext('2d').drawImage(b,0,0,c.width,c.height);photos.push(c.toDataURL('image/jpeg',.6));dirty=true}catch(x){toast('That photo could not be added.')}}e.target.value='';showPhotos()};
$('#dup').onclick=()=>{cur=null;$('#no').textContent=next();cx.clearRect(0,0,600,140);signed=false;photos=[];showPhotos();f.status.value='Open';f.deposit.value='';dirty=true;toast('Copy made. Save to keep it.')};
$('#share').onclick=()=>{const s=sums(),t=`${set.name||'Smart Tech'} ${$('#no').textContent}\nClient: ${f.client.value}\nJob: ${f.job.value}\nStatus: ${f.status.value}\nTotal: ${money(s.t)}\nBalance due: ${money(s.bal)}`;let p=f.phone.value.trim();p=p.startsWith('+')?p.replace(/\D/g,''):'';open(`https://wa.me/${p}?text=${encodeURIComponent(t)}`,'_blank','noopener')};
$('#ssave').onclick=()=>{for(const k of['name','info','cur','tax'])set[k]=$('#s'+k).value.trim();try{localStorage.setItem('stc-set',JSON.stringify(set));toast('Settings saved.')}catch(e){toast('Could not save settings.')}brand();total()};
onbeforeunload=e=>{if(dirty)e.preventDefault()};
brand();load();list();
