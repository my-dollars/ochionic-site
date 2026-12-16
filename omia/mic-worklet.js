class OmiaMic extends AudioWorkletProcessor {
  constructor(){super();this.active=false;this.buffer=new Float32Array(4096);this.n=0;this.port.onmessage=e=>{if(e.data==='start'){this.active=true;this.n=0;}else if(e.data==='stop'){this.flush();this.active=false;this.port.postMessage('end');}};}
  flush(){if(!this.n)return;const b=this.buffer.slice(0,this.n);this.n=0;this.port.postMessage(b,[b.buffer]);}
  process(inputs){const channel=inputs[0]?.[0];if(this.active&&channel){this.buffer.set(channel,this.n);this.n+=channel.length;if(this.n>=this.buffer.length)this.flush();}return true;}
}
registerProcessor('omia-mic',OmiaMic);
