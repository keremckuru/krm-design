export const shortestLongitudeDelta=(from,to)=>((to-from+180)%360+360)%360-180;
export function createGlobeFocus(from,to,start){
 const delta=shortestLongitudeDelta(from.angle,to.angle);
 const lat=Math.max(-65,Math.min(65,to.latitude));
 return {from:{...from},to:{angle:from.angle+delta,latitude:lat},start,duration:Math.max(450,Math.min(1350,450+Math.hypot(delta,lat-from.latitude)*5))};
}
export function sampleGlobeFocus(focus,now){
 const t=Math.max(0,Math.min(1,(now-focus.start)/focus.duration));
 const eased=t*t*(3-2*t);
 return {angle:focus.from.angle+(focus.to.angle-focus.from.angle)*eased,latitude:focus.from.latitude+(focus.to.latitude-focus.from.latitude)*eased,done:t>=1};
}
