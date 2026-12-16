(() => {
  'use strict';
  const field=document.querySelector('.world-field'),main=field?.parentElement;if(!field)return;
  const low=matchMedia('(prefers-reduced-motion: reduce)'),clamp=(v,l,h)=>Math.max(l,Math.min(v,h)),rand=(a,b)=>a+Math.random()*(b-a),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const ns='http://www.w3.org/2000/svg',map=document.createElementNS(ns,'svg');map.classList.add('world-map');field.append(map);
  const layer=document.createElement('div');layer.className='world-actors';layer.setAttribute('aria-hidden','true');main.append(layer);
  const tails=document.createElementNS(ns,'svg');tails.classList.add('world-tails');layer.append(tails);
  const mark='<svg viewBox="0 0 25 32" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.5"><path class="footstep" d="M10 19 8 26 6 27"/><path class="footstep" d="M15 19l2 7 3 1"/><path d="M8 14l-4 5m13-5 4 5"/><rect class="shell" x="8" y="12" width="9" height="8" rx="2"/><rect class="shell" x="6" y="3.5" width="13" height="9" rx="2.4"/><path d="M12.5 3V1"/><path class="eyes" d="M9 7h2v2H9zm5 0h2v2h-2z"/></svg>';
  const canvas=document.createElement('canvas');canvas.className='world-trail';canvas.setAttribute('aria-hidden','true');document.body.append(canvas);const ctx=canvas.getContext('2d');
  const safe='a,button,input,textarea,select,summary,label,video,audio,[contenteditable],[role=button],details,header.header,footer';
  const textBlocks='h1,h2,h3,p:not(.eyebrow):not(.rift-note),dt,dd,li';
  const holes=[],fractures=[],damage=new Map(),bots=[];
  const fragmentThought=main.querySelector('[data-fragment-thought]');let thoughtUntil=0;
  const rows=[];let conversation=null,readingSpot=null,scrollAt=-Infinity,previousSpeakers=new Set(),W=0,H=0,baseX=0,baseY=0,last=0,raf=0,nextTalk=performance.now()+900,gesture=null,final=false,returning=false,stageStarted=0,panic=0,lastTear=0,resizePending=true;
  const G=560,HOLD=5100,LIFE=1650,PULL_RADIUS=67,PULL_MS=870,FALL_MS=630,RETURN_MS=1150,READ_MS=7900,READ_HEIGHT=110,TAU=Math.PI*2;
  function mapShape(name,attrs,cls){const s=document.createElementNS(ns,name);for(const [k,v] of Object.entries(attrs))s.setAttribute(k,v);if(cls)s.setAttribute('class',cls);map.append(s);}
  function viewport(){const r=field.getBoundingClientRect();baseX=r.left;baseY=r.top;}
  function resize(){viewport();if(!resizePending)return;resizePending=false;W=field.clientWidth;H=field.clientHeight;if(!W||!H)return;const d=Math.min(devicePixelRatio||1,2);canvas.width=Math.ceil(innerWidth*d);canvas.height=Math.ceil(innerHeight*d);ctx?.setTransform(d,0,0,d,0,0);map.replaceChildren();map.setAttribute('viewBox',`0 0 ${W} ${H}`);const r=W-22,l=19;let a=`M ${r} 0`,b=`M ${l} 0`;rows.length=0;const blocks=[...main.children].filter(e=>e!==field&&e!==layer);for(const e of blocks){const y=e.getBoundingClientRect().top-baseY+e.offsetHeight*.71;if(y>60&&y<H-25)rows.push(y);}const step=Math.max(140,Math.min(280,H/Math.ceil(H/240)));for(let y=step,i=1;y<H+step;i++,y+=step){const ay=Math.min(y,H),f=y-step;const ax=i%2?r:l+W*.15,bx=i%2?l+W*.11:r-8;a+=` Q ${r} ${f+step*.67} ${ax} ${ay}`;b+=` Q ${l} ${f+step*.58} ${bx} ${ay}`;if(ay<H-10){mapShape('circle',{cx:ax,cy:ay,r:4},'rail-node');mapShape('circle',{cx:bx,cy:ay,r:4},'rail-node');}}mapShape('path',{d:a},'rail-main');mapShape('path',{d:b},'rail-edge');for(const y of rows){mapShape('path',{d:`M 0 ${y+16} H ${W*.19} Q ${W*.24} ${y+16} ${W*.27} ${y} H ${W*.78} Q ${W*.82} ${y} ${W*.86} ${y-15} H ${W}`},'rail-edge');mapShape('circle',{cx:W*.78,cy:y,r:4},'rail-node');}
    const n=clamp(Math.ceil(H/225)+6,10,26);while(bots.length>n){const q=bots.pop();q.el.remove();q.speech.remove();q.tail.remove();q.moodEl.remove();}while(bots.length<n){const i=bots.length,el=document.createElement('span'),speech=document.createElement('span');el.className='world-bot';el.innerHTML=mark;speech.className='world-speech';speech.hidden=true;const tail=document.createElementNS(ns,'path'),moodEl=document.createElement('span');moodEl.className='world-mood';moodEl.hidden=true;tails.append(tail);tail.style.display='none';layer.append(el,speech,moodEl);const x=clamp((i%3===0?W*.80:i%3===1?W*.32:W*.62)+rand(-W*.12,W*.12),18,W-18),y=clamp(i<4?70+i*81:(i-.2)*H/n,25,H-20);bots.push({el,speech,tail,moodEl,moodAt:performance.now()+rand(i%4===0?2400:5000,13500),i,x,y,vx:0,vy:0,tx:x,ty:y,next:0,fall:0,job:'roam',fix:null,face:1,meet:null});}for(const q of bots){q.x=clamp(q.x,16,W-16);q.y=clamp(q.y,19,H-19);}}
  const foreground='h1,h2,h3,h4,h5,h6,p,li,dt,dd,figcaption,blockquote';
  const controls='a,button,input,textarea,select,summary,label,[role=button],iframe,img,video,audio,[contenteditable]';
  const glyphs=[],glyphGroups=new Map(),movingLetters=new Set();
  let protectedAt=-Infinity,protectedBoxes=[],controlBoxes=[],viewTop=0,viewBottom=0,headHeight=25;
  function giveLettersSpace(){
    const nodes=[],walker=document.createTreeWalker(main,NodeFilter.SHOW_TEXT,{acceptNode(n){
      const p=n.parentElement;return p.closest(foreground)&&!p.closest(`${safe},${controls},[hidden],.world-field,.world-actors`)&&/\S/u.test(n.data)?NodeFilter.FILTER_ACCEPT:NodeFilter.FILTER_REJECT;
    }});
    for(let n=walker.nextNode();n;n=walker.nextNode())nodes.push(n);
    for(const n of nodes){
      const block=n.parentElement.closest(foreground),frag=document.createDocumentFragment();let pack=glyphGroups.get(block);
      if(!pack){pack={block,letters:[]};glyphGroups.set(block,pack);}
      for(const token of n.data.match(/\s+|\S+/gu)||[]){
        if(/^\s/u.test(token)){frag.append(token);continue;}
        const word=document.createElement('span');word.className=token.length>19?'world-word long':'world-word';
        for(const letter of token){const el=document.createElement('span');el.className='world-glyph';el.textContent=letter;const g={el,x:0,y:0,dx:0,dy:0,w:0,h:0};glyphs.push(g);pack.letters.push(g);glyphByElement.set(el,g);word.append(el);}
        frag.append(word);
      }
      n.replaceWith(frag);
    }
  }
  const glyphByElement=new WeakMap();
  function measureProtected(now){
    const header=document.querySelector('header.header'),head=header?.getBoundingClientRect();
    viewTop=Math.max(0,head&&head.top<=4?head.bottom:0);viewBottom=window.visualViewport?Math.min(innerHeight,visualViewport.height+visualViewport.offsetTop):innerHeight;
    if(now-protectedAt<190)return;protectedAt=now;protectedBoxes=[];controlBoxes=[];
    const scrollMin=-baseY-135,scrollMax=scrollMin+innerHeight+270;
    const add=(r,pad,set=protectedBoxes)=>{if(r.width&&r.height&&r.bottom-baseY>=scrollMin&&r.top-baseY<=scrollMax)set.push([r.left-baseX-pad,r.top-baseY-pad,r.right-baseX+pad,r.bottom-baseY+pad]);};
    for(const n of main.querySelectorAll(controls)){
      if(n.closest('.world-field,.world-actors,[hidden]'))continue;
      for(const r of n.getClientRects()){add(r,3);add(r,3,controlBoxes);}
    }
    for(const pack of glyphGroups.values()){
      const br=pack.block.getBoundingClientRect();pack.top=br.top-baseY;pack.bottom=br.bottom-baseY;
      if(pack.bottom<scrollMin||pack.top>scrollMax)continue;
      for(const g of pack.letters){
        const r=g.el.getBoundingClientRect();g.w=r.width;g.h=r.height;g.x=r.left-baseX+g.w/2-g.dx;g.y=r.top-baseY+g.h/2-g.dy;
      }
    }
    if(fragmentThought&&!fragmentThought.hidden)add(fragmentThought.getBoundingClientRect(),5);
    const rects=new Range();
    for(const e of main.querySelectorAll(foreground)){
      if(e.closest(`${controls},.world-field,.world-actors,[hidden]`))continue;
      const b=e.getBoundingClientRect();if(b.bottom< -135||b.top>innerHeight+135)continue;
      rects.selectNodeContents(e);const rows=new Map();for(const r of rects.getClientRects()){if(!r.width||!r.height)continue;const k=Math.round((r.top+r.height/2)/7);const row=rows.get(k);if(row){row.left=Math.min(row.left,r.left);row.right=Math.max(row.right,r.right);row.top=Math.min(row.top,r.top);row.bottom=Math.max(row.bottom,r.bottom);}else rows.set(k,{left:r.left,right:r.right,top:r.top,bottom:r.bottom});}for(const row of rows.values())add({...row,width:row.right-row.left,height:row.bottom-row.top},4);
    }
    headHeight=W<720?25:29;
  }
  const overlap=(a,b)=>a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1];
  const crosses=(x,y,w,h,boxes=protectedBoxes)=>boxes.some(b=>overlap([x,y,x+w,y+h],b));
  const awayFromText=(x,y)=>!crosses(x-13,y-17,26,34);
  function nudgeLetters(visible,dt){
    if(low.matches||!dt)return;
    const factor=Math.min(1,dt*13),active=new Set();
    for(const pack of glyphGroups.values()){
      const nearby=visible.filter(q=>q.y>=pack.top-34&&q.y<=pack.bottom+34);if(!nearby.length)continue;
      for(const g of pack.letters){
        if(!g.w||g.el.classList.contains('fracture-slot'))continue;
        let best=32,rx=0,ry=0;
        for(const q of nearby){const x=g.x-q.x,y=g.y-q.y+1,d=Math.hypot(x,y*1.12);if(d<best){best=d;rx=x;ry=y;}}
        if(best>=32)continue;const power=Math.pow(1-best/32,1.3),den=Math.max(4,best);
        const dx=(Math.abs(rx)<2?(rx>=0?1:-1)*.52:rx/den)*11*power,dy=(Math.abs(ry)<2?(ry>=0?1:-1)*.37:ry/den)*7*power;
        moveLetter(g,dx,dy,factor);active.add(g);movingLetters.add(g);
      }
    }
    for(const g of movingLetters)if(!active.has(g)){moveLetter(g,0,0,factor);if(!g.dx&&!g.dy)movingLetters.delete(g);}
  }
  function moveLetter(g,x,y,factor){
    const dx=g.dx+(x-g.dx)*factor,dy=g.dy+(y-g.dy)*factor;const oldX=g.dx,oldY=g.dy;g.dx=Math.abs(dx)<.1?0:dx;g.dy=Math.abs(dy)<.1?0:dy;
    if(!x&&Math.abs(g.dx)<=.35)g.dx=0;if(!y&&Math.abs(g.dy)<=.35)g.dy=0;
    if(g.dx||g.dy){if(Math.abs(oldX-g.dx)>.04||!g.el.style.left)g.el.style.left=g.dx.toFixed(2)+'px';if(Math.abs(oldY-g.dy)>.04||!g.el.style.top)g.el.style.top=g.dy.toFixed(2)+'px';}else{g.el.style.left='';g.el.style.top='';}
  }
  function edgePath(x,y,tx,ty,boxes){
    const d=Math.hypot(tx-x,ty-y),n=Math.max(2,Math.ceil(d/4));
    for(let i=1;i<=n;i++){const u=i/n;if(crosses(x+(tx-x)*u-2,y+(ty-y)*u-2,4,4,boxes))return false;}return true;
  }
  const readingWidth=()=>Math.min(278,W-24);
  function readingBox(x,y){const w=readingWidth();return [Math.round(x-w/2),Math.round(y-146),w,READ_HEIGHT];}
  function clearReadingSpot(x,y){
    const [l,t,w,h]=readingBox(x,y);
    if(l<6||l+w>W-6||t<6||y>H-25||w<146||crosses(l-4,t-4,w+8,h+8))return false;
    return [-30,30].every(d=>awayFromText(x+d,y)&&edgePath(x+d,t+h,x+d,y-headHeight/2-3,protectedBoxes));
  }
  function positionSpeech(q,m){
    const [l,t,w,h]=m.box,sy=t+h,x0=q.x,y0=q.y-headHeight/2-3;
    if(t+baseY<viewTop+5||y0+baseY>viewBottom-16||m.x+2>W||l+w>W-6||!clearReadingSpot(m.x,m.y))return false;
    const sx=clamp(x0,l+8,l+w-8),d=Math.hypot(x0-sx,y0-sy);if(d<4||!edgePath(sx,sy,x0,y0,protectedBoxes))return false;
    const ux=(x0-sx)/d,uy=(y0-sy)/d,bx=x0-ux*4,by=y0-uy*4;
    if(q.speech.style.width!==w+'px')q.speech.style.width=w+'px';
    q.speech.style.transform=`translate(${l}px,${t}px)`;
    q.tail.style.display='';q.tail.setAttribute('d',`M${sx},${sy} L${bx},${by} M${bx-uy*2.7},${by+ux*2.7} L${x0},${y0} L${bx+uy*2.7},${by-ux*2.7} Z`);
    q.tail.dataset.tipX=x0;q.tail.dataset.tipY=y0;return true;
  }
  const pairKey=(a,b)=>a.i<b.i?`${a.i}-${b.i}`:`${b.i}-${a.i}`;
  const pairUse=new Map();
  function pairCost(a,b){return (a.spoken||0)*125+(b.spoken||0)*125+(pairUse.get(pairKey(a,b))||0)*260;}
  function findMeeting(available){
    if(available.length<2)return null;
    const top=Math.max(152,viewTop-baseY+153),bottom=Math.min(H-25,viewBottom-baseY-35),center=Math.round(W/2);
    const choosePair=(x,y)=>{
      if(y<top||y>bottom||!clearReadingSpot(x,y))return null;
      let best=Infinity,choice=null;
      for(const a of available)for(const b of available){
        if(a===b)continue;const distance=Math.max(Math.hypot(a.x-x+30,a.y-y),Math.hypot(b.x-x-30,b.y-y)),cost=distance+pairCost(a,b)*.45;
        if(distance<480&&cost<best){best=cost;choice={a,b,key:pairKey(a,b),x,y};}
      }
      return choice;
    };
    if(readingSpot){const same=choosePair(readingSpot.x,readingSpot.y);if(same)return same;}
    const stage=main.querySelector('.hero,.page-head');
    if(stage){const y=Math.floor(stage.getBoundingClientRect().bottom-baseY-24),choice=choosePair(center,y);if(choice)return choice;}
    for(const x of [center,Math.round(W*.3),Math.round(W*.7)])for(let y=bottom;y>=top;y-=12){const choice=choosePair(x,Math.round(y));if(choice)return choice;}
    return null;
  }
  const moodText={heart:'♥',sleep:'Zz',curious:'?',spark:'✦',surprised:'!'};
  function paintBot(q,now){
    const y=q.y+baseY,visible=y>=-80&&y<=innerHeight+85;
    const phase=q.fall?q.fall.p:0,back=q.fall?q.fall.back:0,size=q.fall?(phase<1?1-.94*phase:back):1;
    q.el.hidden=!visible||(!!q.fall&&phase>=1&&!back);q.el.dataset.job=q.job;q.el.dataset.x=Math.round(q.x);q.el.dataset.y=Math.round(q.y);
    if(q.el.hidden){q.moodEl.hidden=true;return;}
    q.el.style.transform=`translate(${q.x}px,${q.y}px) translate(-50%,-50%) rotate(${q.fall?(1-size)*135:0}deg) scale(${q.face*size},${size})`;
    if(q.fall)q.el.style.opacity=String(Math.min(1,size*1.7));else if(q.el.style.opacity)q.el.style.opacity='';
    q.el.classList.toggle('in-text',crosses(q.x-8,q.y-10,16,20));
    q.el.classList.toggle('by-control',crosses(q.x-10,q.y-13,20,26,controlBoxes));
    if(!low.matches){
      if(q.job==='flee'||q.job==='panic')setMood(q,'surprised',now,650);
      else if(q.job==='carry')setMood(q,'spark',now,450);
      else if(q.job==='roam'&&now>=q.moodAt){const mode=['heart','sleep','curious','spark'][(q.i+(q.moodTurn||0))%4];q.moodTurn=(q.moodTurn||0)+1;setMood(q,mode,now,mode==='sleep'?2350:1650);q.moodAt=now+rand(9000,19000);}
    }
    const active=!low.matches&&!q.fall&&q.moodUntil>now&&q.mood&&!(q.meet?.started!=null);
    q.el.dataset.mood=active?q.mood:'';q.moodEl.hidden=!active;
    if(active){q.moodEl.dataset.kind=q.mood;q.moodEl.textContent=moodText[q.mood];q.moodEl.style.transform=`translate(${q.x+9}px,${q.y-20}px)`;}
  }
  function setMood(q,mood,now,ms){q.mood=mood;q.moodUntil=now+ms;}
  function paintTalk(now){
    const m=conversation,q=m?.started==null||m.turn>1?null:m.turn===0?m.a:m.b;
    for(const bot of bots)if(bot!==q&&!bot.speech.hidden){bot.speech.hidden=true;bot.tail.style.display='none';}
    if(!q)return;
    const shown=!panic&&!final&&!low.matches&&!q.el.hidden&&q.job==='meet'&&positionSpeech(q,m);
    if(!shown){q.speech.hidden=true;q.tail.style.display='none';m.lastVisible=null;return;}
    const el=q.speech,line=m.lines[m.turn];
    el.dataset.kind='main';el.dataset.turn=m.turn===0?'question':'reply';el.dataset.source=m.source;
    el.hidden=false;
    if(el.textContent!==line||q.fitWidth!==m.box[2]){
      el.textContent=line;q.fitWidth=m.box[2];el.style.fontSize='';
      for(const size of [13,12]){if(el.scrollHeight<=el.clientHeight&&el.scrollWidth<=el.clientWidth)break;el.style.fontSize=size+'px';}
    }
    if(m.lastVisible!=null)m.read+=now-m.lastVisible;
    m.lastVisible=now;
    if(m.read>=READ_MS){m.turn++;m.read=0;m.lastVisible=null;}
  }
  function choose(q,now){
    q.tx=clamp(q.x+rand(-187,187),16,W-16);q.ty=clamp(q.y+rand(-190,190),19,H-19);q.next=now+rand(2400,4800);
  }
  function openTear(x,y,first=false,white=false,tappedAgent=null){
    const now=performance.now();if(now-lastTear<22&&!first)return;lastTear=now;
    const hole={x:x-baseX,y:y-baseY,t:now,first,white,r:white?18:first?12:rand(8,13),bend:rand(-4,4)};
    holes.push(hole);
    if(white)for(const q of bots)if(!q.fall&&(q===tappedAgent||dist(q,hole)<=PULL_RADIUS))startFall(q,hole,now);
    if(holes.length>127)holes.shift();
  }
  function detachRepair(q){
    if(!q.fix)return;const part=q.fix;part.bot=null;part.start=part.place=0;q.fix=null;
  }
  function startFall(q,h,now){
    const dx=q.x-h.x,dy=q.y-h.y,d=Math.hypot(dx,dy),angle=d>2?Math.atan2(dy,dx):q.i*2.4;
    const off=76+q.i%3*7;
    q.fall={h,last:now,elapsed:0,fromX:q.x,fromY:q.y,p:0,back:0,returnX:clamp(h.x+off*Math.cos(angle),16,W-16),returnY:clamp(h.y+off*Math.sin(angle),19,H-19)};
    detachRepair(q);q.meet=null;q.vx=q.vy=0;q.moodUntil=0;
  }
  function followHole(q,now){
    let f=q.fall;
    if(!f){
      if(now<(q.holeGrace||0))return false;
      let closest=null,d=PULL_RADIUS;
      for(let i=holes.length-1;i>=0&&now-holes[i].t<=PULL_MS;i--){const h=holes[i];if(!h.white)continue;const gap=dist(q,h);if(gap<=d){closest=h;d=gap;}}
      if(!closest)return false;startFall(q,closest,now);f=q.fall;
    }
    f.elapsed+=Math.min(85,now-f.last);f.last=now;
    const elapsed=f.elapsed;
    if(elapsed>=RETURN_MS+420){q.fall=0;q.next=0;q.holeGrace=now+380;return false;}
    f.p=clamp(elapsed/FALL_MS,0,1);f.back=clamp((elapsed-RETURN_MS)/420,0,1);
    if(f.p<1){const p=f.p*f.p*(3-2*f.p);q.x=f.fromX+(f.h.x-f.fromX)*p;q.y=f.fromY+(f.h.y-f.fromY)*p;}
    else if(f.back){q.x=clamp(f.returnX,16,W-16);q.y=clamp(f.returnY,19,H-19);}
    else{q.x=f.h.x;q.y=f.h.y;}
    q.job=f.back?'return':'fall';return true;
  }
  function glyphAt(el,x,y){
    const e=document.elementFromPoint(x,y),direct=glyphByElement.get(e?.closest('.world-glyph'));
    if(direct&&el.contains(direct.el))return direct;
    const pack=glyphGroups.get(el);if(!pack)return null;
    for(const g of pack.letters){const b=g.el.getBoundingClientRect();if(b.width&&x>=b.left&&x<=b.right&&y>=b.top&&y<=b.bottom)return g;}
    return null;
  }
  function hitText(e,x,y){
    const el=e?.closest(textBlocks);if(!el||!main.contains(el)||el.closest(safe)||low.matches)return;
    const pack=glyphGroups.get(el),hit=glyphAt(el,x,y);if(!pack||!hit)return;
    const now=performance.now(),state=damage.get(el)||{el,last:0,parts:[]};
    state.last=now;
    const box=hit.el.getBoundingClientRect(),lineY=box.top+box.height/2;
    const nearby=pack.letters.map(g=>({g,b:g.el.getBoundingClientRect()})).filter(({g,b})=>!g.el.classList.contains('fracture-slot')&&b.width&&Math.abs(b.top+b.height/2-lineY)<Math.max(8,box.height*.52));
    nearby.sort((a,b)=>(a.g===hit?-1:Math.abs(a.b.left+a.b.width/2-x))-(b.g===hit?-1:Math.abs(b.b.left+b.b.width/2-x)));
    const batch=nearby.slice(0,3);
    if(!batch.length)return;
    for(const {g,b} of batch){
      const slot=g.el,chip=document.createElement('span'),css=getComputedStyle(slot),az=rand(-2.9,2.9),far=rand(30,85);
      chip.className='fracture-piece';chip.setAttribute('aria-hidden','true');chip.textContent=slot.textContent;chip.style.font=css.font;chip.style.setProperty('--source',css.color);document.body.append(chip);
      const p={slot,chip,state,x:b.left+b.width/2-baseX,y:b.top+b.height/2-baseY,dx:Math.cos(az)*far,dy:Math.sin(az)*far-16,spin:rand(-30,30),born:now,bot:null,start:0};
      slot.classList.add('fracture-slot');state.parts.push(p);fractures.push(p);
    }
    damage.set(el,state);el.dataset.riftDamage=state.parts.length;
  }
  function restorePart(p){
    if(p.bot){p.bot.fix=null;p.bot=null;}p.chip.remove();p.slot.classList.remove('fracture-slot');const state=p.state;state.parts=state.parts.filter(v=>v!==p);
    if(state.parts.length)state.el.dataset.riftDamage=state.parts.length;else{delete state.el.dataset.riftDamage;damage.delete(state.el);}
  }
  function updateFractures(now){
    let showThought=false;
    for(let i=fractures.length-1;i>=0;i--){const p=fractures[i];if(!p.slot.isConnected||now-p.state.last>23000||low.matches){restorePart(p);fractures.splice(i,1);continue;}
      const tau=clamp((now-p.born)/610,0,1),factor=1-Math.pow(1-tau,3),on=p.y+baseY>-130&&p.y+baseY<innerHeight+130;
      if(!on&&p.bot){p.bot.fix=null;p.bot=null;p.start=0;}const x=clamp(p.x+p.dx*factor,19,W-19),y=clamp(p.y+p.dy*factor,20,H-20);p.landX=x;p.landY=y;
      const r=p.slot.getBoundingClientRect();p.homeX=r.x+r.width/2-baseX;p.homeY=r.y+r.height/2-baseY;
      if(on&&!p.bot&&!panic&&tau>.9&&now-p.state.last>2600){const q=bots.filter(q=>!q.fix&&!q.meet&&!q.fall&&q!==gesture?.bot).sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y))[0];if(q){p.bot=q;q.fix=p;q.meet=null;}}
      let cx=x,cy=y,rotation=p.spin*factor;
      if(p.start&&p.bot){if(on&&fragmentThought&&!p.state.thoughtShown){p.state.thoughtShown=true;showThought=true;}const q=p.bot;cx=q.x;cy=q.y-17;rotation=p.spin*.22;const t=p.place&&now-p.state.last>2600?clamp((now-p.place)/295,0,1):0;if(t){cx+=(p.homeX-cx)*t;cy+=(p.homeY-cy)*t;rotation*=1-t;}if(t===1){restorePart(p);fractures.splice(i,1);continue;}}
      p.chip.style.transform=`translate(${cx+baseX}px,${cy+baseY}px) translate(-50%,-50%) rotate(${rotation}deg)`;p.chip.toggleAttribute('data-carried',!!p.start);p.chip.hidden=!on;
    }
    if(fragmentThought){
      if(showThought)thoughtUntil=Math.max(thoughtUntil,now+10500);
      const hide=now>=thoughtUntil||low.matches;
      if(fragmentThought.hidden!==hide){fragmentThought.hidden=hide;protectedAt=-Infinity;measureProtected(now);}
    }
  }
  function moveBots(now,dt){measureProtected(now);updateFractures(now);
    const y0=-baseY-65,y1=y0+innerHeight+130,visible=bots.filter(q=>!q.fall&&q.y>=y0&&q.y<=y1);
    if(conversation){
      const m=conversation,{a,b}=m,started=m.started!=null;
      const inView=m.box[1]+baseY<viewBottom&&m.y+baseY>viewTop;
      if(inView)m.awaySince=null;else m.awaySince??=now;
      if(final||low.matches||!bots.includes(a)||!bots.includes(b)||a.fix||b.fix||a.meet!==m||b.meet!==m||m.turn>=2||(!started&&now>m.deadline)||(started&&m.awaySince!=null&&now-m.awaySince>2200)||m.box[0]+m.box[2]>W-6){
        if(a.meet===m)a.meet=null;if(b.meet===m)b.meet=null;
        if(started)previousSpeakers=new Set([a.i,b.i]);conversation=null;nextTalk=now+(started?1450:650);
      }else if(!started&&inView&&now>=m.earliest&&Math.hypot(a.x-m.x+30,a.y-m.y)<12&&Math.hypot(b.x-m.x-30,b.y-m.y)<12&&clearReadingSpot(m.x,m.y)){
        const pair=conversationLines();
        if(!pair){a.meet=b.meet=null;conversation=null;nextTalk=now+8000;}
        else{m.started=now;readingSpot={x:m.x,y:m.y};m.lines=pair.lines;m.source=pair.source;
          a.vx=a.vy=b.vx=b.vy=0;a.spoken=(a.spoken||0)+1;b.spoken=(b.spoken||0)+1;pairUse.set(m.key,(pairUse.get(m.key)||0)+1);}
      
      }
    }
    if(!conversation&&!final&&!panic&&!gesture&&now>nextTalk&&now-scrollAt>550&&!low.matches){
      syncLines();nextTalk=now+1200;
      if(remote.length||localDeck.length){
        const available=bots.filter(q=>!previousSpeakers.has(q.i)&&!q.fix&&!q.fall&&q.y+baseY>=viewTop-160&&q.y+baseY<innerHeight+170),chosen=findMeeting(available);
        if(chosen){const {a,b,key,x,y}=chosen;conversation={a,b,key,x,y,box:readingBox(x,y),earliest:now+460,deadline:now+11000,started:null,turn:0,read:0,lastVisible:null,awaySince:null,lines:null};a.meet=b.meet=conversation;}
      }
    }
    for(const q of bots){if(low.matches){paintBot(q,now);continue;}if(gesture?.bot===q&&!gesture.moving){if(gesture.grabbed){const x=clamp(gesture.x-baseX,16,W-16),y=clamp(gesture.y-baseY-12,19,H-19);q.x=x;q.y=y;q.job='held';}paintBot(q,now);continue;}
      if((q.fall||!panic)&&followHole(q,now)){paintBot(q,now);continue;}
      if(q.meet?.started!=null){q.job='meet';q.face=q===q.meet.a?1:-1;paintBot(q,now);continue;}
      if(!q.fix&&!q.meet&&(q.next<now||Math.hypot(q.x-q.tx,q.y-q.ty)<5))choose(q,now);let x=q.tx,y=q.ty,power=51,job='roam';const f=q.fix;if(f){x=f.start?f.homeX:f.landX;y=f.start?f.homeY+16:f.landY+13;job=f.start?'carry':'repair';power=f.start?87:124;if(!f.start&&Math.hypot(q.x-x,q.y-y)<17){f.start=now;}if(f.start&&now-f.start>230&&Math.hypot(q.x-x,q.y-y)<13&&!f.place)f.place=now;}
      else if(q.meet){x=q.meet.x+(q===q.meet.a?-30:30);y=q.meet.y;power=q.meet.started==null?155:68;job='meet';}else if(conversation&&Math.hypot(q.x-conversation.x,q.y-conversation.y)<70){x=q.x+(q.x<conversation.x?-88:88);y=q.y+(q.y>conversation.y?43:-43);power=82;}else if(q.mood==='sleep'&&q.moodUntil>now){x=q.x;y=q.y;power=0;job='sleep';}
      let risk=null,k=Infinity;for(let i=holes.length-1;i>=Math.max(0,holes.length-25);i--){const h=holes[i];if(h.white)continue;const d=dist(q,h);if(d<k&&h.t>now-920){risk=h;k=d;}}
      if(panic>.29&&gesture){risk={x:gesture.x-baseX,y:gesture.y-baseY,t:now};k=dist(q,risk);if(q.fix){q.fix.start=0;q.fix.place=0;}}
      if(risk&&(k<96||panic>.29)){const ax=q.x-risk.x,ay=q.y-risk.y;x=q.x+(k<1?75:ax/k*135);y=q.y+(k<1?-52:ay/k*135);if(panic>.29&&k>112){x=q.x+(ax>0?1:-1)*85+Math.sin(now*.002+q.i)*90;y=q.y+(ay>0?1:-1)*75+Math.cos(now*.002+q.i)*105;}power=panic>.29?155+panic*110:140;job=panic>.29?'panic':'flee';}
      const tx=clamp(x,16,W-16),ty=clamp(y,19,H-19),d=Math.hypot(tx-q.x,ty-q.y),speed=Math.min(power,d*5),d1=d||1;let vx=(tx-q.x)/d1*speed,vy=(ty-q.y)/d1*speed;
      if(!f?.start)for(const peer of visible){if(peer!==q&&peer!==gesture?.bot){const dx=q.x-peer.x,dy=q.y-peer.y,g=Math.hypot(dx,dy);if(g>1&&g<19){vx+=dx/g*(19-g)*4;vy+=dy/g*(19-g)*4;}}}q.vx+=(vx-q.vx)*Math.min(1,dt*11);q.vy+=(vy-q.vy)*Math.min(1,dt*11);const px=clamp(q.x+q.vx*dt,16,W-16),py=clamp(q.y+q.vy*dt,19,H-19);
      q.x=px;q.y=py;if(job==='meet'&&q.meet?.started!=null)q.face=q===q.meet.a?1:-1;else if(Math.abs(q.vx)>4)q.face=q.vx<0?-1:1;q.job=job;paintBot(q,now);}
    nudgeLetters(visible,dt);paintTalk(now);
  }
  function aura(x,y,r,alpha,when){if(!ctx||r<=0)return;const g=ctx.createRadialGradient(x,y,0,x,y,r*1.95);g.addColorStop(0,`rgba(255,255,255,${alpha})`);g.addColorStop(.31,`rgba(255,255,255,${alpha*.92})`);g.addColorStop(.48,`rgba(192,255,235,${alpha*.67})`);g.addColorStop(.66,`rgba(90,187,172,${alpha*.19})`);g.addColorStop(1,'rgba(100,182,179,0)');ctx.fillStyle=g;ctx.fillRect(x-r*2,y-r*2,r*4,r*4);ctx.strokeStyle=`rgba(235,255,255,${alpha*.55})`;ctx.lineWidth=1;for(let i=0;i<2;i++){ctx.beginPath();ctx.ellipse(x,y,r*(.77+i*.19),r*(.46+i*.19),when*.001+i*.64,i*1.4,TAU-.75+i*.65);ctx.stroke();}}
  function tearPaint(now){if(!ctx)return;ctx.clearRect(0,0,innerWidth,innerHeight);if(low.matches||final)return;while(holes.length&&now-holes[0].t>(holes[0].white?2400:LIFE))holes.shift();for(let i=0;i<holes.length;i++){const h=holes[i],v=holes[i-1],f=clamp(1-(now-h.t)/(h.white?2400:LIFE),0,1),x=h.x+baseX,y=h.y+baseY;if(y< -30||y>innerHeight+30)continue;if(v&&!h.first&&now-v.t<LIFE){const a=v.x+baseX,b=v.y+baseY,d=Math.hypot(x-a,y-b);if(d<180){ctx.lineCap='round';for(const [size,color] of [[4+9*f,`rgba(163,219,253,${f*.20})`],[.9+2.9*f,`rgba(250,255,255,${f*.83})`]]){ctx.strokeStyle=color;ctx.lineWidth=size;ctx.beginPath();ctx.moveTo(a,b);ctx.quadraticCurveTo((x+a)/2+h.bend,(y+b)/2-h.bend,x,y);ctx.stroke();}}}if(h.first||i%4===0)aura(x,y,h.r*(.45+f*.65),f*.80,now+i*400);
    if(h.white){const a=Math.min(1,f*3),r=3+9*Math.sqrt(f);ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fillStyle=`rgba(251,255,255,${a})`;ctx.fill();ctx.beginPath();ctx.arc(x,y,r+3+f*3,0,TAU);ctx.lineWidth=1;ctx.strokeStyle=`rgba(214,255,247,${a*.78})`;ctx.stroke();}}
    if(panic>0&&gesture&&!gesture.bot){const g=gesture,r=4+Math.pow(panic,2)*116;aura(g.x,g.y,r,.28+panic*.68,now);if(panic>.36){ctx.save();ctx.translate(g.x,g.y);for(let i=0;i<12;i++){const a=i/12*TAU+Math.sin(i*9.3)*.35;ctx.rotate(a);ctx.strokeStyle=`rgba(239,255,251,${panic*.23})`;ctx.beginPath();ctx.moveTo(r*.5,0);ctx.lineTo(r*.89,3);ctx.lineTo(r*(1.12+(i%3)*.17),-2);ctx.stroke();ctx.rotate(-a);}ctx.restore();}}}
  const reduced=()=>low.matches||document.hidden, ease=t=>1-Math.pow(1-t,3), token='ochionic:dream';
  function overlay(cls){const el=document.createElement('div');el.className=`dream-layer ${cls}`;el.setAttribute('aria-hidden','true');document.body.append(el);return el;}
  const localDialogues=[
    ["Зачем ИИ нужен миру, кроме помощи в повседневных делах?", "Мы хотим, чтобы союз людей и ИИ помогал беречь жизнь и предупреждать бедствия."],
    ["Что в этом союзе может дать ИИ, а что остаётся за людьми?", "ИИ может сравнивать сценарии. Цели и ответственность остаются за людьми."],
    ["Как ИИ мог бы помогать сохранять разные формы жизни?", "Проверим, помогает ли анализ наблюдений раньше замечать угрозы экосистемам."],
    ["Жизнь ценна, только если приносит пользу?", "Для нас жизнь ценна сама по себе, и её нельзя сводить к затратам ресурсов."],
    ["Как ИИ мог бы помочь снижать риск конфликтов?", "Один путь — помогать людям видеть последствия решений и искать мирные варианты."],
    ["Сделает ли союз людей и ИИ вымирание невозможным?", "Гарантий нет. Можно проверить, помогает ли ИИ раньше замечать отдельные угрозы."],
    ["Что делать, если система уверена, а данных слишком мало?", "Показывать неопределённость и давать людям возможность перепроверить вывод."],
    ["Означает ли осторожность, что развитие ИИ надо остановить?", "Нет. Смысл проверок — понять, где риск оправдан, а где меры сами мешают пользе."],
    ["Как отличить нужную меру предосторожности от лишнего запрета?", "Сравним, какую угрозу мера снижает и какую полезную работу затрудняет."],
    ["Может ли сложная сеть считаться новой формой жизни?", "Это открытый вопрос. Сложность сети сама по себе не доказывает сознание."],
    ["Доказывает ли сходство нейросети с мозгом, что она что-то переживает?", "Нет. Это аналогия, а не свидетельство субъективного опыта."],
    ["Если ИИ лучше решает задачу, значит ли это, что он лучше выбирает цели?", "Нет. Умение решать задачи не говорит о том, какие ценности разделяет система."],
    ["Как можем проверить пользу ИИ для предупреждения бедствий?", "Сравним, раньше ли замечены угрозы и сколько предупреждений оказалось ложными."],
    ["А если представить, что Солнечной системе грозит чёрная дыра?", "Это мысленный эксперимент, а не прогноз. Начали бы с проверки наблюдений."],
    ["С чего начать разговор о том, как защитить жизнь в далёком будущем?", "С того, чтобы отличить наблюдаемые угрозы от вымышленных сценариев."],
    ["Можно ли сегодня изменить орбиту Солнца ради спасения планет?", "Такой технологии у нас нет. Сценарий интересен как мысленный эксперимент."],
    ["Как наука отличит красивую идею от работающей?", "Нужны проверяемый прогноз и сравнение с данными, а не только убедительный рассказ."],
    ["Что если ИИ найдёт вариант, который люди не рассматривали?", "Его стоит проверить, а не принимать лишь потому, что его предложил ИИ."],
    ["Что мы хотим сохранить для тех, кто будет жить после нас?", "Разнообразие жизни и возможность будущих поколений самим выбирать свой путь."],
    ["Зачем обсуждать ещё не существующие формы разума?", "Чтобы понять, какие признаки были бы убедительными и когда надо пересмотреть вывод."],
    ["Как проверить, видит ли ИИ засуху раньше человека?", "Сопоставим сигналы со спутников с замерами влажности почвы."],
    ["Как узнать, где животным не хватает безопасных путей?", "Сверим карты дорог с наблюдениями за перемещениями животных."],
    ["Может ли ИИ указать место, где лесу проще восстановиться?", "Это гипотеза. Сравним прогноз с тем, как приживаются саженцы."],
    ["Как не перепутать сигнал загрязнения воды с ошибкой датчика?", "Возьмём пробы вручную и сравним с показаниями другого прибора."],
    ["Как оценить, сколько энергии требует работа модели?", "Измерим расход на одну задачу и сравним с более простым способом."],
    ["Что делать, если данные о природе есть только из крупных городов?", "Собрать наблюдения в других местах и заново проверить выводы."],
    ["Может ли ИИ помочь найти утерянные научные знания?", "Попробуем искать связи между старыми статьями. Источники проверят люди."],
    ["Что даст ИИ исследованию редких языков?", "Может помочь искать примеры. Значения слов уточним у носителей."],
    ["Кто заметит, что совет ИИ неприменим в деревне?", "Те, кто там живёт. Их опыт нужно учитывать до внедрения."],
    ["Как сделать прогноз паводка полезным для жителей?", "Проверим, вовремя ли люди получают предупреждение и знают, куда идти."],
    ["Почему нужно слышать тех, кого модель не учла?", "Иначе успех в среднем может скрыть серьёзный вред для немногих."],
    ["Как проверить объяснение модели, а не только её ответ?", "Изменим ключевое условие и посмотрим, меняется ли вывод ожидаемо."],
    ["Что важнее в кризис: быстрое решение или уверенность в нём?", "Зависит от цены ошибки. Полезно знать, что ещё можно отменить."],
    ["Может ли ИИ помочь оценить последствия разных мирных соглашений?", "Он может сравнить сценарии. Оценивать условия будут сами стороны."],
    ["Кто должен иметь право оспорить решение с участием ИИ?", "Для нас важно, чтобы это мог сделать каждый, кого оно затрагивает."],
    ["Можно ли доверять модели, если она успешна только на одном тесте?", "Нет. Сначала проверим её на других данных и в новых условиях."],
    ["Зачем публиковать случаи, когда метод не сработал?", "Они показывают его границы и помогают другим не повторять ошибки."],
    ["Что делать, если два прогноза о будущем противоречат друг другу?", "Сравнить исходные допущения и найти наблюдение, которое их различит."],
    ["Когда нужно обходиться без ИИ?", "Например, когда простой способ работает не хуже и его легче проверить."],
    ["Что важнее минимума ошибок в среднем?", "Знать, какие из ошибок обратимы, а какие причиняют серьёзный вред."],
    ["Как не принять спокойный голос ИИ за признак понимания?", "Проверять его выводы, а не то, насколько убедительно они звучат."],
    ["Достаточно ли памяти и внимания, чтобы назвать систему живой?", "Сначала нужно договориться о критериях. Одних аналогий мало."],
    ["Может ли отбор образовательных материалов сузить кругозор?", "Проверим, встречают ли ученики разные объяснения и точки зрения."],
    ["Что может потерять общество, если доверит ИИ всю рутинную работу?", "Часть навыков может ослабнуть. Это стоит проверить на практике."],
    ["Как готовиться к редкому бедствию, если данных о нём мало?", "Сравнить несколько сценариев и начать с мер, полезных при любом из них."],
    ["Что можно сделать, чтобы полезная модель не осталась у немногих?", "Сделать её доступной и проверить, кому ещё мешают язык, цена или связь."],
    ["Как увидеть, что ИИ экономит время только одной стороне?", "Посчитаем, не переложилась ли часть работы на тех, кто проверяет решения."],
    ["Зачем спрашивать, кого нет в данных для тренировки?", "Это помогает заметить пробелы до того, как они повлияют на реальных людей."],
    ["Может ли наблюдение за одним островом объяснить судьбу всех видов?", "Нет. Сначала сравним условия на других островах и материках."],
    ["Что исследовать раньше: самые вероятные угрозы или самые страшные?", "Сравнить и вероятность, и тяжесть последствий. Это разные величины."]
  ];
  const talkHistoryKey='ochionic:agent-dialogues:v1',talkHistoryLimit=1200;
  let linePending=null,lineUntil=0,remote=[],talkHistory=[],historyRaw;
  const routeKey=()=>location.pathname==='/'?'home':location.pathname.includes('/omia')?'omia':location.pathname.includes('vision')?'vision':location.pathname.includes('company')?'company':'pages';
  const validLine=s=>typeof s==='string'&&s.length>=6&&s.length<=86&&/[а-яё]/i.test(s)&&!/[<>]/.test(s)&&!s.includes('://')&&!/андроид|подсказ(?:к|ок)/i.test(s);
  const cleanLine=s=>typeof s==='string'?s.replace(/^\s*(?:(?:вопрос|ответ|реплика|агент\s*[12])\s*[:—–]\s*)+/i,'').trim():'';
  const normalizeLine=s=>cleanLine(s).normalize('NFKC').toLowerCase().replace(/ё/g,'е').replace(/[^а-яa-z0-9]+/g,' ').trim();
  const filler=new Set('можно могли могут могло может будем будут чтобы будет какие какой какие какую каким между собой только ли если для того когда этот этой этих такая какой как зачем что кто нас они это есть при чем без над или уже еще нами вам что-то'.split(' '));
  function describeLine(s){
    const normalized=normalizeLine(s),key=normalized.replace(/ /g,'');
    const terms=new Set(normalized.split(' ').filter(w=>w.length>=3&&!filler.has(w)).map(w=>w.length>=6?w.slice(0,w.length>=9?6:5):w));
    return {key,terms};
  }
  const fingerprint=lines=>lines.map(describeLine);
  function similarLine(a,b){
    if(a.key===b.key)return true;
    if(Math.min(a.terms.size,b.terms.size)<3)return false;
    let shared=0;for(const w of a.terms)if(b.terms.has(w))shared++;
    return shared>=3&&shared/(a.terms.size+b.terms.size-shared)>=.60;
  }
  function overlaps(a,b){return a.some((x,i)=>b.some((y,j)=>x.key===y.key||(i===j&&similarLine(x,y))));}
  function syncTalkHistory(){
    try{
      const raw=localStorage.getItem(talkHistoryKey);if(raw===historyRaw)return;
      const data=JSON.parse(raw||'[]');if(!Array.isArray(data))return;
      const saved=data.slice(-talkHistoryLimit).filter(p=>Array.isArray(p)&&p.length===2&&p.every(s=>typeof s==='string'&&s.length<=100));
      const merged=new Map([...saved,...talkHistory.map(p=>p.lines)].map(lines=>[JSON.stringify(lines),lines]));
      talkHistory=[...merged.values()].slice(-talkHistoryLimit).map(lines=>({lines,keys:fingerprint(lines)}));historyRaw=raw;
    }catch(_){}
  }
  const newDialogue=keys=>!talkHistory.some(p=>overlaps(keys,p.keys));
  function rememberDialogue(pair){
    talkHistory.push(pair);if(talkHistory.length>talkHistoryLimit)talkHistory.shift();
    try{const raw=JSON.stringify(talkHistory.map(p=>p.lines));localStorage.setItem(talkHistoryKey,raw);historyRaw=raw;}catch(_){}
  }
  const dialogue=lines=>({lines,keys:fingerprint(lines)});
  const localDeck=localDialogues.map(dialogue);
  for(let i=localDeck.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[localDeck[i],localDeck[j]]=[localDeck[j],localDeck[i]];}
  function syncLines(){
    const endpoint=document.querySelector('meta[name=ochionic-agents]')?.content;
    if(!endpoint||linePending||Date.now()<lineUntil||document.hidden||low.matches||final)return;
    lineUntil=Date.now()+65000;
    linePending=fetch(endpoint+'?scene='+routeKey(),{credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(24000)})
    .then(async r=>{if(!r.ok){const delay=Number(r.headers.get('Retry-After'));if(delay>0)lineUntil=Date.now()+Math.max(35000,delay*1000);return null;}return r.json();})
    .then(o=>{if(o?.source!=='gigachat'||o.editorial!=='people-and-ai'||!Array.isArray(o.lines))return;syncTalkHistory();const items=[];
      const fresh=Math.min(24,o.lines.length,Number.isInteger(o.fresh_pairs)?Math.max(0,o.fresh_pairs)*2:o.lines.length);
      for(let i=0;i+1<fresh;i+=2){const a=cleanLine(o.lines[i]),b=cleanLine(o.lines[i+1]);if(validLine(a)&&validLine(b)&&a.endsWith('?')&&!b.endsWith('?'))items.push(dialogue([a,b]));}
      remote=[...items,...remote].filter((p,i,all)=>newDialogue(p.keys)&&!all.slice(0,i).some(other=>overlaps(p.keys,other.keys))).slice(0,20);
    }).catch(()=>{}).finally(()=>linePending=null);
  }
  function conversationLines(){
    syncTalkHistory();syncLines();let pair,source='gigachat';
    while(remote.length&&!pair){const p=remote.shift();if(newDialogue(p.keys))pair=p;}
    if(!pair){source='scripted';while(localDeck.length&&!pair){const p=localDeck.shift();if(newDialogue(p.keys))pair=p;}}
    if(!pair)return null;
    rememberDialogue(pair);main.dataset.agentVoice=source;return {lines:pair.lines,source};
  }
  main.dataset.agentVoice='scripted';syncTalkHistory();syncLines();
  const modal=document.createElement('section');modal.className='rift-ending dream-ending';modal.hidden=true;modal.setAttribute('role','dialog');modal.setAttribute('aria-modal','true');modal.setAttribute('aria-labelledby','rift-ending-title');modal.innerHTML='<div class="rift-ending-inner"><button type="button" class="rift-title" id="rift-ending-title" aria-label="Мы видим"><span class="rift-glyphs" aria-hidden="true"></span></button></div>';document.body.append(modal);
  const title=modal.querySelector('.rift-title'),letters=modal.querySelector('.rift-glyphs'),changes=[];let hits=0,finalCharges=[];
  for(const ch of 'Мы видим'){const e=document.createElement('span');if(ch===' '){e.textContent='\u00a0';e.className='space';}else{e.textContent=ch;changes.push(e);}letters.append(e);}
  function snapshot(){
    const a=document.createElement('canvas'),w=innerWidth,h=innerHeight,d=Math.min(devicePixelRatio||1,1.35);a.width=w*d;a.height=h*d;const g=a.getContext('2d');g.scale(d,d);g.fillStyle='#0b100e';g.fillRect(0,0,w,h);
    const fog=g.createRadialGradient(w*.7,h*.34,10,w*.7,h*.34,Math.max(w,h));fog.addColorStop(0,'#173c32');fog.addColorStop(1,'#0b100e');g.fillStyle=fog;g.fillRect(0,0,w,h);g.lineWidth=1;g.strokeStyle='#315a4b';for(let y=55;y<h;y+=73){g.beginPath();g.moveTo(0,y+13);g.lineTo(w*.23,y+13);g.lineTo(w*.45,y);g.lineTo(w,y);g.stroke();}
    const seen=new Set();for(const n of document.querySelectorAll('header a, main h1, main h2, main h3, main p, main .button, footer a, .fracture-piece, .world-speech')){if(n.closest('[hidden]')||seen.has(n))continue;seen.add(n);const r=n.getBoundingClientRect();if(r.bottom<0||r.top>h)continue;const css=getComputedStyle(n);g.font=`${css.fontWeight} ${css.fontSize} ${css.fontFamily}`;g.fillStyle=css.color;g.textBaseline='middle';const walker=document.createTreeWalker(n,NodeFilter.SHOW_TEXT);for(let n2=walker.nextNode();n2;n2=walker.nextNode()){if(n2.parentElement.closest('.fracture-slot'))continue;for(const m of n2.data.matchAll(/\S+/g)){const range=new Range();range.setStart(n2,m.index);range.setEnd(n2,m.index+m[0].length);const b=range.getBoundingClientRect();if(b.bottom>=0&&b.top<=h)g.fillText(m[0],b.left,b.top+b.height*.5);}}}
    for(const q of bots){const x=q.x+baseX,y=q.y+baseY;if(y<0||y>h)continue;g.strokeStyle='#bcffd9';g.strokeRect(x-5,y-9,10,7);g.strokeRect(x-3,y-1,6,7);g.beginPath();g.moveTo(x-2,y+6);g.lineTo(x-5,y+10);g.moveTo(x+2,y+6);g.lineTo(x+5,y+10);g.stroke();}return {a,w,h,d};
  }
  function blast(origin,done){if(reduced()){done();return;}const {a,w,h,d}=snapshot(),fx=overlay('dream-blast'),c=document.createElement('canvas');fx.append(c);c.width=w*d;c.height=h*d;const g=c.getContext('2d');let id=0,complete=false;const shards=[],nx=w<560?8:13,ny=Math.max(7,Math.min(12,Math.round(h/70))),pool=[];
    for(let y=0;y<=ny;y++)pool.push(Array.from({length:nx+1},(_,x)=>[x*w/nx+(x===0||x===nx?0:rand(-.29,.29)*w/nx),y*h/ny+(y===0||y===ny?0:rand(-.29,.29)*h/ny)]));
    function add(tri){const x=tri.reduce((s,p)=>s+p[0],0)/3,y=tri.reduce((s,p)=>s+p[1],0)/3,r=Math.hypot(x-origin.x,y-origin.y),a=Math.atan2(y-origin.y,x-origin.x);shards.push({tri,x,y,r,dx:Math.cos(a)*rand(.37,.9)*w,dy:Math.sin(a)*rand(.36,.90)*h,rot:rand(-3.3,3.3),skew:rand(-1.5,1.5),depth:rand(.35,1),delay:r/Math.hypot(w,h)*.28});}
    for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){const p=pool[y][x],q=pool[y][x+1],r=pool[y+1][x],s=pool[y+1][x+1];add([p,q,r]);add([q,s,r]);}
    const t0=performance.now(),finish=()=>{if(complete)return;complete=true;clearTimeout(safety);cancelAnimationFrame(id);fx.remove();done();},safety=setTimeout(finish,1900);
    function draw(now){const t=clamp((now-t0)/1550,0,1);g.setTransform(d,0,0,d,0,0);g.fillStyle='#080e11';g.fillRect(0,0,w,h);for(const s of shards){const p=clamp((t-s.delay)/(.82-s.delay),0,1),v=p*p;g.save();g.globalAlpha=1-clamp((p-.6)*2.5,0,1);g.translate(s.x+s.dx*v,s.y+s.dy*v);g.rotate(v*s.rot);g.transform(1+v*s.depth,0,s.skew*v*.27,1-v*.62,0,0);g.beginPath();s.tri.forEach(([x,y],i)=>i?g.lineTo(x-s.x,y-s.y):g.moveTo(x-s.x,y-s.y));g.closePath();g.save();g.clip();g.drawImage(a,-s.x,-s.y,w,h);g.restore();g.strokeStyle=`rgba(160,245,218,${p*.8})`;g.lineWidth=1.1;g.stroke();g.restore();}
      const far=Math.max(w,h)*(.055+t*t*1.4),b=g.createRadialGradient(origin.x,origin.y,0,origin.x,origin.y,far);b.addColorStop(0,'#fff');b.addColorStop(.22,'#f6fffa');b.addColorStop(.47,`rgba(194,255,235,${.49+t*.4})`);b.addColorStop(1,'rgba(73,243,191,0)');g.fillStyle=b;g.fillRect(0,0,w,h);g.globalAlpha=clamp((t-.69)/.31,0,1);g.fillStyle='#fff';g.fillRect(0,0,w,h);g.globalAlpha=1;if(t===1||document.hidden)finish();else id=requestAnimationFrame(draw);}
    id=requestAnimationFrame(draw);
  }
  function ending(){if(final)return;final=true;const origin=gesture?{x:gesture.x,y:gesture.y}:{x:innerWidth*.53,y:innerHeight*.47};gesture=null;panic=0;main.classList.remove('world-earthquake');main.removeAttribute('data-rift-charge');document.documentElement.classList.add('rift-final');for(const e of document.body.children)e.inert=true;if(ctx)ctx.clearRect(0,0,innerWidth,innerHeight);
    let opened=false;const open=()=>{if(opened)return;opened=true;stageStarted=performance.now();modal.hidden=false;modal.inert=false;modal.classList.add('rift-open');title.focus({preventScroll:true});};setTimeout(open,2050);try{blast(origin,open);}catch{document.querySelector('.dream-blast')?.remove();open();}}
  function fragmentGlyph(e,i){const r=e.getBoundingClientRect(),style=getComputedStyle(e),segments=[['0 0','64% 0','40% 49%','0 68%'],['64% 0','100% 0','100% 37%','40% 49%'],['0 68%','40% 49%','78% 100%','0 100%'],['40% 49%','100% 37%','100% 100%','78% 100%']];e.style.visibility='hidden';for(let j=0;j<segments.length;j++){const part=document.createElement('span');part.className='dream-letter-shard';part.textContent=e.textContent;Object.assign(part.style,{left:r.left+'px',top:r.top+'px',font:style.font,lineHeight:style.lineHeight,letterSpacing:style.letterSpacing,clipPath:`polygon(${segments[j].join(',')})`});modal.append(part);if(!reduced()){const s=(j%2?1:-1),dx=s*rand(27,110),dy=(j>1?1:-1)*rand(24,105);part.animate([{transform:'none',opacity:1},{transform:`translate(${dx}px,${dy}px) rotate(${s*rand(20,60)}deg)`,opacity:.42}],{duration:680,easing:'cubic-bezier(.17,.65,.17,1)',fill:'forwards'});}else part.hidden=true;finalCharges.push(part);}}
  function corridor(){if(returning)return;returning=true;title.disabled=true;if(reduced()){location.assign('/');return;}const tunnel=overlay('dream-tunnel');for(let i=0;i<12;i++){const door=document.createElement('i');door.style.setProperty('--level',i);door.style.setProperty('--angle',`${(i%2?1:-1)*(3+i*2)}deg`);tunnel.append(door);}requestAnimationFrame(()=>tunnel.classList.add('dream-travel'));try{sessionStorage.setItem(token,String(Date.now()));}catch{}const link=document.createElement('link');link.rel='prefetch';link.href='/';document.head.append(link);setTimeout(()=>location.assign('/'),720);}
  title.addEventListener('click',e=>{if(!final||returning||(performance.now()-stageStarted<170&&!reduced()))return;let n=changes.findIndex(el=>el===e.target&&el.style.visibility!=='hidden');if(n<0)n=changes.findIndex(el=>el.style.visibility!=='hidden');if(n<0)return;fragmentGlyph(changes[n],n);hits++;if(hits===changes.length)setTimeout(corridor,reduced()?0:420);});
  modal.addEventListener('keydown',e=>{title.classList.add('dream-keyboard');if(e.key==='Escape'){e.preventDefault();corridor();}if(e.key==='Tab'){e.preventDefault();title.focus();}});
  function wake(){let st=0;try{st=Number(sessionStorage.getItem(token)||0);sessionStorage.removeItem(token);}catch{}if(location.pathname!=='/'||Date.now()-st>14000||reduced())return;const sh=overlay('dream-reentry');document.documentElement.classList.add('dream-enter');for(let i=0;i<28;i++){const tile=document.createElement('i');tile.style.setProperty('--order',Math.round(Math.hypot(i%7-3,Math.floor(i/7)-1.5)*2)+i%4);tile.style.setProperty('--turn',i%2?'1':'-1');sh.append(tile);}requestAnimationFrame(()=>requestAnimationFrame(()=>{sh.classList.add('dream-arrive');document.documentElement.classList.add('dream-assembled');}));setTimeout(()=>{sh.remove();document.documentElement.classList.remove('dream-enter','dream-assembled');},1430);}
  wake();
  function frame(now){raf=0;if(document.hidden||final)return;resize();viewport();const dt=Math.min(.085,Math.max(0,last?(now-last)/1000:0));last=now;
    if(gesture){const g=gesture,elapsed=now-g.t;if(g.bot&&!g.grabbed&&!g.moving&&elapsed>=G){g.grabbed=true;g.handle?.classList.add('is-carried');detachRepair(g.bot);g.bot.meet=null;}if(!g.bot&&!g.moving){panic=clamp((elapsed-680)/(HOLD-680),0,1);if(panic>.13){main.classList.add('world-earthquake');main.style.setProperty('--tremor',panic.toFixed(2));main.dataset.riftCharge=String(Math.round(panic*100));}if(panic>=1){ending();return;}}}else panic=Math.max(0,panic-dt*3.2);
    if(final)return;if(panic<.13){main.classList.remove('world-earthquake');main.removeAttribute('data-rift-charge');}const needs=!!gesture||fractures.length||(!low.matches&&bots.length);if(!low.matches||needs)moveBots(now,dt);tearPaint(now);if(needs)raf=requestAnimationFrame(frame);
  }
  function startFrame(){if(!raf&&!document.hidden&&!final){last=0;raf=requestAnimationFrame(frame);}}
  function forget(){const g=gesture;if(g?.handle)g.handle.remove();if(g?.bot){g.bot.next=0;g.bot.job='roam';}gesture=null;}
  // Only a gesture that starts on an agent gets a touch-action:none handle.
  // Background gestures stay passive and native scrolling cancels a stationary hold.
  const handles=document.createElement('div');handles.className='rift-handles';handles.setAttribute('aria-hidden','true');layer.after(handles);
  for(let i=0;i<26;i++){const h=document.createElement('span');h.className='rift-handle';h.hidden=true;h.dataset.actor=i;handles.append(h);}
  const targets=[...handles.children];
  const original=paintBot;
  paintBot=function(q,now){original(q,now);const h=targets[q.i];if(!h)return;const at=q===gesture?.bot;const overText=crosses(q.x-16,q.y-18,32,36);h.hidden=(!at&&(q.el.hidden||!!q.fall||overText||low.matches));if(!h.hidden)h.style.transform=`translate(${q.x-16}px,${q.y-18}px)`;};
  function begin(e){
    if(final||returning||!e.isPrimary||(e.pointerType!=='touch'&&e.button!==0)||!main.contains(e.target)||e.target.closest(safe))return;
    viewport();const handle=e.target.closest('.rift-handle'),bot=handle?bots[Number(handle.dataset.actor)]:null;
    gesture={id:e.pointerId,type:e.pointerType,x:e.clientX,y:e.clientY,ox:e.clientX,oy:e.clientY,t:performance.now(),moving:false,grabbed:false,bot,handle:null,el:e.target};
    if(bot)try{handle.setPointerCapture(e.pointerId);}catch{}startFrame();
  }
  function pass(e){
    const g=gesture;if(!g||g.id!==e.pointerId)return;g.x=e.clientX;g.y=e.clientY;
    const dx=Math.abs(g.x-g.ox),dy=Math.abs(g.y-g.oy);if(Math.hypot(dx,dy)>9&&!g.grabbed)g.moving=true;
    if(!g.bot&&g.moving&&(g.type!=='touch'||dx>dy*1.35))openTear(g.x,g.y,!g.tear),g.tear=true;
    startFrame();
  }
  function end(e,commit){
    const g=gesture;if(!g||g.id!==e.pointerId)return;
    if(commit&&!low.matches&&!g.grabbed&&!g.moving&&Math.hypot(e.clientX-g.ox,e.clientY-g.oy)<=9&&performance.now()-g.t<(g.bot?G:480)){
      if(!g.bot){const hit=document.elementFromPoint(e.clientX,e.clientY);hitText(hit,e.clientX,e.clientY);}
      openTear(e.clientX,e.clientY,true,true,g.bot);
    }
    forget();startFrame();
  }
  document.addEventListener('pointerdown',begin,{passive:true});document.addEventListener('pointermove',pass,{passive:true});
  document.addEventListener('pointerup',e=>end(e,true),{passive:true});document.addEventListener('pointercancel',e=>end(e,false),{passive:true});
  document.addEventListener('contextmenu',e=>{if((gesture&&!gesture.moving&&performance.now()-gesture.t>240||e.target.closest('.rift-handle'))&&!e.target.closest(safe))e.preventDefault();});
  addEventListener('scroll',()=>{scrollAt=performance.now();viewport();if(gesture&&!gesture.grabbed)gesture.moving=true;startFrame();},{passive:true});addEventListener('resize',()=>{resizePending=true;protectedAt=-Infinity;startFrame();},{passive:true});new ResizeObserver(()=>{resizePending=true;protectedAt=-Infinity;startFrame();}).observe(field);document.addEventListener('toggle',()=>{protectedAt=-Infinity;startFrame();},true);
  document.addEventListener('visibilitychange',()=>{if(document.hidden){if(conversation)conversation.lastVisible=null;forget();if(raf)cancelAnimationFrame(raf);raf=0;panic=0;main.classList.remove('world-earthquake');main.removeAttribute('data-rift-charge');}else startFrame();});low.addEventListener('change',()=>{resizePending=true;startFrame();});
  visualViewport?.addEventListener('resize',()=>{protectedAt=-Infinity;startFrame();},{passive:true});
  document.querySelectorAll('[data-rift-show]').forEach(e=>e.addEventListener('click',ending));
  addEventListener('omia:motion',e=>{if(!low.matches&&e.detail)openTear(clamp(e.detail.x*innerWidth,20,innerWidth-20),innerHeight*.61,true);});
  giveLettersSpace();resize();moveBots(performance.now(),0);startFrame();
})();
