import test from 'node:test';
import assert from 'node:assert/strict';
import {memberKind,summarize} from '../admin/member-model.mjs';
import {sessionEvent,fixtureKey} from '../game/local-activity.mjs';
import {readFileSync} from 'node:fs';
test('existing QA addresses are separated, normal and legacy profiles retained',()=>{
 const users=['fe-qa-123@example.com','qa-a1@example.com','forza-qa-abcd@example.com','registered@naver.com','qa-person@gmail.com'].map(email=>({email}));
 users.push({isAnonymous:true});
 assert.deepEqual(summarize(users,[{sessions:2,matches:3},{sessions:4,matches:1}]),{member:2,test:3,legacy:1,local:2,sessions:6,matches:4});
 assert.equal(memberKind({email:'qa@example.com'}),'member');
 assert.equal(memberKind({email:'qa-123@example.com',isAnonymous:true}),'legacy-local');
});
test('local session expires only after inactivity; reload and activity reuse ID',()=>{
 const a=sessionEvent(null,100,()=> 'a'.repeat(32));
 const b=sessionEvent(a,200,()=> 'b'.repeat(32));
 assert.equal(a.id,b.id); assert.equal(b.at,200);
 const c=sessionEvent(b,200+30*60*1000,()=> 'c'.repeat(32));assert.notEqual(c.id,b.id);
});
test('completed local fixture identity is stable, distinguishes season/competition, rejects unrelated or QA fixtures',()=>{
 const c={id:'career-a',clubId:'club-a',season:'2026/27'};
 const f={id:'fixture1',home:'club-a',away:'club-b',homeGoals:2,awayGoals:1,round:1};
 const key=fixtureKey(c,f);assert.ok(key);assert.equal(fixtureKey({...c}, {...f}),key);
 assert.notEqual(fixtureKey({...c,season:'2027/28'},f),key);
 assert.notEqual(fixtureKey(c,{...f,competition:'LEGENDARY'}),key);
 assert.equal(fixtureKey({...c,qaScenario:'test'},f),null);
 assert.equal(fixtureKey(c,{...f,homeGoals:null}),null);
 assert.equal(fixtureKey({...c,clubId:'other'},f),null);
});
test('postmatch telemetry is only hooked after local result settlement and separate from account saves',()=>{
 const game=readFileSync(new URL('../game/game.js',import.meta.url),'utf8');
 const telemetry=readFileSync(new URL('../game/local-activity.mjs',import.meta.url),'utf8');
 assert.match(game,/function showPostmatch\(fixture,saved\)\{\s*if\(accountMode==="local"\)trackLocal\("recordLocalMatch",saved,fixture\)/);
 assert.equal((game.match(/trackLocal\("recordLocalMatch"/g)||[]).length,1);
 assert.match(telemetry,/forza-local-activity-v1/);assert.match(telemetry,/signInAnonymously/);
 assert.match(telemetry,/if\(\(await tx.get\(receipt\)\).exists\(\)\)return/);
 assert.doesNotMatch(telemetry,/api\.doc\(db,'users'/);
});
