// Keep the v1 wire format and owner policies. Reserve two source values for non-call records.
const APP='Application', PERSON='Recruiter profile'
const isCall=r=>![APP,PERSON].includes(r.source)
const meta=r=>isCall(r)?{}:JSON.parse(r.notes)
const norm=s=>s.trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim()
const quote=s=>esc(s).replaceAll('"','&quot;')
const link=(url,title)=>/^https?:\/\//i.test(url||'')?'<a target="_blank" rel="noopener noreferrer" href="'+quote(url)+'">'+title+' ↗</a>':''
const tabs=['Calls','Applications','Recruiters','Companies','Calendar']
let area=0, calls=[], profiles=new Map()
function switchTo(i){
 area=i
 $('find').value=''
 render()
}
function workspace(){
 $('tabs').innerHTML=tabs.map((s,i)=>'<button aria-pressed="'+(area===i)+'">'+s+'</button>').join('')
 Array.from($('tabs').children).forEach((b,i)=>b.onclick=()=>switchTo(i))
 $('desk').hidden=!area
 $('calls').hidden=!!area
 $('add').hidden=!!area
 document.querySelector('h1').textContent=area?tabs[area]:'Recruiter calls'
 $('newItem').textContent=area===2?'＋ Recruiter':area===4?'＋ Schedule interview':'＋ Application'
 $('newItem').onclick=()=>openDetail(area===2?PERSON:APP,null,{},area===4)
 $('newItem').disabled=$('quick').disabled=blocked
 $('reload').onclick=()=>$('refresh').click()
 profiles=new Map(rows.filter(r=>r.source===PERSON).map(r=>[groupKey(r),r]))
 $('people').innerHTML=[...groups.values()].map(g=>profiles.get(groupKey(g[0]))||g.find(x=>x.contact)).filter(Boolean).map(r=>'<option value="'+quote(r.contact)+'">'+esc(r.phone+' '+r.agency)+'</option>').join('')
 $('firms').innerHTML=[...new Set(rows.map(r=>r.company).filter(Boolean))].map(c=>'<option value="'+quote(c)+'"></option>').join('')
 showResults()
}
const when=t=>new Date(t).toLocaleString('en-GB',{dateStyle:'medium',timeStyle:'short'})
function showResults(){
 const box=$('results')
 box.replaceChildren()
 if(!area||blocked)return
 const query=$('find').value.toLowerCase().trim()
 const match=r=>Object.values(r).join(' ').toLowerCase().includes(query)
 const add=(root,html,tag='div')=>{
  const el=document.createElement(tag);el.innerHTML=html;root.append(el);return el
 }
 const button=(root,title,fn)=>{const b=add(root,title,'button');b.onclick=fn}
 const card=(title,subtitle)=>{
  const el=add(box,'<h3>'+esc(title)+'</h3><p>'+esc(subtitle)+'</p>')
  el.className='tile';return el
 }
 const controls=el=>{const bar=add(el,'');bar.className='actions';return bar}
 const sorted=rows.slice().sort((a,b)=>(b.called+b.at_time).localeCompare(a.called+a.at_time))
 function timeline(el,list){
  const d=add(el,'<summary>'+list.length+' records · View history</summary>','details')
  for(const r of list){
   const line=add(d,'<b>'+esc([fmt(r.called),r.at_time,r.contact,r.company,r.job].filter(Boolean).join(' · '))+'</b><p>'+esc((isCall(r)?'Call':'Application')+' · '+r.stage+(r.due?' · '+followStatus(r)+' '+fmt(r.due):''))+'</p><div class=notes>'+esc(isCall(r)?r.notes:meta(r).memo)+'</div>')
   line.className='entry'
   button(line,'Edit',()=>isCall(r)?edit(r):openDetail(APP,r))
  }
 }
 if(area===1)for(const r of sorted.filter(r=>r.source===APP&&match(r))){
  const m=meta(r)
  const el=card(r.job+' · '+r.company,[fmt(r.called),r.contact,r.agency,m.ref].filter(Boolean).join(' · '))
  add(el,'<span>'+esc(r.stage)+'</span> '+esc(m.resume)+(r.due?' · '+esc(r.action)+' · '+fmt(r.due)+' ('+followStatus(r)+')':''))
  const pay=['Expected','Budget','Offered'].map(k=>m[k]?k+' ₹'+m[k]+' LPA':'').filter(Boolean)
  if(pay.length)add(el,esc(pay.join(' · ')))
  for(const t of m.rounds)add(el,esc(t.title)+' · '+when(t.time)+' '+link(t.url,'Join'))
  if(m.jd||m.memo)add(el,'<summary>Job description & notes</summary><div class=notes>'+esc([m.jd,m.memo].filter(Boolean).join('\n\n'))+'</div>','details')
  const bar=controls(el)
  bar.innerHTML=link(m.url,'Job listing')
  button(bar,'Edit application',()=>openDetail(APP,r))
  button(bar,'＋ Interview',()=>openDetail(APP,r,{},true))
  button(bar,'Log call',()=>prefill(r))
 }
 if(area===2||area===3){
  const directory=new Map()
  for(const r of sorted){
   if(area===2?!(r.contact||r.phone):!r.company)continue
   const k=area===2?groupKey(r):norm(r.company)
   if(!directory.has(k))directory.set(k,[])
   directory.get(k).push(r)
  }
  for(const [key,list] of directory){
   if(!list.some(match))continue
   const p=area===2&&profiles.get(key),r=p||list.find(x=>x.contact)||list[0]
   const unique=k=>[...new Set(list.map(x=>x[k]).filter(Boolean))].join(', ')
   const el=area===2?card(r.contact||r.phone,[r.phone,r.agency,r.location,p&&meta(p).email,unique('company')].filter(Boolean).join(' · ')):card(r.company,[unique('job'),unique('contact'),unique('agency')].filter(Boolean).join(' · '))
   if(p)add(el,esc(meta(p).memo))
   const bar=controls(el)
   if(area===2){
    if(phoneNumber(r.phone))bar.innerHTML='<a href="tel:+'+phoneNumber(r.phone)+'">Call</a>'
    button(bar,p?'Edit profile':'Save profile',()=>openDetail(PERSON,p,r))
   }
   button(bar,'＋ Application',()=>openDetail(APP,null,area===2?r:{company:r.company}))
   button(bar,'Log call',()=>prefill(area===2?r:{company:r.company}))
   timeline(el,list.filter(x=>x.source!==PERSON))
  }
 }
 if(area===4){
  const all=events().filter(e=>match(e.r)).sort((a,b)=>a.start-b.start)
  const intro=card('Calendar reminders','Import the .ics file into a calendar with alerts enabled. Interviews alert 15 minutes before, follow-ups at 9 am local time. Replace imported events after edits. Times shown in '+Intl.DateTimeFormat().resolvedOptions().timeZone+'.')
  const upcoming=all.filter(e=>e.start>Date.now())
  if(upcoming.length)button(intro,'Download upcoming ('+upcoming.length+')',()=>downloadEvents(upcoming))
  if(!all.length)add(intro,'No scheduled interviews or pending follow-ups.')
  for(const e of [...upcoming,...all.filter(e=>e.start<=Date.now()).reverse()]){
   const el=card(when(e.start)+' · '+e.title,[e.r.company,e.r.job,e.r.contact].filter(Boolean).join(' · '))
   const bar=controls(el)
   bar.innerHTML=link(e.url,'Join meeting')
   button(bar,'Edit',()=>isCall(e.r)?edit(e.r):openDetail(APP,e.r))
   if(e.start>Date.now())button(bar,'Add to calendar',()=>downloadEvents([e]))
  }
 }
 if(!box.children.length)card(query?'No matches':['','Track your first application','Add a recruiter','Add an application to see its company here'][area],query?'Try another name or role.':'')
}
$('find').oninput=showResults
function prefill(r){
 edit()
 for(const k of ['contact','phone','agency','location','company','job'])fields[k].value=r[k]||''
 previous()
}
function suggestion(stage,day){
 const days={'New call':1,'Missed call':0,Applied:5,'CV shared':3,Shortlisted:2,'Interview scheduled':1,'Awaiting feedback':3,Offer:1}[stage]
 if(days===undefined)return null
 const d=new Date((day>date()?day:date())+'T12:00')
 for(let i=0;i<days;){d.setDate(d.getDate()+1);if(d.getDay()%6)i++}
 return {due:date(d),action:['Missed call','Offer','New call','Interview scheduled'].includes(stage)?'Call back':'Check feedback'}
}
function suggest(f,b){
 const s=suggestion(f.stage.value,f.called.value)
 b.hidden=!s
 if(!s)return
 b.textContent='Suggest · '+s.action+' on '+fmt(s.due)
 b.onclick=()=>{f.action.value=s.action;f.due.value=s.due;if(f===fields)sync();else f.action.onchange()}
}
function duplicate(f,id){
 const matches=rows.filter(x=>x.id!==id&&x.source!==PERSON&&norm(x.company)&&norm(x.company)===norm(f.company.value)&&
 ((f.ref?.value&&meta(x).ref)?norm(meta(x).ref)===norm(f.ref.value):norm(x.job)&&norm(x.job)===norm(f.job.value)))
 return matches.length?'Possible duplicate vacancy · '+matches.slice(0,3).map(x=>[x.job,x.agency||x.contact||x.source,fmt(x.called)].join(' · ')).join(' / '):''
}
function fillPerson(f){
 const list=[...groups.values()].filter(g=>g.some(r=>r.contact&&norm(r.contact)===norm(f.contact.value)))
 if(list.length!==1)return
 const r=profiles.get(groupKey(list[0][0]))||list[0][0]
 for(const k of ['phone','agency','location'])if(f[k]&&!f[k].value)f[k].value=r[k]
}
fields.contact.onchange=()=>{fillPerson(fields);previous()}
fields.stage.onchange=()=>suggest(fields,$('tip'))
fields.called.onchange=()=>{sync();fields.stage.onchange()}
fields.company.oninput=fields.job.oninput=()=>{$('vacancy').textContent=duplicate(fields,editing?.id)}
$('quick').onclick=()=>openDetail('Quick call')
function openDetail(kind,old,seed={},schedule=false){
 if(busy||blocked)return
 const app=kind===APP, person=kind===PERSON, quick=!app&&!person
 const m=old?meta(old):{}, values={...old,...m}
 if(!old)for(const k of ['contact','phone','agency','location','company','job'])values[k]=seed[k]||''
 const form=$('detailsForm'),f=form.elements
 $('caption').textContent=(old?'Edit ':'')+kind
 $('detail').querySelector('.error').textContent=''
 $('erase').hidden=!old
 $('erase').onclick=()=>{if(confirm('Delete this record? Other records remain.'))run(()=>change('DELETE',undefined,old.id))}
 function input(k,label,type='text',attrs=''){
  const val=values[k]??(k==='called'?date():'')
  return '<label>'+label+(type==='area'?'<textarea rows=4 name="'+k+'">'+esc(val)+'</textarea>':'<input name="'+k+'" type="'+type+'" value="'+quote(val)+'" '+attrs+'>')+'</label>'
 }
 function select(k,label,options){
  return '<label>'+label+'<select name="'+k+'">'+options.map(o=>'<option '+(o===values[k]?'selected':'')+'>'+esc(o)+'</option>').join('')+'</select></label>'
 }
 const company=input('company','Hiring company','text','list=firms '+(app?'required':''))+input('job','Job role','text',app?'required':'')
 const who=input('contact','Recruiter','text',person?'required':'list=people')+input('phone','Phone','tel')
 $('inputs').innerHTML=(app?company:'')+who+(quick?company:'')+input('agency','Agency')+
 (person?input('email','Email','email')+input('location','Location'):'')+
 (app?input('called','Application date','date','required')+input('ref','Vacancy ID')+
 select('stage','Stage',['Applied',...Array.from(fields.stage.options,o=>o.value).slice(2)])+
 select('resume','Resume submitted',['None yet','Power BI Developer','Data Analyst','Other'])+
 ['Expected','Budget','Offered'].map(k=>input(k,k+' (₹ LPA)','number','min=0 step=0.01')).join('')+
 input('url','Job URL','url')+input('jd','Job description','area')+
 select('action','Follow-up',Array.from(fields.action.options,o=>o.value))+input('due','Due date','date')+
 '<button type=button id=appTip></button><label><input type=checkbox name=finished '+(old?.completed?'checked':'')+'> Follow-up complete</label>':'')+input('memo','Notes','area')
 $('rounds').replaceChildren()
 $('roundAdd').hidden=!app
 function round(t={}){
  const el=document.createElement('fieldset')
  el.innerHTML='<legend>Interview · local time</legend><label>Round<input required value="'+quote(t.title||'Interview')+'"></label><label>Date and time<input required type=datetime-local></label><label>Meeting link<input type=url value="'+quote(t.url||'')+'"></label><button type=button>Remove round</button>'
  if(t.time){const d=new Date(t.time);el.querySelector('[type=datetime-local]').value=date(d)+'T'+d.toTimeString().slice(0,5)}
  el.dataset.uid=t.uid||crypto.randomUUID()
  el.querySelector('button').onclick=()=>el.remove()
  $('rounds').append(el)
  return el
 }
 ;(m.rounds||[]).forEach(round)
 $('roundAdd').onclick=()=>{f.stage.value='Interview scheduled';refreshTip();round().querySelector('input').focus()}
 const refreshTip=()=>{
  if(!app)return
  suggest(f,$('appTip'))
  f.due.min=f.called.value
  f.due.required=f.action.value!=='None'
  f.due.disabled=!f.due.required
  f.finished.disabled=!f.due.required
 }
 if(app)f.action.onchange=refreshTip
 if(app)f.stage.onchange=f.called.onchange=refreshTip
 if(!person)f.contact.onchange=()=>{fillPerson(f);warn()}
 const warn=()=>{
  const n=phoneNumber(f.phone.value)
  const existing=n&&groups.get('tel:'+n)?.find(r=>r.id!==old?.id)
  $('notice').textContent=[existing?'Known number · '+(existing.contact||existing.company||existing.phone):'',person?'':duplicate(f,old?.id)].filter(Boolean).join(' · ')
 }
 form.oninput=warn
 warn();refreshTip()
 $('detail').showModal()
 $('detail').scrollTop=0
 if(schedule)$('roundAdd').click()
 form.onsubmit=e=>{
  e.preventDefault()
  run(async()=>{
   const data=Object.fromEntries([...new FormData(form)].map(([k,v])=>[k,v.trim()]))
   const r=Object.fromEntries(names.map(k=>[k,data[k]||'']))
   Object.assign(r,{id:old?.id||crypto.randomUUID(),called:data.called||old?.called||date(),at_time:quick?new Date().toTimeString().slice(0,5):'',source:quick?(r.agency?'Third-party agency':'Unknown'):kind,stage:data.stage||'New call',action:data.action||'None',due:data.action&&data.action!=='None'?data.due:null,completed:!!(data.finished&&data.action!=='None')})
   if(old&&r.due!==old.due)r.completed=false
   if(app&&(!r.company||!r.job))throw Error('Enter company and role.')
   if(person){
    if(!r.contact)throw Error('Enter a name.')
    if(old&&groupKey(old)!==groupKey(r)&&!confirm('Changing the matching details may separate past calls from this profile. Continue?'))return
    if(profiles.has(groupKey(r))&&profiles.get(groupKey(r)).id!==r.id)throw Error('Profile already exists. Edit it from Recruiters.')
   }
   const rounds=Array.from($('rounds').children,el=>{
    const [title,time,url]=el.querySelectorAll('input')
    return {title:title.value.trim(),time:new Date(time.value).toISOString(),url:url.value,uid:el.dataset.uid}
   })
   if([data.url,...rounds.map(t=>t.url)].some(u=>u&&!/^https?:\/\//i.test(u)))throw Error('Use http or https links.')
   const payload={rounds}
   for(const k of ['email','memo','ref','url','jd','resume','Expected','Budget','Offered'])payload[k]=data[k]||''
   r.notes=quick?data.memo:JSON.stringify(payload)
   validate(r)
   if(!person&&!old&&duplicate(f)&&!confirm(duplicate(f)+' — save separately?'))return
   await change(old?'PATCH':'POST',r,old?.id)
   $('find').value=''
   switchTo(quick?0:person?2:area===4?4:1)
  })
 }
}
function events(){
 const out=[]
 for(const r of rows){
  if(r.due&&!r.completed)out.push({r,title:r.action,start:+new Date(r.due+'T09:00'),uid:r.id})
  if(r.source===APP)for(const t of meta(r).rounds)out.push({...t,r,start:Date.parse(t.time),meeting:true})
 }
 return out
}
function downloadEvents(list){
 const stamp=t=>new Date(t).toISOString().replace(/[-:]/g,'').slice(0,15)+'Z'
 const clean=s=>s.replace(/\\/g,'\\\\').replace(/[\r\n]+/g,' ').replace(/[,;]/g,'\\$&')
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Callbook//Planner//EN']
 for(const e of list){
  lines.push('BEGIN:VEVENT','UID:'+clean(e.uid)+'@callbook','DTSTAMP:'+stamp(Date.now()),'DTSTART:'+stamp(e.start),'DTEND:'+stamp(e.start+(e.meeting?60:15)*60000),'SUMMARY:'+clean([e.title,e.r.company,e.r.job].filter(Boolean).join(' - ')),'DESCRIPTION:'+clean(e.url||'Open Callbook for details'),'BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:Callbook reminder','TRIGGER:'+(e.meeting?'-PT15M':'PT0M'),'END:VALARM','END:VEVENT')
 }
 lines.push('END:VCALENDAR','')
 const fold=s=>{let line='',n=0;for(const c of s){const size=new TextEncoder().encode(c).length;if(n+size>75){line+='\r\n ';n=1}line+=c;n+=size}return line}
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([lines.map(fold).join('\r\n')],{type:'text/calendar'}))
 a.download='Callbook.ics';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
