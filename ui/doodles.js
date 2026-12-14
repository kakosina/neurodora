/* Native, deterministic margin drawings. No dependencies, network, or idle RAF. */
(() => {
  'use strict';
  if (window.NeurodoraDoodles || /\/(?:monogatari|atelier|game)(?:\/|$)/.test(location.pathname)) return;
  const shapes = {
    star: '<path class="nd-bold" d="m31 6 7 17 19 1-14 13 4 20-17-10-17 9 4-19L4 23l19-1Z"/><path class="nd-faint" d="m29 14 5 12 12 2M46 6l3-4m9 14 4-1"/>',
    heart: '<path class="nd-bold" d="M31 52C18 43 4 31 8 19c4-11 18-12 24-1 9-12 23-7 24 3 1 12-15 25-25 31Z"/><path class="nd-faint" d="M17 18c3-4 8-3 10 1M16 43l12 11M47 7l3-4m7 7 5-1"/>',
    note: '<path d="m25 45-2-30 29-7 1 31M24 21l28-7"/><path class="nd-bold" d="M25 45c-2-9-16-6-17 1-1 7 17 8 17-1ZM53 39c-2-8-16-6-17 1-1 7 17 7 17-1Z"/><path class="nd-faint" d="m6 23 6-4m-5 12 5-2"/>',
    arrow: '<path class="nd-bold" d="M6 51c18 3 31-7 26-18-5-13-20-3-10 5 13 9 26-6 29-27m-12 9 12-9 5 16"/><path class="nd-faint" d="m3 57 8 1m41-24 3-4"/>',
    spark: '<path class="nd-bold" d="m31 6 2 18 16-8-10 15 18 4-19 4 9 16-16-10-6 14 1-19-19 8 13-16-16-6 20-1Z"/>',
    orbit: '<path d="M48 17C32 1 8 17 11 36c3 24 42 26 43 3 1-15-20-25-31-12-12 15 8 28 18 15"/><path class="nd-faint" d="m5 48 4 4m45-41 4-4m-1 20 5-2"/>',
    rays: '<path class="nd-bold" d="m14 45 7-17m9 15 2-26m10 26 10-13"/><path class="nd-faint" d="m11 20 1-5m35 6 3-6"/>',
    twins: '<path d="m23 8 4 14 14 3-14 5-4 16-4-16-13-5 13-3Zm27 30 2 8 8 2-8 3-2 9-3-9-7-3 7-2Z"/>',
    loop: '<path class="nd-bold" d="M7 41c15-26 25-30 26-18 1 11-20 28-20 17 0-12 35-24 37-14 1 7-10 17-8 9 1-5 8-10 15-10"/>'
  };
  // Pen colours: red pen, teal gel pen, yellow felt-tip, blue ballpoint.
  const palette = ['#d63d4f','#1f93a6','#e39a1c','#3155b5'];
  // Chalky gel pens for the black torn-out page.
  const chalk = ['#ff8d98','#7fd8e2','#ffd36b','#f4ede0'];
  const darkBoxes = () => [...document.querySelectorAll('.reading-section')].map(el=>box(el.getBoundingClientRect()));
  const onDark = (x,y,boxes=darkBoxes()) => boxes.some(b=>x>b.left&&x<b.right&&y>b.top+50&&y<b.bottom-10);
  const motifs = Object.keys(shapes);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const main = document.querySelector('main');
  if (!main) return;
  const layer = document.createElement('div');
  layer.className = 'nd-doodles'; layer.setAttribute('aria-hidden','true');
  document.body.appendChild(layer);
  // A slight wobble so the strokes read as ink on paper, not vector art.
  if (!document.getElementById('nd-pen')) {
    const defs = document.createElementNS('http://www.w3.org/2000/svg','svg');
    defs.setAttribute('aria-hidden','true'); defs.setAttribute('width','0'); defs.setAttribute('height','0');
    defs.style.cssText='position:absolute;width:0;height:0;overflow:hidden';
    defs.innerHTML='<filter id="nd-pen" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".05" numOctaves="2" seed="7" result="t"/><feDisplacementMap in="SourceGraphic" in2="t" scale="2.4" xChannelSelector="R" yChannelSelector="G"/></filter>';
    document.body.appendChild(defs);
  }
  let lastWidth = 0;
  let nodes = [], obstacles = [], raf = 0, timer = 0, impulseTimer = 0, destroyed = false, frames = 0, layouts = 0;
  let pointer = null, lastTime = 0;
  const disposers = [];
  const listen = (target, type, handler, options) => {
    target.addEventListener(type, handler, options);
    disposers.push(() => target.removeEventListener(type, handler, options));
  };
  const box = r => ({left:r.left+scrollX,top:r.top+scrollY,right:r.right+scrollX,bottom:r.bottom+scrollY});
  const intersects = (a,b,pad=0) => a.left < b.right+pad && a.right > b.left-pad && a.top < b.bottom+pad && a.bottom > b.top-pad;
  const rectAt = (x,y,r) => ({left:x-r,top:y-r,right:x+r,bottom:y+r});
  const visible = el => el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden';
  function visibleBox(el, raw=el.getBoundingClientRect()) {
    const r=box(raw);
    for(let p=el;p&&p!==document.body;p=p.parentElement) {
      const style=getComputedStyle(p);
      if(style.position==='fixed'||style.position==='sticky') return null;
      if(p===el) continue;
      const c=box(p.getBoundingClientRect());
      if(/hidden|clip|scroll|auto/.test(style.overflowX)){r.left=Math.max(r.left,c.left);r.right=Math.min(r.right,c.right)}
      if(/hidden|clip|scroll|auto/.test(style.overflowY)){r.top=Math.max(r.top,c.top);r.bottom=Math.min(r.bottom,c.bottom)}
    }
    return r.right>r.left&&r.bottom>r.top?r:null;
  }
  function protectedBoxes() {
    const result=[];
    const solid='a,button,input,textarea,select,img,video,canvas,iframe,svg,.release-card,.baseline-game-poster,.profile-card,.stat-card,.ability-card,.identity-node,.manifesto,.cr-side,.cr-toc,.crx-toc';
    document.querySelectorAll(solid).forEach(el => {
      if (el.closest('.nd-doodles') || !visible(el)) return;
      const r=visibleBox(el);
      if (r) result.push(r);
    });
    const walker=document.createTreeWalker(main,NodeFilter.SHOW_TEXT,{acceptNode(n){
      const p=n.parentElement;
      return n.textContent.trim() && p && !p.closest(`${solid},script,style,noscript,[aria-hidden="true"]`) && visible(p) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
    }});
    let n;
    const range=document.createRange();
    while ((n=walker.nextNode())) {
      range.selectNodeContents(n);
      for (const r of range.getClientRects()) if(r.width>1&&r.height>1) {const clipped=visibleBox(n.parentElement,r);if(clipped)result.push(clipped)}
    }
    return result;
  }
  function plans(mobile) {
    const out=[];
    const add=(selector,count,seed=0)=>{
      const el=document.querySelector(selector);
      if(el&&visible(el)) out.push({el,count:mobile?Math.min(count,2):count,seed,key:el.id||selector});
    };
    if(document.querySelector('#main-content .hero')) {
      add('#about',4,0); add('#tracks',4,2); add('#articles',3,1); add('#future',3,4); add('#follow',3,3);
    } else if (document.querySelector('#library')) {
      add('.library-hero',2,0);
      const collage=document.querySelector('.article-collage');
      if(collage) out.push({el:collage,count:mobile?4:7,seed:2,key:'library-collage'});
      add('.library-cta',2,3);
    } else if (document.querySelector('.baseline-song')) {
      add('.baseline-song-header',3,2); add('.baseline-lyrics',4,1);
    } else if (document.querySelector('.ab-page')) {
      add('#ab-hero',2,0); add('#ab-team',3,2); add('#ab-cycle',3,3); add('#ab-memory',3,1);
    } else if (document.querySelector('.legal-main')) {
      add('.legal-main',5,1);
    } else if (document.querySelector('.visual-article')) {
      add('#about',3,0); add('#how',2,2); add('#identity',2,4); add('#now',2,1);
    } else if (document.querySelector('.fu-page')) {
      add('#fu-hero',2,0); add('#fu-stats',3,2); add('#fu-luxury',3,1); add('#fu-why',3,4); add('#fu-dora',2,3); add('#fu-winwin',3,0);
    } else if (document.querySelector('.article-body')) {
      add('.cr-hero,.crx-hero,.article-hero',2,0);
      add('.cr-layout,.crx-layout,.article-content,.article-paper',6,2);
    }
    return out;
  }
  // Rare gold drawings for the sticker album (ui/stickers.js) use "sticker-<id>".
  const stickerOf=motif=>motif.startsWith('sticker-')?motif.slice(8):'';
  function createNode(motif,color,size,turn,zone,dark=false,grown=false) {
    const el=document.createElement('span'), sticker=stickerOf(motif);
    el.className='nd-doodle'+(dark?' on-dark':'')+(grown?' is-grown':'')+(sticker?' is-rare':''); el.dataset.motif=motif; el.dataset.zone=zone;
    if(sticker) el.dataset.sticker=sticker;
    el.style.cssText=`width:${size}px;height:${size}px;--nd-color:${color}`;
    el.innerHTML=`<svg viewBox="0 0 64 64" focusable="false" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">${sticker?window.NeurodoraStickers.art(sticker):shapes[motif]}</svg>`;
    layer.appendChild(el);
    return {el,size,turn,motif,color,dark,grown,sticker,x:0,y:0,dx:0,dy:0,rot:0,vx:0,vy:0,vr:0,tx:0,ty:0,tr:0};
  }
  function render(n) {
    n.el.style.transform=`translate3d(${n.dx.toFixed(2)}px,${n.dy.toFixed(2)}px,0) rotate(${(n.turn+n.rot).toFixed(2)}deg)`;
  }
  function stop(reset=false) {
    if(raf) cancelAnimationFrame(raf); raf=0; lastTime=0;
    if(reset) nodes.forEach(n=>{n.dx=n.dy=n.rot=n.vx=n.vy=n.vr=n.tx=n.ty=n.tr=0;render(n)});
  }
  function layout() {
    if(destroyed) return;
    const keep=nodes.filter(n=>n.grown&&n.anchor.isConnected).map(n=>({motif:n.motif,color:n.color,size:n.size,turn:n.turn,anchor:n.anchor,fx:n.x/Math.max(1,lastWidth),oy:n.oy}));
    stop(true); pointer=null; layer.replaceChildren(); nodes=[]; layouts++; lastWidth=document.documentElement.clientWidth;
    const mobile=innerWidth<=700, width=document.documentElement.clientWidth;
    obstacles=protectedBoxes();
    const used=[], darks=darkBoxes();
    const origin=box(layer.getBoundingClientRect());
    const chosen={about:['star','heart','rays','note'],tracks:['note','arrow','twins','loop'],articles:['heart','orbit','star'],future:['spark','arrow','rays'],follow:['heart','twins','note']};
    plans(mobile).forEach((plan,group)=>{
      const b=box(plan.el.getBoundingClientRect());
      const relevant=obstacles.filter(o=>o.bottom>b.top-20&&o.top<b.bottom+20);
      const anchors=[[.12,.07],[.89,.3],[.05,.72],[.78,.94],[.93,.61],[.18,.49],[.87,.86]];
      for(let i=0;i<plan.count;i++) {
        const motif=chosen[plan.key]?.[i]||motifs[(plan.seed+i*3+group)%motifs.length];
        let size=(mobile?[48,44,52,46]:[76,62,72,57,80])[(i+group)% (mobile?4:5)];
        let radius=size*.7+(mobile?7:10); // Includes every allowed translation, rotation and stroke.
        const anchor=anchors[(i+group)%anchors.length];
        let idealX=width*anchor[0], idealY=b.top+(b.bottom-b.top)*anchor[1];
        if(plan.key==='library-collage') idealY=b.top+(b.bottom-b.top)*(i+.5)/plan.count;
        const search=()=>{const candidates=[];
        const step=mobile?18:28;
        const ys=[b.top+radius+2,b.bottom-radius-2],xs=[radius+3,width-radius-3];
        for(let y=b.top+radius;y<=b.bottom-radius;y+=step)ys.push(y);
        for(let x=radius+3;x<=width-radius-3;x+=step)xs.push(x);
        for(const y of ys) {
          for(const x of xs) {
            const r=rectAt(x,y,radius);
            if(relevant.some(o=>intersects(r,o,5))||used.some(o=>intersects(r,o,12))) continue;
            const distance=Math.abs(x-idealX)+Math.abs(y-idealY)*.85;
            candidates.push({x,y,r,distance});
          }
        }
        candidates.sort((a,b)=>a.distance-b.distance);
        return candidates[0]};
        let best=search();
        if(!best&&size>(mobile?44:57)){size=mobile?44:57;radius=size*.7+(mobile?7:10);best=search()}
        if(!best) continue; // Never place a drawing over content to meet a quota.
        const dark=onDark(best.x,best.y,darks), pens=dark?chalk:palette;
        const n=createNode(motif,pens[plan.key==='articles'?[0,2,1][i]:(i+group)%pens.length],size,[-17,11,-7,19,-12][(i+group)%5],plan.key,dark);
        n.x=best.x;n.y=best.y;n.envelope=best.r;n.anchor=plan.el;n.ox=best.x-b.left;n.oy=best.y-b.top;
        n.el.style.left=`${(best.x-size/2-origin.left).toFixed(2)}px`;
        n.el.style.top=`${(best.y-size/2-origin.top).toFixed(2)}px`;
        render(n);nodes.push(n);used.push(best.r);
      }
    });
    // Drawings that grew while reading stay, unless the new width leaves no room.
    for(const k of keep) {
      const b=box(k.anchor.getBoundingClientRect()), x=k.fx*width, y=b.top+k.oy, r=rectAt(x,y,k.size*.7+(mobile?7:10));
      if(x-(r.right-r.left)/2<2||x+(r.right-r.left)/2>width-2||obstacles.some(o=>intersects(r,o,5))||used.some(o=>intersects(r,o,12))) continue;
      place(k.motif,k.size,k.turn,k.anchor,x,y,r,origin,true,used,k.color);
    }
    layer.style.visibility='';
  }
  function place(motif,size,turn,anchor,x,y,r,origin,grown,used,color) {
    const dark=onDark(x,y), pens=dark?chalk:palette;
    const n=createNode(motif,stickerOf(motif)?'#c9971c':color&&!dark?color:pens[Math.floor(Math.random()*pens.length)],size,turn,anchor.id||'page',dark,grown);
    const b=box(anchor.getBoundingClientRect());
    n.x=x;n.y=y;n.envelope=r;n.anchor=anchor;n.ox=x-b.left;n.oy=y-b.top;
    n.el.style.left=`${(x-size/2-origin.left).toFixed(2)}px`;
    n.el.style.top=`${(y-size/2-origin.top).toFixed(2)}px`;
    render(n);nodes.push(n);used?.push(r);
    return n;
  }
  /* ---------- the longer you stay, the more the margins fill up ---------- */
  let growTimer=0, grownTotal=0;
  const growCap=()=>innerWidth<=700?14:34;
  function growSoon(first=false) {
    clearTimeout(growTimer);
    if(destroyed||reduce.matches) return;
    growTimer=setTimeout(grow,first?3500:grownTotal<4?4500:5000+Math.random()*4000);
  }
  function grow() {
    if(destroyed) return;
    if(document.hidden||nodes.filter(n=>n.grown).length>=growCap()) return growSoon();
    const mobile=innerWidth<=700, width=document.documentElement.clientWidth;
    // Now and then a rare gold drawing grows instead, one at a time.
    const S=window.NeurodoraStickers;
    const rare=S&&grownTotal>=2&&!nodes.some(n=>n.sticker)&&Math.random()<S.chance?S.pick():'';
    const size=Math.round(rare?(mobile?50+Math.random()*8:66+Math.random()*14):mobile?40+Math.random()*10:50+Math.random()*24), radius=size*.7+(mobile?7:10);
    const header=document.querySelector('.site-header'), hb=header?.getBoundingClientRect();
    const sticky=header&&/fixed|sticky/.test(getComputedStyle(header).position);
    const mb=box(main.getBoundingClientRect());
    const top=Math.max(mb.top,scrollY+(sticky?hb.bottom:0)+8)+radius, bottom=Math.min(mb.bottom,scrollY+innerHeight-8)-radius;
    if(bottom<=top) return growSoon();
    const blocked=protectedBoxes().filter(o=>o.bottom>top-radius-10&&o.top<bottom+radius+10);
    const taken=nodes.map(n=>n.envelope);
    const step=mobile?16:22, spots=[];
    for(let y=top;y<=bottom;y+=step) for(let x=radius+4;x<=width-radius-4;x+=step) {
      const r=rectAt(x,y,radius);
      if(blocked.some(o=>intersects(r,o,6))||taken.some(o=>intersects(r,o,14))) continue;
      spots.push({x,y,r});
    }
    if(!spots.length) return growSoon();
    // Prefer the emptiest corner so the page fills evenly, with a little chance.
    let best=null, bestScore=-1;
    for(let i=0;i<Math.min(40,spots.length);i++) {
      const c=spots[Math.floor(Math.random()*spots.length)];
      const near=nodes.reduce((m,n)=>Math.min(m,Math.hypot(n.x-c.x,n.y-c.y)),1e9);
      const score=Math.min(near,420)+Math.random()*60;
      if(score>bestScore){bestScore=score;best=c}
    }
    const sections=[...main.querySelectorAll(':scope > section, :scope > div, :scope > article, section')];
    const anchor=sections.find(el=>{const b=box(el.getBoundingClientRect());return best.y>=b.top&&best.y<=b.bottom})||main;
    const motif=rare?`sticker-${rare}`:motifs[Math.floor(Math.random()*motifs.length)];
    place(motif,size,Math.round(Math.random()*(rare?24:40)-(rare?12:20)),anchor,best.x,best.y,best.r,box(layer.getBoundingClientRect()),true);
    grownTotal++;
    growSoon();
  }
  /* ---------- tap a drawing and it is gone ---------- */
  listen(layer,'click',e=>{
    const el=e.target.closest?.('.nd-doodle');
    const n=el&&nodes.find(m=>m.el===el);
    if(!n) return;
    nodes=nodes.filter(m=>m!==n);
    // A gold drawing flies into the sticker album instead of vanishing.
    if(n.sticker&&window.NeurodoraStickers){window.NeurodoraStickers.collect(n.sticker,el);el.remove();return}
    el.classList.add('sk-gone');
    setTimeout(()=>el.remove(),260);
  });
  // Drawings stay pinned to their section. Content that loads or grows later
  // only moves them along with it; they are never hidden or re-shuffled.
  let moveFrame=0;
  function reposition() {
    moveFrame=0;
    if(destroyed||!nodes.length) return;
    const origin=box(layer.getBoundingClientRect());
    for(const n of nodes) {
      if(!n.anchor.isConnected) continue;
      const b=box(n.anchor.getBoundingClientRect());
      const x=b.left+n.ox, y=b.top+n.oy;
      if(Math.abs(x-n.x)<.5&&Math.abs(y-n.y)<.5) continue;
      const r=n.envelope, half=(r.right-r.left)/2;
      n.x=x;n.y=y;n.envelope=rectAt(x,y,half);
      n.el.style.left=`${(x-n.size/2-origin.left).toFixed(2)}px`;
      n.el.style.top=`${(y-n.size/2-origin.top).toFixed(2)}px`;
    }
  }
  function scheduleReposition(){if(!moveFrame&&!destroyed)moveFrame=requestAnimationFrame(reposition)}
  // A full re-plan only when the page width really changes (not when a phone
  // toolbar changes the height) or once everything has loaded.
  function scheduleLayout(force=false) {
    if(destroyed||document.hidden) return;
    if(!force&&nodes.length&&Math.abs(document.documentElement.clientWidth-lastWidth)<2){scheduleReposition();return}
    clearTimeout(timer);timer=setTimeout(layout,150);
  }
  function tick(time) {
    raf=0;
    if(destroyed||document.hidden||reduce.matches) return;
    const dt=lastTime?Math.min((time-lastTime)/16.67,2):1;lastTime=time;
    let moving=false;frames++;
    for(const n of nodes) {
      for(const [pos,vel,target] of [['dx','vx','tx'],['dy','vy','ty'],['rot','vr','tr']]) {
        n[vel]=(n[vel]+(n[target]-n[pos])*.075*dt)*Math.pow(.7,dt);
        n[pos]+=n[vel]*dt;
        if(Math.abs(n[target]-n[pos])>.015||Math.abs(n[vel])>.015) moving=true;
        else {n[pos]=n[target];n[vel]=0;}
      }
      render(n);
    }
    if(moving) raf=requestAnimationFrame(tick); else lastTime=0;
  }
  function wake(){if(!raf&&!destroyed&&!document.hidden&&!reduce.matches)raf=requestAnimationFrame(tick)}
  listen(window,'resize',()=>scheduleLayout(),{passive:true});
  listen(document,'visibilitychange',()=>{if(document.hidden){clearTimeout(timer);clearTimeout(impulseTimer);pointer=null;stop(true)}else scheduleReposition()});
  const motionChanged=()=>{stop(true);pointer=null;growSoon();};
  listen(reduce,'change',motionChanged);
  listen(window,'pageshow',scheduleReposition);
  if(document.readyState!=='complete')listen(window,'load',()=>scheduleLayout(true),{once:true});
  listen(window,'pagehide',()=>{stop(true);clearTimeout(timer);clearTimeout(impulseTimer)});
  const observer=typeof ResizeObserver==='function'?new ResizeObserver(scheduleReposition):null;
  observer?.observe(main);
  main.querySelectorAll('section,.release-grid,.reading-stack,.function-wall,.article-photo-card,.cr-layout,.crx-layout').forEach(el=>observer?.observe(el));
  const mutationObserver=new MutationObserver(scheduleReposition);
  mutationObserver.observe(main,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['hidden','open']});
  listen(main,'toggle',scheduleReposition,true);
  main.querySelectorAll('img').forEach(img=>{if(!img.complete)listen(img,'load',scheduleReposition,{once:true})});
  document.fonts?.ready.then(()=>{if(!destroyed)scheduleLayout(true)});
  function destroy(){destroyed=true;stop();clearTimeout(timer);clearTimeout(growTimer);clearTimeout(impulseTimer);observer?.disconnect();mutationObserver.disconnect();disposers.forEach(fn=>fn());layer.remove();delete window.NeurodoraDoodles}
  window.NeurodoraDoodles={
    refresh:()=>scheduleLayout(true),destroy,
    inspect:()=>{const fresh=protectedBoxes();return {count:nodes.length,visible:layer.style.visibility!=='hidden',running:!!raf,frames,layouts,reducedMotion:reduce.matches,
      drawings:nodes.map(n=>({motif:n.el.dataset.motif,zone:n.el.dataset.zone,x:n.x,y:n.y,size:n.size,envelope:n.envelope,collisions:fresh.filter(o=>intersects(n.envelope,o,4)).length}))}}
  };
  layout();
  growSoon(true);
})();
