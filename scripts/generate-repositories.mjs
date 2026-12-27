import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export const START = '<!-- DYNAMIC-REPOSITORIES:START -->';
export const END = '<!-- DYNAMIC-REPOSITORIES:END -->';
const OWNER = 'KrishnaDs007';
const excluded = new Set(['krishnads007','radeion','radeion-backend','radeion-extension','expenzo','dsa-vidualiser','dsa-visualizer','krishnas_portfolio']);
const topic = (r,t) => Array.isArray(r.topics) && r.topics.includes(t);
const clean = s => String(s ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g,' ').replace(/\s+/g,' ').trim();
const esc = s => clean(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const date = r => Date.parse(r.pushed_at || r.updated_at || '') || 0;
export function select(repos) {
  const eligible = repos.filter(r=>r.private === false && r.visibility !== 'internal' && !r.fork && !r.archived && !r.disabled && r.owner?.login?.toLowerCase()===OWNER.toLowerCase() && /^[A-Za-z0-9_.-]+$/.test(r.name) && !excluded.has(r.name.toLowerCase()) && !topic(r,'profile-hidden'))
    .sort((a,b)=>date(b)-date(a)||a.name.localeCompare(b.name));
  const featured=eligible.filter(r=>topic(r,'featured')||topic(r,'showcase')).sort((a,b)=>Number(topic(b,'featured'))-Number(topic(a,'featured'))||date(b)-date(a)||a.name.localeCompare(b.name)).slice(0,6);
  const used=new Set(featured.map(r=>r.id));
  const recent=eligible.filter(r=>!used.has(r.id)&&!topic(r,'experiment')&&!topic(r,'learning')).slice(0,4);
  const lab=eligible.filter(r=>!used.has(r.id)&&(topic(r,'experiment')||topic(r,'learning'))).slice(0,8);
  return {featured,recent,lab};
}
// Conservative width budget: wide/Unicode glyphs get extra space. Long words split safely.
const units = c => /[\x20-\x7e]/.test(c) ? (/[MW@%#]/.test(c)?1:0.75) : 1.5;
const width = s=>Array.from(s).reduce((n,c)=>n+units(c),0);
function shorten(s, max){s=clean(s);if(width(s)<=max)return s;let out='';for(const c of s){if(width(out+c+'…')>max)break;out+=c;}return out.trimEnd()+'…';}
function wrap(s,max){const lines=[];let line='';for(const word of clean(s).split(' ')){if(!word)continue;const w=shorten(word,max);if(line&&width(line+' '+w)>max){lines.push(line);line=w;}else line+=(line?' ':'')+w;}if(line)lines.push(line);if(lines.length>2) return [lines[0],shorten(lines.slice(1).join(' '),max)];return lines;}
const accents=['#38bdf8','#34d399','#a5b4fc','#fbbf24'];
export function card(r) {
  const accent=accents[Math.abs(Number(r.id)||0)%accents.length];
  const name=shorten(r.name,16);
  const lines=wrap(r.description||'Explore the repository for project details.',25);
  const language=shorten(r.language||'Not specified',20);
  const stars=Math.max(0,Math.min(999999999,Number(r.stargazers_count)||0));
  return `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="200" viewBox="0 0 640 200" role="img" aria-labelledby="title desc">
<title id="title">${esc(r.name)}</title><desc id="desc">${esc(r.description||'GitHub repository')}</desc>
<defs><linearGradient id="bg" x2="1" y2="1"><stop stop-color="#08111f"/><stop offset="1" stop-color="#0e293b"/></linearGradient></defs>
<rect x="1" y="1" width="638" height="198" rx="16" fill="url(#bg)" stroke="#29465c"/>
<rect x="1" y="14" width="4" height="172" rx="2" fill="${accent}"/>
<circle cx="585" cy="42" r="26" fill="${accent}" opacity=".12"/>
<g transform="translate(585 42)" fill="none" stroke="${accent}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><rect x="-12" y="-14" width="23" height="28" rx="3"/><path d="M-6-14v28M-12 7h23M0-6h6"/></g>
<g font-family="Arial, Helvetica, sans-serif">
<text x="24" y="48" font-size="32" font-weight="700" fill="#f8fafc">${esc(name)}</text>
${lines.map((l,i)=>`<text x="24" y="${86+i*30}" font-size="23" fill="#d7eafb">${esc(l)}</text>`).join('\n')}
<path d="M24 139H616" stroke="#29465c"/>
<text x="24" y="171" font-size="21" fill="#bfe2f5">${esc(language)}</text>
<text x="380" y="171" font-size="21" fill="#bfe2f5">Stars: ${stars}</text>
<path d="M590 165h18m-7-7 7 7-7 7" stroke="${accent}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
</g></svg>\n`;
}
const url = r=>`https://github.com/${OWNER}/${encodeURIComponent(r.name)}`;
const file = r=>`repo-${r.id}.svg`;
// Two cards fit a typical desktop README; inline images wrap without a fixed table on smaller screens.
const CARD_WIDTH = 390;
function grid(repos) {
  const rows=[];
  for(let i=0;i<repos.length;i+=2) {
    const pair=repos.slice(i,i+2);
    const images=pair.map(r=>`<a href="${url(r)}"><img width="${CARD_WIDTH}" src="./assets/dynamic/${file(r)}" alt="${esc(r.name)} — ${esc(r.description||'GitHub repository')}"/></a>`).join('\n  ');
    const links=pair.map(r=>`<a href="${url(r)}">${esc(r.name)}</a>`).join(' &nbsp;|&nbsp; ');
    rows.push(`<p align="center">\n  ${images}\n</p>\n\n<p align="center">${links}</p>`);
  }
  return rows.join('\n\n');
}
export function section(groups) {
  const blocks=[START,'## More Projects'];
  if(groups.featured.length) blocks.push('**Project showcase**',grid(groups.featured));
  if(groups.recent.length) blocks.push('**Recently building**',grid(groups.recent));
  if(groups.lab.length) blocks.push('<details>\n<summary><b>Experiments &amp; learning repositories</b></summary>\n\n<ul>\n'+groups.lab.map(r=>`<li><a href="${url(r)}">${esc(r.name)}</a> — ${esc(shorten(r.description||r.language||'Repository',65))}</li>`).join('\n')+'\n</ul>\n\n</details>');
  blocks.push(`[Explore all repositories](https://github.com/${OWNER}?tab=repositories)`,END);
  return blocks.join('\n\n');
}
export function insert(readme, block){const a=readme.indexOf(START),b=readme.indexOf(END);if(a!==-1||b!==-1){if(a<0||b<a||readme.indexOf(START,a+1)!==-1||readme.indexOf(END,b+1)!==-1)throw Error('Invalid or duplicate README markers; refusing to modify.');return readme.slice(0,a)+block+readme.slice(b+END.length);}const anchors=[...readme.matchAll(/^## .*Technology Ecosystem\s*$/gim)];if(anchors.length!==1)throw Error('Technology Ecosystem heading missing or ambiguous. Insert both markers manually.');const i=anchors[0].index;return readme.slice(0,i)+block+'\n\n'+readme.slice(i);}
async function fetchRepos(){const all=[];for(let page=1;page<=100;page++){const response=await fetch(`https://api.github.com/users/${OWNER}/repos?type=owner&sort=pushed&direction=desc&per_page=100&page=${page}`,{headers:{Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28','User-Agent':'profile-repository-generator',...(process.env.GITHUB_TOKEN?{Authorization:`Bearer ${process.env.GITHUB_TOKEN}`}:{})},signal:AbortSignal.timeout(30000)});if(!response.ok)throw Error(`GitHub API returned ${response.status}; existing output preserved.`);const data=await response.json();if(!Array.isArray(data))throw Error('Invalid API response');all.push(...data);if(data.length<100)return all;}throw Error('Pagination limit reached; refusing partial output');}
export async function run(root,repos){const readmePath=path.join(root,'README.md');const readme=await fs.readFile(readmePath,'utf8');const groups=select(repos);const selected=[...groups.featured,...groups.recent];if(selected.some(r=>!Number.isSafeInteger(r.id)||r.id<=0))throw Error('Invalid repo ID');const block=section(groups);const updated=insert(readme,block);const dir=path.join(root,'assets','dynamic');await fs.mkdir(dir,{recursive:true});const keep=new Set(selected.map(file));for(const r of selected)await fs.writeFile(path.join(dir,file(r)),card(r));for(const entry of await fs.readdir(dir,{withFileTypes:true}))if(entry.isFile()&&/^repo-\d+\.svg$/.test(entry.name)&&!keep.has(entry.name))await fs.unlink(path.join(dir,entry.name));if(updated!==readme)await fs.writeFile(readmePath,updated);console.log(`Showcase: ${groups.featured.length}; recent: ${groups.recent.length}; lab: ${groups.lab.length}`);}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){try{const repos=process.env.REPOSITORY_FIXTURE?JSON.parse(await fs.readFile(process.env.REPOSITORY_FIXTURE,'utf8')):await fetchRepos();await run(process.cwd(),repos);}catch(error){console.error(error.message);process.exitCode=1;}}
