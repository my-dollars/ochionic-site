(() => {
  'use strict';
  const field=document.querySelector('.world-field'),main=field?.parentElement;if(!field)return;
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.classList.add('world-map');field.append(svg);
  const low=matchMedia('(prefers-reduced-motion: reduce)'),robot='<svg viewBox="0 0 25 32" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.5"><path class="footstep" d="M10 19 8 26 6 27"/><path class="footstep" d="M15 19l2 7 3 1"/><path d="M8 14l-4 5m13-5 4 5"/><rect class="shell" x="8" y="12" width="9" height="8" rx="2"/><rect class="shell" x="6" y="3.5" width="13" height="9" rx="2.4"/><path d="M12.5 3V1"/><path class="eyes" d="M9 7h2v2H9zm5 0h2v2h-2z"/></svg>';
  const bots=Array.from({length:7},(_,i)=>{const el=document.createElement('span'),speech=document.createElement('span');el.className='world-bot';el.innerHTML=robot;speech.className='world-speech';speech.hidden=true;field.append(el,speech);return {el,speech,i,last:-1,jump:0};});
  const words=['@#₽%&','%&…','#₽?','@&!','₽%#@','&#…'];let tracks=[],width=0,height=0,raf=0,prev=0,clock=0,scroll=0,top=0;const pointer={x:0,y:0,t:-1e4};
  function path(d,cl){const p=document.createElementNS(ns,'path');p.setAttribute('d',d);if(cl)p.classList.add(cl);svg.append(p);return p;}
  function node(x,y){const n=document.createElementNS(ns,'circle');n.setAttribute('cx',x);n.setAttribute('cy',y);n.classList.add('rail-node');svg.append(n);}
  function geometry(){width=field.clientWidth;height=field.clientHeight;if(!width||!height)return;svg.setAttribute('viewBox',`0 0 ${width} ${height}`);svg.replaceChildren();let right=width-24,left=width>=1050?Math.max(28,(width-1220)*.25):width<600?16:30;
    function rail(l,r,phase){const points=[[r,29]];const count=Math.max(2,Math.ceil(height/(width<690?207:225)));for(let i=1;i<=count;i++){let y=27+(height-55)*i/count;const close=width<690;const side=(i+phase)%3===0;let x=side?l:r;const bend=i%4===0;if(bend)x=l+(r-l)*(close?.81:.72);points.push([x,y]);}
      let d=`M ${points[0].join(' ')}`;for(let i=1;i<points.length;i++){const [x0,y0]=points[i-1],[x1,y1]=points[i];const dy=y1-y0;d+=` C ${x0} ${y0+dy*.57} ${x1} ${y1-dy*.61} ${x1} ${y1}`;}return {d,points};}
    const upper=rail(left,right,0),lower=rail(left+9,right-11,1);const upperPath=path(upper.d,'rail-main'),lowerPath=path(lower.d,'rail-edge');for(const coords of upper.points)node(...coords);
    // A cross-route joins the long tracks along the section dividers.
    const bands=[...main.querySelectorAll('.band')].map(e=>e.offsetTop).filter(y=>y>50&&y<height-50);
    for(const y of bands){const x=width*.66;path(`M ${width*.40} ${y} L ${x-21} ${y} Q ${x} ${y} ${x+13} ${y+19} L ${width-13} ${y+48}`,'rail-edge');node(width-15,y+48);}
    tracks=[upperPath,lowerPath].map(el=>({el,length:el.getTotalLength()}));updatePosition();paint(performance.now(),true);
  }
  function updatePosition(){scroll=scrollY;top=field.getBoundingClientRect().top+scroll;}
  function paint(now,still=false){if(!tracks.length)return;const y0=scroll-top-80,y1=y0+innerHeight+160,active=now-pointer.t<1040;const meetTime=clock%12900,round=Math.floor(clock/12900),xPhase=Math.floor(meetTime/720);
    const ad=(round*2)%bots.length,bd=(ad+1)%bots.length, meetY=y0+Math.min(innerHeight*.63+88,525);let range=tracks[0].length;
    const target=Math.min(.99,Math.max(.035,meetY/height))*range;
    for(const b of bots){const isPair=b.i===ad||b.i===bd;const t=tracks[(isPair?0:b.i%2)];const L=t.length;const wander=((b.i+.43)/bots.length*L+clock*(.047+(b.i%3)*.008));const loop=wander%(L*2);let p=loop>L?L*2-loop:loop,direction=loop>L?-1:1;
      if(isPair&&!still&&meetTime>2500&&meetTime<9900){const weight=Math.min(1,(meetTime-2500)/1800,(9900-meetTime)/1200);const side=b.i===ad?-1:1;const dest=Math.max(3,Math.min(L-3,target+side*24));p+= (dest-p)*weight;direction=side===-1?1:-1;}
      let pt=t.el.getPointAtLength(Math.min(L,Math.max(0,p)));const mx=pointer.x,my=pointer.y+scroll-top;const near=active&&Math.hypot(pt.x-mx,pt.y-my)<104;
      if(near&&!still){const before=t.el.getPointAtLength(Math.max(0,p-49)),after=t.el.getPointAtLength(Math.min(L,p+49));b.jump=(Math.hypot(before.x-mx,before.y-my)>Math.hypot(after.x-mx,after.y-my)?-1:1)*86;}
      if(!still&&Math.abs(b.jump)>.5){p+=b.jump;b.jump*=.986;pt=t.el.getPointAtLength(Math.max(0,Math.min(L,p)));}
      const inside=pt.y>=y0&&pt.y<=y1, talk=inside&&!still&&!near&&isPair&&meetTime>4570&&meetTime<8410&&Math.abs(b.jump)<7;
      const next=t.el.getPointAtLength(Math.max(0,Math.min(L,p+7*direction)));const flip=talk?(b.i===ad?1:-1):(next.x+0.15<pt.x?-1:1);
      b.el.hidden=!inside;b.el.classList.toggle('flee',near);b.el.classList.toggle('meet',talk);if(inside)b.el.style.transform=`translate(${pt.x-11}px,${pt.y-22}px) scaleX(${flip})`;
      const visible=talk&&(xPhase%2===Number(b.i!==ad));b.speech.hidden=!visible;if(visible){if(b.last!==xPhase){const s=document.createElement('span');s.textContent=words[(round+xPhase)%words.length];b.speech.replaceChildren(s);b.last=xPhase;}b.speech.style.transform=`translate(${Math.max(2,Math.min(width-62,pt.x-26))}px,${Math.max(0,pt.y-45)}px)`;}
    }
  }
  function tick(now){raf=0;if(low.matches||document.hidden)return;clock+=prev?Math.min(40,now-prev):0;prev=now;paint(now);raf=requestAnimationFrame(tick);}
  function loop(){if(raf)cancelAnimationFrame(raf);raf=0;prev=0;if(!low.matches&&!document.hidden)raf=requestAnimationFrame(tick);else paint(performance.now(),true);}
  new ResizeObserver(geometry).observe(field);addEventListener('scroll',()=>{updatePosition();if(low.matches)paint(performance.now(),true);},{passive:true});low.addEventListener('change',loop);document.addEventListener('visibilitychange',loop);geometry();loop();
  const canvas=document.createElement('canvas');canvas.className='world-trail';canvas.setAttribute('aria-hidden','true');document.body.append(canvas);const ctx=canvas.getContext('2d');let points=[],drawId=0,touch=null,down=null;
  function resize(){const d=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(innerWidth*d);canvas.height=Math.round(innerHeight*d);ctx?.setTransform(d,0,0,d,0,0);}
  function draw(now){drawId=0;if(!ctx)return;ctx.clearRect(0,0,innerWidth,innerHeight);if(low.matches){points=[];return;}points=points.filter(p=>now-p.t<900);ctx.lineCap='round';for(let i=0;i<points.length;i++){const p=points[i],a=points[i-1],f=1-(now-p.t)/900;if(a&&!p.first){const dx=p.x-a.x,dy=p.y-a.y,d=Math.hypot(dx,dy)||1;for(const z of [-1,0,1]){const n=4*z*f;ctx.strokeStyle=`rgba(151,251,209,${f*(z===0?.34:.24)})`;ctx.lineWidth=1+(z===0?3:1)*f;ctx.beginPath();ctx.moveTo(a.x-dy/d*n,a.y+dx/d*n);ctx.lineTo(p.x-dy/d*n,p.y+dx/d*n);ctx.stroke();}}else{ctx.strokeStyle=`rgba(151,251,209,${f*.42})`;ctx.beginPath();ctx.ellipse(p.x,p.y,5+7*f,3+6*f,-.3,0,Math.PI*2);ctx.stroke();}}if(points.length)drawId=requestAnimationFrame(draw);}
  const exempt='a,button,input,textarea,select,summary,[contenteditable]';
  function react(x,y,first){if(low.matches)return;const t=performance.now();Object.assign(pointer,{x,y,t});points.push({x,y,t,first});if(points.length>130)points.shift();if(!drawId)drawId=requestAnimationFrame(draw);}
  addEventListener('resize',resize,{passive:true});low.addEventListener('change',()=>draw(performance.now()));resize();
  document.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'||!e.isPrimary||e.button!==0||e.target.closest(exempt))return;down=e.pointerId;react(e.clientX,e.clientY,true);},{passive:true});document.addEventListener('pointermove',e=>{if(e.pointerId===down&&e.buttons===1)react(e.clientX,e.clientY,false);},{passive:true});for(const name of ['pointerup','pointercancel'])document.addEventListener(name,()=>{down=null;},{passive:true});
  document.addEventListener('touchstart',e=>{if(e.touches.length!==1||e.target.closest(exempt)){touch=null;return;}const f=e.touches[0];touch=f.identifier;react(f.clientX,f.clientY,true);},{passive:true});document.addEventListener('touchmove',e=>{const f=e.touches[0];if(e.touches.length===1&&f.identifier===touch)react(f.clientX,f.clientY,false);},{passive:true});for(const name of ['touchend','touchcancel'])document.addEventListener(name,()=>{touch=null;},{passive:true});
  addEventListener('omia:motion',e=>{const d=e.detail;if(!d||low.matches)return;Object.assign(pointer,{x:Math.min(innerWidth-1,Math.max(0,d.x*innerWidth)),y:innerHeight*.63,t:performance.now()});});
})();
