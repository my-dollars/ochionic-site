/* Off-main-thread local synthesis, fallback for phones without a known local Russian voice. */
let engine;
self.onmessage=async({data:{id,text}})=>{
  try{
    const url='https://cdn.jsdelivr.net/npm/@spelling-creator/spellophone@0.2.1/dist/browser.js';
    const speech=await (engine??=import(url).then(({createEspeak})=>createEspeak({cdn:'jsdelivr',languages:['ru']})));
    const {samples,sampleRate}=speech.synthesize(text,{voice:'ru+f3',rate:158,pitch:49,range:39});
    self.postMessage({id,samples,sampleRate},[samples.buffer]);
  }catch{engine=null;self.postMessage({id,error:true});}
};
