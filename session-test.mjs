import assert from 'node:assert/strict';
import {sessionChanged} from './session.mjs';
const key='kobira-verified-session',oldValue=JSON.stringify({user:{id:'a'}});
for (const newValue of [null,'bad',JSON.stringify({user:{id:'b'}})]) assert(sessionChanged({key,oldValue,newValue}));
assert(!sessionChanged({key,oldValue,newValue:JSON.stringify({user:{id:'a'},expires_at:12})}));
assert(sessionChanged({key:null}));assert(!sessionChanged({key:'other'}));
console.log('PASS owner switch, storage clear, session refresh');
