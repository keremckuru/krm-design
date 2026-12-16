import {swipeAxis,swipeDirection} from './gallery-navigation.js';
export function beginCompactSwipe(point,now){
 if(!point)return null;
 return {id:point.identifier,x:point.clientX,y:point.clientY,time:now,axis:null};
}
export function trackCompactSwipe(gesture,point){
 if(!gesture||!point||point.identifier!==gesture.id)return null;
 return {...gesture,axis:gesture.axis||swipeAxis(point.clientX-gesture.x,point.clientY-gesture.y)};
}
export function finishCompactSwipe(gesture,point,now,width){
 const current=trackCompactSwipe(gesture,point);
 if(!current)return {direction:0,suppress:false};
 return {direction:current.axis==='x'?swipeDirection(point.clientX-current.x,now-current.time,width):0,suppress:!!current.axis};
}
// Only adjust the contact sheet's inline scroll position, never the dialog/page.
export function thumbScrollDelta(container,thumb){
 if(!container||!thumb)return 0;
 if(thumb.left<container.left)return thumb.left-container.left;
 if(thumb.right>container.right)return thumb.right-container.right;
 return 0;
}
