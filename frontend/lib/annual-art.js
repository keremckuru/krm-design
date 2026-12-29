import {countryIdentifier} from './country-localization.js';

const paper='#f2f0ea',ink='#101010',soft='#b7b6ae';
const two=n=>String(n).padStart(2,'0');
const geo=name=>{const id=countryIdentifier(name);return id?.startsWith('gb-')?'gb':id||name;};
function world(c,features,items){
  const locations=new Set(items.map(item=>geo(item.label)));
  c.save();
  c.translate(0,870);
  for(const f of features){
    const polys=f.geometry.type==='Polygon'?[f.geometry.coordinates]:f.geometry.coordinates;
    c.beginPath();
    for(const poly of polys)for(const ring of poly){
      ring.forEach(([x,y],i)=>c[i?'lineTo':'moveTo'](540+x*2.86,85-y*3.68));
      c.closePath();
    }
    c.fillStyle=locations.has(geo(f.properties.name==='Turkey'?'Türkiye':f.properties.name))?ink:'#cdccc5';
    c.fill('evenodd');c.lineWidth=1.5;c.strokeStyle=paper;c.stroke();
  }
  c.restore();
}
export function draw(canvas,report,page,index,length,photo,logo,features,progress=1){
  if(canvas.width!==1080||canvas.height!==1920){canvas.width=1080;canvas.height=1920;}
  const c=canvas.getContext('2d',{alpha:false});
  const family=getComputedStyle(document.body).getPropertyValue('--font-sans').trim()||'Arial';
  const {id,items,image}=page,{year}=report;
  const dark=['cover','brands','timeline','close','pick'].includes(id);
  const bg=dark?ink:paper,fg=dark?paper:ink;
  const box=(x,y,w,h,color=fg)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
  function type(str,x,y,size,style=600,width=960,color=fg,right=false){
    c.fillStyle=color;
    c.font=style==='serif'?'italic '+size+'px Georgia,serif':style==='mono'?'500 '+size+'px monospace':style+' '+size+'px '+family+',Arial,sans-serif';
    c.textAlign=right?'right':'left';
    if('letterSpacing' in c)c.letterSpacing=(style==='mono'?1:size>70?-size*(style==='serif'?.046:.063):-.3)+'px';
    c.fillText(String(str),x,y,width);
  }
  const micro=(str,x,y,width=920,right=false,color=fg)=>type(str,x,y,29,'mono',width,color,right);
  function art(x,y,w,h,zoom=1){
    c.save();c.beginPath();c.rect(x,y,w,h);c.clip();
    if(photo){
      const scale=Math.max(w/photo.width,h/photo.height)*zoom;
      const a=photo.width*scale,b=photo.height*scale;
      c.drawImage(photo,x+(w-a)/2,y+(h-b)/2,a,b);
    }else{
      const shades=image?.colors?.length?image.colors:[soft,'#383836'];
      for(let i=0;i<24;i++)box(x+i*w/24,y,w/24+1,h,shades[i%shades.length]);
    }
    c.restore();
  }
  function fade(y,h,reverse=false){
    const g=c.createLinearGradient(0,y,0,y+h);
    g.addColorStop(reverse?1:0,'#10101000');g.addColorStop(reverse?0:1,'#101010f5');
    box(0,y,1080,h,g);
  }
  function row(y,left,right){
    box(60,y-60,960,1,dark?'#555550':'#b4b3ad');
    type(left,60,y,45,500,790);type(right,1020,y,44,'mono',145,fg,true);
  }
  box(0,0,1080,1920,bg);
  if(id==='cover'){
    art(0,0,1080,1920);fade(0,600,true);fade(960,960);
    type('A year in',60,1260,126,'serif');
    type('DESIGN',45,1482,245,900);
    type(year,51,1715,286,900,765);
    c.save();c.translate(944,1624);c.rotate(-.18);for(let ray=0;ray<12;ray++){box(-5,15,10,69);c.rotate(Math.PI/6);}c.restore();
  }
  if(id==='numbers'){
    type('BY THE',54,370,145,900);type('numbers',56,517,170,'serif');
    art(60,590,960,385,1.28);
    items.forEach(([n,name],i)=>{
      const x=60+(i%2)*500,y=1060+Math.floor(i/2)*338;
      box(x,y,450,2);type(n,x-6,y+192,226,800,445);micro(name.toUpperCase(),x,y+260);
    });
  }
  if(id==='map'){
    type('Around',55,380,172,'serif');type('THE WORLD',50,540,165,900);
    world(c,features,items);
    type(two(items.length)+(items.length===1?' country':' countries'),60,1340,88,'serif');
    items.slice(0,4).forEach((a,i)=>row(1440+i*91,a.label,two(a.n)));
  }
  if(id==='colors'){
    type('Colour',52,370,165,'serif');type('STUDY',45,555,235,900);
    c.save();c.beginPath();c.rect(0,620,1080,650);c.clip();
    const wave=300*(1-progress);
    for(let k=0;k<54;k++){
      c.beginPath();c.moveTo(-50,425+k*27);c.bezierCurveTo(370,490+k*29+wave,575,1290-k*3-wave,1140,480+k*22);
      c.strokeStyle=items[Math.floor(k/3)%items.length].label;c.lineWidth=34;c.stroke();
    }
    c.restore();
    items.forEach(({label,n},i)=>{
      const x=62+(i%2)*500,y=1340+Math.floor(i/2)*126;
      box(x,y,84,84,label);c.strokeStyle='#10101035';c.strokeRect(x,y,84,84);
      micro(label,x+112,y+52);micro('×'+n,x+446,y+52,107,true);
    });
  }
  if(id==='brands'){
    art(0,0,1080,950,1.3);fade(0,400,true);fade(400,560);
    type('BRAND',50,926,212,900);type('index',55,1070,174,'serif');
    micro('PROJECT APPEARANCES',60,1160);
    items.forEach(({label,n},i)=>row(1270+i*106,label,two(n)));
  }
  if(id==='popular'){
    type('Most',55,336,145,'serif');type('VIEWED',48,505,205,900);
    art(60,574,960,520);
    micro(page.range,60,1155);
    items.forEach((p,i)=>row(1270+i*106,p.title,two(i+1)));
  }
  if(id==='timeline'){
    type('THE',52,357,140,900);type('timeline',50,510,177,'serif');
    micro('PROJECTS WITH A RECORDED MONTH',60,610);
    const max=Math.max(...items.map(a=>a.n));
    items.forEach(({label,n},i)=>{
      const y=710+i*84;
      micro('JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split(' ')[+label-1],60,y);
      box(186,y-25,705*n/max*Math.min(1,Math.max(0,progress*1.5-i*.04)),23);micro(two(n),1020,y,105,true);
    });
  }
  if(id==='pick'){
    art(0,0,1080,1920);fade(0,600,true);fade(1090,830);
    type(two(page.rank),48,420,276,'serif',420);
    micro('EDITOR’S SELECTION',60,1470);
    type(image.team||image.title,53,1605,128,800);
    type(image.title,60,1690,56,'serif');
  }
  if(id==='close'){
    art(0,0,1080,1920,1.35);box(0,0,1080,1920,'#101010ab');
    type('See you in',55,870,168,'serif');type(+year+1,36,1200,390,900,995);
    micro('KRMDESIGN.VERCEL.APP',60,1695);
  }
  if(logo){
    // Align the square mark with the centre of the annual header on every plate.
    const scale=108/Math.max(logo.naturalWidth,logo.naturalHeight);
    const w=logo.naturalWidth*scale,h=logo.naturalHeight*scale;
    c.imageSmoothingQuality='high';
    c.drawImage(logo,60,Math.round(148-h/2),w,h);
  }
  else type('KRM',60,162,52,900);
  micro('ANNUAL   /   '+year,1020,160,580,true);
  box(60,1770,960,2);micro(two(index+1)+'   /   '+two(length),60,1824);
  micro(page.title.toUpperCase(),1020,1824,695,true);
}
