(() => {
  'use strict';
  const scene = document.querySelector('.fold-scene');
  if (!scene) return;
  const board = scene.querySelector('.fold-board');
  const button = scene.querySelector('.fold-turn');
  const link = scene.querySelector('.fold-route');
  const caption = scene.querySelector('.fold-caption');
  const low = matchMedia('(prefers-reduced-motion: reduce)');
  const ns = 'http://www.w3.org/2000/svg';
  const zones = [
    ['/', 'Главная', 'на главную'], ['/company.html', 'Команда', 'к команде'],
    ['/vision.html', 'Видение', 'в комнату сценариев'], ['/publications.html', 'Материалы', 'к материалам'],
    ['/context.html', 'Контекст', 'к материалу о контексте'], ['/initiative.html', 'Инициатива', 'к материалу об инициативе'],
    ['/roadmap.html', 'Дорожная карта', 'к этапам проверки'], ['/omia/', 'Omia', 'на планету Omia']
  ];
  const current = zones.findIndex(([path]) => path === location.pathname);
  const first = zones.findIndex(([path]) => path === link.getAttribute('href'));
  const order = zones.map((_, i) => (first + i + zones.length) % zones.length).filter(i => i !== current);
  const accent = ['#a9ffdc', '#c4bbff', '#a8d7ff', '#ffdbac', '#aafdcb', '#c6bbff', '#b9f1fb', '#b0ffe1'];
  const poly = (parent, tag, attributes) => {
    const el = document.createElementNS(ns, tag);
    for (const [k,v] of Object.entries(attributes)) el.setAttribute(k, v);
    parent.append(el);
    return el;
  };
  const pr = ([x,y,z]) => [210 + .86*(x-z), 133 + .44*(x+z) - y*.87];
  const points = (v, move) => v.map(move).map(pr).map(p => p.join(',')).join(' ');
  const fixed = p => p;
  const face = (group, v, color, move=fixed, stroke='#5c7fa485') => poly(group,'polygon',{points:points(v,move),fill:color,stroke,'stroke-width':'.72','stroke-linejoin':'round'});
  const trace = (group, v, color, width, move=fixed, op=1) => poly(group,'polyline',{points:points(v,move),fill:'none',stroke:color,'stroke-width':width,'stroke-opacity':op,'stroke-linecap':'round','stroke-linejoin':'round'});
  const base = poly(board,'g',{}), hinge = poly(board,'g',{}), above = poly(board,'g',{});
  poly(base,'ellipse',{cx:206,cy:217,rx:149,ry:27,fill:'#090e18',opacity:'.57'});
  for(let i=0;i<5;i++) {
    const k=107+i*12;
    trace(base,[[-k,-27,-k],[k,-27,-k],[k,-27,k],[-k,-27,k],[-k,-27,-k]],'#537fa7',.8,fixed,.25-i*.03);
  }
  face(base,[[91,0,-94],[91,0,94],[91,-16,94],[91,-16,-94]],'#142a48');
  face(base,[[-91,0,94],[91,0,94],[91,-16,94],[-91,-16,94]],'#203858');
  const tile = (group,x,z,mode,move=fixed) => {
    const palette = mode===2 ? ['#31557c','#273e61','#213650'] : mode===1 ? ['#263e61','#203454','#1b2f48'] : ['#1e2d49','#192a45','#202e4c'];
    face(group,[[x+2,0,z+2],[x+56,0,z+2],[x+56,0,z+58],[x+2,0,z+58]],palette[0],move);
    face(group,[[x+2,-1,z+58],[x+56,-1,z+58],[x+56,-7,z+58],[x+2,-7,z+58]],palette[1],move);
    face(group,[[x+56,-1,z+2],[x+56,-1,z+58],[x+56,-7,z+58],[x+56,-7,z+2]],palette[2],move);
    trace(group,[[x+9,.2,z+20],[x+9,.2,z+10],[x+22,.2,z+10]],'#85a4c7',.7,move,.42);
    trace(group,[[x+37,.2,z+50],[x+48,.2,z+50],[x+48,.2,z+40]],'#85a4c7',.7,move,.42);
  };
  for(let z=-90;z<=30;z+=60) for(let x=-90;x<=-30;x+=60) tile(base,x,z,(x+z)%4===0 ? 1:0);
  trace(base,[[-53,.6,64],[-53,.6,26],[-25,.6,26],[-25,.6,-60],[30,.6,-60]],'#86c2f0',1.25,fixed,.75);
  trace(base,[[-68,.6,-62],[-68,.6,-24],[-58,.6,-24]],'#86c2f0',1,fixed,.43);
  trace(base,[[-11,.6,62],[12,.6,62],[12,.6,5],[30,.6,5]],'#86c2f0',1.25,fixed,.6);
  poly(base,'text',{x:40,y:221,fill:'#8da9c9','font-size':'10','font-family':'monospace','letter-spacing':'2'}).textContent='OCH / '+document.body.dataset.zone;
  const marker = (group,p,color,radius) => {
    const [cx,cy] = pr(p);
    poly(group,'circle',{cx,cy,r:radius+3,fill:'none',stroke:color,'stroke-opacity':'.35'});
    poly(group,'circle',{cx,cy,r:radius,fill:color});
  };
  marker(base,[-53,1,64],'#a4d8ff',2.7);
  let step=0, angle=0, frame=0, target=0;
  const shapes = [
    [[31,1,-60],[48,1,-60],[48,1,-15],[68,1,-15],[68,1,62],[83,1,62]],
    [[31,1,5],[54,1,5],[54,1,-62],[80,1,-62]],
    [[31,1,-60],[76,1,-60],[76,1,3],[56,1,3],[56,1,55],[82,1,55]],
    [[31,1,5],[57,1,5],[57,1,45],[82,1,45]]
  ];
  function draw(a, s) {
    hinge.replaceChildren(); above.replaceChildren();
    const c=Math.cos(a),r=Math.sin(a), height= -14;
    const move=([x,y,z])=>[30 + (x-30)*c-(y-height)*r, height + (x-30)*r+(y-height)*c,z];
    const colors=accent[order[s]] || accent[0];
    for(let z=-90;z<=30;z+=60) tile(hinge,30,z,2,move);
    // Draw the lit path on the same physical face, not on the screen plane.
    const path=shapes[s%shapes.length];
    trace(hinge,path,colors,5,move,.18);
    trace(hinge,path,colors,1.8,move,.96);
    marker(hinge,move(path[path.length-1]),colors,3.2);
    const x=30 + 49*Math.cos(a), y=height + 49*Math.sin(a)+14;
    const [cx,cy]=pr([x,y,93]);
    poly(above,'polygon',{points:`${cx},${cy-5} ${cx+5},${cy} ${cx},${cy+5} ${cx-5},${cy}`,fill:colors});
  }
  function renderRoute() {
    const [path,name,route]=zones[order[step]];
    link.href=path;
    link.firstChild.nodeValue=name+' ';
    caption.textContent=`Маршрут: ${route}.`;
    scene.dataset.foldStep=String(step);
  }
  button.addEventListener('click', () => {
    const from = angle;
    step=(step+1)%order.length;
    target=target > .1 ? 0 : Math.PI/2;
    cancelAnimationFrame(frame);
    renderRoute();
    if(low.matches){ angle=target;draw(angle,step);return; }
    const start=performance.now();
    function tick(now){
      const p=Math.min(1,Math.max(0,(now-start)/650));
      angle=from+(target-from)*(1-Math.pow(1-p,3));
      draw(angle,step);
      if(p<1)frame=requestAnimationFrame(tick);
    }
    frame=requestAnimationFrame(tick);
  });
  draw(0,0);
  button.hidden=false;
})();
