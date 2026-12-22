import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {Script} from 'node:vm';
const html=await readFile(new URL('../apps/web/public/preview.html',import.meta.url),'utf8');
test('phase 1 static preview script parses',()=>assert.doesNotThrow(()=>new Script(html.match(/<script>([\s\S]*?)<\/script>/)[1])));
test('standalone preview remains clearly labeled',()=>{assert.match(html,/Ledger not connected/);assert.match(html,/No real signatures are verified yet/)});
const live=await readFile(new URL('../apps/web/public/live.js',import.meta.url),'utf8');
test('authenticated JS parses',()=>assert.doesNotThrow(()=>new Script(live)));
