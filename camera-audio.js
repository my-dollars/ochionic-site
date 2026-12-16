/* Downsample to 16 kHz and deliver bounded PCM chunks to local recognition. */
class CameraListening extends AudioWorkletProcessor {
  constructor(){super();this.step=16000/sampleRate;this.phase=0;this.sum=0;this.count=0;this.block=new Float32Array(1600);this.i=0;}
  process(inputs){
    const audio=inputs[0]?.[0];if(!audio)return true;
    for(const x of audio){
      this.sum+=x;this.count++;this.phase+=this.step;
      if(this.phase>=1){
        this.block[this.i++]=this.sum/this.count;this.phase-=1;this.sum=0;this.count=0;
        if(this.i===this.block.length){this.port.postMessage(this.block,[this.block.buffer]);this.block=new Float32Array(1600);this.i=0;}
      }
    }
    return true;
  }
}
registerProcessor('camera-listening',CameraListening);
