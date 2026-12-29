// Fixed studio stationery. Seasonal and dark-mode UI colours never reach the PDF.
const paper='#f2f0ea',ink='#101010',rule='#ceccc6',secondary='#565552',accent='#e8ff00';
const fallback='"DM Sans", Arial, "Liberation Sans", sans-serif';
export function drawProposal(canvas,d,logo,scale=2){
  canvas.width=595*scale;canvas.height=842*scale;
  const c=canvas.getContext('2d',{alpha:false}),runs=[];
  const siteFont=typeof getComputedStyle==='function'?getComputedStyle(document.body).getPropertyValue('--font-sans').trim():'';
  const family=siteFont?siteFont+', '+fallback:fallback;
  c.scale(scale,scale);
  const tr=d.lang==='tr',l=(en,turkish)=>tr?turkish:en;
  const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
  const line=(y,x=42,color=rule)=>rect(x,y,553-x,.75,color);
  function font(size,weight){
    c.font=weight+' '+size+'px '+family;
    if('letterSpacing' in c)c.letterSpacing=(size>=24?-size*.04:0)+'px';
  }
  function text(str,x,y,size,weight=400,color=ink,width=511,right=false){
    font(size,weight);
    const w=Math.min(c.measureText(str).width,width);
    const left=right?x-w:x;
    c.fillStyle=color;c.fillText(str,left,y,width);
    runs.push({str,x:left,y,size,w});
  }
  function wrap(str,width){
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
  function fit(str,width,size,min,limit,weight=400){
    for(;size>=min;size-=.5){
      font(size,weight);
      const rows=wrap(str,width);
      if(rows.length<=limit)return {rows,size};
    }
    throw new RangeError('overflow');
  }
  const label=(s,x,y)=>text(s,x,y,10,400,secondary,149);
  rect(0,0,595,842,paper);
  if(logo)c.drawImage(logo,39,29,61,61);
  text(d.code,553,52,10,600,ink,220,true);
  text(d.date,553,68,10,400,secondary,220,true);

  // Balance two-line project names instead of leaving a single trailing word.
  const title=fit(d.title,511,42,12,2,600);
  if(title.rows.length===2){
    const words=d.title.trim().split(/\s+/);
    let best=Infinity;
    for(let i=1;i<words.length;i++){
      const split=[words.slice(0,i).join(' '),words.slice(i).join(' ')];
      const [a,b]=split.map(v=>c.measureText(v).width);
      if(Math.max(a,b)<=511&&Math.abs(a-b)<best){title.rows=split;best=Math.abs(a-b);}
    }
  }
  const shift=title.rows.length===1?22:0;
  const tag=l('Design proposal','Tasarım teklifi');
  font(11,600);
  rect(42,105+shift,c.measureText(tag).width+14,18,accent);
  text(tag,49,118+shift,11,600);
  title.rows.forEach((row,i)=>text(row,40,176+shift+i*43,title.size,600));
  line(250,42,ink);
  label(l('Prepared for','Müşteri'),42,271);
  label(l('Delivery date','Teslim tarihi'),395,271);
  const client=fit(d.client,335,13,9,2,600);
  client.rows.forEach((row,i)=>text(row,42,292+i*14,client.size,600,ink,335));
  text(d.due,395,292,13,600,ink,158);
  line(324);
  label(l('Scope of work','Proje kapsamı'),42,349);
  const pack=fit(d.packageName,355,15,10,2,600);
  pack.rows.forEach((row,i)=>text(row,198,350+i*16,pack.size,600,ink,355));
  const start=375+(pack.rows.length-1)*16;
  const details=fit(d.details,355,11,9.5,7);
  const gap=Math.min(20,(482-start)/Math.max(1,details.rows.length-1));
  details.rows.forEach((row,i)=>text(row,198,start+i*gap,details.size,400,ink,355));
  line(509,42,ink);
  text(l('Project fee','Toplam teklif'),42,553,16,600);
  text(d.total,553,555,34,600,ink,336,true);
  line(574);
  const payments=d.hasPayments?
    [[l('Received','Tahsil edilen'),d.paid],[l('Outstanding balance','Kalan bakiye'),d.balance],
     [l('Deposit still due','Eksik ön ödeme'),d.dueNow],[l('Before handover','Teslimden önce'),d.final]]:
    [[l('Deposit (50%)','Ön ödeme (%50)'),d.deposit],[l('Before handover','Teslimden önce'),d.final]];
  payments.forEach(([name,amount],i)=>{
    const y=d.hasPayments?594+21*i:602+32*i;
    text(name,198,y,11,400,secondary,182);
    text(amount,553,y,d.hasPayments?11.5:13,600,ink,169,true);
    if(i<payments.length-1)line(y+(d.hasPayments?6:10),198);
  });
  line(677);
  label(l('Terms','Çalışma koşulları'),42,700);
  const terms=fit(l('Work starts when the 50% deposit is received. The balance is due before delivery. Changes in scope are quoted separately. Editable PSD and ZPRJ files are excluded. Usage rights are agreed separately.',
    'Çalışma, %50 ön ödeme alındığında başlar. Kalan tutar teslimden önce ödenir. Kapsam değişiklikleri ayrıca fiyatlandırılır. Düzenlenebilir PSD ve ZPRJ dosyaları teklife dahil değildir. Kullanım hakları ayrıca kararlaştırılır.'),355,10,9,5);
  terms.rows.forEach((row,i)=>text(row,198,700+i*14,terms.size,400,secondary,355));
  line(780,42,ink);
  text('Kerem Can Kuru',42,802,11,600);
  text('krmdesign.vercel.app',553,802,10,400,ink,176,true);
  return runs;
}
