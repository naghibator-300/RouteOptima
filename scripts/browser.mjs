import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {spawn} from 'node:child_process'
import {chromium} from 'playwright'
const origin='http://127.0.0.1:3105'
const server=spawn(process.execPath,['node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p','3105'],{stdio:'inherit'})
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
   await button('Log in').click()
   await button('Register').click()
   await page.getByRole('heading',{name:'Create account'}).waitFor()
   await button('Close account').click()
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
   await button('Optimize routes').click()
   await page.getByText(/shorter than greedy/).waitFor()
   assert.equal(await page.locator('.trip').count(),3)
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
   await page.goto(origin+'/lab',{waitUntil:'networkidle'})
   await page.getByText('17.51% shorter').waitFor()
   for(const file of ['RouteOptima-Abstract.pdf','RouteOptima-Annex.pdf']){
     const [download]=await Promise.all([
       page.waitForEvent('download'),
       page.locator('a[href="/docs/'+file+'"]').click()
     ])
     assert.equal(download.suggestedFilename(),file)
     assert.deepEqual(await readFile(await download.path()),await readFile('docs/'+file))
     console.log('Verified download',file,width)
   }
   await page.locator('.study select').selectOption('0')
   await page.getByText('5.42% shorter').waitFor()
   await button('Save run').click()
   await page.getByText('Run saved.').waitFor()
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
   assert.deepEqual(errors,[])
   console.log('Browser checks passed at '+width+'px')
   await page.close()
 }
}finally{await browser?.close();server.kill()}
