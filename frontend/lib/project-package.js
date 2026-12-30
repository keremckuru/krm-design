// A studio package is a small set of in-memory files. Never extract paths to disk.
const MB = 1024 * 1024;
const limit = 48 * MB;
const utf8 = new TextDecoder('utf-8', {fatal:true});
const types = {jpg:'image/jpeg', jpeg:'image/jpeg', webp:'image/webp', png:'image/png'};

function requireEntry(ok, message='ZIP') {
  if (!ok) throw new Error(message);
}

const crcTable = Uint32Array.from({length:256}, (_, n)=>{
  for (let i=0;i<8;i++) n=(n>>>1)^((n&1)?0xedb88320:0);
  return n;
});
function crc32(data) {
  let crc=0xffffffff;
  for (const byte of data) crc=(crc>>>8)^crcTable[(crc^byte)&255];
  return (crc^0xffffffff)>>>0;
}

// ZIP32 only. Bound both declared sizes and actual decompression output.
async function readEntry(bytes, entry) {
  const {start,end,size,method,crc,name}=entry;
  let data=bytes.subarray(start,end);
  if (method===8) {
    const stream=new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    const reader=stream.getReader();
    data=new Uint8Array(size);
    let offset=0;
    try {
      while (true) {
        const {value,done}=await reader.read();
        if (done) break;
        requireEntry(offset+value.length<=size,name);
        data.set(value,offset);
        offset+=value.length;
      }
      requireEntry(offset===size,name);
    } finally {
      await reader.cancel().catch(()=>{});
    }
  }
  requireEntry(data.length===size && crc32(data)===crc,name+' (CRC)');
  return data;
}

function directory(bytes) {
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
  const u16=i=>view.getUint16(i,true), u32=i=>view.getUint32(i,true);
  let end=bytes.length-22;
  const min=Math.max(0,end-65535);
  while (end>=min && (u32(end)!==0x06054b50 || end+22+u16(end+20)!==bytes.length)) end--;
  requireEntry(end>=min && !u32(end+4));
  const count=u16(end+10), start=u32(end+16);
  requireEntry(count>0 && count<=64 && u16(end+8)===count && start+u32(end+12)===end);
  const entries=new Map();
  let cursor=start, total=0, root;
  for (let i=0;i<count;i++) {
    requireEntry(cursor+46<=end && u32(cursor)===0x02014b50);
    const flags=u16(cursor+8), method=u16(cursor+10), crc=u32(cursor+16);
    const packed=u32(cursor+20), size=u32(cursor+24), len=u16(cursor+28), local=u32(cursor+42);
    const next=cursor+46+len+u16(cursor+30)+u16(cursor+32);
    requireEntry(next<=end && len>0 && len<=512 && !u16(cursor+34));
    requireEntry(!(flags & ~0x80e) && (method===0 || method===8) && (u32(cursor+38)>>>28)!==10);
    const path=utf8.decode(bytes.subarray(cursor+46,cursor+46+len));
    requireEntry(!/[\\:\x00-\x1f]/.test(path) && !path.startsWith('/') && !path.split('/').some(p=>p==='..'||p==='.'));
    cursor=next;
    total+=size;
    requireEntry(total<=limit,'ZIP (48 MB)');
    if (path.endsWith('/') || path.startsWith('__MACOSX/') || /(^|\/)\.DS_Store$/.test(path)) continue;
    const parts=path.split('/');
    requireEntry(parts.length<=2);
    const name=parts.pop().toLowerCase();
    root??=parts[0]||'';
    requireEntry(root===(parts[0]||'') && !entries.has(name),name);
    const image=/^inspiration-(0[1-9]|1\d|20)\.(png|jpe?g|webp)$/.exec(name);
    requireEntry(image || /^(project\.json|instagram\.txt|inspiration-\d{2}-prompt\.txt)$/.test(name),name);
    requireEntry(size<=(image?12*MB:MB),name);
    requireEntry(local+30<=start && u32(local)===0x04034b50 && u16(local+6)===flags && u16(local+8)===method);
    const offset=local+30+u16(local+26)+u16(local+28);
    requireEntry(offset+packed<=start && utf8.decode(bytes.subarray(local+30,local+30+u16(local+26)))===path);
    entries.set(name,{name,start:offset,end:offset+packed,crc,size,method,image});
  }
  requireEntry(cursor===end && entries.has('project.json'),'project.json');
  return entries;
}

export async function readProjectPackage(file) {
  requireEntry(file.size<=limit,'ZIP (48 MB)');
  const bytes=new Uint8Array(await file.arrayBuffer());
  const entries=directory(bytes);
  const raw=utf8.decode(await readEntry(bytes,entries.get('project.json')));
  const images=new Map();
  let instagram='';
  for (const entry of entries.values()) {
    if (entry.name==='instagram.txt') instagram=utf8.decode(await readEntry(bytes,entry));
    if (!entry.image) continue;
    const [,index,ext]=entry.image;
    requireEntry(!images.has(+index),'inspiration-'+index);
    const data=await readEntry(bytes,entry);
    images.set(+index,new File([data],entry.name,{type:types[ext]}));
  }
  return {raw,images,instagram};
}

export function matchInspiration(patch,images) {
  const blocks=patch.contentBlocks||[];
  const files=blocks.map((_,i)=>{
    const file=images.get(i+1);
    requireEntry(file,'inspiration-'+String(i+1).padStart(2,'0'));
    return file;
  });
  requireEntry(files.length===images.size,'inspiration ('+blocks.length+')');
  return files;
}

// The editor only receives a finished result. Keep confirmed transfers for retries.
export async function attachInspiration(next,files,confirmed,upload,progress) {
  if (!files.length) return next;
  const blocks=next.contentBlocks.slice(), dimensions={...next.imageDimensions};
  const start=blocks.length-files.length;
  for (const [i,file] of files.entries()) {
    progress(i+1,files.length);
    if (!confirmed.has(file)) {
      const result=await upload(file);
      requireEntry(result?.url,file.name);
      confirmed.set(file,result);
    }
    const {url,width,height}=confirmed.get(file);
    const block=blocks[start+i];
    blocks[start+i]={...block,images:[{src:url,alt:block.heading}]};
    if (width && height) dimensions[url]={width,height};
  }
  return {...next,contentBlocks:blocks,imageDimensions:dimensions};
}
