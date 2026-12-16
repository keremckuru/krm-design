// A single synchronous writer for the document theme, cookie and React state.
export const themeKeys=['--paper','--ink','--line','--acid','--acid-contrast','--muted','--surface','--logo-filter'];
const normal=value=>value==='dark'?'dark':'light';
const valid=value=>['light','dark','pantone'].includes(value);
export function createThemeController({initialTheme,root,storage,writeCookie,publish,colorStyles}){
 let current=valid(initialTheme)?initialTheme:'light',returnTheme=normal(current);
 if(current==='pantone'){try{returnTheme=normal(storage()?.getItem('krm-color-return-theme'));}catch{}}
 function apply(value){
  if(!valid(value))return current;
  if(value==='pantone'&&current!=='pantone'){
   returnTheme=normal(current);
   try{storage()?.setItem('krm-color-return-theme',returnTheme);}catch{}
  }
  if(value!=='pantone')returnTheme=normal(value);
  current=value;
  const styles=value==='pantone'?colorStyles():{};
  for(const key of themeKeys){if(styles[key])root.style.setProperty(key,styles[key]);else root.style.removeProperty(key);}
  root.dataset.theme=value;
  try{writeCookie(value);}catch{}
  publish(value);
  return current;
 }
 function setColor(enabled){return enabled?(current==='pantone'?current:apply('pantone')):(current==='pantone'?apply(returnTheme):current);}
 return {getTheme:()=>current,apply,setColor,toggleColor:()=>setColor(current!=='pantone'),toggleStandard:()=>apply(current==='light'?'dark':'light')};
}
