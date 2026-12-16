(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const video=$('viewfinder'), start=$('camera-start'), dot=$('camera-dot'), mode=$('camera-mode'), status=$('camera-status'), toggle=$('camera-toggle'), change=$('camera-switch'), mic=$('camera-listen'), form=$('camera-form'), input=$('camera-text'), send=$('camera-send'), log=$('camera-log');
  const api='https://ochionic-agents.vercel.app/camera/ask';
  const media=navigator.mediaDevices;
  const Audio=window.AudioContext||window.webkitAudioContext;
  let stream=null, facing='user', cameraPending=false, cameraGeneration=0, deviceCount=null, record=null, busy=false, request=null;
  const say=t=>status.textContent=t;
  const stop=s=>s?.getTracks().forEach(t=>t.stop());
  function controls(){
    toggle.disabled=cameraPending||!media?.getUserMedia;
    change.disabled=cameraPending||!stream||(deviceCount!==null&&deviceCount<2);
    mic.disabled=busy||!media?.getUserMedia||!Audio||!window.OfflineAudioContext||!window.AudioWorkletNode||!window.OmiaRecognition;
    input.disabled=busy;send.disabled=busy;start.hidden=!!stream;
    toggle.textContent=stream?'Выключить камеру':'Включить камеру';
    mode.textContent=stream?(facing==='environment'?'Задняя камера':'Фронтальная камера'):'Камера выключена';
    dot.dataset.on=String(!!stream);
  }
  function releaseCamera(){cameraGeneration++;cameraPending=false;stop(stream);stream=null;video.hidden=true;video.srcObject=null;controls();}
  async function camera(wanted, switching=false){
    if(cameraPending)return;
    const generation=++cameraGeneration;
    const previous=facing, previousTrack=stream?.getVideoTracks()[0], previousId=previousTrack?.getSettings().deviceId;
    if(switching){stop(stream);stream=null;video.srcObject=null;video.hidden=true;}
    cameraPending=true;controls();say('Ожидаю разрешение на камеру…');
    const wantedVideo=(mode,isExact)=>({audio:false,video:{facingMode:{[isExact?'exact':'ideal']:mode},width:{ideal:1280},height:{ideal:720},frameRate:{ideal:20,max:30}}});
    async function acquire(){
      try{return await media.getUserMedia(wantedVideo(wanted,switching));}catch(e){
        if(!switching||!['OverconstrainedError','NotFoundError'].includes(e.name))throw e;
        const devices=(await media.enumerateDevices()).filter(d=>d.kind==='videoinput');
        const next=devices.find(d=>d.deviceId&&d.deviceId!==previousId);
        if(!next||devices.length<2)throw e;
        return media.getUserMedia({audio:false,video:{deviceId:{exact:next.deviceId},width:{ideal:1280},height:{ideal:720}}});
      }
    }
    function connect(got,desired){
      if(cameraGeneration!==generation||document.hidden){stop(got);return false;}
      stream=got;const track=got.getVideoTracks()[0];facing=track.getSettings().facingMode||desired;
      track.addEventListener('ended',()=>{if(stream!==got)return;releaseCamera();say('Камера отключилась. Можно продолжить текстом.');},{once:true});
      video.dataset.facing=facing;video.srcObject=got;video.hidden=false;void video.play().catch(()=>{});return true;
    }
    try{
      const got=await acquire();if(!connect(got,wanted))return;
      try{const items=await media.enumerateDevices();const n=items.filter(d=>d.kind==='videoinput').length;if(n)deviceCount=n;}catch{}
      if(cameraGeneration===generation)say(deviceCount===1?'Доступна одна камера. К вопросу приложится один кадр.':'К вопросу приложится один кадр с выбранной камеры.');
    }catch(e){
      if(cameraGeneration!==generation)return;
      if(switching){
        try{const old=await media.getUserMedia(previousId?{audio:false,video:{deviceId:{exact:previousId}}}:wantedVideo(previous,false));if(!connect(old,previous))return;}catch{}
        say('Вторая камера недоступна на этом устройстве.');
      }else say(e.name==='NotAllowedError'?'Доступ к камере не разрешён. Можно продолжить текстом.':'Камера недоступна. Можно продолжить текстом.');
    }finally{if(cameraGeneration===generation){cameraPending=false;controls();}}
  }
  toggle.addEventListener('click',()=>{if(stream){releaseCamera();say('Камера выключена. Вопросы отправляются без изображения.');}else void camera(facing);});
  change.addEventListener('click',()=>void camera(facing==='user'?'environment':'user',true));
  function bubble(from,text){
    const el=document.createElement('p');el.className='camera-reply';el.dataset.from=from;
    const title=document.createElement('b');title.textContent=from==='user'?'Ты':from==='error'?'Система':'OCHIONIC';el.append(title,document.createTextNode(text));log.append(el);
    while(log.children.length>12)log.firstElementChild.remove();log.scrollTop=log.scrollHeight;
  }
  function frame(){
    if(!stream)return null;
    if(video.readyState<2||!video.videoWidth)throw Error('frame_not_ready');
    const picture=document.createElement('canvas'), scale=Math.min(1,768/Math.max(video.videoWidth,video.videoHeight));
    picture.width=Math.round(video.videoWidth*scale);picture.height=Math.round(video.videoHeight*scale);
    picture.getContext('2d').drawImage(video,0,0,picture.width,picture.height);
    const result=picture.toDataURL('image/jpeg',.77).split(',')[1];if(!result||result.length>440000)throw Error('frame_not_ready');return result;
  }
  async function ask(raw){
    const text=raw.trim();if(!text||busy||cameraPending)return;let snapshot;
    try{snapshot=frame();}catch{say('Кадр ещё не готов. Подожди немного или выключи камеру.');return;}
    busy=true;controls();input.value='';bubble('user',text);say(snapshot?'Отправляю вопрос и один кадр…':'Отправляю текстовый вопрос…');
    const controller=new AbortController();request=controller;const limit=setTimeout(()=>controller.abort(),33000);
    try{
      const resp=await fetch(api,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text,frame:snapshot}),signal:controller.signal,cache:'no-store',credentials:'omit'});
      if(!resp.ok){const msg=resp.status===429?'Слишком много запросов. Попробуй немного позже.':snapshot?'Не удалось проанализировать кадр. Повтори или выключи камеру для текстового вопроса.':'Не удалось получить ответ. Попробуй ещё раз.';throw Error(msg);}
      const payload=await resp.json();if(typeof payload.answer!=='string'||!payload.answer.trim()||!!payload.used_frame!==!!snapshot)throw Error('Некорректный ответ. Попробуй ещё раз.');
      bubble('assistant',payload.answer);say(snapshot?'Ответ по одному кадру.':'Текстовый ответ без изображения.');
    }catch(e){if(!document.hidden){const msg=e.name==='AbortError'?'Ответ занял слишком много времени.':e instanceof TypeError?'Не удалось подключиться к серверу.':e.message;bubble('error',msg);say(msg);}}
    finally{clearTimeout(limit);if(request===controller)request=null;busy=false;controls();}
  }
  function cameraCommand(raw){
    const text=raw.toLowerCase().replace(/[.!?]+$/u,'').trim();
    const swap=/^(?:смени|поменяй|переключи) камеру$/u.test(text);
    const explicit=/^(?:включи|переключи(?:сь)? на|покажи) (?:фронтальную|переднюю|заднюю|основную) камеру$/u.test(text);
    if(!swap&&!explicit)return false;
    if(!media?.getUserMedia){say('Камера недоступна на этом устройстве.');return true;}
    if(cameraPending)return true;
    const wanted=swap?(facing==='user'?'environment':'user'):(/заднюю|основную/u.test(text)?'environment':'user');
    if(stream&&wanted===facing){say('Эта камера уже включена.');return true;}
    if(stream&&deviceCount===1){say('На этом устройстве доступна только одна камера.');return true;}
    void camera(wanted,!!stream);return true;
  }
  form.addEventListener('submit',e=>{e.preventDefault();if(record){say('Сначала закончи запись.');return;}if(cameraCommand(input.value)){input.value='';return;}void ask(input.value);});
  function closeRecord(r){clearTimeout(r.limit);stop(r.stream);r.node?.disconnect();r.ctx?.close().catch(()=>{});if(record===r)record=null;mic.setAttribute('aria-pressed','false');mic.textContent='Микрофон';}
  async function transcribe(r){
    if(record!==r||r.processed)return;r.processed=true;
    const chunks=r.chunks.slice(), rate=r.ctx.sampleRate;
    closeRecord(r);
    const count=chunks.reduce((n,c)=>n+c.length,0);if(count<rate*.25){say('Запись слишком короткая. Нажми «Микрофон», произнеси вопрос и нажми ещё раз.');return;}
    busy=true;controls();say('Распознаю речь на устройстве…');
    try{
      const samples=new Float32Array(count);let offset=0;for(const c of chunks){samples.set(c,offset);offset+=c.length;}
      const offline=new OfflineAudioContext(1,Math.floor(count*16000/rate),16000), source=offline.createBufferSource(), buf=offline.createBuffer(1,count,rate);
      buf.copyToChannel(samples,0);source.buffer=buf;source.connect(offline.destination);source.start();
      const converted=(await offline.startRendering()).getChannelData(0);
      const recognized=(await window.OmiaRecognition.recognize(r.model,converted,16000)).trim();
      if(document.hidden)return;
      if(recognized){input.value=recognized.slice(0,600);say('Речь распознана. Проверь текст и нажми «Спросить».');}else say('Не удалось разобрать речь. Повтори или введи вопрос текстом.');
    }catch{say('Распознавание не удалось. Введи вопрос текстом.');}finally{busy=false;controls();}
  }
  function finish(r){if(r.stopping)return;r.stopping=true;clearTimeout(r.limit);stop(r.stream);say('Завершаю запись…');r.node.port.postMessage('stop');r.limit=setTimeout(()=>void transcribe(r),1200);}
  async function listen(){
    if(record){if(record.node)finish(record);else{closeRecord(record);say('Микрофон выключен.');}return;}
    const r={ctx:null,stream:null,node:null,model:null,chunks:[],limit:0};record=r;mic.setAttribute('aria-pressed','true');mic.textContent='Отменить';
    try{
      r.ctx=new Audio();const resume=r.ctx.resume();resume.catch(()=>{});
      say('Разреши доступ к микрофону…');
      r.stream=await media.getUserMedia({video:false,audio:{channelCount:1,noiseSuppression:true,echoCancellation:true}});
      if(record!==r){stop(r.stream);return;}
      const track=r.stream.getAudioTracks()[0];track.enabled=false;
      say('Готовлю распознавание на устройстве…');
      const [model]=await Promise.all([window.OmiaRecognition.model((n,total)=>{if(record===r)say(`Загружаю распознавание: ${n} из ${total}.`);}),r.ctx.audioWorklet.addModule('/omia/mic-worklet.js'),resume]);
      if(record!==r)return;r.model=model;
      r.node=new AudioWorkletNode(r.ctx,'omia-mic',{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[1]});
      r.node.port.onmessage=e=>{if(record!==r)return;if(e.data==='end')void transcribe(r);else if(e.data instanceof Float32Array)r.chunks.push(e.data);};
      const silent=r.ctx.createGain();silent.gain.value=0;r.ctx.createMediaStreamSource(r.stream).connect(r.node);r.node.connect(silent).connect(r.ctx.destination);
      track.enabled=true;r.node.port.postMessage('start');mic.textContent='Закончить запись';say('Слушаю. Нажми «Закончить запись», когда договоришь.');r.limit=setTimeout(()=>finish(r),15000);
    }catch(e){if(record===r){closeRecord(r);say(e.name==='NotAllowedError'?'Доступ к микрофону не разрешён. Введи вопрос текстом.':'Голосовой ввод недоступен. Введи вопрос текстом.');}}
  }
  mic.addEventListener('click',()=>void listen());
  function off(){if(stream||cameraPending)releaseCamera();if(record)closeRecord(record);request?.abort();}
  document.addEventListener('visibilitychange',()=>{if(document.hidden){off();say('Камера и микрофон выключены: страница не на экране.');}});
  window.addEventListener('pagehide',off);
  controls();if(!media?.getUserMedia)say('Этот браузер не предоставляет камеру или микрофон. Текстовый ввод доступен.');
})();
