(() => {
  'use strict';
  const box=document.querySelector('[data-omia-guide]');if(!box)return;
  const audio=box.querySelector('audio'), panel=box.querySelector('[data-guide-panel]'), toggle=box.querySelector('[data-guide-toggle]'), stop=box.querySelector('[data-guide-stop]'), caption=box.querySelector('[data-guide-caption]'), status=box.querySelector('[data-guide-status]');
  const audioLink=box.querySelector('[data-guide-audio]'), mini=box.querySelector('[data-guide-mini]');
  const stops=box.dataset.stops.split(' ').map(id=>document.getElementById(id));
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const liveLabel='Старт экскурсии';function label(t){toggle.textContent=t;mini.textContent=t;}let cues=[],at=-1,wants=false;
  const get=fetch(box.dataset.cues).then(async r=>{if(!r.ok)throw Error();const lines=await r.json();if(lines.length!==stops.length)throw Error();cues=lines;return true;}).catch(()=>false);
  function update(){if(!wants||!cues.length)return;let next=0;for(let i=1;i<cues.length;i++)if(audio.currentTime+.10>=cues[i].at)next=i;if(next===at)return;at=next;caption.textContent=cues[next].text; const target=stops[next];if(target&&next>0)target.scrollIntoView({behavior:reduced.matches?'instant':'smooth',block:'start'});}
  function pause(reason){if(!wants)return;wants=false;audio.pause();label('Продолжить');status.textContent=reason;}
  function reset(end){wants=false;audio.pause();audio.currentTime=0;at=-1;label(end?'Повторить экскурсию':liveLabel);status.textContent=end?'Экскурсия закончена.':'Экскурсия остановлена.';if(!end)caption.textContent='';}
  function begin(){if(wants){pause('Экскурсия на паузе.');return;}panel.hidden=false;box.classList.add('guide-open');wants=true;status.textContent='Экскурсия идёт';label('Пауза');get.then(ok=>{if(ok&&wants){if(at>=0)caption.textContent=cues[at].text;else update();}else if(wants)status.textContent='Звук включён, субтитры недоступны.';});audio.play().catch(()=>{pause('Не удалось включить звук. Можно открыть аудио отдельно.');audioLink.hidden=false;});}
  toggle.addEventListener('click',begin);mini.addEventListener('click',begin);
  stop.addEventListener('click',()=>{reset(false);box.classList.remove('guide-open');panel.hidden=true;toggle.focus();});
  audio.addEventListener('timeupdate',update);audio.addEventListener('ended',()=>reset(true));audio.addEventListener('error',()=>{if(wants){pause('Аудио недоступно. Разделы можно открыть вручную.');audioLink.hidden=false;}});
  addEventListener('wheel',()=>pause('Пауза: ты прокручиваешь страницу.'),{passive:true});addEventListener('touchmove',()=>pause('Пауза: ты прокручиваешь страницу.'),{passive:true});
  addEventListener('keydown',e=>{if(wants&&['PageUp','PageDown','Home','End','ArrowUp','ArrowDown','Escape'].includes(e.key))pause('Экскурсия на паузе.');});
  function question(){pause('Экскурсия на паузе: режим вопроса.');box.classList.remove('guide-open');panel.hidden=true;}
  box.querySelector('a[href="#voice"]').addEventListener('click',question);
  document.querySelector('#voice')?.addEventListener('focusin',question);
  addEventListener('omia:question',question);
  addEventListener('pagehide',()=>pause('Экскурсия на паузе.'));
})();
