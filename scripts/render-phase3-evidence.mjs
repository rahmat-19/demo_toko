import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';

const root=process.argv[2];
const evidence=path.resolve('evidence',path.basename(root));
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'phase3-evidence-'));
const read=name=>fs.readFileSync(path.join(root,name),'utf8').trimEnd();
const queries=JSON.parse(read('summary/queries.json'));
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const manifest=['File PNG\tSumber mentah\tCommand atau metode\tWaktu render UTC\tBagian Word'];
function render(section,name,files,command,display){
 const output=path.join(evidence,section,name+'.png');
 const input=path.join(temp,name+'.html');
 fs.mkdirSync(path.dirname(output),{recursive:true});
 fs.writeFileSync(input,`<!doctype html><meta charset="utf-8"><style>
 body{background:#fff;color:#172436;font:20px Arial;margin:34px}
 h1{color:#173856;margin:0 0 12px;font-size:32px}
 pre{white-space:pre-wrap;overflow-wrap:anywhere;font:17px/1.48 monospace;background:#edf3f8;padding:18px;border-left:5px solid #316597}
 </style><h1>${esc(name.replaceAll('-',' '))}</h1>
 <p>Visualisasi hasil query aktual dari MySQL lokal</p>
 <pre>${esc(display ?? command+'\n\n'+files.map(read).join('\n\n'))}</pre>`);
 const r=spawnSync('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',[
 '--headless','--disable-gpu','--no-first-run','--disable-background-networking',
 '--user-data-dir='+path.join(temp,'profile'),'--window-size=1850,1150','--screenshot='+output,'file://'+input],
 {encoding:'utf8',timeout:30000});
 if(r.status!==0||!fs.existsSync(output))throw Error(r.stderr||r.error);
 manifest.push([section+'/'+name+'.png',files.map(f=>root+'/'+f).join(', '),command.replace(/\s+/g,' '),new Date().toISOString(),section.slice(0,3)].join('\t'));
}
for(const id of ['top_products','daily_sales']){
 const sql=queries.find(q=>q.id===id).sql;
 for(const [type,folder,ext] of [['EXPLAIN','explain','.tsv'],['EXPLAIN ANALYZE','explain-analyze','.txt']]){
  render('7.1-explain',folder+'-'+id,[folder+'/'+id+ext],type+' '+sql+';');
 }
}
for(const t of ['products','sales','categories','customers','sale_details']){
 render('7.2-indexes','show-index-'+t,['indexes/'+t+'.tsv'],'SHOW INDEX FROM '+t+';');
}
for(const t of ['products','sales','reports']){
 const f='general-log/'+t+'.tsv';
 render('7.3-n-plus-one','general-log-'+t,[f,'general-log/'+t+'.sql'],read('general-log/'+t+'.sql'),
   read('general-log/'+t+'.sql')+'\n\n'+read(f).split('\n').filter(l=>!l.includes('\tPrepare\t')).join('\n'));
}
render('7.3-n-plus-one','jumlah-query',['query-count/requests.tsv'],'Hitung SELECT pada event Query dan Execute per thread dan rentang request');
const priority=['top_products','daily_sales','sum_sales','product_search'];
render('7.4-root-cause','perbandingan-waktu-query',priority.map(q=>'query-timing/'+q+'.tsv'),
 'Median dari lima pengukuran SELECT aktual',priority.map(q=>{
 const values=read('query-timing/'+q+'.tsv').split('\n').slice(1).map(r=>Number(r.split('\t')[1])).sort((a,b)=>a-b);
 return q.padEnd(18)+' '+values[2].toFixed(2)+' ms  '+ '█'.repeat(Math.max(1,Math.round(values[2]/3)));
 }).join('\n'));
fs.writeFileSync(path.join(evidence,'MANIFEST.tsv'),manifest.join('\n')+'\n');
