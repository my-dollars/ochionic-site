(() => {
  'use strict';
  const $=id=>document.getElementById(id), scene=$('scene'), entry=$('entry'), intro=$('intro'), overlay=$('overlay'), state=$('mode'), caption=$('caption'), video=$('viewfinder');
  const media=navigator.mediaDevices, Audio=window.AudioContext||window.webkitAudioContext;
  const endpoint='https://ochionic-agents.vercel.app/camera/ask';
  const say=t=>caption.textContent=t, tm=()=>Date.now(), stop=s=>s?.getTracks().forEach(t=>t.stop());
  const alive=s=>current===s&&!document.hidden;
  const mayAsk=p=>/(?:видишь|посмотри|взгляни|покажи|в кадре|в кадр|перед камерой|на камере|что за|это за|какого цвета|что у меня в рук|что вокруг|что перед нами|надпис[ьи]|прочита[йть]|что написано|распознай)/iu.test(p);
  let current=null;
  const commandGrammar=JSON.stringify(['смени камеру','поменяй камеру','переверни камеру','переключи камеру','включи фронтальную камеру','включи переднюю камеру','включи заднюю камеру','заднюю камеру','переднюю камеру','фронтальную камеру','что ты видишь','что видишь','выключи камеру','остановись','[unk]']);
  function update(s){
    const live=alive(s)&&!!s;
    entry.hidden=live;overlay.hidden=!live;
    scene.dataset.state=live?'live':'idle';scene.dataset.camera=s?.sending?'send':'';scene.dataset.voice=s?.speaking?'speaking':'';
    scene.setAttribute('aria-label',live?'Остановить помощницу Omia касанием':'Включить помощницу Omia касанием');
    if(!live)return;
    const voice=s.speaking?'Говорю':s.mic?s.muted?'Микрофон на паузе':'Слушаю':s.micError?'Микрофон недоступен':'Включаю микрофон';
    const cam=s.sending?'Кадр отправлен':s.switching?'Меняю ракурс':s.cameraMuted?'Камера на паузе':s.stream?(s.facing==='user'?'Фронтальная камера':'Задняя камера'):'Камера выключена';
    state.textContent=`${voice} · ${cam}`;
  }
  function unplug(s){stop(s.stream);s.stream=null;s.cameraMuted=false;if(current&&current!==s)return;video.srcObject=null;video.hidden=true;}
  async function camera(s,facing,reason){
    if(!alive(s)||s.switching)return false;
    const prev=s.facing, old=s.stream?.getVideoTracks()[0]?.getSettings().deviceId;
    s.switching=true;unplug(s);update(s);
    const facingConfig={audio:false,video:{facingMode:{exact:facing},width:{ideal:1280},height:{ideal:720},frameRate:{ideal:16,max:30}}};
    const byId=id=>({audio:false,video:{deviceId:{exact:id},width:{ideal:1280},height:{ideal:720}}});
    const attach=(stream,direction)=>{
      if(!alive(s)){stop(stream);return false;}const t=stream.getVideoTracks()[0];if(!t){stop(stream);return false;}
      s.stream=stream;s.facing=t.getSettings().facingMode||direction;
      t.addEventListener('ended',()=>{if(alive(s)&&s.stream===stream){unplug(s);update(s);}});
      t.addEventListener('mute',()=>{if(alive(s)&&s.stream===stream){s.cameraMuted=true;update(s);}});t.addEventListener('unmute',()=>{if(alive(s)&&s.stream===stream){s.cameraMuted=false;update(s);}});
      video.dataset.facing=s.facing;video.hidden=false;video.srcObject=stream;void video.play().catch(()=>{});return true;
    };
    try{
      let src;
      try{src=await media.getUserMedia(facingConfig);}catch(e){
        if(!alive(s)||!['NotFoundError','OverconstrainedError'].includes(e.name))throw e;
        const list=(await media.enumerateDevices()).filter(d=>d.kind==='videoinput'&&d.deviceId&&d.deviceId!==old);
        const pattern=facing==='user'?/front|user|передн|фронт/iu:/back|rear|environment|задн|основн/iu;
        const dev=list.find(d=>pattern.test(d.label))||(old&&list.length===1?list[0]:null);if(!dev||!alive(s))throw e;
        src=await media.getUserMedia(byId(dev.deviceId));
      }
      if(!attach(src,facing))return false;
      try{s.devices=(await media.enumerateDevices()).filter(d=>d.kind==='videoinput').length||1;}catch{s.devices=1;}
      s.shot=null;s.opened=tm();return true;
    }catch(e){
      if(!alive(s))return false;
      if(old){try{attach(await media.getUserMedia(byId(old)),prev);}catch{}}
      if(alive(s)&&reason==='start')say(e.name==='NotAllowedError'?'Нет разрешения на камеру.':'Задняя камера недоступна.');
      return false;
    }finally{if(alive(s)){s.switching=false;update(s);}}
  }
  async function frame(s){
    if(!s.stream||s.cameraMuted)return null;
    for(let i=0;i<15&&video.readyState<2&&alive(s);i++)await new Promise(r=>setTimeout(r,110));
    if(!alive(s)||video.readyState<2||!video.videoWidth)return null;
    const c=document.createElement('canvas'),scale=Math.min(1,768/Math.max(video.videoWidth,video.videoHeight));c.width=Math.round(video.videoWidth*scale);c.height=Math.round(video.videoHeight*scale);
    c.getContext('2d').drawImage(video,0,0,c.width,c.height);
    const pic=c.toDataURL('image/jpeg',.72).split(',')[1];return pic&&pic.length<440000?pic:null;
  }
  async function reply(s,text,mode,picture=null){
    if(!alive(s)||s.request)return null;
    const controller=new AbortController();s.request=controller;s.sending=!!picture;
    if(picture)s.lastFrame=tm();update(s);
    const timer=setTimeout(()=>controller.abort(),30000);
    try{
      const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text:text.slice(0,600),frame:picture,mode}),credentials:'omit',cache:'no-store',signal:controller.signal});
      if(r.status===429)s.cool=tm()+45000;
      if(!r.ok||!alive(s))return null;
      const p=await r.json();return typeof p.answer==='string'&&p.answer.trim()&&!!p.used_frame===!!picture?p:null;
    }catch{return null;}finally{clearTimeout(timer);if(s.request===controller)s.request=null;s.sending=false;if(alive(s))update(s);}
  }
  function speak(s,text){
    if(!alive(s)||!text)return;
    // Pin preference to recognized local female voices; never send response text to a remote speech service.
    const local=window.speechSynthesis?.getVoices().find(v=>v.localService&&/^ru\b/i.test(v.lang)&&/milena|katya|katerina|irina|svetlana|daria|tatyana|female|мила|милен|кат(я|ер)|ирин|светлан|дарь|тат(ь|я)|женск/iu.test(v.name));
    const id=++s.voiceRevision;s.speaking=true;update(s);
    let timer=setTimeout(endVoice,16000);
    function endVoice(){clearTimeout(timer);if(!alive(s)||s.voiceRevision!==id)return;s.speaking=false;s.ignoreUntil=tm()+420;update(s);}
    function fallback(){
      if(!alive(s)||s.voiceRevision!==id||!s.speaking||!s.audio)return endVoice();
      try{
        s.worker??=new Worker('/camera-voice.js?v=4');
        s.worker.onerror=()=>endVoice();
        s.worker.onmessage=async({data})=>{
          if(data.id!==id||!alive(s)||s.voiceRevision!==id||!s.speaking)return;
          if(data.error||!data.samples?.length){endVoice();return;}
          try{
            await s.audio.resume();if(!alive(s)||s.voiceRevision!==id||!s.speaking)return;
            const b=s.audio.createBuffer(1,data.samples.length,data.sampleRate), ch=b.getChannelData(0);for(let i=0;i<ch.length;i++)ch[i]=data.samples[i]/32768;
            const source=s.audio.createBufferSource(), gain=s.audio.createGain();gain.gain.value=.85;source.buffer=b;source.connect(gain).connect(s.audio.destination);
            s.source=source;source.onended=endVoice;source.start();clearTimeout(timer);timer=setTimeout(endVoice,1000+b.duration*1000);
          }catch{endVoice();}
        };s.worker.postMessage({id,text:text.slice(0,470)});
      }catch{endVoice();}
    }
    if(local&&window.SpeechSynthesisUtterance){
      try{const u=new SpeechSynthesisUtterance(text.slice(0,470));u.voice=local;u.lang='ru-RU';u.rate=.97;u.onend=endVoice;u.onerror=fallback;s.utter=u;window.speechSynthesis.speak(u);}catch{fallback();}
    }else fallback();
  }
  function show(s,t,audible=false){if(!alive(s))return;say(t);if(audible)speak(s,t);}
  function fingerprint(s){
    if(!s.stream||s.cameraMuted||video.readyState<2)return null;
    try{const c=document.createElement('canvas');c.width=12;c.height=8;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(video,0,0,12,8);return g.getImageData(0,0,12,8).data;}catch{return null;}
  }
  function changed(a,b){if(!b)return true;let delta=0;for(let i=0;i<a.length;i+=4)delta+=Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]);return delta/(a.length*.75)>25;}
  async function otherView(s,result){
    if(!alive(s)||!result?.other_view||s.devices<2||tm()<s.turnAfter)return false;
    s.turnAfter=tm()+90000;return camera(s,s.facing==='user'?'environment':'user','auto');
  }
  async function notice(s){
    if(!alive(s)||s.busy||s.speaking||s.pending||s.switching||tm()<s.cool||tm()-s.opened<1900||tm()-s.lastFrame<30000||tm()-s.interacted<7500)return;
    const signature=fingerprint(s);if(!signature||!changed(signature,s.shot))return;
    s.busy=true;
    try{
      const picture=await frame(s);if(!picture||!alive(s))return;
      const result=await reply(s,'Опиши сцену.', 'observe',picture);if(!result||!alive(s))return;
      s.shot=signature;if(!s.pending&&await otherView(s,result)){show(s,'Проверяю другой ракурс.');return;}
      if(!s.pending)show(s,result.answer);
    }finally{s.busy=false;drain(s);}
  }
  async function drain(s){
    if(!alive(s)||s.busy||s.speaking||s.switching||!s.pending)return;
    s.busy=true;const item=s.pending;s.pending=null;s.interacted=tm();
    try{
      if(item.direction){
        if(item.direction===s.facing&&s.stream){show(s,'Эта камера уже включена.',true);return;}
        const ok=await camera(s,item.direction,'voice');if(!alive(s))return;
        show(s,ok?(item.direction==='user'?'Включила фронтальную камеру.':'Включила заднюю камеру.'):'Не удалось переключить камеру.',true);return;
      }
      if(tm()<s.cool){show(s,'Сейчас нужно немного подождать.',true);return;}
      const text=item.text;let picture=null, result=null;
      if(mayAsk(text)){
        if(!s.stream)await camera(s,'environment','assist');
        picture=await frame(s);
        if(!picture){show(s,'Не могу получить изображение с камеры.',true);return;}
      }
      result=await reply(s,text,'assist',picture);
      if(!picture&&alive(s)&&(result?.look||(/(?:не могу (?:видеть|увидеть|рассмотреть|прочитать)|без (?:кадра|изображения))/iu.test(result?.answer||'')&&/(?:предмет|рядом|меня|перед|за спиной|что это|надпис)/iu.test(text)))){
        if(!s.stream)await camera(s,'environment','assist');
        picture=await frame(s);if(!picture){show(s,'Не могу получить изображение с камеры.',true);return;}
        result=await reply(s,text,'assist',picture);
      }
      if(picture&&await otherView(s,result)){
        const second=await frame(s);if(second&&alive(s))result=await reply(s,text,'assist',second)||result;
      }
      if(alive(s))show(s,result?.answer||'Сейчас не получилось ответить. Попробуй ещё раз.',true);
    }finally{s.busy=false;drain(s);}
  }
  function queue(s,item){s.pending=item;void drain(s);}
  function heard(s,raw,limited=false){
    if(!alive(s)||s.speaking||tm()<s.ignoreUntil)return;
    let text=raw.toLowerCase().replace(/ё/g,'е').replace(/[^а-яa-z0-9\s]/giu,' ').replace(/\s+/g,' ').trim();if(!text)return;
    const called=/^(?:эй )?(?:омия|омиа|omia|слушай)(?: |$)/u.test(text);text=text.replace(/^(?:эй )?(?:омия|омиа|omia|слушай)(?: |$)/u,'');
    if(!text)return;
    if(limited||called){
      if(/^(?:остановись|выключи (?:камеру|микрофон|наблюдение))$/u.test(text)){end('Сеанс завершён. Коснись экрана, чтобы начать снова.');return;}
      const swap=/^(?:смени|поменяй|переверни|переключи) камеру$/u.test(text);
      if(swap||/^(?:включи )?(?:заднюю|переднюю|фронтальную) камеру$/u.test(text)){
        if(tm()-s.commandAt<1600)return;s.commandAt=tm();queue(s,{direction:swap?(s.facing==='user'?'environment':'user'):/заднюю/u.test(text)?'environment':'user'});return;
      }
    }
    if((limited&&/^что (?:ты )?видишь$/u.test(text))||(!limited&&called)){
      if(s.lastText===text&&tm()-s.textAt<3600)return;s.lastText=text;s.textAt=tm();queue(s,{text});
    }
  }
  async function listen(s){
    if(!s.audio||!window.AudioWorkletNode||!window.OmiaRecognition){s.micError=true;update(s);return;}
    try{
      s.audioMic=await media.getUserMedia({video:false,audio:{channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:false}});
      if(!alive(s)){stop(s.audioMic);return;}
      const track=s.audioMic.getAudioTracks()[0];track.enabled=false;
      track.addEventListener('ended',()=>{s.mic=false;s.micError=true;if(alive(s))update(s);});
      track.addEventListener('mute',()=>{s.muted=true;if(alive(s))update(s);});track.addEventListener('unmute',()=>{s.muted=false;if(alive(s))update(s);});
      const [m]=await Promise.all([window.OmiaRecognition.model((n,total)=>{if(alive(s)&&caption.textContent==='Подключаюсь…')state.textContent=`Готовлю голосовой ввод · ${n}/${total}`;}),s.audio.audioWorklet.addModule('/camera-audio.js?v=3')]);if(!alive(s))return;
      s.rec=new m.KaldiRecognizer(16000);s.cmd=new m.KaldiRecognizer(16000,commandGrammar);s.cmd.setWords(true);
      s.rec.on('result',msg=>heard(s,msg.result?.text||''));
      s.cmd.on('result',msg=>{const r=msg.result;if(r?.text&&!r.text.includes('[unk]')&&r.result?.length&&r.result.every(w=>w.conf>=.65))heard(s,r.text,true);});
      const node=new AudioWorkletNode(s.audio,'camera-listening',{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[1]}), gain=s.audio.createGain();gain.gain.value=0;
      s.node=node;node.port.onmessage=e=>{if(alive(s)&&!s.speaking&&tm()>=s.ignoreUntil){s.rec.acceptWaveformFloat(e.data,16000);s.cmd.acceptWaveformFloat(e.data,16000);}};
      s.audio.createMediaStreamSource(s.audioMic).connect(node);node.connect(gain).connect(s.audio.destination);
      track.enabled=true;s.mic=true;update(s);if(!caption.textContent||caption.textContent==='Подключаюсь…')say('Скажи «Что ты видишь?»');
    }catch{if(alive(s)){stop(s.audioMic);s.micError=true;update(s);if(!s.stream)say('Нет доступа к микрофону. Коснись экрана, чтобы остановить.');}}
  }
  function end(text){
    const s=current;current=null;if(s){clearInterval(s.timer);s.request?.abort();unplug(s);stop(s.audioMic);s.worker?.terminate();try{s.node?.disconnect();s.rec?.remove();s.cmd?.remove();s.source?.stop();}catch{}if(s.utter)window.speechSynthesis?.cancel();s.audio?.close().catch(()=>{});s.lock?.release().catch(()=>{});}
    intro.textContent=text;update(null);
  }
  function session(){
    if(current){end('Сеанс завершён. Коснись экрана, чтобы начать снова.');return;}
    if(!media?.getUserMedia){intro.textContent='Браузер не предоставляет доступ к камере и микрофону.';return;}
    const s={audio:null,facing:'environment',opened:tm(),lastFrame:0,turnAfter:0,ignoreUntil:0,interacted:tm()-6800,cool:0,voiceRevision:0,textAt:0,commandAt:0};current=s;
    if(Audio)try{s.audio=new Audio();s.audio.resume().catch(()=>{});}catch{}
    say('Подключаюсь…');update(s);
    // Request camera and microphone only after the visitor starts this session.
    const setup=camera(s,'environment','start');void listen(s);void setup;
    s.timer=setInterval(()=>{if(alive(s)){if(s.pending)void drain(s);else void notice(s);}},1400);
    if(navigator.wakeLock?.request)navigator.wakeLock.request('screen').then(lock=>{if(alive(s))s.lock=lock;else void lock.release().catch(()=>{});}).catch(()=>{});
  }
  scene.addEventListener('click',session);scene.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();session();}});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&current)end('Сеанс на паузе. Коснись экрана, чтобы продолжить.');});
  window.addEventListener('pagehide',()=>{if(current)end('Сеанс завершён. Коснись экрана, чтобы начать снова.');});
  update(null);
})();
