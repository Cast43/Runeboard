import {randomBytes,createHash} from 'node:crypto';
import {existsSync,mkdirSync,readFileSync,writeFileSync,renameSync} from 'node:fs';
import path from 'node:path';
const hash=t=>createHash('sha256').update(t).digest('hex');
const secret=()=>randomBytes(24).toString('hex');
export function division(elo){return elo>=1700?'Diamante':elo>=1500?'Platina':elo>=1300?'Ouro':elo>=1100?'Prata':'Bronze'}
export function eloChange(a,b,score=1,k=32){
 const expected=1/(1+10**((b-a)/400));
 return Math.max(0,Math.round(a+k*(score-expected)));
}
export class RankedStore {
 constructor(dir=null){
  this.file=dir?path.join(dir,'ranked.json'):null;
  this.players=this.file&&existsSync(this.file)?JSON.parse(readFileSync(this.file,'utf8')):{};
 }
 save(){
  if(!this.file)return;
  mkdirSync(path.dirname(this.file),{recursive:true});
  const tmp=this.file+'.tmp';
  writeFileSync(tmp,JSON.stringify(this.players),{mode:0o600});renameSync(tmp,this.file);
 }
 create(){
  const token=secret(),id=secret(),p={id,name:'Viajante '+id.slice(0,6).toUpperCase(),elo:1000,wins:0,losses:0};
  this.players[hash(token)]=p;this.save();return {token,profile:this.public(p)};
 }
 find(token){if(typeof token!=='string'||!/^[a-f0-9]{48}$/.test(token))return null;return this.players[hash(token)]||null}
 public(p){return {id:p.id,name:p.name,elo:p.elo,division:division(p.elo),wins:p.wins,losses:p.losses}}
 record(a,b,winner){
  const before=[a.elo,b.elo],score=winner===0?1:0;
  // Compute both ratings from the same pre-match values.
  const after=[eloChange(before[0],before[1],score),eloChange(before[1],before[0],1-score)];
  a.elo=after[0];b.elo=after[1];
  (winner===0?a:b).wins++;(winner===0?b:a).losses++;
  this.save();return before.map((n,i)=>({before:n,after:after[i],delta:after[i]-n}));
 }
 leaderboard(){return Object.values(this.players).sort((a,b)=>b.elo-a.elo||b.wins-a.wins||a.name.localeCompare(b.name)).slice(0,50).map(p=>this.public(p))}
}
// Search starts close and expands with the time spent waiting.
export function matchQueue(queue,now=Date.now()){
 const entries=[...queue.values()].sort((a,b)=>a.joined-b.joined);
 const matches=[];
 for(const a of entries){
  if(!queue.has(a.id))continue;
  const range=Math.min(500,100+50*Math.floor((now-a.joined)/10000));
  const b=entries.filter(b=>b.id!==a.id&&queue.has(b.id)&&Math.abs(a.elo-b.elo)<=range)
   .sort((x,y)=>Math.abs(a.elo-x.elo)-Math.abs(a.elo-y.elo)||x.joined-y.joined)[0];
  if(b){queue.delete(a.id);queue.delete(b.id);matches.push([a,b])}
 }
 return matches;
}
