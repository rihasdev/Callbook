const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const html=fs.readFileSync('index.html','utf8')
const [main,start]=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1])
new vm.Script(start)
const nodes={}
function node(){return {setAttribute(){},value:'',children:[],options:[],innerHTML:'',querySelector:()=>node(),querySelectorAll:()=>[],append(el){this.children.push(el)},replaceChildren(){this.children=[]},showModal(){},close(){},click(){}}}
const el=id=>nodes[id]??=node()
const fields=el('record').elements=[...html.split('id=record>')[1].split('</form>')[0].matchAll(/ name=(\w+)/g)].map(m=>({...node(),name:m[1]}))
for(const f of fields)fields[f.name]=f
const storage=new Map()
const context={assert,console,crypto,TextEncoder,Blob,URL:{createObjectURL(blob){context.file=blob;return 'blob:'}},setTimeout(){},confirm:()=>true,window:{addEventListener(){}},document:{getElementById:el,createElement:node,querySelector:()=>node(),querySelectorAll:()=>[]},localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)},FormData:class{constructor(){return Object.entries(context.data)}}}
vm.createContext(context)
vm.runInContext(main,context)
vm.runInContext(fs.readFileSync('tracker.js','utf8'),context)
const run=s=>vm.runInContext(s,context)
async function submit(kind,data){
 context.data=data
 el('detailsForm').elements=Object.fromEntries(['contact','company','phone','job','agency','stage','called','ref','due','action','finished'].map(k=>[k,{value:data[k]||''}]))
 run("openDetail('"+kind+"');$('detailsForm').onsubmit({preventDefault(){}})")
 await new Promise(resolve=>setImmediate(resolve))
}
;(async()=>{
 await run('(async()=>{rows=await read(null);render()})()')
 await submit('Application',{called:'2026-12-26',company:'Fiction',job:'Power BI',stage:'Applied',action:'Check feedback',due:'2027-01-05',Expected:'13',resume:'Data Analyst',jd:'example'})
 run("assert.equal(rows.length,1);assert.equal(calls.length,0);assert.equal(meta(rows[0]).Expected,'13');assert.equal(meta(rows[0]).resume,'Data Analyst')")
 await submit('Quick call',{contact:'Example',phone:'9876543210',agency:'ABC',company:'Fiction',job:'Power BI',memo:'Test'})
 await submit('Recruiter profile',{contact:'Example',phone:'+919876543210',email:'a@example.org'})
 await run('(async()=>{rows=await read(null);render()})()')
 run(`
 assert.equal(rows.length,3);assert.equal(calls.length,1);assert.equal(profiles.size,1)
 assert.equal(groups.get(groupKey(calls[0])).length,2)
 assert.ok(duplicate({company:{value:' fiction '},job:{value:'POWER-BI'}}))
 assert.equal(duplicate({company:{value:'Other'},job:{value:'POWER-BI'}}),'')
 assert.equal(suggestion('Applied','2099-01-02').due,'2099-01-09')
 assert.equal(suggestion('Rejected',date()),null)
 assert.equal(link('javascript:alert(1)','bad'),'')
 const app=rows.find(x=>x.source===APP)
 app.notes=JSON.stringify({...meta(app),rounds:[{uid:'abcd',time:'2030-03-01T06:00:00Z',title:'Test',url:'https://example.org'}]})
 for(let i=0;i<5;i++)switchTo(i)
 assert.equal(events().length,2)
 downloadEvents(events())
 app.completed=true;assert.equal(events().length,1)
 `)
 const text=await context.file.text()
 assert.match(text,/TRIGGER:-PT15M/);assert.match(text,/TRIGGER:PT0M/);assert.match(text,/DTSTART:20300301T060000Z/)
 console.log('Tracker checks passed')
})().catch(e=>{console.error(e);process.exitCode=1})
