import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {spawn} from 'node:child_process'
import {chromium} from 'playwright'
const origin='http://127.0.0.1:3105'
const server=spawn(process.execPath,['node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p','3105'],{stdio:'inherit'})
async function checkLayout(page,selector){
 const original=page.viewportSize()
 if(original.width!==390)return
 await page.locator(selector).first().waitFor()
 for(const width of [320,390,440,441,650,651,740,741,768,1024,1366]){
   await page.setViewportSize({...original,width})
   const issues=await page.evaluate(()=>{
     const bad=[]
     if(document.documentElement.scrollWidth>innerWidth)bad.push('page overflow')
     for(const el of document.querySelectorAll('.switcher a,.modes,.modes button,.tabs button,.experiment article.row,.experiment article.row label')){
       if(el.scrollWidth>el.clientWidth+1)bad.push(el.textContent+' overflow')
     }
     for(const button of document.querySelectorAll('.modes button')){
       const label=new Range()
       label.selectNodeContents(button.lastChild)
       if(label.getClientRects().length!==1)bad.push(button.textContent+' wrapped')
       const icon=button.querySelector('svg')
       const {width,height}=icon.getBoundingClientRect()
       if(width && (width!==17||height!==17||getComputedStyle(icon).cursor==='crosshair'))bad.push(button.textContent+' icon')
     }
     const plot=document.querySelector('.routePlot')
     if(plot && plot.getBoundingClientRect().width<200)bad.push('simulation map collapsed')
     return bad
   })
   assert.deepEqual(issues,[],selector+' at '+width+'px — '+issues.join(', '))
 }
 await page.setViewportSize(original)
}
let browser
try{
 for(let i=0;i<50;i++){
   try{if((await fetch(origin)).ok)break}catch{}
   await new Promise(r=>setTimeout(r,300))
 }
 browser=await chromium.launch({channel:'chrome'})
 for(const width of [390,1366]){
   const page=await browser.newPage({viewport:{width,height:844}})
   const errors=[]
   page.on('pageerror',e=>errors.push(page.url()+' '+e.message))
   page.setDefaultTimeout(12500)
   await page.route('**/*',r=>{
     const url=r.request().url()
     if(url.startsWith(origin))return r.continue()
     if(url.includes('tile.openstreetmap.org'))return r.fulfill({contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64')})
     return r.abort()
   })
   const button=name=>page.getByRole('button',{name,exact:true})
   await page.goto(origin)
   await page.locator('.leaflet-container').waitFor()
   await checkLayout(page,'.tabs button')
   await button('Log in').click()
   await button('Register').click()
   await page.getByRole('heading',{name:'Create account'}).waitFor()
   await button('Close account').click()
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
   await button('Optimize routes').click()
   await page.getByText(/shorter than greedy/).waitFor()
   assert.equal(await page.locator('.trip').count(),3)
   if(width===390){
     await button('Enlarge planner').click()
     await button('Show map').click()
   }
   await page.locator('.forecastLink').click()
   await page.getByLabel('Travel date').fill('2027-01-04')
   await button('Earliest return').click()
   await button('Apply 08:00').waitFor()
   await button('Least fleet time').click()
   await button('Apply 09:30').waitFor()
   assert(await page.locator('.forecastBody').evaluate(el=>el.scrollWidth<=el.clientWidth+1))
   await button('Apply 09:30').click()
   await page.getByText('Trip replay · 09:30').waitFor()
   await page.locator('.forecastLink').click()
   await button('Reset to 08:00').click()
   await page.getByText('Trip replay · 08:00').waitFor()
   const manifest=page.locator('.manifest')
   await manifest.locator('summary').click()
   assert.equal(await manifest.locator('.schedule').count(),3)
   await page.getByLabel('View driver').selectOption('1')
   assert.equal(await manifest.locator('.schedule').count(),1)
   assert.match(await manifest.innerText(),/Irina Popa[\s\S]*RO-109[\s\S]*RO-107[\s\S]*RO-108/)
   assert(await manifest.evaluate(el=>el.scrollWidth<=el.clientWidth))
   const [csv]=await Promise.all([page.waitForEvent('download'),manifest.getByRole('link').click()])
   assert.deepEqual(await readFile(await csv.path()),await readFile('public/driver-demo.csv'))
   await page.getByLabel('View driver').selectOption('-1')
   await button('Play').click()
   await button('Pause').waitFor()
   await page.waitForFunction(()=>Number(document.querySelector('.replay input')?.value)>0)
   await button('Pause').click()
   assert.equal(await page.locator('.vanIcon').count(),3)
   await page.getByLabel('Plan name').fill('Test dispatch')
   await button('Save plan').click()
   await page.getByText('Plan saved in Settings.').waitFor()
   await page.locator('.replay input').evaluate(el=>{
     Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,'14')
     el.dispatchEvent(new Event('input',{bubbles:true}))
   })
   await manifest.getByText(/Buiucani · Delivered/).waitFor()
   await button('Break down now').click()
   await page.getByText(/stopped at 08:14/).waitFor()
   await page.locator('.failurePin').waitFor()
   await page.getByText(/collects/).first().waitFor()
   const remaining=await manifest.locator('.schedule').allInnerTexts()
   assert.match(remaining[0],/RO-102/)
   assert.doesNotMatch(remaining[0],/RO-101|RO-103/)
   assert.match(remaining.slice(1).join(' '),/RO-103 · Bakery trays/)
   assert.match(remaining.slice(1).join(' '),/RO-101 · Printed menus/)
   await button('Stops').click()
   await button('Clear all').click()
   await button('Undo').click()
   assert.equal(await page.locator('.stoprow').count(),9)
   await button('Clear all').click()
   await page.reload()
   await page.getByText('0 deliveries').waitFor()
   await button('Settings').click()
   await page.locator('.history summary').click()
   await page.getByRole('button',{name:/^Test dispatch/}).click()
   await page.locator('.scroll small').filter({hasText:/^Saved plan ·/}).waitFor()
   await button('Replan with 2 vans').click()
   await page.getByText(/Cannot reach OSRM|Road service returned|Routing failed|Failed to fetch/).waitFor()
   assert.deepEqual(errors,[])
   await button('Stops').click()
   await page.locator('.importStops summary').click()
   const fileInput=page.getByLabel('Select stops CSV')
   await fileInput.setInputFiles({name:'bad.csv',mimeType:'text/csv',buffer:Buffer.from('unexpected')})
   await page.getByText(/Use the template columns/).waitFor()
   assert.equal(await page.locator('.stoprow').count(),9)
   await fileInput.setInputFiles('public/planner.csv')
   await button('Append stops').click()
   await page.getByText('12 deliveries').waitFor()
   await fileInput.setInputFiles('public/planner.csv')
   page.once('dialog',d=>d.accept())
   await button('Replace stops').click()
   await page.reload()
   await page.getByText('3 deliveries',{exact:true}).waitFor()
   await page.goto(origin+'/lab',{waitUntil:'networkidle'})
   await page.getByText('19.61% shorter').waitFor()
   await checkLayout(page,'.routePlot')
   for(const file of ['RouteOptima-Abstract.pdf','RouteOptima-Annex.pdf','RouteOptima-Paper.pdf','RouteOptima-Plan.pdf']){
     const [download]=await Promise.all([
       page.waitForEvent('download'),
       page.locator('a[href="/docs/'+file+'"]').click()
     ])
     assert.equal(download.suggestedFilename(),file)
     assert.deepEqual(await readFile(await download.path()),await readFile('docs/'+file))
     console.log('Verified download',file,width)
   }
   await page.locator('.study select').selectOption('0')
   await page.getByText('13.25% shorter').waitFor()
   await button('Save run').click()
   await page.getByText('Run saved.').waitFor()
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
   assert.deepEqual(errors,[])
   await page.goto(origin+'/fleet',{waitUntil:'networkidle'})
   await checkLayout(page,'.modes button')
   await button('Driver').click()
   await page.getByText('Join your van').waitFor()
   await button('Field study').click()
   for(const [name,value] of Object.entries({name:'Synthetic test',stops:'9',price:'24',usualdate:'2026-10-01',optimizeddate:'2026-10-02',usualkm:'100',optimizedkm:'80',usuallitres:'10',optimizedlitres:'8',source:'Test only'})){
     await page.locator('.studyGrid [name="'+name+'"]').fill(value)
   }
   await page.locator('.studyGrid input[type=checkbox]').check()
   await button('Compare runs').click()
   await page.getByText('20.0% distance reduction').waitFor()
   await page.getByText(/48.00 MDL/).waitFor()
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
   assert.deepEqual(errors,[])
   console.log('Browser checks passed at '+width+'px')
   await page.close()
 }
}finally{await browser?.close();server.kill()}
