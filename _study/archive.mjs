// Small ZIP32 writer for OOXML and collections of Word documents. Entries are
// stored, not re-compressed. Read one block at a time even for large images.
function filename(title){
  const text=Array.from(title.replace(/[<>:"/\\|?*\u0000-\u001f]/g,'－').trim()).slice(0,70).join('').replace(/[. ]+$/,'');
  return !text?'未题名':/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i.test(text)?'《'+text+'》':text;
}
// Use identical de-duplication rules for Word and PDF on Windows.
export function documentNames(entries,extension){
  const used=new Set();
  return entries.map(entry=>{
    const folder=entry.section==='tashan'?'他山/':'随笔/';
    const stem=(entries.length>1?folder:'')+filename(entry.title);
    let path=stem+'.'+extension,no=1;
    while(used.has(path.toLowerCase()))path=stem+'（'+(++no)+'）.'+extension;
    used.add(path.toLowerCase());
    return path;
  });
}

const crcTable=Uint32Array.from({length:256},(_,n)=>{
  for(let i=0;i<8;i++)n=(n>>>1)^((n&1)?0xedb88320:0);
  return n;
});
async function crc32(blob){
  let crc=0xffffffff;
  for(let i=0;i<blob.size;i+=1024*1024){
    const block=new Uint8Array(await blob.slice(i,i+1024*1024).arrayBuffer());
    for(const b of block)crc=(crc>>>8)^crcTable[(crc^b)&255];
  }
  return (crc^0xffffffff)>>>0;
}
function header(size){
  const data=new Uint8Array(size),view=new DataView(data.buffer);
  return {data,u16:(i,n)=>view.setUint16(i,n,true),u32:(i,n)=>view.setUint32(i,n,true)};
}
export async function archive(entries,type='application/zip'){
  const names=new Set(),utf8=new TextEncoder(),parts=[],directory=[];
  let pos=0,length=0;
  const t=new Date(),time=t.getHours()<<11|t.getMinutes()<<5|t.getSeconds()>>1;
  const date=(t.getFullYear()-1980)<<9|(t.getMonth()+1)<<5|t.getDate();
  for(const [name,content] of entries){
    const key=utf8.encode(name),blob=content instanceof Blob?content:new Blob([content]);
    if(names.has(name)||key.length>65535||/[\\:\0]/.test(name)||name.split('/').some(s=>!s||s==='.'||s==='..'))
      throw Error('文件名重复或无效，请检查篇名。');
    names.add(name);
    if(pos+30+key.length+blob.size+length+46+key.length>=0xffffffff||names.size>=65535)
      throw Error('文件过大，请分批导出。');
    const file=header(30),entry=header(46);
    file.u32(0,0x04034b50);file.u16(4,20);file.u16(6,0x800);
    file.u16(10,time);file.u16(12,date);file.u32(14,await crc32(blob));
    file.u32(18,blob.size);file.u32(22,blob.size);file.u16(26,key.length);
    entry.u32(0,0x02014b50);entry.u16(4,20);entry.data.set(file.data.subarray(4),6);
    entry.u32(42,pos);
    parts.push(file.data,key,blob);directory.push(entry.data,key);
    pos+=30+key.length+blob.size;length+=46+key.length;
  }
  const end=header(22);
  end.u32(0,0x06054b50);end.u16(8,names.size);end.u16(10,names.size);
  end.u32(12,length);end.u32(16,pos);
  return new Blob([...parts,...directory,end.data],{type});
}
