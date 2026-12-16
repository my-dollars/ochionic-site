(() => {
  'use strict';
  const base='/omia/';
  let pending=null;
  function model(progress){if(pending)return pending;pending=(async()=>{
    const script=new Promise((resolve,reject)=>{if(window.Vosk){resolve();return;}const el=document.createElement('script');el.src=base+'vosk.js';el.onload=resolve;el.onerror=reject;document.head.append(el);});
    let loaded=0;const bytes=await Promise.all(Array.from({length:15},(_,i)=>i).map(async n=>{const r=await fetch(base+'model-'+n,{cache:'force-cache'});if(!r.ok)throw Error('model asset');const b=await r.arrayBuffer();progress(++loaded,15);return b;}));await script;
    const url=URL.createObjectURL(new Blob(bytes,{type:'application/gzip'}));
    try{return await new Promise((resolve,reject)=>{const m=new Vosk.Model(url,-1);const timer=setTimeout(()=>fail(new Error('speech timeout')),60000);function fail(e){clearTimeout(timer);m.terminate();reject(e);}m.addEventListener('error',e=>fail(new Error(e.detail?.error||'speech load')),{once:true});m.on('load',e=>{clearTimeout(timer);if(e.result)resolve(m);else fail(new Error('speech unavailable'));});});}finally{URL.revokeObjectURL(url);}
  })().catch(e=>{pending=null;throw e;});return pending;}
  function recognize(m,samples,sampleRate){return new Promise((resolve,reject)=>{
    const rec=new m.KaldiRecognizer(sampleRate);let done=false;const finish=(error,text)=>{if(done)return;done=true;clearTimeout(timer);rec.remove();error?reject(error):resolve(text||'');};const timer=setTimeout(()=>finish(new Error('recognition timeout')),10000);
    rec.on('error',e=>finish(new Error(e.error||'recognition failure')));
    // Each chunk is shorter than the end-of-utterance silence threshold. Finalize explicitly.
    rec.on('result',msg=>{if(msg.result?.text?.trim()||msg.final)finish(null,msg.result?.text?.trim());});
    for(let i=0;i<samples.length;i+=Math.floor(sampleRate/4))rec.acceptWaveformFloat(samples.subarray(i,i+Math.floor(sampleRate/4)),sampleRate);
    rec.retrieveFinalResult();
  });}
  window.OmiaRecognition={model,recognize};
})();
