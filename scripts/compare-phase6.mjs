import fs from 'node:fs';
import path from 'node:path';

const [before, after, sqlBefore, sqlAfter, retry] = process.argv.slice(2);
const scenarios=['smoke','baseline','load-5vu','load-10vu','load-20vu','stress','spike','soak'];
const features=['dashboard','products','search','sales','reports'];
const afterRoot=scenario=>retry&&['load-5vu','stress','soak'].includes(scenario)?retry:after;
const csv=['scope,scenario,entity,metric,unit,before,after,delta,delta_pct'];
const comparison=new Map();
const pct=(a,b)=>a===0?null:100*(b-a)/a;
const num=(n,d=2)=>Number.isFinite(n)?n.toFixed(d):'—';
const diff=(a,b)=>pct(a,b)===null?'—':num(pct(a,b))+'%';
function record(scope,scenario,entity,metric,unit,a,b){
 if(!Number.isFinite(a)||!Number.isFinite(b))throw Error([scope,scenario,entity,metric].join('/'));
 csv.push([scope,scenario,entity,metric,unit,a,b,b-a,pct(a,b)??''].join(','));
 return [a,b];
}
const metrics=(root,name)=>JSON.parse(fs.readFileSync(path.join(root,'baseline',name+'-summary.json'),'utf8')).metrics;
function timings(m,feature){
 if(!feature)return [m.http_req_duration.avg,m.http_req_duration['p(95)'],m.http_reqs.rate,m.http_req_failed.value*100,m.http_reqs.count,m.checks.passes];
 return [m[feature+'_duration'].avg,m[feature+'_duration']['p(95)'],m[feature+'_requests'].rate,m[feature+'_errors'].value*100,m[feature+'_requests'].count,m[feature+'_successful'].count];
}
const httpRows=[],endpointRows=[];
for(const scenario of scenarios){
 const a=metrics(before,scenario),b=metrics(afterRoot(scenario),scenario);
 for(const feature of [null,...features]){
  const x=timings(a,feature),y=timings(b,feature);
  const pairs=x.map((v,i)=>record(feature?'endpoint':'http',scenario,feature??'all',
   ['avg','p95','throughput','error_rate','requests','successful_checks'][i],['ms','ms','req/s','%','count','count'][i],v,y[i]));
  const row='| '+[scenario,...(feature?[feature]:[]),...pairs.slice(0,3).map(([v,w])=>num(v)+' → '+num(w)+' ('+diff(v,w)+')'),
    num(x[3])+' → '+num(y[3]),x[4]+' → '+y[4],x[5]+' → '+y[5]].join(' | ')+' |';
  (feature?endpointRows:httpRows).push(row);
  if(scenario==='baseline'&&feature)comparison.set(feature,pairs[1]);
 }
}
function loadStats(root,scenario) {
 const lines=fs.readFileSync(path.join(root,'profiling',scenario+'.csv'),'utf8').trim().split('\n').slice(1).map(l=>l.split(','));
 const containers=new Map();
 for(const row of lines){
  if(Number(row[11])>5)throw Error('Sampling gap '+root+'/'+scenario+' '+row[11]+' seconds');
  const service=row[1].replace(/^.*-(app|db|phpmyadmin)-\d+$/,'$1');
  if(!containers.has(service))containers.set(service,new Map());
  const samples=containers.get(service);
  if(!samples.has(row[0])||Number(row[11])>0)samples.set(row[0],row);
 }
 return containers;
}
const resource=[];
for(const scenario of ['idle',...scenarios]){
 const a=loadStats(before,scenario), b=loadStats(afterRoot(scenario),scenario);
 for(const entity of ['app','db','phpmyadmin']){
  function measure(map){
   const rows=[...map.get(entity).values()];
   const max=i=>Math.max(...rows.map(r=>Number(r[i])));
   const mean=i=>rows.reduce((sum,r)=>sum+Number(r[i]),0)/rows.length;
   const rate=i=>{
    const valid=rows.filter(r=>r[i]!==''&&Number(r[11])>0);
    const interval=valid.reduce((sum,r)=>sum+Number(r[11]),0);
    if(!interval)throw Error('No valid interval '+scenario+'/'+entity+'/'+i);
    return valid.reduce((sum,r)=>sum+Number(r[i])*Number(r[11]),0)/interval/1024;
   };
   return [mean(2),max(2),mean(3)/1048576,max(3)/1048576,rate(12),rate(13),rate(14),rate(15),max(10)];
  }
  const x=measure(a),y=measure(b);
  const pairs=x.map((v,i)=>record('resource',scenario,entity,
   ['cpu_avg','cpu_peak','ram_avg','ram_peak','net_rx','net_tx','disk_read','disk_write','pids_peak'][i],
   ['%','%','MiB','MiB','KiB/s','KiB/s','KiB/s','KiB/s','count'][i],v,y[i]));
  if(entity==='db'||scenario==='baseline')resource.push('| '+[scenario,entity,...[0,1,3,4,5,6,7].map(i=>num(pairs[i][0])+' → '+num(pairs[i][1]))].join(' | ')+' |');
 }
}
const qdata=JSON.parse(fs.readFileSync(path.join(sqlBefore,'summary/queries.json'),'utf8'));
const sqlRows=[];
for(const {id} of qdata){
 function read(root){
  return fs.readFileSync(path.join(root,'query-timing',id+'.tsv'),'utf8').trim().split('\n').slice(1).map(r=>Number(r.split('\t')[1])).sort((a,b)=>a-b);
 }
 const a=read(sqlBefore),b=read(sqlAfter);
 const avg=v=>v.reduce((sum,n)=>sum+n,0)/v.length;
 record('sql','standalone',id,'avg','ms',avg(a),avg(b));
 record('sql','standalone',id,'median','ms',a[2],b[2]);
 sqlRows.push('| '+[id,num(avg(a),3),num(avg(b),3),num(a[2],3),num(b[2],3),diff(a[2],b[2])].join(' | ')+' |');
}
fs.writeFileSync('comparison.csv',csv.join('\n')+'\n');
const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;');
function plot(file,title,series,unit){
 const max=Math.max(...series.flatMap(([,a,b])=>[a,b]));
 const width=850, height=130+series.length*53;
 const content=series.map(([label,a,b],i)=>{
  const y=94+i*53;
  return `<text x="22" y="${y+14}" font-size="15">${escape(label)}</text>`+
  [[a,'#94a5ba'],[b,'#13695e']].map(([v,color],j)=>{
   const w=v/max*550;
   return `<rect x="180" y="${y+j*21}" width="${w}" height="17" fill="${color}"/><text x="${186+w}" y="${y+13+j*21}" font-size="13">${num(v)} ${unit}</text>`;
  }).join('');
 }).join('\n');
 fs.writeFileSync(file,`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
<rect width="${width}" height="${height}" fill="#fff"/><g font-family="Arial,sans-serif" fill="#18283b">
<text x="22" y="35" font-size="24" font-weight="bold">${title}</text>
<text x="22" y="64" font-size="15" fill="#596d84">Abu-abu sebelum · hijau sesudah</text>
${content}</g></svg>\n`);
}
fs.mkdirSync('evidence/phase6',{recursive:true});
plot('evidence/phase6/p95-endpoint.svg','P95 baseline per endpoint',[...comparison].map(([k,v])=>[k,...v]),'ms');
plot('evidence/phase6/p95-skenario.svg','P95 per skenario',scenarios.map(s=>[s,timings(metrics(before,s))[1],timings(metrics(afterRoot(s),s))[1]]),'ms');
const header='| Skenario | Avg ms (Δ%) | p95 ms (Δ%) | Req/s (Δ%) | Error % | Request | Check lulus |\n|---|---:|---:|---:|---:|---:|---:|';
const endpointHeader=header.replace('| Avg','| Fitur | Avg').replace('|---|---:','|---|---|---:');
console.log(JSON.stringify({
 http:header+'\n'+httpRows.join('\n'),
 endpoint:endpointHeader+'\n'+endpointRows.join('\n'),
 resource:'| Skenario | Container | CPU mean % | CPU peak % | RAM peak MiB | Net RX KiB/s | Net TX KiB/s | Disk baca KiB/s | Disk tulis KiB/s |\n|---|---|---:|---:|---:|---:|---:|---:|---:|\n'+resource.join('\n'),
 sql:'| Query | Avg sebelum ms | Avg sesudah ms | Median sebelum ms | Median sesudah ms | Δ median |\n|---|---:|---:|---:|---:|---:|\n'+sqlRows.join('\n'),
}));
