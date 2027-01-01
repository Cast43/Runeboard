import {randomBytes,createHash,scrypt as derive,timingSafeEqual} from 'node:crypto';
import {promisify} from 'node:util';
const scrypt=promisify(derive);
export const newSecret=()=>randomBytes(24).toString('hex');
export const digest=t=>createHash('sha256').update(t).digest('hex');
export const validSecret=t=>typeof t==='string'&&/^[a-f0-9]{48}$/.test(t);
export const SESSION_MS=30*24*60*60*1000;
export function normalizeEmail(value){
 const email=typeof value==='string'?value.trim().toLowerCase():'';
 if(email.length>254||! /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw Error('Informe um e-mail válido.');
 return email;
}
export function validatePassword(value){
 if(typeof value!=='string'||value.length<10||value.length>128)throw Error('A senha deve ter entre 10 e 128 caracteres.');
 return value;
}
export function validateName(value){
 const name=typeof value==='string'?value.trim():'';
 if(!/^[\p{L}\p{N}_ -]{3,24}$/u.test(name))throw Error('O nome deve ter de 3 a 24 letras, números, espaços, _ ou -.');
 return name;
}
export async function passwordHash(password){
 const salt=randomBytes(16).toString('hex');
 const key=await scrypt(validatePassword(password),salt,64);
 return 'scrypt:'+salt+':'+key.toString('hex');
}
export async function verifyPassword(password,stored){
 if(typeof password!=='string'||password.length>128)return false;
 const parts=typeof stored==='string'?stored.split(':'):[];
 const valid=parts.length===3&&parts[0]==='scrypt'&&/^[a-f0-9]{32}$/.test(parts[1])&&/^[a-f0-9]{128}$/.test(parts[2]);
 const salt=valid?parts[1]:'00000000000000000000000000000000';
 const key=await scrypt(password,salt,64);
 return valid&&timingSafeEqual(key,Buffer.from(parts[2],'hex'));
}
