import {drawProposal} from './proposal-page.js';

function unicode(s){
  let hex='FEFF';
  for(let i=0;i<s.length;i++)hex+=s.charCodeAt(i).toString(16).padStart(4,'0');
  return hex;
}

// One lossless A4 page with a selectable Unicode text layer. All variable text
// is hex encoded. No customer content is interpreted as PDF commands or URLs.
export async function proposalPDF(data,logo){
  const canvas=document.createElement('canvas');
  const runs=drawProposal(canvas,data,logo,4);
  const {width,height}=canvas;
  const pixels=canvas.getContext('2d').getImageData(0,0,width,height).data;
  const rgb=new Uint8Array(width*height*3);
  for(let i=0,j=0;i<pixels.length;i+=4){
    rgb[j++]=pixels[i];rgb[j++]=pixels[i+1];rgb[j++]=pixels[i+2];
  }
  canvas.width=canvas.height=0;
  const zipped=new Blob([rgb]).stream().pipeThrough(new CompressionStream('deflate'));
  const bitmap=new Uint8Array(await new Response(zipped).arrayBuffer());
  const parts=[],offsets=[0],encoder=new TextEncoder();
  let position=0;
  function append(value){
    const bytes=typeof value==='string'?encoder.encode(value):value;
    parts.push(bytes);position+=bytes.length;
  }
  function object(body,stream){
    offsets.push(position);
    append(offsets.length-1+' 0 obj\n<< '+body);
    if(stream){append(' /Length '+stream.length+' >>\nstream\n');append(stream);append('\nendstream');}
    else append(' >>');
    append('\nendobj\n');
  }
  append('%PDF-1.7\n%âãÏÓ\n');
  object('/Type /Catalog /Pages 2 0 R /Lang ('+data.lang+')');
  object('/Type /Pages /Count 1 /Kids [3 0 R]');
  object('/Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Art 4 0 R >> /Font << /F 6 0 R >> >> /Contents 5 0 R /Annots [7 0 R]');
  object('/Type /XObject /Subtype /Image /Width '+width+' /Height '+height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode',bitmap);
  const commands=['q 595 0 0 842 0 0 cm /Art Do Q'];
  for(const {str,x,y,size,w} of runs){
    if(!str||!w)continue;
    commands.push('/Span << /ActualText <'+unicode(str)+'> >> BDC',
      'BT /F '+size+' Tf 3 Tr '+(w/(size*0.6)).toFixed(5)+' 0 0 1 '+x.toFixed(3)+' '+(842-y)+' Tm (x) Tj ET','EMC');
  }
  object('',encoder.encode(commands.join('\n')));
  object('/Type /Font /Subtype /Type1 /BaseFont /Courier');
  object('/Type /Annot /Subtype /Link /Rect [442 28 557 46] /Border [0 0 0] /A << /S /URI /URI (https://krmdesign.vercel.app/) >>');
  const start=position;
  append('xref\n0 '+offsets.length+'\n0000000000 65535 f \n');
  for(const offset of offsets.slice(1))append(String(offset).padStart(10,'0')+' 00000 n \n');
  append('trailer\n<< /Root 1 0 R /Size '+offsets.length+' >>\nstartxref\n'+start+'\n%%EOF\n');
  return new Blob(parts,{type:'application/pdf'});
}
