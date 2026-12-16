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
  const rows=[];let conversation=null,W=0,H=0,baseX=0,baseY=0,last=0,raf=0,nextTalk=performance.now()+900,gesture=null,final=false,returning=false,stageStarted=0,panic=0,lastTear=0,resizePending=true;
  const G=560,HOLD=5100,LIFE=1650,TAU=Math.PI*2;
  function mapShape(name,attrs,cls){const s=document.createElementNS(ns,name);for(const [k,v] of Object.entries(attrs))s.setAttribute(k,v);if(cls)s.setAttribute('class',cls);map.append(s);}
  function viewport(){const r=field.getBoundingClientRect();baseX=r.left;baseY=r.top;}
  function resize(){viewport();if(!resizePending)return;resizePending=false;W=field.clientWidth;H=field.clientHeight;if(!W||!H)return;const d=Math.min(devicePixelRatio||1,2);canvas.width=Math.ceil(innerWidth*d);canvas.height=Math.ceil(innerHeight*d);ctx?.setTransform(d,0,0,d,0,0);map.replaceChildren();map.setAttribute('viewBox',`0 0 ${W} ${H}`);const r=W-22,l=19;let a=`M ${r} 0`,b=`M ${l} 0`;rows.length=0;const blocks=[...main.children].filter(e=>e!==field&&e!==layer);for(const e of blocks){const y=e.getBoundingClientRect().top-baseY+e.offsetHeight*.71;if(y>60&&y<H-25)rows.push(y);}const step=Math.max(140,Math.min(280,H/Math.ceil(H/240)));for(let y=step,i=1;y<H+step;i++,y+=step){const ay=Math.min(y,H),f=y-step;const ax=i%2?r:l+W*.15,bx=i%2?l+W*.11:r-8;a+=` Q ${r} ${f+step*.67} ${ax} ${ay}`;b+=` Q ${l} ${f+step*.58} ${bx} ${ay}`;if(ay<H-10){mapShape('circle',{cx:ax,cy:ay,r:4},'rail-node');mapShape('circle',{cx:bx,cy:ay,r:4},'rail-node');}}mapShape('path',{d:a},'rail-main');mapShape('path',{d:b},'rail-edge');for(const y of rows){mapShape('path',{d:`M 0 ${y+16} H ${W*.19} Q ${W*.24} ${y+16} ${W*.27} ${y} H ${W*.78} Q ${W*.82} ${y} ${W*.86} ${y-15} H ${W}`},'rail-edge');mapShape('circle',{cx:W*.78,cy:y,r:4},'rail-node');}
    const n=clamp(Math.ceil(H/225)+6,10,26);while(bots.length>n){const q=bots.pop();q.el.remove();q.speech.remove();q.tail.remove();q.moodEl.remove();}while(bots.length<n){const i=bots.length,el=document.createElement('span'),speech=document.createElement('span');el.className='world-bot';el.innerHTML=mark;speech.className='world-speech';speech.hidden=true;const tail=document.createElementNS(ns,'path'),moodEl=document.createElement('span');moodEl.className='world-mood';moodEl.hidden=true;tails.append(tail);tail.style.display='none';layer.append(el,speech,moodEl);const x=clamp((i%3===0?W*.80:i%3===1?W*.32:W*.62)+rand(-W*.12,W*.12),18,W-18),y=clamp(i<4?70+i*81:(i-.2)*H/n,25,H-20);bots.push({el,speech,tail,moodEl,moodAt:performance.now()+rand(i%4===0?2400:5000,13500),i,x,y,vx:0,vy:0,tx:x,ty:y,next:0,fall:0,job:'roam',fix:null,face:1,meet:null,asideUntil:0});}for(const q of bots){q.x=clamp(q.x,16,W-16);q.y=clamp(q.y,19,H-19);}}
  const foreground='h1,h2,h3,h4,h5,h6,p,li,dt,dd,figcaption,blockquote';
  const controls='a,button,input,textarea,select,summary,label,[role=button],iframe,img,video,audio,[contenteditable]';
  const glyphs=[],glyphGroups=new Map(),movingLetters=new Set();
  let protectedAt=-Infinity,protectedBoxes=[],controlBoxes=[],viewTop=0,viewBottom=0,headHeight=25,placed=[];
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
  function positionSpeech(q,kind){
    const w=q.speech.offsetWidth,h=q.speech.offsetHeight,lo=Math.max(6,viewTop-baseY+5),hi=Math.min(H-h-7,viewBottom-baseY-h-6);
    if(!w||!h||hi<lo)return false;
    const x0=q.x,y0=q.y-headHeight/2-3,others=bots.filter(b=>b!==q&&!b.el.hidden).map(b=>[b.x-10,b.y-13,b.x+10,b.y+12]);
    const occupied=[...placed.map(o=>o.box),...others],obstacles=[...protectedBoxes,...occupied];
    const options=[];const add=(x,y,side,gap,bias)=>{
      x=Math.round(clamp(x,6,W-w-6));y=Math.round(y);if(y<lo||y>hi)return;
      let sx,sy;if(side==='up'){sx=clamp(x0,x+6,x+w-6);sy=y+h;}else if(side==='left'){sx=x+w;sy=clamp(y0,y+6,y+h-6);}else{sx=x;sy=clamp(y0,y+6,y+h-6);}
      const box=[x-3,y-3,x+w+3,y+h+3];if(x0<7||x0>W-7||y0<lo-2||y0>viewBottom-baseY||obstacles.some(b=>overlap(box,b))||placed.some(o=>!edgePath(o.sx,o.sy,o.tx,o.ty,[box])))return;
      if(!edgePath(sx,sy,x0,y0,obstacles))return;
      const dx=x0-sx,dy=y0-sy,d=Math.hypot(dx,dy);if(d<7||d>(kind==='main'?106:78))return;
      const addStable=q.bubbleSide===side?0:12;
      options.push({x,y,side,sx,sy,d,box,score:d+Math.abs(bias)*14+(side==='up'?0:10)+addStable});
    };
    for(const gap of [8,14,24,38,53,70,89]){
      for(const bias of [0,-.2,.2,-.37,.37])add(x0-w*(.5+bias),y0-gap-h,'up',gap,bias);
      if(gap<=53)for(const bias of [.18,.47,.77]){add(x0-gap-w,y0-h*bias,'left',gap,bias-.47);add(x0+gap,y0-h*bias,'right',gap,bias-.47);}
    }
    if(!options.length)return false;options.sort((a,b)=>a.score-b.score);
    const {x,y,side,sx,sy,d,box}=options[0],ux=(x0-sx)/d,uy=(y0-sy)/d,bx=x0-ux*5,by=y0-uy*5;
    q.bubbleSide=side;q.speech.style.transform=`translate(${x}px,${y}px)`;
    q.tail.style.display='';q.tail.setAttribute('d',`M${sx},${sy} L${bx},${by} M${bx-uy*2.7},${by+ux*2.7} L${x0},${y0} L${bx+uy*2.7},${by-ux*2.7} Z`);
    q.tail.dataset.tipX=x0;q.tail.dataset.tipY=y0;placed.push({box,sx,sy,tx:x0,ty:y0});return true;
  }
  const pairKey=(a,b)=>a.i<b.i?`${a.i}-${b.i}`:`${b.i}-${a.i}`;
  const pairUse=new Map();
  function pairCost(a,b){return (a.spoken||0)*125+(b.spoken||0)*125+(pairUse.get(pairKey(a,b))||0)*260;}
  function mobileMeeting(available){
    if(W>920||available.length<2)return null;
    const left=clamp(W*.5,66,W-66),top=Math.max(68,viewTop-baseY+80),bottom=Math.min(H-27,viewBottom-baseY-38);
    const stage=main.querySelector('.hero');
    if(stage){const bounds=stage.getBoundingClientRect(),space=parseFloat(getComputedStyle(stage).paddingBottom);
      if(space>=170){const y=bounds.bottom-baseY-24,sideY=y-71;
        if(y>=top&&y<=bottom+12){const candidates=[...available].sort((a,b)=>Math.hypot(a.x-left,a.y-y)-Math.hypot(b.x-left,b.y-y)+(a.spoken||0)*120-(b.spoken||0)*120);const [a,b]=candidates;
          return {a,b,key:pairKey(a,b),x:left,y,sideY};}
      }
    }
    let fallback=null;
    for(let y=bottom;y>=top;y-=8){
      if(crosses(left-Math.min(99,W*.26),y-92,Math.min(198,W*.52),108))continue;
      if(!awayFromText(left-30,y)||!awayFromText(left+30,y))continue;
      let best=Infinity,choice=null;
      for(const a of available)for(const b of available){
        if(a===b)continue;const da=Math.hypot(a.x-left+30,a.y-y),db=Math.hypot(b.x-left-30,b.y-y);
        const score=da+db+pairCost(a,b);
        if(da<365&&db<365&&score<best){best=score;choice={a,b,key:pairKey(a,b),x:left,y};}
      }
      if(choice){if(!fallback)fallback=choice;const l=clamp(W*.17,43,125);if(!crosses(l-45,y-134,90,90)&&!crosses(W-l-45,y-134,90,90))return choice;}
    }
    return fallback;
  }
  const asides=['Сравним с простым вариантом.','Сначала проверим гипотезу.','Выбор остаётся за человеком.','Проверим на новых задачах.','Считаем ошибки, а не обещания.','Проверим, когда лучше промолчать.','Один пример — ещё не вывод.','Контекст нужен не всегда.'];
  let asideIndex=0,asideAt=0;
  const moodText={heart:'♥',sleep:'Zz',curious:'?',spark:'✦',surprised:'!'};
  function paintBot(q,now){
    const y=q.y+baseY,visible=y>=-80&&y<=innerHeight+85;
    q.el.hidden=!visible;q.el.dataset.job=q.job;q.el.dataset.x=Math.round(q.x);q.el.dataset.y=Math.round(q.y);
    if(q.el.hidden){q.moodEl.hidden=true;return;}
    q.el.style.transform=`translate(${q.x}px,${q.y}px) translate(-50%,-50%) scaleX(${q.face})`;
    q.el.classList.toggle('in-text',crosses(q.x-8,q.y-10,16,20));
    q.el.classList.toggle('by-control',crosses(q.x-10,q.y-13,20,26,controlBoxes));
    if(!low.matches){
      if(q.job==='flee'||q.job==='panic')setMood(q,'surprised',now,650);
      else if(q.job==='carry')setMood(q,'spark',now,450);
      else if(q.job==='roam'&&now>=q.moodAt){const mode=['heart','sleep','curious','spark'][(q.i+(q.moodTurn||0))%4];q.moodTurn=(q.moodTurn||0)+1;setMood(q,mode,now,mode==='sleep'?2350:1650);q.moodAt=now+rand(9000,19000);}
    }
    const active=!low.matches&&q.moodUntil>now&&q.mood&&!(q.meet?.started!=null)&&q.asideUntil<now;
    q.el.dataset.mood=active?q.mood:'';q.moodEl.hidden=!active;
    if(active){q.moodEl.dataset.kind=q.mood;q.moodEl.textContent=moodText[q.mood];q.moodEl.style.transform=`translate(${q.x+9}px,${q.y-20}px)`;}
  }
  function setMood(q,mood,now,ms){q.mood=mood;q.moodUntil=now+ms;}
  function speak(q,line,kind,turn,source){
    const el=q.speech;el.hidden=false;el.dataset.kind=kind;el.dataset.turn=turn;el.dataset.source=source;
    if(el.textContent!==line)el.textContent=line;
    if(!positionSpeech(q,kind)){el.hidden=true;return false;}return true;
  }
  function assignSideSpeakers(m,visible){
    m.sides=[];
    for(const direction of [-1,1]){
      const x=direction<0?clamp(W*.16,43,125):W-clamp(W*.16,43,125),y=m.sideY??m.y-66;
      if(y+baseY<viewTop+63)continue;
      const q=visible.filter(q=>q!==m.a&&q!==m.b&&!q.fix&&!q.side&&q!==gesture?.bot).sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y))[0];
      if(q){q.side={m,x,y,line:asides[asideIndex++%asides.length]};q.asideUntil=0;m.sides.push(q);}
    }
  }
  function paintTalk(now,visible){
    placed=[];const shown=new Set();
    if(!panic&&!final&&!low.matches){
      const m=conversation,dt=m?.started==null?-1:now-m.started;
      if(dt>=0&&dt<5800){const turn=dt<2900?0:1,q=turn===0?m.a:m.b;
        if(!q.el.hidden&&q.job==='meet'&&speak(q,m.lines[turn],'main',turn?'reply':'question',m.source))shown.add(q);
      }
      if(dt>=0&&dt<5800)for(const q of m.sides||[]){
        if(q.side?.m===m&&q!==gesture?.bot&&!q.fix&&!q.el.hidden&&Math.hypot(q.x-q.side.x,q.y-q.side.y)<42&&speak(q,q.side.line,'aside','aside','scripted')){q.moodEl.hidden=true;shown.add(q);}
      }
      if(now>=asideAt&&(dt>=0||!m)){
        const pool=visible.filter(q=>!q.meet&&!q.side&&!q.fix&&!q.el.hidden&&q!==gesture?.bot&&q.y+baseY>viewTop+52&&q.y+baseY<viewBottom-20);
        const limit=Math.max(0,(W<720?2:3)-(m?.sides?.length||0));let n=0;
        pool.sort((a,b)=>(a.asideSpoken||0)-(b.asideSpoken||0)||Math.abs(a.y+baseY-innerHeight*.53)-Math.abs(b.y+baseY-innerHeight*.53));
        for(const q of pool.slice(0,limit?pool.length:0)){const line=asides[asideIndex%asides.length];
          if(speak(q,line,'aside','aside','scripted')){q.aside=line;q.asideUntil=now+3500;q.asideSpoken=(q.asideSpoken||0)+1;q.moodEl.hidden=true;shown.add(q);asideIndex++;if(++n>=limit)break;}
        }
        asideAt=now+(n?3700:480);
      }
      for(const q of visible)if(q.asideUntil>now&&!q.meet&&!q.side&&!q.fix&&q!==gesture?.bot&&!shown.has(q)&&!q.el.hidden){
        if(speak(q,q.aside,'aside','aside','scripted'))shown.add(q);
      }
    }
    for(const q of bots)if(!shown.has(q)){q.speech.hidden=true;q.tail.style.display='none';}
  }
  function choose(q,now){
    q.tx=clamp(q.x+rand(-187,187),16,W-16);q.ty=clamp(q.y+rand(-190,190),19,H-19);q.next=now+rand(2400,4800);
  }
  function openTear(x,y,first=false){const now=performance.now();if(now-lastTear<22&&!first)return;lastTear=now;holes.push({x:x-baseX,y:y-baseY,t:now,first,r:first?12:rand(8,13),bend:rand(-4,4)});if(holes.length>127)holes.shift();}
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
    for(let i=fractures.length-1;i>=0;i--){const p=fractures[i];if(!p.slot.isConnected||now-p.state.last>23000||low.matches){restorePart(p);fractures.splice(i,1);continue;}
      const tau=clamp((now-p.born)/610,0,1),factor=1-Math.pow(1-tau,3),on=p.y+baseY>-130&&p.y+baseY<innerHeight+130;
      if(!on&&p.bot){p.bot.fix=null;p.bot=null;p.start=0;}const x=clamp(p.x+p.dx*factor,19,W-19),y=clamp(p.y+p.dy*factor,20,H-20);p.landX=x;p.landY=y;
      const r=p.slot.getBoundingClientRect();p.homeX=r.x+r.width/2-baseX;p.homeY=r.y+r.height/2-baseY;
      if(on&&!p.bot&&!panic&&tau>.9&&now-p.state.last>2600){const q=bots.filter(q=>!q.fix&&!q.meet&&!q.side&&q!==gesture?.bot).sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y))[0];if(q){p.bot=q;q.fix=p;q.meet=null;}}
      let cx=x,cy=y,rotation=p.spin*factor;
      if(p.start&&p.bot){const q=p.bot;cx=q.x;cy=q.y-17;rotation=p.spin*.22;const t=p.place&&now-p.state.last>2600?clamp((now-p.place)/295,0,1):0;if(t){cx+=(p.homeX-cx)*t;cy+=(p.homeY-cy)*t;rotation*=1-t;}if(t===1){restorePart(p);fractures.splice(i,1);continue;}}
      p.chip.style.transform=`translate(${cx+baseX}px,${cy+baseY}px) translate(-50%,-50%) rotate(${rotation}deg)`;p.chip.toggleAttribute('data-carried',!!p.start);p.chip.hidden=!on;
    }
  }
  function moveBots(now,dt){measureProtected(now);updateFractures(now);
    const y0=-baseY-65,y1=y0+innerHeight+130,visible=bots.filter(q=>q.y>=y0&&q.y<=y1);
    if(conversation){const m=conversation,{a,b}=m,near=dist(a,b)<105;
      if(final||panic||low.matches||!visible.includes(a)||!visible.includes(b)||a.fix||b.fix||a.meet!==m||b.meet!==m||gesture?.bot===a||gesture?.bot===b||(m.started==null?now>m.deadline:!near||now-m.started>=5800)){
        if(a.meet===m)a.meet=null;if(b.meet===m)b.meet=null;for(const q of m.sides||[])if(q.side?.m===m)q.side=null;conversation=null;nextTalk=now+(m.started==null?600:850);
      }else if(m.started==null&&near&&now>=m.earliest&&(!m.anchored||(Math.hypot(a.x-m.x+30,a.y-m.y)<11&&Math.hypot(b.x-m.x-30,b.y-m.y)<11))){m.started=now;const pair=conversationLines();m.lines=pair.lines;m.source=pair.source;a.spoken=(a.spoken||0)+1;b.spoken=(b.spoken||0)+1;pairUse.set(m.key,(pairUse.get(m.key)||0)+1);}
    }
    if(!conversation&&!final&&!panic&&now>nextTalk&&!low.matches){nextTalk=now+1400;
      const available=visible.filter(q=>!q.fix&&q!==gesture?.bot&&q.y+baseY>=Math.max(80,viewTop+25)&&q.y+baseY<innerHeight-35&&awayFromText(q.x,q.y));let best=Infinity,chosen=null;
      for(let i=0;i<available.length-1;i++)for(let j=i+1;j<available.length;j++){const a=available[i],b=available[j],d=dist(a,b),key=pairKey(a,b),score=d+pairCost(a,b);if(d<300&&score<best&&awayFromText((a.x+b.x)/2-30,(a.y+b.y)/2)&&awayFromText((a.x+b.x)/2+30,(a.y+b.y)/2)){best=score;chosen={a,b,key};}}
      const anchored=mobileMeeting(available);if(anchored)chosen=anchored;
      if(chosen){const {a,b,key,sideY}=chosen,x=chosen.x??clamp((a.x+b.x)/2,42,W-42),y=chosen.y??clamp((a.y+b.y)/2,30,H-30);conversation={a,b,key,x,y,sideY,anchored:!!anchored,earliest:now+460,deadline:now+(anchored?9300:5500),started:null,lines:null};a.meet=b.meet=conversation;assignSideSpeakers(conversation,visible);}
    }
    for(const q of bots){if(low.matches){paintBot(q,now);continue;}if(gesture?.bot===q&&!gesture.moving){if(gesture.grabbed){const x=clamp(gesture.x-baseX,16,W-16),y=clamp(gesture.y-baseY-12,19,H-19);q.x=x;q.y=y;q.job='held';}paintBot(q,now);continue;}
      if(!q.fix&&!q.meet&&!q.side&&(q.next<now||Math.hypot(q.x-q.tx,q.y-q.ty)<5))choose(q,now);let x=q.tx,y=q.ty,power=51,job='roam';const f=q.fix;if(f){x=f.start?f.homeX:f.landX;y=f.start?f.homeY+16:f.landY+13;job=f.start?'carry':'repair';power=f.start?87:124;if(!f.start&&Math.hypot(q.x-x,q.y-y)<17){f.start=now;}if(f.start&&now-f.start>230&&Math.hypot(q.x-x,q.y-y)<13&&!f.place)f.place=now;}
      else if(q.meet){x=q.meet.x+(q===q.meet.a?-30:30);y=q.meet.y;power=86;job='meet';}else if(q.side){x=q.side.x;y=q.side.y;power=123;job='side';}else if(q.mood==='sleep'&&q.moodUntil>now){x=q.x;y=q.y;power=0;job='sleep';}
      let risk=null,k=Infinity;for(let i=holes.length-1;i>=Math.max(0,holes.length-25);i--){const h=holes[i],d=dist(q,h);if(d<k&&h.t>now-920){risk=h;k=d;}}
      if(panic>.29&&gesture){risk={x:gesture.x-baseX,y:gesture.y-baseY,t:now};k=dist(q,risk);if(q.fix){q.fix.start=0;q.fix.place=0;}}
      if(risk&&(k<96||panic>.29)){const ax=q.x-risk.x,ay=q.y-risk.y;x=q.x+(k<1?75:ax/k*135);y=q.y+(k<1?-52:ay/k*135);if(panic>.29&&k>112){x=q.x+(ax>0?1:-1)*85+Math.sin(now*.002+q.i)*90;y=q.y+(ay>0?1:-1)*75+Math.cos(now*.002+q.i)*105;}power=panic>.29?155+panic*110:140;job=panic>.29?'panic':'flee';}
      const tx=clamp(x,16,W-16),ty=clamp(y,19,H-19),d=Math.hypot(tx-q.x,ty-q.y),speed=Math.min(power,d*5),d1=d||1;let vx=(tx-q.x)/d1*speed,vy=(ty-q.y)/d1*speed;
      if(!f?.start)for(const peer of visible){if(peer!==q&&peer!==gesture?.bot){const dx=q.x-peer.x,dy=q.y-peer.y,g=Math.hypot(dx,dy);if(g>1&&g<19){vx+=dx/g*(19-g)*4;vy+=dy/g*(19-g)*4;}}}q.vx+=(vx-q.vx)*Math.min(1,dt*11);q.vy+=(vy-q.vy)*Math.min(1,dt*11);const px=clamp(q.x+q.vx*dt,16,W-16),py=clamp(q.y+q.vy*dt,19,H-19);
      q.x=px;q.y=py;if(job==='meet'&&q.meet?.started!=null)q.face=q===q.meet.a?1:-1;else if(Math.abs(q.vx)>4)q.face=q.vx<0?-1:1;q.job=job;paintBot(q,now);}
    nudgeLetters(visible,dt);paintTalk(now,visible);
  }
  function aura(x,y,r,alpha,when){if(!ctx||r<=0)return;const g=ctx.createRadialGradient(x,y,0,x,y,r*1.95);g.addColorStop(0,`rgba(255,255,255,${alpha})`);g.addColorStop(.31,`rgba(255,255,255,${alpha*.92})`);g.addColorStop(.48,`rgba(192,255,235,${alpha*.67})`);g.addColorStop(.66,`rgba(90,187,172,${alpha*.19})`);g.addColorStop(1,'rgba(100,182,179,0)');ctx.fillStyle=g;ctx.fillRect(x-r*2,y-r*2,r*4,r*4);ctx.strokeStyle=`rgba(235,255,255,${alpha*.55})`;ctx.lineWidth=1;for(let i=0;i<2;i++){ctx.beginPath();ctx.ellipse(x,y,r*(.77+i*.19),r*(.46+i*.19),when*.001+i*.64,i*1.4,TAU-.75+i*.65);ctx.stroke();}}
  function tearPaint(now){if(!ctx)return;ctx.clearRect(0,0,innerWidth,innerHeight);if(low.matches||final)return;while(holes.length&&now-holes[0].t>LIFE)holes.shift();for(let i=0;i<holes.length;i++){const h=holes[i],v=holes[i-1],f=1-(now-h.t)/LIFE,x=h.x+baseX,y=h.y+baseY;if(y< -30||y>innerHeight+30)continue;if(v&&!h.first&&now-v.t<LIFE){const a=v.x+baseX,b=v.y+baseY,d=Math.hypot(x-a,y-b);if(d<180){ctx.lineCap='round';for(const [size,color] of [[4+9*f,`rgba(163,219,253,${f*.20})`],[.9+2.9*f,`rgba(250,255,255,${f*.83})`]]){ctx.strokeStyle=color;ctx.lineWidth=size;ctx.beginPath();ctx.moveTo(a,b);ctx.quadraticCurveTo((x+a)/2+h.bend,(y+b)/2-h.bend,x,y);ctx.stroke();}}}if(h.first||i%4===0)aura(x,y,h.r*(.45+f*.65),f*.80,now+i*400);}
    if(panic>0&&gesture&&!gesture.bot){const g=gesture,r=4+Math.pow(panic,2)*116;aura(g.x,g.y,r,.28+panic*.68,now);if(panic>.36){ctx.save();ctx.translate(g.x,g.y);for(let i=0;i<12;i++){const a=i/12*TAU+Math.sin(i*9.3)*.35;ctx.rotate(a);ctx.strokeStyle=`rgba(239,255,251,${panic*.23})`;ctx.beginPath();ctx.moveTo(r*.5,0);ctx.lineTo(r*.89,3);ctx.lineTo(r*(1.12+(i%3)*.17),-2);ctx.stroke();ctx.rotate(-a);}ctx.restore();}}}
  const reduced=()=>low.matches||document.hidden, ease=t=>1-Math.pow(1-t,3), token='ochionic:dream';
  function overlay(cls){const el=document.createElement('div');el.className=`dream-layer ${cls}`;el.setAttribute('aria-hidden','true');document.body.append(el);return el;}
  const localDialogues=[
    ['Как проверить, помогает ли контекст?','Сравним подсказки с контекстом и без него на одинаковых задачах.'],
    ['Как узнать, помогает ли обратная связь?','Сравним ответы до и после настройки на новых задачах.'],
    ['По каким признакам заметим лишнюю подсказку?','Посчитаем, как часто люди её отклоняют и возвращаются к задаче.'],
    ['Всегда ли более быстрый ответ лучше?','Сравним и затраченное время, и число ошибок.'],
    ['Как проверить понятность подсказки?','Попросим участников своими словами объяснить следующий шаг.'],
    ['В какой момент человеку лучше помочь?','Сравним подсказку по запросу и подсказку в момент затруднения.'],
    ['Что делать, когда контекст неполный?','Проверим, когда лучше уточнить вводные, а когда — не вмешиваться.'],
    ['Зачем сравнивать с простым помощником?','Чтобы понять, даёт ли сложный подход дополнительную пользу.'],
    ['Как проверить, одинаково ли удобен помощник для всех?','Сравним результаты на задачах разной сложности и для разных людей.'],
    ['Как понять, что интерфейс оставляет выбор человеку?','Проверим, легко ли пропустить подсказку и продолжить без неё.'],
    ['Что важнее: точность или уместность подсказки?','Оценим их отдельно: правильный совет может прийти не вовремя.'],
    ['Как проверить пользу короткой подсказки?','Дадим одинаковое задание с короткой и подробной подсказкой.'],
    ['Нужно ли сохранять всё, что видит помощник?','Проверим, какие задачи решаются без хранения исходных данных.'],
    ['Как проверить устойчивость к неверным вводным?','Сравним ответы на верном, неполном и ошибочном контексте.'],
    ['Что делать, если результаты опыта расходятся?','Уточним условия и повторим сравнение на независимых задачах.'],
    ['Зачем заранее выбирать критерий успеха?','Чтобы не подбирать удобное объяснение после просмотра результатов.'],
    ['Как проверить, удобна ли кнопка отказа?','Попросим людей отключить подсказки и посмотрим, где они запинаются.'],
    ['Можно ли доверять одной понравившейся подсказке?','Это наблюдение. Для вывода проверим больше разных задач.'],
    ['Как увидеть цену ошибки помощника?','Отдельно отметим ошибки, после которых трудно вернуться к задаче.'],
    ['Как понять, не отвлекает ли голосовой ответ?','Сравним голос и текст по времени, ошибкам и оценкам участников.'],
    ['А если подсказка полезна только новичкам?','Проверим результаты новичков и опытных пользователей отдельно.'],
    ['Что показывают осколки на Omia?','Это часть сцены, а не научный результат или проверка ИИ.'],
    ['Зачем спрашивать согласие до включения камеры?','Чтобы человек сам выбирал, когда делиться контекстом.'],
    ['Чем гипотеза отличается от результата?','Гипотезу ещё проверяем, а результат описывает конкретное сравнение.']
  ];
  let linePending=null,lineUntil=0,remote=[],localIndex=Math.floor(rand(0,localDialogues.length)),recent=[];
  const routeKey=()=>location.pathname==='/'?'home':location.pathname.includes('/omia')?'omia':location.pathname.includes('vision')?'vision':location.pathname.includes('company')?'company':'pages';
  const validLine=s=>typeof s==='string'&&s.length>=6&&s.length<=86&&/[а-яё]/i.test(s)&&!/[<>]/.test(s)&&!s.includes('://');
  const lineKey=s=>s.toLowerCase().replace(/ё/g,'е').replace(/[^а-яa-z0-9]+/g,'');
  function syncLines(){
    const endpoint=document.querySelector('meta[name=ochionic-agents]')?.content;
    if(!endpoint||linePending||Date.now()<lineUntil||document.hidden||low.matches||final)return;
    lineUntil=Date.now()+65000;
    linePending=fetch(endpoint+'?scene='+routeKey(),{credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(24000)})
    .then(async r=>{if(!r.ok){const delay=Number(r.headers.get('Retry-After'));if(delay>0)lineUntil=Date.now()+Math.max(35000,delay*1000);return null;}return r.json();})
    .then(o=>{if(o?.source!=='gigachat'||!Array.isArray(o.lines))return;const items=new Map();
      for(let i=0;i+1<o.lines.length;i+=2){const a=o.lines[i],b=o.lines[i+1];if(validLine(a)&&validLine(b)&&a.endsWith('?')&&!b.endsWith('?'))items.set(lineKey(a),[a,b]);}
      remote=[...items.entries()].filter(([key])=>!recent.includes(key)).map(([,lines])=>lines).slice(0,12);
    }).catch(()=>{}).finally(()=>linePending=null);
  }
  function conversationLines(){
    syncLines();let lines,source='gigachat';
    while(remote.length&&!lines){const pair=remote.shift();if(!recent.includes(lineKey(pair[0])))lines=pair;}
    if(!lines){source='scripted';for(let i=0;i<localDialogues.length;i++){const pair=localDialogues[localIndex++%localDialogues.length];if(!recent.includes(lineKey(pair[0]))){lines=pair;break;}}lines??=localDialogues[localIndex++%localDialogues.length];}
    recent.push(lineKey(lines[0]));if(recent.length>18)recent.shift();main.dataset.agentVoice=source;return {lines,source};
  }
  main.dataset.agentVoice='scripted';syncLines();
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
  function frame(now){raf=0;if(document.hidden||final)return;resize();viewport();const dt=Math.min(.042,Math.max(0,last?(now-last)/1000:0));last=now;
    if(gesture){const g=gesture,elapsed=now-g.t;if(g.bot&&!g.grabbed&&!g.moving&&elapsed>=G){g.grabbed=true;g.handle?.classList.add('is-carried');if(g.bot.fix){g.bot.fix.bot=null;g.bot.fix.start=0;g.bot.fix.place=0;g.bot.fix=null;}g.bot.meet=null;}if(!g.bot&&!g.moving){panic=clamp((elapsed-680)/(HOLD-680),0,1);if(panic>.13){main.classList.add('world-earthquake');main.style.setProperty('--tremor',panic.toFixed(2));main.dataset.riftCharge=String(Math.round(panic*100));}if(panic>=1){ending();return;}}}else panic=Math.max(0,panic-dt*3.2);
    if(final)return;if(panic<.13){main.classList.remove('world-earthquake');main.removeAttribute('data-rift-charge');}const needs=!!gesture||fractures.length||(!low.matches&&bots.length);if(!low.matches||needs)moveBots(now,dt);tearPaint(now);if(needs)raf=requestAnimationFrame(frame);
  }
  function startFrame(){if(!raf&&!document.hidden&&!final){last=0;raf=requestAnimationFrame(frame);}}
  function forget(){const g=gesture;if(g?.handle)g.handle.remove();if(g?.bot){g.bot.next=0;g.bot.job='roam';}gesture=null;}
  // Only a gesture that starts on an android gets a touch-action:none handle.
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
    if(commit&&!g.bot&&!g.moving&&Math.hypot(e.clientX-g.ox,e.clientY-g.oy)<=9&&performance.now()-g.t<480){
      const hit=document.elementFromPoint(e.clientX,e.clientY);
      hitText(hit,e.clientX,e.clientY);openTear(e.clientX,e.clientY,true);
    }
    forget();startFrame();
  }
  document.addEventListener('pointerdown',begin,{passive:true});document.addEventListener('pointermove',pass,{passive:true});
  document.addEventListener('pointerup',e=>end(e,true),{passive:true});document.addEventListener('pointercancel',e=>end(e,false),{passive:true});
  document.addEventListener('contextmenu',e=>{if((gesture&&!gesture.moving&&performance.now()-gesture.t>240||e.target.closest('.rift-handle'))&&!e.target.closest(safe))e.preventDefault();});
  addEventListener('scroll',()=>{viewport();if(gesture&&!gesture.grabbed)gesture.moving=true;startFrame();},{passive:true});addEventListener('resize',()=>{resizePending=true;protectedAt=-Infinity;startFrame();},{passive:true});new ResizeObserver(()=>{resizePending=true;protectedAt=-Infinity;startFrame();}).observe(field);document.addEventListener('toggle',()=>{protectedAt=-Infinity;startFrame();},true);
  document.addEventListener('visibilitychange',()=>{if(document.hidden){forget();if(raf)cancelAnimationFrame(raf);raf=0;panic=0;main.classList.remove('world-earthquake');main.removeAttribute('data-rift-charge');}else startFrame();});low.addEventListener('change',()=>{resizePending=true;startFrame();});
  visualViewport?.addEventListener('resize',()=>{protectedAt=-Infinity;startFrame();},{passive:true});
  document.querySelectorAll('[data-rift-show]').forEach(e=>e.addEventListener('click',ending));
  addEventListener('omia:motion',e=>{if(!low.matches&&e.detail)openTear(clamp(e.detail.x*innerWidth,20,innerWidth-20),innerHeight*.61,true);});
  giveLettersSpace();resize();moveBots(performance.now(),0);startFrame();
})();
