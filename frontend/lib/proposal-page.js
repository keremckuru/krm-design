// Use the very same A4 drawing for preview and export, including Unicode names.
export function drawProposal(canvas,d,logo,scale=2){
  canvas.width=595*scale;canvas.height=842*scale;
  const c=canvas.getContext('2d',{alpha:false}),runs=[];
  c.scale(scale,scale);
  const tr=d.lang==='tr',l=(en,turkish)=>tr?turkish:en;
  const ink='#172f28',lime='#e0f676',paper='#f8f6ef',gray='#4e615a',line='#c5cdc4',wine='#79344a';
  const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
  function font(size,bold){c.font=(bold?'bold ':'')+size+'px Arial, "Liberation Sans", sans-serif';}
  function text(str,x,y,size,bold=false,color=ink,width=515,right=false){
    font(size,bold);
    const w=Math.min(c.measureText(str).width,width);
    const left=right?x-w:x;
    c.fillStyle=color;c.fillText(str,left,y,width);
    runs.push({str,x:left,y,size,w});
  }
  function lines(str,width,size,bold=false){
    font(size,bold);
    const out=[];
    for(const paragraph of str.split('\n')){
      let current='';
      for(const word of paragraph.trim().split(/\s+/)){
        if(current&&c.measureText(current+' '+word).width>width){out.push(current);current='';}
        if(current)current+=' ';
        for(const ch of word){
          if(c.measureText(current+ch).width>width){out.push(current);current='';}
          current+=ch;
        }
      }
      out.push(current);
    }
    return out;
  }
  function block(str,x,y,width,size,minimum,limit,gap,bold=false,color=ink){
    let arr=lines(str,width,size,bold);
    while(arr.length>limit&&size>minimum)arr=lines(str,width,--size,bold);
    if(arr.length>limit)throw new RangeError('overflow');
    arr.forEach((v,i)=>text(v,x,y+i*gap,size,bold,color,width));
  }
  rect(0,0,595,842,paper);
  rect(0,0,595,181,ink);
  c.save();c.beginPath();c.rect(330,0,265,181);c.clip();
  for(let i=0;i<40;i++){
    c.beginPath();c.moveTo(350+i*7,-5);c.bezierCurveTo(490+i*6,72,326+i*8,108,469+i*6,190);
    c.lineWidth=i%8===0?1.5:.55;c.strokeStyle='#37564a';c.stroke();
  }
  c.restore();
  if(logo)c.drawImage(logo,35,18,54,54);
  text('KRM DESIGN',logo?98:40,49,11,true,paper);
  text(d.code,555,44,9,true,lime,240,true);
  text(d.date,555,60,10,false,paper,220,true);
  text(l('Design proposal','Tasarım teklifi'),38,129,43,true,paper,480);
  rect(40,151,39,3,lime);
  const cap=(s,x,y)=>text(s,x,y,9,true,wine,240);
  cap(l('PREPARED FOR','MÜŞTERİ'),40,211);
  cap(l('DELIVERY','TESLİM TARİHİ'),398,211);
  block(d.client,40,232,336,14,10,2,15,true);
  text(d.due,398,232,12,true,ink,157);
  rect(40,263,515,1,line);
  cap(l('PROJECT','PROJE'),40,289);
  block(d.title,40,317,515,23,12,2,23,true);
  if(d.packageName!==d.title)text(d.packageName,40,364,12,true,wine,515);
  else cap(l('SCOPE','KAPSAM'),40,364);
  block(d.details,40,386,515,11,10,7,15,false,gray);
  rect(40,500,515,77,ink);
  text(l('Project fee','Toplam teklif'),57,544,15,true,paper);
  text(d.total,538,549,29,true,lime,316,true);
  const cell=(label,value,x,y)=>{
    text(label,x,y,9,false,gray,158);text(value,x,y+19,14,true,ink,158);
  };
  if(!d.hasPayments){
    cap(l('01   /   TO BEGIN  (50%)','01   /   ÖN ÖDEME  (%50)'),40,610);
    cap(l('02   /   BEFORE HANDOVER','02   /   TESLİMDEN ÖNCE'),312,610);
    text(d.deposit,40,644,21,true,ink,232);
    text(d.final,312,644,21,true,ink,232);
    rect(292,601,1,49,line);
  }else{
  cell(l('Initial payment (50%)','Ön ödeme (%50)'),d.deposit,40,602);
  cell(l('Received','Tahsil edilen'),d.paid,218,602);
  cell(l('Outstanding balance','Kalan bakiye'),d.balance,396,602);
  rect(40,637,515,1,line);
  text(l('To begin','Başlangıçta ödenecek'),40,660,10,true);
  text(d.dueNow,260,660,11,true,ink,107,true);
  text(l('Before handover','Teslimden önce'),303,660,10,true);
  text(d.final,555,660,11,true,ink,123,true);
  }
  rect(40,677,515,1,line);
  cap(l('WORKING TERMS','ÇALIŞMA KOŞULLARI'),40,701);
  block(l('Work starts once the 50% deposit is received. The balance is due before final delivery. Changes to the agreed scope are quoted separately. Editable PSD and ZPRJ files are excluded. Usage rights are agreed separately.',
    'Çalışma %50 ön ödeme alındığında başlar. Kalan tutar son teslimden önce ödenir. Kapsam değişiklikleri ayrıca fiyatlandırılır. Düzenlenebilir PSD ve ZPRJ dosyaları dahil değildir. Kullanım hakları ayrıca kararlaştırılır.'),40,720,515,10,9,4,14,false,gray);
  rect(40,784,515,1,line);
  text('Kerem Can Kuru   /   KRM Design',40,809,10,true);
  text('krmdesign.vercel.app',555,809,10,true,wine,210,true);
  return runs;
}
