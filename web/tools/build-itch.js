import {readdir,readFile,mkdir,writeFile,rm} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {deflateRawSync} from 'node:zlib';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
let base=(process.env.API_BASE_URL||'').trim().replace(/\/+$/,'');
if(base){const u=new URL(base);if(u.protocol!=='https:'||u.username||u.password||u.pathname!=='/'||u.search||u.hash)throw Error('API_BASE_URL deve ser uma origem HTTPS, sem caminho.');base=u.origin}
const out=path.join(root,'dist','itch');
await rm(out,{recursive:true,force:true});await mkdir(out,{recursive:true});
const files=[];
for(const name of (await readdir(path.join(root,'public'))).sort()){
 const data=name==='config.js'?Buffer.from('export const API_BASE = '+JSON.stringify(base)+';\nexport const REMOTE_REQUIRED = true;\n'):await readFile(path.join(root,'public',name));
 await writeFile(path.join(out,name),data);files.push({name,data});
}
const table=Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0});
function crc32(b){let c=0xffffffff;for(const x of b)c=table[(c^x)&255]^(c>>>8);return (c^0xffffffff)>>>0}
const local=[],central=[];let offset=0;
for(const {name,data} of files){
 const n=Buffer.from(name),z=deflateRawSync(data),crc=crc32(data),h=Buffer.alloc(30),c=Buffer.alloc(46);
 h.writeUInt32LE(0x04034b50,0);h.writeUInt16LE(20,4);h.writeUInt16LE(8,8);h.writeUInt16LE(33,12);h.writeUInt32LE(crc,14);h.writeUInt32LE(z.length,18);h.writeUInt32LE(data.length,22);h.writeUInt16LE(n.length,26);
 c.writeUInt32LE(0x02014b50,0);c.writeUInt16LE(20,4);c.writeUInt16LE(20,6);c.writeUInt16LE(8,10);c.writeUInt16LE(33,14);c.writeUInt32LE(crc,16);c.writeUInt32LE(z.length,20);c.writeUInt32LE(data.length,24);c.writeUInt16LE(n.length,28);c.writeUInt32LE(offset,42);
 local.push(h,n,z);central.push(c,n);offset+=h.length+n.length+z.length;
}
const cd=Buffer.concat(central),end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50,0);end.writeUInt16LE(files.length,8);end.writeUInt16LE(files.length,10);end.writeUInt32LE(cd.length,12);end.writeUInt32LE(offset,16);
await writeFile(path.join(root,'dist','runeboard-itch.zip'),Buffer.concat([...local,cd,end]));
console.log(base?'ZIP configurado para '+base:'ZIP de modelo gerado. Defina API_BASE_URL e gere novamente antes de publicar.');
