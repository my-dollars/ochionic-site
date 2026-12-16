/* Estimate extended fingers from 3D joints. A thumb is measured relative to the palm. */
const base='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21';
const asset='https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
const sub=(a,b)=>[a.x-b.x,a.y-b.y,a.z-b.z], mag=v=>Math.hypot(...v), dot=(a,b)=>a.reduce((n,x,i)=>n+x*b[i],0), dist=(a,b)=>mag(sub(a,b));
function cos(a,b,c){const x=sub(a,b), y=sub(c,b);return dot(x,y)/(mag(x)*mag(y)||1);}
export function countExtended(p){
  if(p?.length!==21)return null;
  const palm=dist(p[5],p[17]);if(!(palm>0))return null;
  let n=0;
  for(const a of [5,9,13,17]){
    const straight=cos(p[a],p[a+1],p[a+2])<-.69&&cos(p[a+1],p[a+2],p[a+3])<-.64;
    if(straight&&dist(p[0],p[a+3])>dist(p[0],p[a+1])+.11*palm)n++;
  }
  if(cos(p[2],p[3],p[4])<-.65&&dist(p[4],p[5])>.57*palm&&dist(p[4],p[9])>dist(p[3],p[9])+.10*palm)n++;
  return n;
}
let loading;
export function load(){
  if(!loading)loading=import(`${base}/vision_bundle.mjs`).then(async({FilesetResolver,HandLandmarker})=>{
    const assets=await FilesetResolver.forVisionTasks(`${base}/wasm`);
    const hand=await HandLandmarker.createFromOptions(assets,{baseOptions:{modelAssetPath:asset,delegate:'CPU'},runningMode:'VIDEO',numHands:2,minHandDetectionConfidence:.62,minHandPresenceConfidence:.62,minTrackingConfidence:.58});
    const canvas=document.createElement('canvas'), ctx=canvas.getContext('2d');
    let lastTimestamp=0;
    return video=>{
      if(!video.videoWidth||!video.videoHeight)return null;
      const scale=Math.min(1,560/Math.max(video.videoWidth,video.videoHeight));
      canvas.width=Math.round(video.videoWidth*scale);canvas.height=Math.round(video.videoHeight*scale);
      ctx.drawImage(video,0,0,canvas.width,canvas.height);
      lastTimestamp=Math.max(performance.now(),lastTimestamp+1);
      const r=hand.detectForVideo(canvas,lastTimestamp);
      if(!r.worldLandmarks.length)return null;
      let total=0;
      for(let i=0;i<r.worldLandmarks.length;i++){
        const p=r.landmarks[i];if(!p||p.some(x=>x.x<.025||x.x>.975||x.y<.025||x.y>.975))return null;
        const n=countExtended(r.worldLandmarks[i]);if(n===null)return null;total+=n;
      }
      return total;
    };
  }).catch(e=>{loading=null;throw e;});
  return loading;
}
