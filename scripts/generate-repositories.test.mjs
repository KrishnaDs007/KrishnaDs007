import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {select,insert,section,card,run,START,END} from './generate-repositories.mjs';
const repo=(id,name,topics=[],extra={})=>({id,name,topics,private:false,owner:{login:'KrishnaDs007'},fork:false,archived:false,pushed_at:'2026-12-01',description:'A useful <tool> & more',language:'TypeScript',...extra});
const data=[repo(1,'new-app',['showcase']),repo(2,'new-tool'),repo(3,'lab',['learning']),repo(4,'hidden',['profile-hidden','featured']),repo(5,'expenzo'),repo(6,'private',[],{private:true}),repo(7,'fork',[],{fork:true}),repo(8,'archive',[],{archived:true}),repo(9,'other',[],{owner:{login:'else'}}),repo(10,'priority',['featured'])];
test('filters, precedence and no duplicate cards',()=>{const g=select(data);assert.deepEqual(g.featured.map(r=>r.id),[10,1]);assert.deepEqual(g.recent.map(r=>r.id),[2]);assert.deepEqual(g.lab.map(r=>r.id),[3]);});
test('insertion preserves existing content and is idempotent',()=>{const original='# Profile\n\nExisting assets\n\n## 🛠️ Technology Ecosystem\n\nOther content\n';const block=section(select(data));const result=insert(original,block);assert.equal(insert(result,block),result);assert.equal(result.replace(block+'\n\n',''),original);assert.throws(()=>insert(START+'\n',block));assert.throws(()=>insert('# Unknown',block));});
test('SVG escapes untrusted content',()=>{const s=card(repo(1,'test',[],{description:'<script> & "text"'}));assert.ok(s.includes('&lt;script&gt; &amp;'));assert.ok(!s.includes('<script>'));});
test('generation removes stale generated files only',async()=>{const root=await fs.mkdtemp(path.join(os.tmpdir(),'profile-test-'));try{await fs.writeFile(path.join(root,'README.md'),'# Profile\n\n## Technology Ecosystem\n');await fs.mkdir(path.join(root,'assets','dynamic'),{recursive:true});await fs.writeFile(path.join(root,'assets','dynamic','repo-999.svg'),'old');await fs.writeFile(path.join(root,'assets','dynamic','keep.txt'),'keep');await fs.writeFile(path.join(root,'assets','hero.svg'),'original');await run(root,data);const first=await fs.readFile(path.join(root,'README.md'),'utf8');await run(root,data);assert.equal(await fs.readFile(path.join(root,'README.md'),'utf8'),first);assert.equal(await fs.readFile(path.join(root,'assets','hero.svg'),'utf8'),'original');assert.deepEqual((await fs.readdir(path.join(root,'assets','dynamic'))).sort(),['keep.txt','repo-1.svg','repo-10.svg','repo-2.svg']);}finally{await fs.rm(root,{recursive:true,force:true});}});

test('presentation uses readable cards and omits empty groups',()=>{
  const empty=section({featured:[],recent:[],lab:[]});
  assert.ok(empty.includes('## More Projects'));
  assert.ok(!empty.includes('No matching repositories'));
  assert.ok(!empty.includes('Project showcase'));
  assert.ok(!empty.includes('Recently building'));
  assert.ok(!empty.includes('<details>'));
  const block=section(select(data));
  assert.ok(block.includes('width="390"'));
  assert.ok(!block.includes('<table>'));
  assert.ok(block.includes('**Recently building**'));
  assert.ok(block.includes('Experiments &amp; learning repositories'));
  assert.ok(card(data[0]).includes('viewBox="0 0 640 200"'));
});

test('cards pair without a fixed-width table and handle an odd count',()=>{
  const recent=[repo(20,'one'),repo(21,'two'),repo(22,'three')];
  const block=section({featured:[],recent,lab:[]});
  const imageRows=block.match(/<p align="center">\n[\s\S]*?<\/p>/g);
  assert.equal(imageRows.length,2);
  assert.equal((imageRows[0].match(/<img /g)||[]).length,2);
  assert.equal((imageRows[1].match(/<img /g)||[]).length,1);
  assert.ok(!block.includes('<table>'));
  assert.equal((block.match(/width="390"/g)||[]).length,3);
});
