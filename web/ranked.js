import {randomBytes,createHash} from 'node:crypto';
import {existsSync,mkdirSync,readFileSync,writeFileSync,renameSync} from 'node:fs';
import path from 'node:path';
import {newSecret,digest,validSecret,SESSION_MS} from './account-security.js';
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
 // Accounts and sessions are persisted alongside the existing local profiles.
 async createAccount(email,passwordHash,name,legacyToken){
  if(Object.values(this.players).some(p=>p.email===email))throw Error('E-mail já cadastrado.');
  let p=validSecret(legacyToken)?this.find(legacyToken):null;
  if(p?.email) p=null;
  if(!p){const key=digest(newSecret());p={id:newSecret(),elo:1000,wins:0,losses:0};this.players[key]=p;}
  Object.assign(p,{email,passwordHash,name,sessions:{}});this.save();return this.public(p);
 }
 async listDecks(id){return [...(Object.values(this.players).find(p=>p.id===id)?.decks||[])]}
 async saveDeck(id,deck){
  const p=Object.values(this.players).find(p=>p.id===id);if(!p)throw Error('Conta inválida.');
  p.decks??=[];
  if(deck.id){const i=p.decks.findIndex(d=>d.id===deck.id);if(i<0)throw Error('Deck não encontrado.');p.decks[i]={...deck};}
  else{if(p.decks.length>=20)throw Error('Limite de 20 decks atingido.');deck={...deck,id:newSecret()};p.decks.push(deck);}
  this.save();return deck;
 }
 async deleteDeck(id,deckId){
  const p=Object.values(this.players).find(p=>p.id===id);if(!p)throw Error('Conta inválida.');
  const i=p.decks?.findIndex(d=>d.id===deckId)??-1;if(i<0)throw Error('Deck não encontrado.');
  p.decks.splice(i,1);this.save();
 }
 async accountByEmail(email){return Object.values(this.players).find(p=>p.email===email)||null}
 async createSession(id){
  const p=Object.values(this.players).find(p=>p.id===id&&p.email);if(!p)throw Error('Conta inválida.');
  const token=newSecret();p.sessions??={};
  for(const [h,exp] of Object.entries(p.sessions))if(exp<=Date.now())delete p.sessions[h];
  p.sessions[digest(token)]=Date.now()+SESSION_MS;this.save();return token;
 }
 async findSession(token){
  if(!validSecret(token))return null;
  const h=digest(token);return Object.values(this.players).find(p=>p.email&&p.sessions?.[h]>Date.now())||null;
 }
 async revokeSession(token){
  if(!validSecret(token))return;
  const h=digest(token),p=Object.values(this.players).find(p=>p.sessions?.[h]);
  if(p){delete p.sessions[h];this.save();}
 }
 public(p){return {id:p.id,name:p.name,elo:p.elo,division:division(p.elo),wins:p.wins,losses:p.losses}}
 record(a,b,winner){
  const before=[a.elo,b.elo],score=winner===0?1:0;
  // Compute both ratings from the same pre-match values.
  const after=[eloChange(before[0],before[1],score),eloChange(before[1],before[0],1-score)];
  a.elo=after[0];b.elo=after[1];
  (winner===0?a:b).wins++;(winner===0?b:a).losses++;
  this.save();return before.map((n,i)=>({before:n,after:after[i],delta:after[i]-n}));
 }
 leaderboard(){return Object.values(this.players).filter(p=>p.email).sort((a,b)=>b.elo-a.elo||b.wins-a.wins||a.name.localeCompare(b.name)).slice(0,50).map(p=>this.public(p))}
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
