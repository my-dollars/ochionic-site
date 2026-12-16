(() => {
  'use strict';
  const field=document.querySelector('.world-field'),main=field?.parentElement;if(!field)return;
  const low=matchMedia('(prefers-reduced-motion: reduce)'),clamp=(v,l,h)=>Math.max(l,Math.min(v,h)),rand=(a,b)=>a+Math.random()*(b-a),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const ns='http://www.w3.org/2000/svg',map=document.createElementNS(ns,'svg');map.classList.add('world-map');field.append(map);
  const layer=document.createElement('div');layer.className='world-actors';layer.setAttribute('aria-hidden','true');main.append(layer);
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
    const n=clamp(Math.ceil(H/225)+6,10,26);while(bots.length>n){const q=bots.pop();q.el.remove();q.speech.remove();}while(bots.length<n){const i=bots.length,el=document.createElement('span'),speech=document.createElement('span');el.className='world-bot';el.innerHTML=mark;speech.className='world-speech';speech.hidden=true;layer.append(el,speech);const x=clamp((i%3===0?W*.80:i%3===1?W*.32:W*.62)+rand(-W*.12,W*.12),18,W-18),y=clamp(i<4?70+i*81:(i-.2)*H/n,25,H-20);bots.push({el,speech,i,x,y,vx:0,vy:0,tx:x,ty:y,next:0,fall:0,job:'roam',fix:null,face:1,meet:null});}for(const q of bots){q.x=clamp(q.x,16,W-16);q.y=clamp(q.y,19,H-19);}}
  // Keep the decorative layer out of text, links and form controls.
  const foreground='h1,h2,h3,h4,h5,h6,p,li,dt,dd,figcaption,blockquote';
  const controls='a,button,input,textarea,select,summary,label,[role=button],iframe,img,video,audio';
  let protectedAt=-Infinity,protectedBoxes=[],viewTop=0,viewBottom=0,nav=null,navVersion=0;
  function measureProtected(now){
    const header=document.querySelector('header.header'),head=header?.getBoundingClientRect();
    viewTop=Math.max(0,head&&head.top<=4?head.bottom:0);viewBottom=innerHeight;
    if(now-protectedAt<220)return;protectedAt=now;const previous=protectedBoxes;protectedBoxes=[];
    const rects=new Range();
    const add=(r,pad)=>{if(r.width>0&&r.height>0)protectedBoxes.push([r.left-baseX-pad,r.top-baseY-pad,r.right-baseX+pad,r.bottom-baseY+pad]);};
    for(const n of main.querySelectorAll(controls)){
      if(n.closest('.world-field,.world-actors,[hidden]'))continue;
      for(const r of n.getClientRects())add(r,3);
    }
    const walker=document.createTreeWalker(main,NodeFilter.SHOW_TEXT,{acceptNode(n){const p=n.parentElement;return n.data.trim()&&p.closest(foreground)&&!p.closest(`${controls},.world-field,.world-actors,[hidden]`)?NodeFilter.FILTER_ACCEPT:NodeFilter.FILTER_REJECT;}});
    for(let n=walker.nextNode();n;n=walker.nextNode()){
      rects.selectNodeContents(n);for(const r of rects.getClientRects())add(r,3);
    }
    if(previous.length!==protectedBoxes.length||protectedBoxes.some((box,i)=>box.some((v,j)=>Math.abs(v-previous[i]?.[j])>.5))||nav?.w!==W||nav?.h!==H)rebuildNav();
  }
  function crosses(x,y,w,h){return protectedBoxes.some(([l,t,r,b])=>x<r&&x+w>l&&y<b&&y+h>t);}
  function awayFromText(x,y){return !crosses(x-13,y-17,26,34);}
  const inLimits=(x,y)=>x>=16&&x<=W-16&&y>=19&&y<=H-19;
  const clear=(x,y)=>inLimits(x,y)&&awayFromText(x,y);
  function segment(x,y,tx,ty){const d=Math.hypot(tx-x,ty-y),n=Math.max(1,Math.ceil(d/6));for(let i=1;i<=n;i++)if(!clear(x+(tx-x)*i/n,y+(ty-y)*i/n))return false;return true;}
  function rebuildNav(){
    const nx=Math.max(2,Math.ceil((W-32)/14)+1),ny=Math.max(2,Math.ceil((H-38)/14)+1),dx=(W-32)/(nx-1),dy=(H-38)/(ny-1),cells=new Uint8Array(nx*ny);
    for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)if(clear(16+i*dx,19+j*dy))cells[j*nx+i]=1;
    nav={w:W,h:H,nx,ny,dx,dy,cells};navVersion++;
  }
  function point(index){return [16+(index%nav.nx)*nav.dx,19+Math.floor(index/nav.nx)*nav.dy];}
  function cell(x,y,from){
    const {nx,ny,dx,dy,cells}=nav,cx=clamp(Math.round((x-16)/dx),0,nx-1),cy=clamp(Math.round((y-19)/dy),0,ny-1);
    for(let ring=0;ring<=8;ring++){let best=-1,score=Infinity;
      for(let j=Math.max(0,cy-ring);j<=Math.min(ny-1,cy+ring);j++)for(let i=Math.max(0,cx-ring);i<=Math.min(nx-1,cx+ring);i++){
        if(Math.max(Math.abs(j-cy),Math.abs(i-cx))!==ring||!cells[j*nx+i])continue;
        const v=j*nx+i,[a,b]=point(v),d=Math.hypot(a-x,b-y);if(d<score&&(!from||segment(x,y,a,b))){best=v;score=d;}
      }
      if(best>=0)return best;
    }return -1;
  }
  function route(q,x,y){
    const a=cell(q.x,q.y,true),b=cell(x,y,false);if(a<0||b<0)return [];
    const {nx,ny,cells}=nav,prev=new Int32Array(cells.length),queue=[a];prev[a]=a+1;
    for(let i=0;i<queue.length&&!prev[b];i++){
      const v=queue[i],vx=v%nx,vy=Math.floor(v/nx),[px,py]=point(v);
      for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
        const xx=vx+dx,yy=vy+dy,w=yy*nx+xx;if(xx<0||xx>=nx||yy<0||yy>=ny||!cells[w]||prev[w])continue;
        const [tx,ty]=point(w);if(!segment(px,py,tx,ty))continue;prev[w]=v+1;queue.push(w);
      }
    }
    if(!prev[b])return [];const path=[point(b)];for(let v=b;v!==a;){v=prev[v]-1;path.unshift(point(v));}return path;
  }
  function steer(q,x,y,now){
    if(segment(q.x,q.y,x,y))return [x,y];
    if(!q.path||q.nav!==navVersion||Math.hypot(x-q.goalX,y-q.goalY)>27||now>q.routeAt){q.path=route(q,x,y);q.nav=navVersion;q.goalX=x;q.goalY=y;q.routeAt=now+1200+(q.i%5)*90;}
    for(let i=q.path.length-1;i>=0;i--){const [tx,ty]=q.path[i];if(segment(q.x,q.y,tx,ty)){q.path=q.path.slice(i);return [tx,ty];}}return [q.x,q.y];
  }
  function clearStart(q){if(clear(q.x,q.y))return;const c=cell(q.x,q.y,false);if(c>=0){[q.x,q.y]=point(c);q.vx=q.vy=0;q.next=0;q.path=null;}}
  function positionSpeech(q){
    const w=q.speech.offsetWidth,h=q.speech.offsetHeight,lo=Math.max(7,viewTop-baseY+5),hi=Math.min(H-h-7,viewBottom-baseY-h-8);
    if(!w||!h||hi<lo)return false;
    const m=q.meet,botsInPair=[m.a,m.b],candidates=[];
    const tip=q.x,tipY=q.y-16;
    for(const gap of [8,14,22,32,44,58,75,95,115]){
      const y=Math.round(tipY-gap-h);
      if(y<lo||y>hi||crosses(tip-4,y+h,8,gap))continue;
      for(const bias of [.5,.3,.7,.15,.85]){
        const x=Math.round(clamp(tip-w*bias,7,Math.max(7,W-w-7))),anchor=tip-x;
        if(anchor<7||anchor>w-7||crosses(x-4,y-4,w+8,h+8))continue;
        if(botsInPair.some(b=>x<b.x+13&&x+w>b.x-13&&y<b.y+15&&y+h+5>b.y-15))continue;
        candidates.push([x,y,anchor,tipY-y-h,gap+Math.abs(anchor-w*.5)*.24]);
      }
    }
    if(!candidates.length)return false;
    candidates.sort((a,b)=>a[4]-b[4]);const [x,y,anchor,tail]=candidates[0];
    q.speech.style.transform=`translate(${x}px,${y}px)`;
    q.speech.style.setProperty('--tail-x',`${anchor-1}px`);
    q.speech.style.setProperty('--tail-h',`${tail}px`);
    return true;
  }
  const pairKey=(a,b)=>a.i<b.i?`${a.i}-${b.i}`:`${b.i}-${a.i}`;
  const pairUse=new Map();
  function pairCost(a,b){return (a.spoken||0)*125+(b.spoken||0)*125+(pairUse.get(pairKey(a,b))||0)*260;}
  function mobileMeeting(available){
    if(W>719||available.length<2)return null;
    const left=clamp(W*.5,66,W-66),top=Math.max(68,viewTop-baseY+80),bottom=Math.min(H-27,viewBottom-baseY-38);
    for(let y=bottom;y>=top;y-=8){
      if(crosses(left-Math.min(99,W*.26),y-92,Math.min(198,W*.52),108))continue;
      if(!clear(left-30,y)||!clear(left+30,y))continue;
      let best=Infinity,choice=null;
      for(const a of available)for(const b of available){
        if(a===b)continue;const da=Math.hypot(a.x-left+30,a.y-y),db=Math.hypot(b.x-left-30,b.y-y);
        const score=da+db+pairCost(a,b)+(segment(a.x,a.y,left-30,y)?0:50)+(segment(b.x,b.y,left+30,y)?0:50);
        if(da<365&&db<365&&score<best){best=score;choice={a,b,key:pairKey(a,b),x:left,y};}
      }
      if(choice)return choice;
    }
    return null;
  }
  function paintBot(q,now){const y=q.y+baseY,visible=y>=-80&&y<=innerHeight+85;q.el.hidden=!visible;q.el.dataset.job=q.job;q.el.dataset.x=Math.round(q.x);q.el.dataset.y=Math.round(q.y);if(!q.el.hidden){const fade=1;q.el.style.transform=`translate(${q.x-11}px,${q.y-14}px) scale(${q.face*fade},${fade}) rotate(${q.fall?(1-fade)*152:0}deg)`;}
    const m=q.meet,dt=m?.started==null?-1:now-m.started,turn=dt<2900?0:1;
    const show=!q.el.hidden&&m&&dt>=0&&dt<5800&&dist(q,q===m.a?m.b:m.a)<125&&q.job==='meet'&&(turn===0?q===m.a:q===m.b)&&!panic&&!final&&!low.matches;
    q.speech.hidden=!show;
    if(show){const line=m.lines[turn];if(q.speech.textContent!==line)q.speech.textContent=line;q.speech.dataset.source=m.source;q.speech.dataset.turn=turn?'reply':'question';if(!positionSpeech(q))q.speech.hidden=true;}}
  function choose(q,now){
    let x,y;
    for(let i=0;i<16;i++){
      x=clamp(q.x+rand(-180,180),18,W-18);y=clamp(q.y+rand(-160,160),22,H-20);
      if(clear(x,y))break;
    }
    q.tx=clear(x,y)?x:q.x;q.ty=clear(x,y)?y:q.y;q.path=null;q.next=now+rand(2900,5300);
  }
  function openTear(x,y,first=false){const now=performance.now();if(now-lastTear<22&&!first)return;lastTear=now;holes.push({x:x-baseX,y:y-baseY,t:now,first,r:first?12:rand(8,13),bend:rand(-4,4)});if(holes.length>127)holes.shift();}
  function fracturedParts(el,x,y,count){
    const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT,{acceptNode:n=>n.parentElement.closest(`${safe},.fracture-slot`)||!n.textContent.trim()?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT});const pool=[];
    for(let n=walker.nextNode();n;n=walker.nextNode())for(const m of n.data.matchAll(/\p{L}[\p{L}\p{N}’'-]*/gu)){
      const stride=m[0].length>4?3:m[0].length;for(let j=0;j<m[0].length;j+=stride){const a=m.index+j,b=Math.min(m.index+m[0].length,a+stride),r=new Range();r.setStart(n,a);r.setEnd(n,b);const box=r.getBoundingClientRect();if(box.width&&box.bottom>0&&box.top<innerHeight)pool.push({r,v:r.toString(),score:Math.hypot(box.x+box.width/2-x,box.y+box.height/2-y)});}}
    const chosen=pool.sort((a,b)=>a.score-b.score).slice(0,count);chosen.sort((a,b)=>b.r.compareBoundaryPoints(Range.START_TO_START,a.r));return chosen.map(o=>{const rs=o.r.getBoundingClientRect(),slot=document.createElement('span');slot.className='fracture-slot';o.r.surroundContents(slot);const chip=document.createElement('span');chip.className='fracture-piece';chip.setAttribute('aria-hidden','true');chip.textContent=o.v;const css=getComputedStyle(slot);chip.style.font=css.font;chip.style.letterSpacing=css.letterSpacing;chip.style.setProperty('--source',css.color);document.body.append(chip);const az=rand(-2.9,2.9),far=rand(34,94);return {slot,chip,x:rs.left+rs.width/2-baseX,y:rs.top+rs.height/2-baseY,dx:Math.cos(az)*far,dy:Math.sin(az)*far-19,spin:rand(-30,30),born:performance.now(),bot:null,start:0,w:rs.width,h:rs.height};});
  }
  function actualGlyph(el,x,y){
    const ctx=document.caretPositionFromPoint?.(x,y)||document.caretRangeFromPoint?.(x,y);
    const node=ctx?.offsetNode||ctx?.startContainer, offset=ctx?.offset??ctx?.startOffset;
    if(!node||node.nodeType!==3||!el.contains(node)||node.parentElement.closest(`${safe},.fracture-slot`))return false;
    const r=new Range();for(const i of [offset,offset-1]){if(i<0||i>=node.length||!/\p{L}|\p{N}/u.test(node.data[i]))continue;r.setStart(node,i);r.setEnd(node,i+1);for(const b of r.getClientRects())if(x>=b.left&&x<=b.right&&y>=b.top&&y<=b.bottom)return true;}return false;
  }
  function hitText(e,x,y){const el=e?.closest(textBlocks);if(!el||!main.contains(el)||el.closest(safe)||low.matches||!actualGlyph(el,x,y))return;const now=performance.now(),s=damage.get(el)||{el,level:0,last:0,parts:[]};if(now-s.last<140||s.level>=4||fractures.length>35)return;s.last=now;s.level++;const pieces=fracturedParts(el,x,y,s.level===1?2:s.level);if(!pieces.length)return;s.parts.push(...pieces);fractures.push(...pieces);for(const p of pieces)p.state=s;damage.set(el,s);el.dataset.riftDamage=s.level;}
  function restorePart(p){if(p.bot){p.bot.fix=null;p.bot=null;}p.chip.remove();const slot=p.slot;if(slot.isConnected){const par=slot.parentNode;slot.replaceWith(...slot.childNodes);par.normalize();}const s=p.state;s.parts=s.parts.filter(v=>v!==p);if(!s.parts.length){delete s.el.dataset.riftDamage;damage.delete(s.el);}}
  function updateFractures(now){
    for(let i=fractures.length-1;i>=0;i--){const p=fractures[i];if(!p.slot.isConnected||now-p.born>21500||low.matches){restorePart(p);fractures.splice(i,1);continue;}
      const tau=clamp((now-p.born)/610,0,1),factor=1-Math.pow(1-tau,3),on=p.y+baseY>-130&&p.y+baseY<innerHeight+130;
      if(!on&&p.bot){p.bot.fix=null;p.bot=null;p.start=0;}const x=clamp(p.x+p.dx*factor,19,W-19),y=clamp(p.y+p.dy*factor,20,H-20);p.landX=x;p.landY=y;
      const r=p.slot.getBoundingClientRect();p.homeX=r.x+r.width/2-baseX;p.homeY=r.y+r.height/2-baseY;
      if(on&&!p.bot&&!panic&&tau>.9){const q=bots.filter(q=>!q.fix&&!q.fall&&q!==gesture?.bot).sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y))[0];if(q){p.bot=q;q.fix=p;q.meet=null;}}
      let cx=x,cy=y,rotation=p.spin*factor;
      if(p.start&&p.bot){const q=p.bot;cx=q.x;cy=q.y-17;rotation=p.spin*.22;const t=p.place?clamp((now-p.place)/295,0,1):0;if(t){cx+=(p.homeX-cx)*t;cy+=(p.homeY-cy)*t;rotation*=1-t;}if(t===1){restorePart(p);fractures.splice(i,1);continue;}}
      p.chip.style.transform=`translate(${cx+baseX}px,${cy+baseY}px) translate(-50%,-50%) rotate(${rotation}deg)`;p.chip.toggleAttribute('data-carried',!!p.start);p.chip.hidden=!on;
    }
  }
  function moveBots(now,dt){measureProtected(now);if(!nav)return;for(const q of bots)if(q.navChecked!==navVersion){clearStart(q);q.navChecked=navVersion;}updateFractures(now);
    const y0=-baseY-65,y1=y0+innerHeight+130,visible=bots.filter(q=>q.y>=y0&&q.y<=y1);
    if(conversation){const m=conversation,{a,b}=m,near=dist(a,b)<105;
      if(final||panic||low.matches||!visible.includes(a)||!visible.includes(b)||a.fix||b.fix||a.meet!==m||b.meet!==m||gesture?.bot===a||gesture?.bot===b||(m.started==null?now>m.deadline:!near||now-m.started>=5800)){
        if(a.meet===m)a.meet=null;if(b.meet===m)b.meet=null;conversation=null;nextTalk=now+(m.started==null?600:850);
      }else if(m.started==null&&near&&now>=m.earliest&&(!m.anchored||(Math.hypot(a.x-m.x+30,a.y-m.y)<11&&Math.hypot(b.x-m.x-30,b.y-m.y)<11))){m.started=now;const pair=conversationLines();m.lines=pair.lines;m.source=pair.source;a.spoken=(a.spoken||0)+1;b.spoken=(b.spoken||0)+1;pairUse.set(m.key,(pairUse.get(m.key)||0)+1);}
    }
    if(!conversation&&!final&&!panic&&now>nextTalk&&!low.matches){nextTalk=now+1400;
      const available=visible.filter(q=>!q.fix&&q!==gesture?.bot&&q.y+baseY>=Math.max(80,viewTop+25)&&q.y+baseY<innerHeight-35&&awayFromText(q.x,q.y));let best=Infinity,chosen=null;
      for(let i=0;i<available.length-1;i++)for(let j=i+1;j<available.length;j++){const a=available[i],b=available[j],d=dist(a,b),key=pairKey(a,b),score=d+pairCost(a,b);if(d<300&&score<best&&awayFromText((a.x+b.x)/2-30,(a.y+b.y)/2)&&awayFromText((a.x+b.x)/2+30,(a.y+b.y)/2)){best=score;chosen={a,b,key};}}
      const anchored=mobileMeeting(available);if(anchored)chosen=anchored;
      if(chosen){const {a,b,key}=chosen,x=chosen.x??clamp((a.x+b.x)/2,42,W-42),y=chosen.y??clamp((a.y+b.y)/2,30,H-30);conversation={a,b,key,x,y,anchored:!!anchored,earliest:now+460,deadline:now+(anchored?9300:5500),started:null,lines:null};a.meet=b.meet=conversation;}
    }
    for(const q of bots){if(low.matches){paintBot(q,now);continue;}if(gesture?.bot===q&&!gesture.moving){if(gesture.grabbed){const x=clamp(gesture.x-baseX,16,W-16),y=clamp(gesture.y-baseY-12,19,H-19);if(clear(x,y)){q.x=x;q.y=y;}q.job='held';}paintBot(q,now);continue;}
      if(!q.fix&&!q.meet&&(q.next<now||Math.hypot(q.x-q.tx,q.y-q.ty)<5))choose(q,now);let x=q.tx,y=q.ty,power=51,job='roam';const f=q.fix;if(f){x=f.start?f.homeX:f.landX;y=f.start?f.homeY+16:f.landY+13;job=f.start?'carry':'repair';power=f.start?87:124;if(!clear(x,y)){const c=cell(x,y,false);if(c>=0)[x,y]=point(c);}if(!f.start&&Math.hypot(q.x-x,q.y-y)<17){f.start=now;}if(f.start&&now-f.start>230&&Math.hypot(q.x-x,q.y-y)<13&&!f.place)f.place=now;}
      else if(q.meet){x=q.meet.x+(q===q.meet.a?-30:30);y=q.meet.y;power=86;job='meet';}else q.meet=null;
      let risk=null,k=Infinity;for(let i=holes.length-1;i>=Math.max(0,holes.length-25);i--){const h=holes[i],d=dist(q,h);if(d<k&&h.t>now-920){risk=h;k=d;}}
      if(panic>.29&&gesture){risk={x:gesture.x-baseX,y:gesture.y-baseY,t:now};k=dist(q,risk);if(q.fix){q.fix.start=0;q.fix.place=0;}}
      if(risk&&(k<96||panic>.29)){const ax=q.x-risk.x,ay=q.y-risk.y;x=q.x+(k<1?75:ax/k*135);y=q.y+(k<1?-52:ay/k*135);if(panic>.29&&k>112){x=q.x+(ax>0?1:-1)*85+Math.sin(now*.002+q.i)*90;y=q.y+(ay>0?1:-1)*75+Math.cos(now*.002+q.i)*105;}power=panic>.29?155+panic*110:140;job=panic>.29?'panic':'flee';}
      const [tx,ty]=steer(q,clamp(x,16,W-16),clamp(y,19,H-19),now),d=Math.hypot(tx-q.x,ty-q.y),speed=Math.min(power,d*5),d1=d||1;let vx=(tx-q.x)/d1*speed,vy=(ty-q.y)/d1*speed;
      if(!f?.start)for(const peer of visible){if(peer!==q&&peer!==gesture?.bot){const dx=q.x-peer.x,dy=q.y-peer.y,g=Math.hypot(dx,dy);if(g>1&&g<19){vx+=dx/g*(19-g)*4;vy+=dy/g*(19-g)*4;}}}q.vx+=(vx-q.vx)*Math.min(1,dt*11);q.vy+=(vy-q.vy)*Math.min(1,dt*11);const px=clamp(q.x+q.vx*dt,16,W-16),py=clamp(q.y+q.vy*dt,19,H-19);
      if(clear(px,py)){q.x=px;q.y=py;}else if(clear(px,q.y)){q.x=px;q.vy=0;}else if(clear(q.x,py)){q.y=py;q.vx=0;}else{q.vx=q.vy=0;}if(job==='meet'&&q.meet?.started!=null)q.face=q===q.meet.a?1:-1;else if(Math.abs(q.vx)>4)q.face=q.vx<0?-1:1;q.job=job;paintBot(q,now);}}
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
    blast(origin,()=>{stageStarted=performance.now();modal.hidden=false;modal.inert=false;modal.classList.add('rift-open');title.focus({preventScroll:true});});}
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
  document.querySelectorAll('[data-rift-show]').forEach(e=>e.addEventListener('click',ending));
  addEventListener('omia:motion',e=>{if(!low.matches&&e.detail)openTear(clamp(e.detail.x*innerWidth,20,innerWidth-20),innerHeight*.61,true);});
  resize();moveBots(performance.now(),0);startFrame();
})();
