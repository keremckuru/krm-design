import {crc32, deflateRawSync} from 'node:zlib';

// In-memory ZIP fixtures, using Node's independent CRC and DEFLATE implementations.
export function archive(rows) {
  const local=[],directory=[];
  let offset=0;
  for (const [path,text,method=8,declared] of rows) {
    const name=Buffer.from(path), data=Buffer.from(text), content=method===8?deflateRawSync(data):data;
    const fields=Buffer.alloc(26);
    fields.writeUInt16LE(20);
    fields.writeUInt16LE(method,4);
    fields.writeUInt32LE(crc32(data),10);
    fields.writeUInt32LE(content.length,14);
    fields.writeUInt32LE(declared??data.length,18);
    fields.writeUInt16LE(name.length,22);
    const header=Buffer.concat([Buffer.from('504b0304','hex'),fields,name,content]);
    const central=Buffer.concat([Buffer.from('504b01021400','hex'),fields,Buffer.alloc(14),name]);
    central.writeUInt32LE(offset,42);
    local.push(header);directory.push(central);offset+=header.length;
  }
  const end=Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50);
  end.writeUInt16LE(rows.length,8);end.writeUInt16LE(rows.length,10);
  end.writeUInt32LE(Buffer.concat(directory).length,12);end.writeUInt32LE(offset,16);
  return new File([...local,...directory,end],'test.zip');
}
