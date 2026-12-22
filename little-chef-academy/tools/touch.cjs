// Chromium touch input, real WebGL and wall clock. Observations exist only in the test response.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '..');
const mime = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.ttf':'font/ttf',
  '.json':'application/json','.png':'image/png','.svg':'image/svg+xml'};
const server = http.createServer((req,res) => {
  const name = new URL(req.url, 'http://localhost').pathname;
  const file = path.resolve(root, '.' + (name === '/' ? '/index.html' : name));
  if (!file.startsWith(root + path.sep)) return res.writeHead(403).end();
  fs.readFile(file, (error,bytes) => {
    if (error) return res.writeHead(404).end();
    res.writeHead(200, {'Content-Type': mime[path.extname(file)] || 'application/octet-stream'}).end(bytes);
  });
});
const observe = `
window.readChef = () => ({x:state.player.x,z:state.player.z,paused:state.paused,
  frame:renderer.info.render.frame,held:pointers.size,pending:taps.size,lost:graphicsLost,
  ...renderer.info.memory});
window.events = [];
for (const type of ['pointerdown','pointerup','pointercancel']) {
  canvas.parentNode.addEventListener(type,e=>{
    if(e.target.dataset.direction) events.push([type,e.pointerType,e.isTrusted]);
  },true);
}`;
async function solve(page) {
  const text = await page.locator('#gate-prompt').innerText();
  const [,a,b] = text.match(/(\d+)\s*\+\s*(\d+)/);
  await page.locator(`[data-gate-key="${+a + +b}"]`).tap();
  await page.locator('#learning-gate').waitFor({state:'detached'});
}
async function exercise(page) {
  const client = await page.context().newCDPSession(page);
  const input = (type,...touchPoints) => client.send('Input.dispatchTouchEvent',{type,touchPoints});
  const tap = selector => page.locator(selector).tap();
  const read = () => page.evaluate(() => readChef());
  const wait = ms => page.waitForTimeout(ms);
  const center = async selector => {
    const r = await page.locator(selector).boundingBox();
    return {x:r.x+r.width/2,y:r.y+r.height/2,id:1};
  };
  const menu = page.locator('#menu-screen');
  for (const [width,height] of [[740,360],[800,480],[768,1024]]) {
    await page.setViewportSize({width,height});
    await page.waitForFunction(h => document.querySelector('#menu-screen').clientHeight >= h-16,height);
    await menu.evaluate(e => e.scrollTop = 0);
    const [visible,total] = await menu.evaluate(e => [e.clientHeight,e.scrollHeight]);
    assert.ok(visible <= height && total > visible);
    const x = width/2;
    for(let swipe=0;swipe<18;swipe++) {
      if(await menu.evaluate(e=>e.scrollHeight-e.clientHeight-e.scrollTop<2)) break;
      await input('touchStart',{x,y:height*.85});
      for(let i=1;i<=6;i++) await input('touchMove',{x,y:height*(.85-i*.115)});
      await input('touchEnd');
      await wait(100);
    }
    await page.waitForFunction(() => document.querySelector('#menu-screen').scrollTop > 0);
    assert.equal(await page.evaluate(() => scrollY),0);
    const math=await center('[data-mode=math]');
    assert.ok(math.y>0 && math.y<height,JSON.stringify(math));
    await page.touchscreen.tap(math.x,math.y);
    await tap('#menu-button');
    console.log('PASS swipe and last mode',width,height,visible,total);
  }
  await tap('[data-mode=count]');
  for(const [width,height] of [[390,844],[768,1024],[844,390],[960,540],[1024,768],[800,480],[740,360]]) {
    await page.setViewportSize({width,height});
    await page.waitForFunction(h => document.querySelector('#game-screen').clientHeight===h,height);
    const bad = await page.evaluate(() => [...document.querySelectorAll('[data-direction],#pause-button,#menu-button')]
      .filter(e => {
        const r=e.getBoundingClientRect();
        return r.width<44 || r.height<44 || r.bottom>innerHeight || r.right>innerWidth ||
          r.left<0 || r.top<0 || document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)!==e;
      }).map(e=>e.id||e.dataset.direction));
    assert.deepEqual(bad,[],`${width}x${height}: ${bad}`);
    await tap('#pause-button');
    const paused=await read();
    assert.ok(paused.paused);
    await wait(250);
    assert.equal((await read()).frame,paused.frame);
    await tap('#pause-button');
    assert.ok(!(await read()).paused);
  }
  console.log('PASS 7 HUDs, hit targets and pause');
  const right=await center('[data-direction=right]');
  for(let i=0;i<12;i++) {
    const start=await read();
    await page.touchscreen.tap(right.x,right.y);
    await page.waitForFunction(x => readChef().x>x,start.x);
  }
  console.log('PASS 12 short taps');
  const up=await center('[data-direction=up]');
  const origin=await read();
  await input('touchStart',right,{...up,id:2});
  await page.waitForFunction(({x,z})=>readChef().held===2 && readChef().x>x && readChef().z<z,origin);
  await input('touchEnd');
  assert.equal((await read()).held,0);
  console.log('PASS diagonal two-finger input');
  const started=Date.now();
  for(let i=0;i<10;i++) {
    const dir=i%2?'right':'left';
    const q=await center(`[data-direction=${dir}]`);
    const before=await read();
    await input('touchStart',q);
    await wait(80);
    await input('touchMove',{...q,y:q.y-20});
    await wait(1100);
    const during=await read();
    assert.equal(during.held,1);
    assert.ok((during.x-before.x)*(i%2?1:-1)>0.1);
    await input('touchEnd');
    assert.equal((await read()).held,0);
    await tap('#menu-button');
    const idle=await read();
    await wait(150);
    assert.equal((await read()).frame,idle.frame);
    await tap(`[data-mode=${['word','count','color','recipe','math'][i%5]}]`);
    await page.waitForFunction(n=>readChef().frame>n,idle.frame);
    console.log('hold',i,'frames',during.frame-before.frame,'dx',during.x-before.x,'textures',during.textures,'geometries',during.geometries);
  }
  const events=await page.evaluate(()=>window.events);
  assert.ok(events.every(([type,kind,trusted])=>trusted && kind==='touch' && type!=='pointercancel'));
  assert.equal(events.filter(([type])=>type==='pointerdown').length,24);
  console.log('PASS sustained holds and restarts, ms',Date.now()-started);
  await input('touchStart',right);
  await input('touchCancel');
  const cancelled=await read();
  assert.equal(cancelled.held+cancelled.pending,0);
  await wait(250);
  assert.equal((await read()).x,cancelled.x);
  await page.evaluate(()=>{
    window.ext=document.querySelector('#game-canvas').getContext('webgl2').getExtension('WEBGL_lose_context');
    ext.loseContext();
  });
  await page.waitForFunction(()=>readChef().lost);
  const lost=await read();
  await input('touchStart',right);
  await wait(600);
  await input('touchEnd');
  assert.deepEqual(await read(),lost);
  await page.evaluate(()=>ext.restoreContext());
  await page.waitForFunction(()=>!readChef().lost && readChef().frame>0);
  assert.equal((await read()).x,lost.x);
  await tap('[data-direction=right]');
  await page.waitForFunction(x=>readChef().x>x,lost.x);
  console.log('PASS cancellation, WebGL freeze, restore and movement');
}
(async()=>{
  let browser;
  try {
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    const url=`http://127.0.0.1:${server.address().port}/`;
    browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
    const errors=[];
    for(const run of ['touch','unavailable','offline']) {
      const page=await browser.newPage({hasTouch:true,isMobile:true,viewport:{width:740,height:360},
        serviceWorkers:run==='offline'?'allow':'block'});
      page.setDefaultTimeout(20000);
      page.on('pageerror',e=>errors.push(e.message));
      await page.context().addCookies([{name:'family-learning-profile',url,value:encodeURIComponent(JSON.stringify({
        version:2,level:'learner',reading:false,challenges:['addition'],expiresAt:Date.now()+86400000}))}]);
      if(run==='touch') await page.route('**/src/main.js*',async route=>{
        const response=await route.fetch();
        await route.fulfill({response,body:(await response.text())+observe});
      });
      if(run==='unavailable') await page.addInitScript(()=>{
        const get=HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext=function(type,...args){
          return type.includes('webgl')?null:get.call(this,type,...args);
        };
      });
      await page.goto(url);
      await solve(page);
      if(run==='touch') await exercise(page);
      if(run==='unavailable') {
        assert.ok(await page.locator('#graphics-retry').isVisible());
        assert.equal(await page.locator('[data-mode]:disabled').count(),5);
        console.log('PASS unavailable WebGL');
      }
      if(run==='offline') {
        await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
        await page.context().setOffline(true);
        await page.reload();
        await solve(page);
        assert.ok(await page.evaluate(()=>!!window.FamilyV2));
        await page.locator('[data-mode=count]').tap();
        await page.locator('#pause-button').tap();
        console.log('PASS offline launch with FamilyV2');
      }
      await page.close();
    }
    assert.deepEqual(errors,[]);
  } finally {
    if(browser) await browser.close();
    server.close();
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
