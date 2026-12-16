(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const video=$('viewfinder'), start=$('camera-start'), log=$('camera-log'), status=$('camera-status'), session=$('session'), flip=$('camera-switch'), mic=$('camera-listen'), auto=$('auto-view'), input=$('camera-text'), send=$('camera-send');
  const cameraIndicator=$('camera-mode'), micIndicator=$('mic-mode'), network=$('network-mode'), media=navigator.mediaDevices, Audio=window.AudioContext||window.webkitAudioContext;
  const endpoint='https://ochionic-agents.vercel.app/camera/ask';
  const capable=!!media?.getUserMedia, speechCapable=capable&&!!Audio&&!!window.AudioWorkletNode&&!!window.OmiaRecognition;
  const stop=s=>s?.getTracks().forEach(t=>t.stop()), say=t=>status.textContent=t;
  const now=()=>Date.now();
  let active=false, stream=null, facing=null, devices=0, switching=false, cameraRev=0, listening=null, request=null, nextTimer=0, nextAt=0, autoAt=0, autoUsed=false, screenLock=null, lastSpeech='', speechAt=0, observation=null, pendingVoice=null;
  function chip(el,text,on){el.textContent=text;el.dataset.on=String(on);}
  function refresh(){
    start.hidden=!!stream;session.disabled=!capable;session.textContent=active?'Остановить наблюдение':'Начать наблюдение';
    flip.disabled=!active||!stream||switching||devices<2; auto.disabled=!capable||(active&&devices<2);
    mic.disabled=!speechCapable;mic.textContent=listening?'Выключить микрофон':'Включить микрофон';mic.setAttribute('aria-pressed',String(!!listening));
    chip(cameraIndicator,switching?'Переключаю камеру…':!stream?'Камера выкл.':facing==='environment'?'Задняя камера':facing==='user'?'Фронтальная камера':'Камера вкл.',!!stream);
    chip(micIndicator,listening?.paused?'Микрофон приостановлен':listening?.ready?'Микрофон слушает':listening?'Подключаю микрофон…':'Микрофон выкл.',!!listening?.ready&&!listening.paused);
    chip(network,request?.frame?'Отправлен кадр · анализ':active&&stream?'Кадры отправляются периодически':'Кадры не отправляются',!!request?.frame||!!(active&&stream));
    input.disabled=false;send.disabled=!!request||switching;
  }
  function bubble(kind,text){
    let el=kind==='observation'&&observation;
    if(!el){el=document.createElement('p');el.className='camera-reply';el.dataset.from=kind;}
    const title=document.createElement('b');title.textContent=kind==='user'?'Ты':kind==='observation'?'Что вижу':kind==='error'?'Система':'OCHIONIC';el.replaceChildren(title,document.createTextNode(text));
    log.append(el);if(kind==='observation')observation=el;while(log.children.length>12)log.firstElementChild.remove();log.scrollTop=log.scrollHeight;
  }
  function detach(){stop(stream);stream=null;facing=null;video.hidden=true;video.srcObject=null;}
  const config=(f,exact)=>({audio:false,video:{facingMode:{[exact?'exact':'ideal']:f},width:{ideal:1280},height:{ideal:720},frameRate:{ideal:18,max:30}}});
  async function camera(wanted, first=false, reason='user'){
    if(!active||!capable||switching||document.hidden)return false;
    const rev=++cameraRev, previous=facing, previousId=stream?.getVideoTracks()[0]?.getSettings().deviceId;
    switching=true;detach();refresh();
    if(reason==='auto')say('Не удалось хорошо разглядеть кадр. Пробую другую камеру…');
    else say(first?'Открываю заднюю камеру…':'Переключаю камеру…');
    function attach(got, assumed){
      if(!active||cameraRev!==rev||document.hidden){stop(got);return false;}
      const track=got.getVideoTracks()[0];if(!track){stop(got);throw Error('missing video');}
      stream=got;facing=track.getSettings().facingMode||assumed||null;
      track.addEventListener('ended',()=>{if(stream!==got)return;detach();refresh();say('Камера отключилась. Можно продолжить текстом.');},{once:true});
      video.dataset.facing=facing||'';video.srcObject=got;video.hidden=false;void video.play().catch(()=>{});return true;
    }
    let got=null, assumed=wanted;
    try{
      try{got=await media.getUserMedia(config(wanted,true));}catch(e){
        if(!['OverconstrainedError','NotFoundError'].includes(e.name))throw e;
        if(first){
          const list=(await media.enumerateDevices()).filter(d=>d.kind==='videoinput');
          const rear=list.find(d=>/back|rear|environment|задн|основн/iu.test(d.label));
          if(rear?.deviceId)got=await media.getUserMedia({video:{deviceId:{exact:rear.deviceId}},audio:false});
          // On devices that cannot identify a rear camera, leave video off instead of starting on the visitor.
          else throw e;
        }else{
          const cs=(await media.enumerateDevices()).filter(d=>d.kind==='videoinput'&&d.deviceId&&d.deviceId!==previousId);
          const named=cs.find(d=>(wanted==='environment'?/back|rear|environment|задн|основн/iu:/front|user|фронт|передн/iu).test(d.label));
          const alt=named||(cs.length===1?cs[0]:null);if(!alt)throw e;
          got=await media.getUserMedia({audio:false,video:{deviceId:{exact:alt.deviceId},width:{ideal:1280},height:{ideal:720}}});
        }
      }
      if(!attach(got,assumed))return false;
      try{devices=(await media.enumerateDevices()).filter(d=>d.kind==='videoinput').length||1;}catch{devices=1;}
      if(rev!==cameraRev||!active)return false;
      say(reason==='auto'?'ИИ сменил ракурс. Проверяю новый кадр.':'Камера включена.');
      return true;
    }catch(e){
      if(rev!==cameraRev||!active)return false;
      if(previousId){try{const old=await media.getUserMedia({audio:false,video:{deviceId:{exact:previousId}}});attach(old,previous);}catch{}}
      say(e.name==='NotAllowedError'?'Нет разрешения на камеру. Текстовый ввод доступен.':first?'Задняя камера недоступна или её нельзя определить. Можно включить фронтальную командой.':'Другая камера недоступна.');
      return false;
    }finally{if(rev===cameraRev){switching=false;refresh();if(pendingVoice&&!request){const voice=pendingVoice;pendingVoice=null;setTimeout(()=>{if(active)void ask(voice);},450);}else if(stream?.active)schedule(400);}}
  }
  function sample(){
    if(!stream||video.readyState<2||!video.videoWidth)return null;
    const c=document.createElement('canvas'),scale=Math.min(1,768/Math.max(video.videoWidth,video.videoHeight));c.width=Math.round(video.videoWidth*scale);c.height=Math.round(video.videoHeight*scale);c.getContext('2d').drawImage(video,0,0,c.width,c.height);
    const image=c.toDataURL('image/jpeg',.72).split(',')[1];return image&&image.length<440000?image:null;
  }
  function schedule(delay){clearTimeout(nextTimer);if(!active||!stream||document.hidden)return;nextTimer=setTimeout(()=>void observe(),Math.max(delay,nextAt-now(),0));}
  async function observe(){
    if(!active||!stream||document.hidden)return;
    if(request||switching||video.readyState<2){schedule(1300);return;}
    await ask('Опиши текущий кадр.',true);
  }
  async function ask(raw,observeMode=false){
    if(request||switching||document.hidden)return;
    const text=raw.trim().slice(0,600);if(!text)return;
    let frame=null;if(stream){try{frame=sample();}catch{}if(!frame){if(observeMode)schedule(1600);else say('Кадр пока не готов.');return;}}
    const controller=new AbortController(), sentCamera=cameraRev;
    request={controller,frame:!!frame,observeMode};const deadline=setTimeout(()=>controller.abort(new DOMException('Ответ занял слишком много времени.','TimeoutError')),33000);
    if(frame)nextAt=now()+30000;
    if(!observeMode){input.value='';bubble('user',text);say(frame?'Отправляю вопрос и кадр…':'Отправляю текстовый вопрос…');}
    refresh();let other=false;
    try{
      const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text,frame,mode:observeMode?'observe':'ask'}),signal:controller.signal,credentials:'omit',cache:'no-store'});
      if(!response.ok){if(response.status===429){nextAt=now()+45000;throw Error('Сервер просит сделать паузу.');}throw Error(observeMode?'Кадр пока не удалось проанализировать.':'Ответ сейчас недоступен.');}
      const result=await response.json();if(typeof result.answer!=='string'||!result.answer.trim()||!!result.used_frame!==!!frame)throw Error('Сервер вернул неполный ответ.');
      if(document.hidden||((observeMode||frame)&&(!active||sentCamera!==cameraRev)))return;
      bubble(observeMode?'observation':'assistant',result.answer);
      say(frame?'Текст относится к последнему отправленному кадру.':'Текстовый ответ без изображения.');
      other=observeMode&&result.other_view===true&&auto.checked&&!autoUsed&&devices>1&&now()>=autoAt&&!!facing;
    }catch(e){if(!document.hidden&&(active||!frame)&&(!controller.signal.aborted||controller.signal.reason?.name==='TimeoutError')){if(!observeMode)bubble('error',e instanceof TypeError?'Не удалось подключиться к серверу.':e.message);say(observeMode?'Анализ временно недоступен. Повторю автоматически.':e.message);}}
    finally{clearTimeout(deadline);if(request?.controller===controller)request=null;refresh();if(active)schedule(900);}
    if(pendingVoice&&!request&&!switching){const voice=pendingVoice;pendingVoice=null;void ask(voice);return;}
    if(other&&active&&auto.checked&&sentCamera===cameraRev){autoUsed=true;autoAt=now()+120000;void camera(facing==='user'?'environment':'user',false,'auto');}
  }
  function command(raw){
    const text=raw.toLowerCase().replace(/ё/g,'е').replace(/[^а-я\s]/g,' ').replace(/\s+/g,' ').trim().replace(/^(слушай|омия|охионик) /u,'');
    const swap=/^(?:(?:пожалуйста )?(?:смени|поменяй|переключи|переверни) камеру|другая камера)(?: пожалуйста)?$/u.test(text);
    const directed=/^(?:(?:пожалуйста )?(?:включи|переключи(?:сь)? на|покажи) )?(?:(?:фронтальную|переднюю|заднюю|основную) камеру|фронтальная камера|задняя камера|передняя камера)(?: пожалуйста)?$/u.test(text);
    if(!swap&&!directed)return false;
    if(!active){say('Сначала нажми «Начать наблюдение».');return true;}
    const wanted=swap?(facing==='environment'?'user':'environment'):(/задн|основн/u.test(text)?'environment':'user');
    if(stream&&facing===wanted){say('Эта камера уже включена.');return true;}
    if(stream&&devices<2){say('На этом устройстве доступна только одна камера.');return true;}
    autoUsed=false;autoAt=now()+60000;void camera(wanted);return true;
  }
  const commandGrammar=JSON.stringify(['смени камеру','поменяй камеру','переключи камеру','переверни камеру','включи заднюю камеру','включи переднюю камеру','включи фронтальную камеру','задняя камера','передняя камера','фронтальная камера','заднюю камеру','переднюю камеру','фронтальную камеру','что ты видишь','что видишь','[unk]']);
  function handleSpeech(raw){
    const text=raw.trim().replace(/\s+/g,' ');if(!text||document.hidden)return;
    if(text===lastSpeech&&now()-speechAt<3500)return;lastSpeech=text;speechAt=now();
    if(/^(?:смени|поменяй|переключи|переверни) камеру$|^(?:включи )?(?:задн|передн|фронтальн)/iu.test(text))return; // handled by the dedicated command recognizer
    if(/^(останови наблюдение|выключи наблюдение|выключи камеру)$/iu.test(text)){end('Наблюдение остановлено голосом.');return;}
    if(/^(выключи микрофон|молчи)$/iu.test(text)){closeMic('Микрофон выключен голосом.');return;}
    const addressed=text.match(/^(?:слушай|омия|охионик)[ ,]+(.+)$/iu), direct=/^что (?:ты |сейчас )?видишь(?: сейчас)?$/iu.test(text);
    if(addressed||direct){if(request||switching){pendingVoice=(addressed?.[1]||text).slice(0,600);say('Вопрос в очереди. Отвечу после анализа кадра.');}else void ask(addressed?.[1]||text);}
  }
  function closeMic(message){
    const l=listening;listening=null;if(l){try{l.rec?.remove();l.cmd?.remove();}catch{}stop(l.stream);try{l.node?.disconnect();}catch{}l.audio?.close().catch(()=>{});}if(message)say(message);refresh();
  }
  async function openMic(){
    if(!speechCapable||listening||document.hidden)return;
    const l={ready:false,audio:null,stream:null,rec:null,node:null};listening=l;refresh();
    try{
      l.audio=new Audio();const resumed=l.audio.resume();resumed.catch(()=>{});
      l.stream=await media.getUserMedia({video:false,audio:{channelCount:1,echoCancellation:false,noiseSuppression:false,autoGainControl:false}});
      if(l!==listening){stop(l.stream);return;}
      const track=l.stream.getAudioTracks()[0];track.enabled=false;
      track.addEventListener('mute',()=>{l.paused=true;refresh();});track.addEventListener('unmute',()=>{l.paused=false;refresh();});
      track.addEventListener('ended',()=>{if(l===listening)closeMic('Микрофон отключился.');},{once:true});
      const [model]=await Promise.all([window.OmiaRecognition.model((n,total)=>{if(l===listening)say(`Загружаю распознавание речи: ${n} из ${total}.`);}),l.audio.audioWorklet.addModule('/camera-audio.js?v=3'),resumed]);
      if(l!==listening||document.hidden)return;
      l.rec=new model.KaldiRecognizer(16000);
      l.cmd=new model.KaldiRecognizer(16000,commandGrammar);l.cmd.setWords(true);
      l.cmd.on('result',msg=>{if(l!==listening||document.hidden)return;
        const r=msg.result, text=r?.text?.trim(), words=r?.result||[];
        if(text&&!text.includes('[unk]')&&words.length>=2&&words.every(w=>w.conf>=0.66)&&now()-(l.lastCommandAt||0)>1000){
          if(command(text))l.lastCommandAt=now();else if(/^что (?:ты )?видишь$/iu.test(text))handleSpeech(text);
        }
      });
      l.rec.on('result',msg=>{if(l===listening)handleSpeech(msg.result?.text||'');});
      l.rec.on('error',()=>{if(l===listening)closeMic('Распознавание прервалось. Включи микрофон снова или введи вопрос.');});
      l.node=new AudioWorkletNode(l.audio,'camera-listening',{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[1]});
      l.node.port.onmessage=e=>{if(l===listening&&!document.hidden){l.rec.acceptWaveformFloat(e.data,16000);l.cmd.acceptWaveformFloat(e.data,16000);}};
      const silent=l.audio.createGain();silent.gain.value=0;l.audio.createMediaStreamSource(l.stream).connect(l.node);l.node.connect(silent).connect(l.audio.destination);
      track.enabled=true;l.ready=true;refresh();say('Слушаю. Скажи «Что ты видишь?» или «Смени камеру».');
    }catch(e){if(l===listening)closeMic(e.name==='NotAllowedError'?'Доступ к микрофону не разрешён.':'Не удалось включить локальное распознавание.');}
  }
  function end(message){
    active=false;pendingVoice=null;cameraRev++;switching=false;clearTimeout(nextTimer);request?.controller.abort();detach();closeMic();devices=0;auto.checked=false;screenLock?.release().catch(()=>{});screenLock=null;refresh();say(message);
  }
  async function begin(){
    if(active)return;active=true;nextAt=0;autoUsed=false;autoAt=0;refresh();
    const opening=camera('environment',true);void openMic();
    try{const lock=await navigator.wakeLock?.request('screen');if(active&&!document.hidden)screenLock=lock;else if(lock)await lock.release();}catch{}
    await opening;
  }
  session.addEventListener('click',()=>active?end('Наблюдение остановлено. Камера и микрофон выключены.'):void begin());
  flip.addEventListener('click',()=>command('смени камеру'));
  mic.addEventListener('click',()=>listening?closeMic('Микрофон выключен.'):void openMic());
  auto.addEventListener('change',()=>{autoUsed=false;autoAt=0;say(auto.checked?'ИИ может сменить ракурс, если кадр неразборчив.':'Автопереключение отключено.');});
  $('camera-form').addEventListener('submit',e=>{e.preventDefault();if(command(input.value))input.value='';else void ask(input.value);});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&(active||listening))end('Наблюдение остановлено: страница больше не на экране.');});
  window.addEventListener('pagehide',()=>{if(active||listening)end('Наблюдение остановлено.');});
  refresh();if(!capable)say('Браузер не предоставляет камеру или микрофон. Текстовый ввод доступен.');
})();
