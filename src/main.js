(()=>{
  // ---------- Utilities ----------
  const $ = sel => document.querySelector(sel);
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const lerp=(a,b,t)=>a+(b-a)*t;
  const TAU=Math.PI*2;

  // Deterministic PRNG (Mulberry32)
  function makeRNG(seed){
  let t = seed >>> 0;
  return ()=>{ t += 0x6D2B79F5; let r = Math.imul(t ^ t>>>15, 1 | t);
  r ^= r + Math.imul(r ^ r>>>7, 61 | r);
  return ((r ^ r>>>14) >>> 0) / 4294967296; };
}

  // Persistent settings
  const store={
  get(k,def){ try{ const v=localStorage.getItem(k); return v?JSON.parse(v):def }catch{return def} },
  set(k,v){ try{ localStorage.setItem(k,JSON.stringify(v)) }catch{} }
};

  // ---------- Canvas / Rendering ----------
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const glitchCanvas = document.getElementById('glitch');
  const gtx = glitchCanvas.getContext('2d');

  function clear(ctx, w, h){ ctx.clearRect(0,0,w,h); }

  const W = canvas.width, H = canvas.height, MID = W/2;

  // ---------- Game State ----------
  const state={
  running:false,
  time:0, dt:0, acc:0, fixed:1/60,
  speed:260, // horizontal autoscroll
  gravity:2200,
  health:100, score:0,
  seed: Math.floor(Date.now()/86400000), // daily seed
  rng: null,
  diff: 1,
  motion: 1,
  observer:false, // secret mode reveals odds
};

  function applyDifficulty(){
  const d=state.diff;
  state.speed = [220,260,300,340][d];
  state.gravity = [2000,2200,2350,2600][d];
}

  // ---------- Input ----------
  const input={left:false,right:false,jump:false,jumpBuffered:false, any:false};
  let bindings = store.get('keys',{jump:'Space', left:'ArrowLeft', right:'ArrowRight'});

  function onKey(e,down){
  const code=e.code;
  if(code===bindings.left) input.left=down;
  if(code===bindings.right) input.right=down;
  if(code===bindings.jump){ input.jump=down; if(down) input.jumpBuffered=true; }
  input.any = down || input.left||input.right||input.jump;
  if(!down && code==='KeyP') toggleRun(); // quick pause
}
  window.addEventListener('keydown',e=>onKey(e,true));
  window.addEventListener('keyup',e=>onKey(e,false));

  // Touch controls: left half = left, right half = right, tap = jump
  canvas.addEventListener('touchstart',e=>{
  const t = e.changedTouches[0];
  const x = t.clientX - canvas.getBoundingClientRect().left;
  if(x < MID*canvas.clientWidth/W) input.left=true; else input.right=true;
  input.jumpBuffered=true; input.jump=true; e.preventDefault();
},{passive:false});
  canvas.addEventListener('touchend',()=>{ input.left=input.right=input.jump=false; });

  // ---------- Entities ----------
  class Cat{
  constructor(){ this.x=200; this.y=H-160; this.w=46; this.h=34; this.vx=0; this.vy=0; this.grounded=false; this.coyote=0; this.buffer=0; this.facing=1; this.anim=0; this.qFlicker=0; }
  step(dt){
  // Horizontal control relative to autoscroll (player drifts)
  const targetVX = (input.right?180:0) - (input.left?120:0);
  this.vx = lerp(this.vx, targetVX, 0.2);
  this.x += this.vx*dt;

  // Gravity
  this.vy += state.gravity*dt;
  this.y += this.vy*dt;

  // Bounds
  this.x = clamp(this.x, 60, MID-60);

  // Ground / platform collision handled by Level
  if(this.grounded) { this.coyote = 0.1; } else { this.coyote = Math.max(0,this.coyote-dt); }
  if(this.buffer>0) this.buffer=Math.max(0,this.buffer-dt);

  // Jump buffer capture
  if(input.jumpBuffered){ this.buffer=0.12; input.jumpBuffered=false; }

  // Variable jump height
  if(!input.jump && this.vy< -220) this.vy = -220;

  // Animation
  this.anim += dt*10; this.qFlicker = Math.max(0,this.qFlicker-dt);
}
  tryJump(){
  const lie = state.rng() < 0.08 + state.diff*0.02; // meta lie chance
  if((this.grounded||this.coyote>0||onWall(this)) && this.buffer>0){
  this.buffer=0; this.grounded=false;
  if(lie){ // lie: jump becomes drop
  toast("Button says JUMP, does FALL.", true);
  this.vy = 900; // slam
} else {
  this.vy = -720; // jump impulse
}
}
}
  draw(ctx, side){
  // side: 0 lucky, 1 unlucky (mirror drawn on right)
  const x = side===0 ? this.x : MID + (MID-this.x-this.w);
  const y = this.y;
  // body
  ctx.fillStyle = '#0b0b0f';
  ctx.fillRect(x, y, this.w, this.h);
  // ears
  ctx.fillRect(x+6, y-6, 12, 10); ctx.fillRect(x+this.w-18, y-6, 12, 10);
  // eyes
  const blink = (Math.sin(this.anim)%TAU>3)?6:12;
  ctx.fillStyle = '#ffd54a';
  ctx.fillRect(x+10, y+8, blink, blink);
  ctx.fillRect(x+this.w-22, y+8, blink, blink);
  // quantum flicker outline
  if(this.qFlicker>0){
  ctx.strokeStyle = state.time%0.1<0.05?'#ff4a68':'#54e0a8';
  ctx.lineWidth = 2; ctx.strokeRect(x-2,y-2,this.w+4,this.h+4);
}
}
}

  function onWall(cat){ return (cat.x<=60 || cat.x>=MID-60); }

  class Rect{ constructor(x,y,w,h,t){ this.x=x;this.y=y;this.w=w;this.h=h;this.t=t } }

  // Level holds synchronized segments for both realities
  class Level{
  constructor(){
  this.segs=[]; // array of Rect platforms et al.
  this.haz=[];  // hazards
  this.pick=[]; // pickups
  this.npc=[];  // humans
  this.scroll=0;
  this.pool=[];
}
  reset(){ this.segs.length=this.haz.length=this.pick.length=this.npc.length=0; this.scroll=0; }
  spawnChunk(){
  const r = state.rng;
  const baseY = lerp(H*0.62,H*0.82,r());
  const count = 3 + Math.floor(r()*3);
  let x=W + 40; // spawn offscreen right
  for(let i=0;i<count;i++){
  const w=120 + r()*160; const gap= 80 + r()*140 - state.diff*10;
  const y = clamp(baseY + Math.sin(state.time*0.5 + i)*22 + (r()-0.5)*40, H*0.45, H*0.86);
  this.segs.push(new Rect(x,y,w,18,'plat'));

  // 30–60% chance of pickup on this platform
  if(r()<0.55){ this.pick.push(new Rect(x+20+r()*(w-40), y-24, 16,16,'fish')); }
  // 20–45% chance of hazard aligned to same x-span (mirrors to unlucky)
  if(r()<0.38 + state.diff*0.06){ this.haz.push(new Rect(x+20+r()*(w-60), y-14, 22,22,'spike')); }
  // rare NPC
  if(r()<0.18){ this.npc.push(new Rect(x+w*0.5, y-28, 22,32,'human')); }

  x += w + gap;
}
}
  step(dt){
  const s = state.speed*dt;
  this.scroll += s;
  const all=[this.segs,this.haz,this.pick,this.npc];
  for(const arr of all){ for(const it of arr){ it.x -= s; } }

  // Cull offscreen
  for(const arr of all){ while(arr.length && arr[0].x+arr[0].w < -40) arr.shift(); }

  // Ensure forward spawn
  if(this.segs.length<6) this.spawnChunk();
}
  collideCat(cat){
  cat.grounded=false;
  // platforms
  for(const p of this.segs){
  const cx=cat.x+cat.w*0.5, cy=cat.y+cat.h;
  if(cx>p.x && cx<p.x+p.w && cy>p.y && cy<p.y+30 && cat.vy>=0){
  // lucky: solid; unlucky: some crumble
  cat.y = p.y - cat.h; cat.vy=0; cat.grounded=true;
  if(state.rng()<0.08+state.diff*0.02){ // quantum flicker crumbles on unlucky mirror
  // visual cue: set flicker
  cat.qFlicker=0.25;
}
}
}
  // pickups
  for(let i=0;i<this.pick.length;i++){
  const f=this.pick[i];
  if(rectHit(cat,f)){
  // Lucky heals, Unlucky sometimes poisoned
  if(state.rng()<0.82){ changeHealth(+8); score(20); toast('Fishbone +20',false); }
  else { changeHealth(-12); toast('Rotten fish! -12',true); }
  this.pick.splice(i,1); i--; continue;
}
}
  // hazards
  for(let i=0;i<this.haz.length;i++){
  const h=this.haz[i]; if(rectHit(cat,h)){
  changeHealth(-20 - state.diff*6); cat.vy = -420; cat.grounded=false; toast('Spike!',true); this.haz.splice(i,1); i--; }
}
  // humans
  for(const n of this.npc){
  // Lucky side: pets = small heal, Unlucky: chase knockback
  if(Math.abs((cat.x+cat.w*0.5)-(n.x+n.w*0.5))<28 && Math.abs(cat.y-n.y)<30){
  if(state.rng()<0.5){ changeHealth(+6); score(10); toast('Pet +6',false); }
  else { changeHealth(-10); cat.vx -= 160; toast('Chased -10',true); }
}
}
}
  draw(ctx){
  // Background gradients per side already on <canvas> CSS; draw ground hints
  // Platforms
  ctx.fillStyle = '#1bdaac';
  for(const p of this.segs){ ctx.fillRect(p.x, p.y, p.w, p.h); }
  // Mirror platforms on right with darker tone
  ctx.fillStyle = '#4a2c7e';
  for(const p of this.segs){ const mx = MID + (MID - (p.x+p.w)); ctx.fillRect(mx, p.y, p.w, p.h); }
  // Hazards
  for(const h of this.haz){ drawSpike(ctx, h.x, h.y); drawSpike(ctx, MID + (MID-(h.x+h.w)), h.y, true); }
  // Fish
  for(const f of this.pick){ drawFish(ctx, f.x, f.y); drawFish(ctx, MID + (MID-(f.x+f.w)), f.y, true); }
  // Humans
  for(const n of this.npc){ drawHuman(ctx, n.x, n.y); drawHuman(ctx, MID + (MID-(n.x+n.w)), n.y, true); }
}
}

  function rectHit(a,b){ return a.x < b.x+b.w && a.x+a.w > b.x && a.y < b.y+b.h && a.y+a.h>b.y }

  // ---------- Draw helpers ----------
  function drawSpike(ctx,x,y,mirror){ ctx.fillStyle= mirror?'#c43b5a':'#ff758d'; ctx.beginPath(); for(let i=0;i<3;i++){ ctx.moveTo(x+i*8,y+22); ctx.lineTo(x+4+i*8,y); ctx.lineTo(x+8+i*8,y+22); } ctx.fill(); }
  function drawFish(ctx,x,y,mirror){ ctx.fillStyle= mirror?'#b2b8c6':'#ffffff'; ctx.fillRect(x,y,16,10); ctx.fillStyle='#2b2e3a'; ctx.fillRect(x+2,y+4,2,2); ctx.fillRect(x+12,y+2,4,6); }
  function drawHuman(ctx,x,y,mirror){ ctx.fillStyle= mirror?'#f08c3c':'#ffb36b'; ctx.fillRect(x,y,22,28); ctx.fillStyle='#2b2e3a'; ctx.fillRect(x+4,y-8,14,12); }

  // ---------- UI ----------
  const scoreOut = document.getElementById('score');
  const healthOut= document.getElementById('health');
  const toastEl  = document.getElementById('toast');
  const seedOut  = document.getElementById('seedOut');
  const glitchEl = document.getElementById('glitch');
  const hud = document.getElementById('hud');

  function score(n){ state.score += n; scoreOut.textContent = state.score; }
  function changeHealth(n){ state.health = clamp(state.health + n, 0, 120); healthOut.textContent = state.health; if(state.health<=0) gameOver(); }
  function toast(msg,bad){ toastEl.textContent = msg; toastEl.classList.add('show'); if(bad){ toastEl.style.borderColor='#5e1930'; toastEl.style.color='#ff4a68'; } else { toastEl.style.borderColor='#206b55'; toastEl.style.color='#54e0a8'; } clearTimeout(toastEl._t); toastEl._t=setTimeout(()=>toastEl.classList.remove('show'),1200); }

  // Glitch shader (scanlines)
  function glitch(){ const a = glitchEl; const c = gtx; c.clearRect(0,0,W,H); for(let y=0;y<H;y+=8){ const alpha = Math.random()*0.12; c.fillStyle = `rgba(255,255,255,${alpha})`; c.fillRect(0,y,W,4); } a.classList.add('show'); setTimeout(()=>a.classList.remove('show'),250); }

  // Fake UI lie: sometimes score display lies for 2s
  function uiLie(){ const real=state.score; const fake=real + 250 + Math.floor(state.rng()*250); scoreOut.textContent = fake + ' ?'; setTimeout(()=> scoreOut.textContent = state.score, 2000); }

  // ---------- Game Loop ----------
  const cat = new Cat();
  const level = new Level();

  function reset(seed){
  state.seed = seed ?? state.seed; state.rng = makeRNG(state.seed);
  state.score=0; state.health=100; state.time=0; level.reset(); cat.x=200; cat.y=H-200; cat.vx=0; cat.vy=0; cat.grounded=false; cat.qFlicker=0; seedOut.textContent = state.seed;
  // initial chunks
  for(let i=0;i<3;i++) level.spawnChunk();
}

  function step(dt){
  state.time += dt;
  level.step(dt);
  cat.step(dt);
  cat.tryJump();
  level.collideCat(cat);

  // Random meta events
  if(state.rng()<0.004 + state.diff*0.002) glitch();
  if(state.rng()<0.003) uiLie();
  if(state.rng()<0.002 && state.observer) toast(`Odds: lie ${(8+state.diff*2)}%`, false);

  // Slow regen for good play
  if(state.time%5<dt && state.health>0) changeHealth(+1);

  // Difficulty ramp via speed every 20s
  if(state.time%20<dt) state.speed += 8 + state.diff*2;
}

  function render(){
  clear(ctx,W,H);
  level.draw(ctx);
  cat.draw(ctx,0); // left (lucky visual)
  cat.draw(ctx,1); // right mirror (unlucky visual)
}

  // Fixed timestep runner
  let last=0;
  function frame(t){
  if(!state.running){ last=t; return requestAnimationFrame(frame); }
  const elapsed = (t-last)/1000; last=t; state.acc+=elapsed;
  const cap=0.25; // avoid spiral
  state.acc=Math.min(state.acc,cap);
  while(state.acc>=state.fixed){ step(state.fixed); state.acc-=state.fixed; }
  render();
  requestAnimationFrame(frame);
}

  function toggleRun(){ state.running = !state.running; $('#playBtn').textContent = state.running?'Pause':'Play'; if(state.running) toast('Run!',false); }

  function gameOver(){ state.running=false; toast('The cat is… neither?',true); $('#playBtn').textContent='Play'; cat.qFlicker=0.6; }

  // ---------- Settings Modal ----------
  const modal=$('#settingsModal');
  function openSettings(){ modal.classList.add('open'); modal.setAttribute('aria-hidden','false'); }
  function closeSettings(){ modal.classList.remove('open'); modal.setAttribute('aria-hidden','true'); }

  $('#settingsBtn').addEventListener('click',openSettings);
  $('#closeSettings').addEventListener('click',closeSettings);
  $('#saveSettings').addEventListener('click',()=>{
  state.diff = +$('#diff').value; state.motion = +$('#motion').value;
  bindings={ jump: $('#keyJump').value, left: $('#keyLeft').value, right: $('#keyRight').value };
  store.set('keys',bindings); store.set('settings',{diff:state.diff,motion:state.motion});
  applyDifficulty(); toast('Settings saved',false); closeSettings();
});

  // Photo mode (toggle HUD)
  $('#photoBtn').addEventListener('click',()=>{ hud.style.display = hud.style.display==='none' ? 'block':'none'; });

  // Play/Pause
  $('#playBtn').addEventListener('click',()=> toggleRun());

  // Load settings
  (function init(){
  const s=store.get('settings'); if(s){ state.diff=s.diff; state.motion=s.motion; $('#diff').value=state.diff; $('#motion').value=state.motion; }
  applyDifficulty();
  reset(state.seed);
  requestAnimationFrame(frame);
})();

  // Secret: Observer Mode (Konami-ish)
  const secret=['ArrowUp','ArrowUp','ArrowDown','ArrowDown','ArrowLeft','ArrowRight','ArrowLeft','ArrowRight','KeyB','KeyA'];
  const buf=[]; window.addEventListener('keydown',e=>{ buf.push(e.code); if(buf.length>secret.length) buf.shift(); if(secret.every((k,i)=>buf[i]===k)){ state.observer=!state.observer; $('#modeBadge').textContent=state.observer?'OBSERVER':'NORMAL'; toast(state.observer?'Observer Mode':'Normal Mode',false); }});

})();
