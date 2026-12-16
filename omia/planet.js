(() => {
  'use strict';
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const exempt='a,button,input,textarea,select,summary,[contenteditable],svg';
  const canvas=document.createElement('canvas');canvas.className='fingerprint-layer';canvas.setAttribute('aria-hidden','true');document.body.append(canvas);const c=canvas.getContext('2d');
  const groups=[],pointer={x:0,y:0,t:-1e4},life=1250;
  let raf=0,current=null,down=null,touch=null,previousText=0,lastTextX=0,lastTextY=0,rawW=0,rawH=0;
  function resize(){if(!c)return;const d=Math.min(devicePixelRatio||1,2);rawW=canvas.clientWidth;rawH=canvas.clientHeight;canvas.width=Math.ceil(rawW*d);canvas.height=Math.ceil(rawH*d);c.setTransform(d,0,0,d,0,0);}
  resize();addEventListener('resize',resize,{passive:true});
  const lerp=(a,b,f)=>a+(b-a)*f;
  const fresh=(t,p)=>Math.pow(clamp(1-(t-p.t)/life,0,1),1.25);
  function draw(t){raf=0;if(!c)return;c.clearRect(0,0,rawW,rawH);if(reduced.matches)return;while(groups.length&&t-groups[0].at(-1).t>life)groups.shift();for(const g of groups){
    const p0=g[0],z=fresh(t,p0);
    if(g.length<3&&z>0){c.save();c.translate(p0.x,p0.y);c.rotate(-.43);c.lineWidth=1.2;c.strokeStyle=`rgba(255,255,255,${.46*z})`;for(let i=0;i<6;i++){c.beginPath();c.ellipse(0,0,(2.3+i*2.35)*(.55+z*.45),(3.8+i*3.25)*(.55+z*.45),0,.22+i*.035,Math.PI*2-.25);c.stroke();}c.restore();}
    if(g.length<2)continue;
    // Layered curved ridges follow the real pointer path. The banks narrow toward the center as the track heals.
    for(const lane of [-1,-.55,-.24,0,.24,.55,1]){
      const points=g.map((p,i)=>{const a=g[Math.max(0,i-1)],b=g[Math.min(g.length-1,i+1)];const vx=b.x-a.x,vy=b.y-a.y,d=Math.hypot(vx,vy)||1;const f=fresh(t,p),bank=(4+12*Math.sqrt(f))*lane;const curl=Math.sin(i*.22+(1-f)*3)*lane*1.6*Math.sqrt(f);return {x:p.x-vy/d*(bank+curl),y:p.y+vx/d*(bank+curl)};});
      c.lineCap='round';c.lineJoin='round';for(let i=1;i<points.length;i++){const f=fresh(t,g[i]);if(f<.007)continue;const a=points[i-1],p=points[i],b=points[Math.min(i+1,points.length-1)];const edge=Math.abs(lane)>.8,core=lane===0;c.strokeStyle=`rgba(255,255,255,${f*(edge?.48:core?.22:.18)})`;c.lineWidth=core?1+14*f:edge?1+1.65*f:1+3.3*f;c.beginPath();c.moveTo(i===1?a.x:(a.x+p.x)*.5,i===1?a.y:(a.y+p.y)*.5);c.quadraticCurveTo(p.x,p.y,(p.x+b.x)*.5,(p.y+b.y)*.5);c.stroke();}
    }
  }if(groups.length&&!document.hidden)raf=requestAnimationFrame(draw);}
  function trace(x,y,freshStroke){if(!c||reduced.matches)return;const t=performance.now();if(freshStroke||!current||t-current.at(-1).t>life){current=[{x,y,t}];groups.push(current);if(groups.length>9)groups.shift();}else{const a=current.at(-1),d=Math.hypot(x-a.x,y-a.y);if(d>=3.5){const n=Math.min(24,Math.ceil(d/6));for(let i=1;i<=n;i++)current.push({x:lerp(a.x,x,i/n),y:lerp(a.y,y,i/n),t:lerp(a.t,t,i/n)});if(current.length>170)current.splice(0,current.length-170);}}if(!raf)raf=requestAnimationFrame(draw);}
  const targetText='h1,h2,h3,p:not(.code):not(.planet-tiny):not(.eyebrow),dd,dt,li:not(:has(p))';
  const split=new WeakSet(),active=new WeakMap();
  const graphemes=typeof Intl.Segmenter==='function'?new Intl.Segmenter('ru',{granularity:'grapheme'}):null;
  function letters(el){if(split.has(el)||el.closest('[role=status],[aria-live]'))return;split.add(el);const tree=document.createTreeWalker(el,NodeFilter.SHOW_TEXT,{acceptNode(t){return /\S/.test(t.data)&&!t.parentElement.closest(exempt)?NodeFilter.FILTER_ACCEPT:NodeFilter.FILTER_REJECT;}});const all=[];while(tree.nextNode())all.push(tree.currentNode);for(const n of all){const frag=document.createDocumentFragment();for(const token of n.data.split(/(\s+)/)){if(!token)continue;if(!/\S/.test(token)||token.length>34){frag.append(token);continue;}const word=document.createElement('span');word.className='planet-word';const readable=document.createElement('span');readable.className='planet-a11y';readable.textContent=token;word.append(readable);const visual=document.createElement('span');visual.setAttribute('aria-hidden','true');for(const ch of graphemes?Array.from(graphemes.segment(token),x=>x.segment):Array.from(token)){const s=document.createElement('span');s.className='planet-letter';s.textContent=ch;visual.append(s);}word.append(visual);frag.append(word);}n.replaceWith(frag);}}
  function shiftText(x,y,tap){const now=performance.now();if(!tap&&now-previousText<33&&Math.hypot(x-lastTextX,y-lastTextY)<19)return;previousText=now;lastTextX=x;lastTextY=y;const blocks=new Set();for(const dy of [0,-15,15]){const e=document.elementFromPoint(x,y+dy);const host=e?.closest(targetText);if(host&&!e.closest(exempt))blocks.add(host);}for(const el of blocks){letters(el);for(const word of el.querySelectorAll('.planet-word')){const box=word.getBoundingClientRect();if(Math.hypot(Math.max(box.left-x,0,x-box.right),Math.max(box.top-y,0,y-box.bottom))>53)continue;for(const letter of word.querySelectorAll('.planet-letter')){const b=letter.getBoundingClientRect(),dx=b.x+b.width*.5-x,dy=b.y+b.height*.5-y,d=Math.hypot(dx,dy);if(d>54||active.has(letter)||!letter.animate)continue;const f=1-d/54,dir=(dx<0?-1:1);const run=letter.animate([{transform:'none'},{transform:`translate(${dir*(3+15*f)}px,${(dy<0?-1:1)*9*f}px) rotate(${dir*6*f}deg)`,offset:.3},{transform:'none'}],{duration:480+f*160,easing:'cubic-bezier(.15,.55,.3,1)'});active.set(letter,run);run.finished.catch(()=>{}).finally(()=>active.delete(letter));}}}}
  function react(x,y,first){if(reduced.matches)return;pointer.x=x;pointer.y=y;pointer.t=performance.now();trace(x,y,first);shiftText(x,y,first);}
  document.addEventListener('pointerdown',e=>{if(!e.isPrimary||e.button!==0||e.target.closest(exempt)||e.pointerType==='touch')return;down=e.pointerId;current=null;react(e.clientX,e.clientY,true);},{passive:true});
  document.addEventListener('pointermove',e=>{if(e.pointerId===down&&e.buttons===1){const samples=e.getCoalescedEvents?.()||[];if(samples.length)for(const p of samples)react(p.clientX,p.clientY,false);else react(e.clientX,e.clientY,false);}},{passive:true});
  for(const name of ['pointerup','pointercancel'])document.addEventListener(name,e=>{if(e.pointerId===down){down=null;current=null;}},{passive:true});
  document.addEventListener('touchstart',e=>{if(e.touches.length!==1||e.target.closest(exempt)){touch=null;return;}const f=e.touches[0];touch={id:f.identifier};current=null;react(f.clientX,f.clientY,true);},{passive:true});
  document.addEventListener('touchmove',e=>{if(!touch||e.touches.length!==1)return;const f=e.touches[0];if(f.identifier===touch.id)react(f.clientX,f.clientY,false);},{passive:true});
  for(const name of ['touchend','touchcancel'])document.addEventListener(name,()=>{touch=null;current=null;},{passive:true});
  reduced.addEventListener('change',()=>{if(reduced.matches){cancelAnimationFrame(raf);raf=0;groups.length=0;current=null;draw(performance.now());for(const w of document.querySelectorAll('.planet-letter'))w.getAnimations().forEach(a=>a.cancel());}});
  const mark='<svg viewBox="0 0 25 32" width="25" height="32" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.45"><path class="limb" d="M10 19 8 26 6 27"/><path class="limb" d="M15 19l2 7 3 1"/><path class="arm" d="M8 14l-4 5m13-5 4 5"/><rect class="housing" x="8" y="12" width="9" height="8" rx="2"/><rect class="housing" x="6" y="3.5" width="13" height="9" rx="2.4"/><path d="M12.5 3V1"/><rect class="cargo housing" x="18" y="17" width="6" height="5" rx="1"/><path class="eyes" d="M9 7h2v2H9zm5 0h2v2h-2z"/></svg>';
  const speech=['@#₽%&','%&…','#₽?','@&!','₽%#@','&#…','@#%?','%₽&'];
  let fieldCount=0;
  for(const field of document.querySelectorAll('.habitat-field')){
    const salt=fieldCount++, isSurface=field.classList.contains('surface-world'),task=field.dataset.task, beings=Array.from({length:5},(_,i)=>{const span=document.createElement('span');span.className='walker';span.style.setProperty('--blink',`${-i*.67}s`);span.innerHTML=mark;field.append(span);const bubble=document.createElement('span');bubble.className='walker-bubble';bubble.hidden=true;bubble.append(document.createElement('span'));field.append(bubble);return {span,bubble,x:0,y:0,vx:0,vy:0,fx:1,i,p:i*1.4};});
    let raf=0,visible=false,w=0,h=0,last=0,elapsed=0,started=false,bounds=null;
    const choose=(t)=>{const cycle=Math.floor(t/9400),moment=t%9400;return {cycle,moment,a:cycle%5,b:(cycle+1+(cycle%3))%5};};
    function step(time,still=false){raf=0;if(!w||!h)return;const dt=last?clamp((time-last)/16.67,.2,2):1;last=time;if(!still)elapsed+=dt*16.67;const {cycle,moment,a,b}=choose(elapsed+salt*460);const baseline=isSurface?h*.68:h*.60, meetX=w*(cycle%2?.61:.51),meetY=baseline+(cycle%2?-8:11);const first=beings[a],second=beings[b],near=first.x&&second.x&&Math.hypot(first.x-second.x,first.y-second.y)<110;
      let engaged=moment>2350&&moment<6900&&near&&!still;const meeting=moment>500&&moment<7000&&!still;
      if(time-pointer.t<950)bounds=field.getBoundingClientRect();
      const px=pointer.x-(bounds?.left||0),py=pointer.y-(bounds?.top||0);if(time-pointer.t<790&&[first,second].some(q=>Math.hypot(q.x-px,q.y-py)<105))engaged=false;
      for(const q of beings){const isPair=q.i===a||q.i===b, left=q.i===a, phase=(still?0:elapsed/(task==='quiet'?2400:task==='signal'?1050:1570))+q.p;
        let tx=(.13+q.i*.185)*w+Math.sin(phase)*w*.078,ty=baseline+Math.cos(phase*.83)*(isSurface?h*.105:h*.22);
        if(isPair&&meeting){tx=meetX+(left?-38:38);ty=meetY+(left?-2:3);}
        const dx=q.x-px,dy=q.y-py,d=Math.hypot(dx,dy),fleeing=!still&&time-pointer.t<790&&d<105;
        if(fleeing){const force=(1-d/108)*75+13;tx=q.x+(d>2?dx/d:Math.cos(q.p))*force;ty=q.y+(d>2?dy/d:Math.sin(q.p))*force;}
        tx=clamp(tx,17,w-17);ty=clamp(ty,isSurface?h*.50:49,isSurface?h-92:h-20);
        for(const other of beings){if(other===q||!other.x)continue;const sx=q.x-other.x,sy=q.y-other.y,len=Math.hypot(sx,sy);if(len>2&&len<26){tx+=sx/len*(26-len)*.6;ty+=sy/len*(26-len)*.6;}}
        if(still||!q.x){q.x=tx;q.y=ty;q.vx=q.vy=0;}else{const response=fleeing?.24:.12,cap=fleeing?5.6:2.05;const ax=clamp((tx-q.x)*.102,-cap,cap),ay=clamp((ty-q.y)*.102,-cap,cap);q.vx+=(ax-q.vx)*response*dt;q.vy+=(ay-q.vy)*response*dt;q.x=clamp(q.x+q.vx*dt,16,w-16);q.y=clamp(q.y+q.vy*dt,38,h-17);}
        const talking=isPair&&engaged&&!fleeing, gait=Math.hypot(q.vx,q.vy);if(talking)q.fx=left?1:-1;else if(Math.abs(q.vx)>.14)q.fx=q.vx<0?-1:1;
        const bounce=still?0:Math.sin(time*(fleeing?.041:.022)+q.p)*Math.min(3.6,gait*.84);q.span.style.transform=`translate(${q.x-12}px,${q.y-15+bounce}px) scaleX(${q.fx})`;q.span.toggleAttribute('data-moving',gait>.19&&!talking&&!still);q.span.toggleAttribute('data-running',fleeing);q.span.toggleAttribute('data-hiding',fleeing&&time-pointer.t>310&&q.i%2===0);q.span.toggleAttribute('data-talking',talking);
        const turn=Math.floor((moment-2350)/760);const audible=talking&&(turn%2===Number(!left));const bubble=q.bubble;if(audible){bubble.hidden=false;const key=`${cycle}-${turn}`;if(bubble.dataset.turn!==key){bubble.dataset.turn=key;const text=bubble.firstElementChild.cloneNode();text.textContent=speech[(cycle*3+turn)%speech.length];bubble.replaceChildren(text);}bubble.style.transform=`translate(${clamp(q.x-26,3,w-61)}px,${q.y-42}px)`;}else if(!bubble.hidden){bubble.hidden=true;}
      }
      if(!still&&visible&&!document.hidden&&!reduced.matches)raf=requestAnimationFrame(step);
    }
    function launch(){if(visible&&!raf&&!document.hidden&&!reduced.matches&&w&&h){last=0;raf=requestAnimationFrame(step);}}
    function fit(){w=field.clientWidth;h=field.clientHeight;bounds=field.getBoundingClientRect();if(!started||!raf)step(performance.now(),true);started=true;launch();}
    new ResizeObserver(fit).observe(field);new IntersectionObserver(es=>{visible=es[0].isIntersecting;launch();}).observe(field);document.addEventListener('visibilitychange',launch);reduced.addEventListener('change',()=>{if(reduced.matches){cancelAnimationFrame(raf);raf=0;step(performance.now(),true);}else launch();});
  }
  document.querySelectorAll('.page-head,.reveal').forEach(e=>e.classList.add('planet-drift'));
})();
