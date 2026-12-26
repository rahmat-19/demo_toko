import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';

const [after,retEvidence,sqlAfter]=process.argv.slice(2);
const out='evidence/phase6';
fs.mkdirSync(out,{recursive:true});
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'demo-toko-phase6-'));
const manifest=['section\tfile\ttype\tsource\tcreated_utc'];
const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
function image(name,section,source,type,content){
 const file=path.resolve(out,name+'.png');
 const input=content?path.join(tmp,name+'.html'):path.resolve(source);
 if(content)fs.writeFileSync(input,content);
 const run=spawnSync('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',[
 '--headless','--disable-gpu','--no-first-run','--disable-background-networking','--user-data-dir='+path.join(tmp,'profile'),
 '--window-size=1600,1050','--screenshot='+file,'file://'+input],{encoding:'utf8',timeout:30000});
 if(run.status!==0||!fs.existsSync(file))throw Error(run.stderr||run.error);
 manifest.push([section,out+'/'+name+'.png',type,source,new Date().toISOString()].join('\t'));
}
function panel(name,section,source,text){
 image(name,section,source,'visualisasi output aktual',`<!doctype html><meta charset=utf-8>
 <style>body{margin:35px;font:21px Arial;color:#18283b}pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#edf4f8;padding:22px;font:18px/1.45 monospace}</style>
 <h1>${escape(name.replaceAll('-',' '))}</h1><p>Visualisasi dari output pengujian aktual</p><pre>${escape(text)}</pre>`);
}
for(const feature of ['dashboard','products','search','sales','reports']){
 image('endpoint-'+feature,'11',retEvidence+'/'+feature+'.html','screenshot render respons HTML HTTP lokal tersimpan');
}
for(const plot of ['p95-endpoint','p95-skenario']){
 image(plot,'10',out+'/'+plot+'.svg','visualisasi hasil k6',`<!doctype html><meta charset=utf-8><body>${fs.readFileSync(out+'/'+plot+'.svg','utf8')}`);
}
const functional='results/phase4/functional-verified.tsv';
panel('uji-transaksi-dan-cache','8.4–8.5',functional,fs.readFileSync(functional,'utf8'));
for(const [id,section] of [['product_search','8.1'],['daily_sales','8.2'],['top_products','8.2']]){
 const file=sqlAfter+'/explain-analyze/'+id+'.txt';
 panel('explain-analyze-'+id,section,file,fs.readFileSync(file,'utf8'));
}
const count=sqlAfter+'/query-count/requests.tsv';
panel('query-count-sesudah','8.3',count,fs.readFileSync(count,'utf8'));
const baseline=after+'/baseline/logs/baseline.log';
panel('k6-baseline-retest','9',baseline,fs.readFileSync(baseline,'utf8').split('\n').slice(-36).join('\n'));
const csv=after+'/profiling/baseline.csv';
panel('docker-stats-retest','9',csv,fs.readFileSync(csv,'utf8').split('\n').slice(0,13).join('\n'));
fs.writeFileSync(out+'/MANIFEST.tsv',manifest.join('\n')+'\n');
