import { writeFileSync } from 'node:fs';
import { shapeFeatures } from '../src/shape-features.mjs';

let seed=12791;
const rand=() => { seed=(seed*1664525+1013904223)>>>0; return seed/4294967296; };
const labels=['circle','rectangle','triangle','flag'];
function example(label) {
  const size=64, points=[];
  const aspect=label===0 ? .8+rand()*.4 : label===1 ? 1.7+rand()*3.4 : label===2 ? .75+rand()*.75 : .55+rand()*.85;
  const h=20+rand()*20, w=Math.min(55,h*aspect), outline=rand()<.53;
  const thick=.07+rand()*.11, angle=(rand()-.5)*.28;
  const cs=Math.cos(angle), sn=Math.sin(angle), noise=rand()*.035;
  for (let y=0; y<size; y++) for (let x=0; x<size; x++) {
    const px=x-(size-1)/2, py=y-(size-1)/2;
    const u=(px*cs+py*sn)/w+.5, v=(-px*sn+py*cs)/h+.5;
    let ink=false;
    if (label===0) {
      const d=Math.hypot((u-.5)*2,(v-.5)*2);
      ink=outline ? d<=1 && d>=1-thick*2 : d<=1;
    } else if (label===1) {
      const inside=u>=0 && u<=1 && v>=0 && v<=1;
      ink=inside && (!outline || u<thick/Math.max(1,aspect) || u>1-thick/Math.max(1,aspect) || v<thick || v>1-thick);
    } else if (label===2) {
      const edge=(v/2);
      const inside=v>=0 && v<=1 && u>=.5-edge && u<=.5+edge;
      ink=inside && (!outline || v>1-thick || u<.5-edge+thick || u>.5+edge-thick);
    } else {
      const pole=u>=0 && u<.13 && v>=0 && v<=1;
      const banner=u>=.08 && u<=1 && v>=.02+(u-.08)*.16 && v<=.55-(u-.08)*.38;
      ink=pole || banner && (!outline || v<.02+(u-.08)*.16+thick || v>.55-(u-.08)*.38-thick || u>.92);
    }
    if (ink && rand()>noise) points.push(y*size+x);
  }
  let x1=size,y1=size,x2=0,y2=0;
  for (const p of points) { const x=p%size,y=Math.floor(p/size); x1=Math.min(x1,x); x2=Math.max(x2,x); y1=Math.min(y1,y); y2=Math.max(y2,y); }
  return { x:shapeFeatures(points,size,x1,y1,x2,y2), y:label };
}
const train=Array.from({length:6400},(_,i)=>example(i%4));
const test=Array.from({length:1000},(_,i)=>example(i%4));
const hidden=24, inputs=14, outputs=4;
const weights=(a,b)=>Array.from({length:a},()=>Array.from({length:b},()=> (rand()-.5)*.6));
const w1=weights(hidden,inputs), b1=new Array(hidden).fill(0);
const w2=weights(outputs,hidden), b2=new Array(outputs).fill(0);
function forward(x) {
  const h=w1.map((row,i)=>Math.tanh(row.reduce((s,w,j)=>s+w*x[j],b1[i])));
  const logits=w2.map((row,i)=>row.reduce((s,w,j)=>s+w*h[j],b2[i]));
  const max=Math.max(...logits), ex=logits.map(v=>Math.exp(v-max)), sum=ex.reduce((a,b)=>a+b,0);
  return {h, p:ex.map(v=>v/sum)};
}
for (let epoch=0; epoch<45; epoch++) {
  for (let i=train.length-1; i>0; i--) { const j=Math.floor(rand()*(i+1)); [train[i],train[j]]=[train[j],train[i]]; }
  const rate=.035/(1+epoch*.045);
  for (const sample of train) {
    const {h,p}=forward(sample.x); p[sample.y]-=1;
    const dh=h.map((v,j)=>w2.reduce((s,row,k)=>s+p[k]*row[j],0)*(1-v*v));
    for (let k=0;k<outputs;k++) { for (let j=0;j<hidden;j++) w2[k][j]-=rate*p[k]*h[j]; b2[k]-=rate*p[k]; }
    for (let j=0;j<hidden;j++) { for (let k=0;k<inputs;k++) w1[j][k]-=rate*dh[j]*sample.x[k]; b1[j]-=rate*dh[j]; }
  }
}
let correct=0;
for (const sample of test) { const p=forward(sample.x).p; if (p.indexOf(Math.max(...p))===sample.y) correct++; }
const round=v=>Number(v.toFixed(6));
const model={ labels, w1:w1.map(r=>r.map(round)), b1:b1.map(round), w2:w2.map(r=>r.map(round)), b2:b2.map(round) };
writeFileSync(new URL('../src/shape-model.json',import.meta.url),JSON.stringify(model));
console.log(`Synthetic holdout accuracy: ${correct/test.length*100}% (${correct}/${test.length})`);
