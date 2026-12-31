import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,play,endTurn,botMove,view,legalCells,factions} from '../game.js';
test('private hands and opening state',()=>{const g=createGame();assert.equal(g.board.length,4);assert.equal(g.players[0].mana,3);assert.equal(view(g,0).players[0].hand.length,4);assert.equal(view(g,0).players[1].hand,undefined)});
test('summon validates turn, mana and placement',()=>{const g=createGame();assert.throws(()=>play(g,1,0,0,4));assert.throws(()=>play(g,0,3,0,0));assert.throws(()=>play(g,0,0,1,1));const c=legalCells(g,0)[0];play(g,0,0,c.x,c.y);assert.equal(g.players[0].mana,1);assert.equal(g.players[0].hand.length,4);assert.equal(g.board.length,5)});
test('turns advance and bot returns control',()=>{const g=createGame();endTurn(g,0);assert.equal(g.turn,1);botMove(g);assert.equal(g.turn,0);assert.equal(g.round,2);assert.equal(g.players[0].mana,4)});
test('base damage and victory',()=>{const g=createGame();g.board=[{id:1,side:0,x:0,y:4,atk:4,hp:3}];g.players[1].hp=3;endTurn(g,0);assert.equal(g.winner,0);assert.throws(()=>endTurn(g,0))});
test('all factions support play',()=>{for(const f of Object.keys(factions))assert.equal(createGame(f,f).players[0].faction,f)});
