(() => {
  'use strict';
  const box=document.querySelector('[data-omia-dialogue]');if(!box)return;
  const log=box.querySelector('#dialogue-log'), mode=box.querySelector('#dialogue-mode');
  const endpoint=box.dataset.endpoint;let running=false,history=[];
  const refs={company:['О команде','/company.html'],vision:['Видение','/vision.html'],roadmap:['Дорожная карта','/roadmap.html'],publications:['Материалы','/publications.html'],planet:['Планета Omia','/omia/']};
  function local(text){const q=text.toLowerCase();if(/кто вы|команд|стартап|компани|очион|ochionic/.test(q)&&!/исслед|делае|проект/.test(q))return ['OCHIONIC — исследовательская команда. Стартап ещё формируется; сейчас мы проверяем идеи на прототипах.','company'];if(/дорож|этап|план[ыа]/.test(q))return ['Сейчас в центре работы — исследование контекста и прототипы взаимодействия с ассистентом. Подробнее — в дорожной карте.','roadmap'];if(/агент|андроид|планет|игр|эффект/.test(q))return ['Агенты живут по правилам симуляции по всему сайту: подходят друг к другу, обмениваются символами и реагируют на движение. Камеру и микрофон можно включить в режиме Omia с твоего разрешения.','planet'];if(/материал|стать|публикац/.test(q))return ['В материалах — зачем ассистенту контекст и как понять, когда предложить помощь, а когда лучше не вмешиваться.','publications'];if(/исслед|делае|проек|иде[яюе]|виден|ключ|голос|микроф|зачем|кто ты|что уме/.test(q))return ['Мы исследуем, как ассистент мог бы учитывать происходящее за пределами чата и вовремя отвечать голосом. Это направление исследований, а не возможности готового продукта.','vision'];return ['В справочном режиме я могу подсказать, что исследует команда и где найти нужный раздел. Свободный онлайн-диалог сейчас недоступен.','company'];}
  function line(who,text,ref){const row=document.createElement('p');row.className='dialog-line';const name=document.createElement('b');name.textContent=who;row.append(name,document.createTextNode(text));if(refs[ref]){const a=document.createElement('a');a.textContent=refs[ref][0]+' →';a.href=refs[ref][1];row.append(document.createElement('br'),a);}log.append(row);while(log.children.length>8)log.firstElementChild.remove();}
  let topic='vision';const sections=['surface','purpose','sections','voice'];
  function pause(){}
  function move(delta){const current=sections.map(id=>document.getElementById(id)).filter(Boolean);let i=0;for(let j=0;j<current.length;j++){if(current[j].getBoundingClientRect().top<=65)i=j;}if(scrollY+innerHeight>=document.documentElement.scrollHeight-4)i=current.length-1;const dest=current[Math.max(0,Math.min(current.length-1,i+delta))];if(dest){dest.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});return dest.querySelector('h1,h2')?.textContent||'Раздел';}}
  function offer(text){line('Omia',text||'Рассказать вам подробнее?');const row=log.lastElementChild;row.append(document.createElement('br'));const a=document.createElement('a');a.textContent='Да, открыть раздел →';a.href=(refs[topic]||refs.vision)[1];row.append(a);}
  function command(text){const q=text.toLowerCase().replace(/[,.!?]/g,'').trim();
    if(/^(?:да|давай|да пожалуйста)$/.test(q)){const [name,url]=refs[topic]||refs.vision;location.assign(url);return true;}
    if(/не (?:понял|поняла|понимаю)|непонятно|что это значит/.test(q)){offer();return true;}
    if(/^(?:открой|перейди|покажи)/u.test(q)||/^(?:открой|перейди|покажи)\s/.test(q)){const m=[[/главн/,'/'],[/команд|компани/,refs.company[1]],[/карт|этап/,refs.roadmap[1]],[/материал|стать/,refs.publications[1]],[/видени|проект/,refs.vision[1]]].find(([rx])=>rx.test(q));if(m){location.assign(m[1]);return true;}}
    if(/^(?:дальше|вниз|следующ|листай|пролист|перелист|прокрут|давай дальше|назад|вверх|предыдущ)/.test(q)){const destination=move(/назад|вверх|предыдущ/.test(q)?-1:1);line('Omia',destination?'Раздел: '+destination:'Дальше разделов нет.');return true;}
    return false;
  }
  async function ask(raw,{voice=false}={}){const text=String(raw).trim().slice(0,600);if(!text||running)return;running=true;pause();line('Ты',text);if(command(text)){mode.textContent='Команда обработана на устройстве.';running=false;return;}mode.textContent='Готовлю ответ…';let answer,ref,live=false;
    try{if(endpoint){const req=await fetch(endpoint,{method:'POST',credentials:'omit',headers:{'Content-Type':'application/json'},body:JSON.stringify({question:text,history}),signal:AbortSignal.timeout(14000)});if(req.ok){const data=await req.json();if(typeof data.answer==='string'&&data.answer.trim()){answer=data.answer.trim().slice(0,1000);live=true;}}}}catch{}
    if(!live)[answer,ref]=local(text);else{history.push({role:'user',content:text},{role:'assistant',content:answer});history=history.slice(-6);}
    line(live?'Omia':'Omia · справка',answer,ref);if(ref)topic=ref;if(!live&&/могу подсказать/.test(answer))offer();mode.textContent=live?'Онлайн-диалог':endpoint?'Онлайн-ответ недоступен. Показана справка о сайте.':'Справочный режим: ответы о сайте, без обращения к онлайн-модели.';running=false;
  }
  addEventListener('pagehide',pause);window.OmiaDialogue={ask,pause};
})();
