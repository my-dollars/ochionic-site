(() => {
  'use strict';
  const mic=document.querySelector('#mic'),enable=document.querySelector('#enable'),state=document.querySelector('#voice-status'),form=document.querySelector('#type-command'),input=document.querySelector('#command');
  if(!mic||!form||!window.OmiaDialogue)return;
  let busy=false;
  async function handle(text,voice=false){if(busy||!text.trim())return;busy=true;mic.disabled=true;const button=form.querySelector('button');button.disabled=true;try{await window.OmiaDialogue.ask(text,{voice});}finally{busy=false;mic.disabled=!enabled;button.disabled=false;}}
  form.hidden=false;form.addEventListener('submit',e=>{e.preventDefault();if(!busy&&input.value.trim()){const text=input.value;input.value='';void handle(text);}});
  let enabled=false, stream=null, track=null, context=null, node=null, model=null, run=null, preparing=false, generation=0, idle=0;
  const disable=document.querySelector('#disable');
  const AudioContextClass=window.AudioContext||window.webkitAudioContext;
  const video=document.querySelector('#omia-camera'), cameraCanvas=document.createElement('canvas');cameraCanvas.width=48;cameraCanvas.height=36;
  const detector=cameraCanvas.getContext('2d',{willReadFrequently:true});let timer=0,previous=null;
  function cameraSample(){if(!detector||video.readyState<2||document.hidden)return;
    detector.drawImage(video,0,0,48,36);const data=detector.getImageData(0,0,48,36).data,gray=new Float32Array(48*36);
    let total=0,x=0;for(let i=0;i<gray.length;i++){gray[i]=data[i*4]*.299+data[i*4+1]*.587+data[i*4+2]*.114;if(previous){const delta=Math.abs(gray[i]-previous[i]);if(delta>38){total++;x+=i%48;}}}
    if(total>30&&total<gray.length*.42)dispatchEvent(new CustomEvent('omia:motion',{detail:{x:1-x/(total*48)}}));previous=gray;
  }
  function mute(){if(track)track.enabled=false;}
  function pauseIdle(){clearTimeout(idle);idle=0;}
  function idleOff(){pauseIdle();idle=setTimeout(()=>disconnect('Камера и микрофон отключены после паузы.'),5*60*1000);}
  function disconnect(message='Камера и микрофон выключены.'){
    generation++;pauseIdle();clearTimeout(run?.limit);run=null;mute();clearInterval(timer);previous=null;video.hidden=true;video.srcObject=null;stream?.getTracks().forEach(t=>t.stop());stream=null;track=null;node?.disconnect();node=null;context?.close().catch(()=>{});context=null;preparing=false;enabled=false;mic.disabled=true;mic.setAttribute('aria-pressed','false');disable.hidden=true;enable.disabled=false;enable.hidden=false;state.textContent=message;
  }
  if(!navigator.mediaDevices?.getUserMedia||!AudioContextClass||!window.AudioWorkletNode||!window.WebAssembly||!window.Worker){state.textContent='Голосовые команды здесь недоступны. Введи фразу или открой раздел по ссылке.';return;}
  enable.hidden=false;
  enable.addEventListener('click',async()=>{
    if(preparing||enabled)return;window.OmiaDialogue.pause();preparing=true;enable.disabled=true;const turn=++generation;
    try{
      const current=new AudioContextClass();context=current;const resumed=current.resume().catch(()=>{});
      state.textContent='Разреши камеру и микрофон для этой страницы.';
      const got=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true},video:{facingMode:{ideal:"user"},width:{ideal:320},height:{ideal:240},frameRate:{ideal:12,max:20}}});
      if(turn!==generation){got.getTracks().forEach(t=>t.stop());return;}
      stream=got;track=got.getAudioTracks()[0];if(!track||!got.getVideoTracks().length)throw Error('missing media track');mute();video.srcObject=new MediaStream(got.getVideoTracks());video.hidden=false;void video.play().catch(()=>{});timer=setInterval(cameraSample,140);got.getVideoTracks()[0].addEventListener('ended',()=>{if(turn===generation)disconnect();},{once:true});track.addEventListener('ended',()=>{if(turn===generation)disconnect('Микрофон отключился. Можно включить его снова или ввести команду.');},{once:true});disable.hidden=false;
      state.textContent='Готовлю распознавание на устройстве. При первом запуске загрузится около 50 МБ.';
      await Promise.all([resumed,current.audioWorklet.addModule('/omia/mic-worklet.js'),window.OmiaRecognition.model((n,total)=>{if(turn===generation)state.textContent='Загружаю распознавание на устройстве: '+n+' из '+total+'.';}).then(m=>{model=m;})]);
      if(turn!==generation)return;
      node=new AudioWorkletNode(current,'omia-mic',{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[1]});node.port.onmessage=e=>{const r=run;if(!r)return;if(e.data==='end'){void finish(r);return;}if(e.data instanceof Float32Array)r.chunks.push(e.data);};
      current.createMediaStreamSource(stream).connect(node);const silent=current.createGain();silent.gain.value=0;node.connect(silent).connect(current.destination);
      enabled=true;preparing=false;enable.hidden=true;enable.disabled=false;mic.disabled=false;idleOff();state.textContent='Камера включена. Удерживай кнопку, чтобы Omia услышала команду. Между командами звук не считывается.';
    }catch(e){if(turn!==generation)return;disconnect(['NotAllowedError','PermissionDeniedError'].includes(e.name)?'Доступ к камере или микрофону не разрешён. Можно ввести команду ниже.':'Не удалось включить локальное распознавание. Можно ввести команду ниже.');}
  });
  disable.addEventListener('click',()=>disconnect());
  function start(mode,id){if(!enabled||preparing||!track||track.readyState!=='live'||run||busy||document.hidden)return;window.OmiaDialogue.pause();pauseIdle();const r={mode,id,chunks:[],released:false,cancelled:false,limit:0};run=r;try{context.resume().catch(()=>{});node.port.postMessage('start');track.enabled=true;mic.setAttribute('aria-pressed','true');state.textContent='Слушаю. Отпусти микрофон, когда закончишь.';r.limit=setTimeout(()=>release(r),12000);}catch{disconnect('Не удалось начать запись.');}}
  function release(r,cancelled=false){if(!r||r.released)return;r.released=true;r.cancelled=cancelled;clearTimeout(r.limit);mute();mic.setAttribute('aria-pressed','false');state.textContent=cancelled?'Запись отменена.':'Распознаю команду на устройстве…';node.port.postMessage('stop');}
  async function finish(r){if(run!==r)return;const turn=generation;try{if(r.cancelled)return;const count=r.chunks.reduce((sum,c)=>sum+c.length,0);if(count<context.sampleRate*.22){state.textContent='Команда слишком короткая. Удерживай микрофон, пока говоришь.';return;}const samples=new Float32Array(count);let p=0;for(const c of r.chunks){samples.set(c,p);p+=c.length;}
    let power=0;for(let i=0;i<count;i+=16)power+=samples[i]*samples[i];if(Math.sqrt(power/Math.ceil(count/16))<.0017){state.textContent='Не услышал речь. Попробуй ещё раз или введи команду.';return;}
    const target=16000;const length=Math.floor(count*target/context.sampleRate);const offline=new OfflineAudioContext(1,length,target);const source=offline.createBufferSource();const buf=offline.createBuffer(1,count,context.sampleRate);buf.copyToChannel(samples,0);source.buffer=buf;source.connect(offline.destination);source.start();const rendered=await offline.startRendering();if(generation!==turn)return;const text=await OmiaRecognition.recognize(model,rendered.getChannelData(0),target);if(generation!==turn)return;
    if(text)await handle(text,true);else state.textContent='Не удалось услышать команду. Повтори или введи её текстом.';
  }catch{if(generation===turn)state.textContent='Не удалось распознать речь. Повтори или введи команду.';}finally{if(run===r){r.chunks.length=0;run=null;if(enabled)idleOff();}}}
  mic.addEventListener('pointerdown',e=>{if(e.button!==0||!e.isPrimary)return;e.preventDefault();if(run||busy)return;mic.focus({preventScroll:true});try{mic.setPointerCapture(e.pointerId);}catch{}start('pointer',e.pointerId);});
  mic.addEventListener('pointerup',e=>{if(run?.mode==='pointer'&&run.id===e.pointerId)release(run);});
  function cancel(e){if(run?.mode==='pointer'&&run.id===e.pointerId)release(run,true);}
  mic.addEventListener('pointercancel',cancel);mic.addEventListener('lostpointercapture',cancel);
  mic.addEventListener('keydown',e=>{if(![' ','Enter','Escape'].includes(e.key))return;e.preventDefault();if(e.repeat)return;if(e.key==='Escape'){release(run,true);return;}if(e.key==='Enter'&&run){release(run);return;}start(e.key===' '?'key':'toggle');});
  mic.addEventListener('keyup',e=>{if(e.key===' '){e.preventDefault();if(run?.mode==='key')release(run);}});
  mic.addEventListener('click',e=>{if(e.detail!==0)return;if(run)release(run);else start('toggle');});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&(stream||preparing))disconnect('Камера и микрофон отключены: страница не на экране.');});
  window.addEventListener('pagehide',()=>{if(stream||preparing)disconnect();});
})();
