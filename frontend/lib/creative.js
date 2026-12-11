// Shared production geometry and artwork palette logic. No lab fixture dependency.
export const wrap = (i, n) => n ? ((i % n) + n) % n : 0;
export const validHex = s => /^#[\da-f]{6}$/i.test(s);
export function containRect(box,width,height) {
  const scale=Math.min(box.width/width,box.height/height);
  const w=width*scale,h=height*scale;
  return {left:box.left+(box.width-w)/2,top:box.top+(box.height-h)/2,width:w,height:h};
}
export function readableInk(hex) {
  const c = hex.slice(1).match(/../g).map(v => parseInt(v, 16) / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
  const l = c[0] * .2126 + c[1] * .7152 + c[2] * .0722;
  return (l + .05) / .05 > 1.05 / (l + .05) ? '#000000' : '#ffffff';
}

export function paletteCandidates(data) {
  // Reject colours dominating the image border before ranking interior chroma.
  // This is a candidate aid, not semantic garment segmentation.
  const side=Math.round(Math.sqrt(data.length/4)),edgeBins=new Map();let edges=0;
  const quantize=rgb=>rgb.map(v=>Math.min(255,Math.round(v/32)*32));
  for(let y=0;y<side;y++)for(let x=0;x<side;x++)if(x<2||y<2||x>=side-2||y>=side-2){const i=(y*side+x)*4,key=quantize(Array.from(data.slice(i,i+3))).join(',');edgeBins.set(key,(edgeBins.get(key)||0)+1);edges++;}
  const background=[...edgeBins].filter(([,count])=>count/edges>.18).map(([key])=>key.split(',').map(Number));
  const bins = new Map();
  for (let i = 0; i < data.length; i += 4) {
    const rgb = Array.from(data.slice(i, i + 3)), hi = Math.max(...rgb), lo = Math.min(...rgb);
    if (data[i + 3] < 200 || hi < 35 || lo > 225 || hi - lo < 35) continue;
    const key = quantize(rgb);
    if(background.some(bg=>Math.hypot(...key.map((v,j)=>v-bg[j]))<50))continue;
    const hex = '#' + key.map(v => v.toString(16).padStart(2, '0')).join('');
    const pixel=i/4,x=pixel%side,y=Math.floor(pixel/side);
    const interior=.15+.85*Math.sin(Math.PI*x/side)**2*Math.sin(Math.PI*y/side)**2;
    bins.set(hex, (bins.get(hex) || 0) + interior*Math.sqrt((hi-lo)/255));
  }
  const chosen=[];
  const rgb=hex=>hex.slice(1).match(/../g).map(v=>parseInt(v,16));
  for(const [hex] of [...bins].sort((a,b)=>b[1]-a[1])){
    const c=rgb(hex);
    if(chosen.every(other=>Math.hypot(...rgb(other).map((v,j)=>v-c[j]))>70))chosen.push(hex);
    if(chosen.length===5)break;
  }
  return chosen;
}
