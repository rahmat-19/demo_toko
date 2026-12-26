import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';

const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
const optimized = process.argv.includes('--optimized');
const root = 'results/' + (optimized ? 'phase4/sql-after-' : 'phase3-') + stamp;
const out = (name, data) => {
  fs.mkdirSync(root+'/'+name.split('/').slice(0,-1).join('/'), {recursive:true});
  fs.writeFileSync(root+'/'+name, data);
};
const os = (cmd, args, input) => {
  const r=spawnSync(cmd,args,{input,encoding:'utf8',maxBuffer:32*1024*1024,timeout:120000});
  if(r.status!==0) throw Error(r.error || r.stderr || cmd+' failed');
  return r.stdout;
};
const mysql = (sql, admin=false, table=false) => os('docker',['compose','exec','-T','db','sh','-ec',
  admin ? 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysql -u root "$MYSQL_DATABASE" "$@"' :
    'MYSQL_PWD="$MYSQL_PASSWORD" exec mysql -u "$MYSQL_USER" "$MYSQL_DATABASE" "$@"',
  'mysql',...(table?['--table']:['--batch'])],sql+';\n');
const src=fs.readFileSync('index.php','utf8').split('\n');
const extract=line=>[...src[line-1].matchAll(/->(?:query|prepare)\((['"])(.*?)\1\)/g)].map(m=>m[2]);
const entries=[];
function add(feature,line,names,param){
  const statements=extract(line);
  names.forEach((id,i)=>{
    const original=statements[i];
    const sql=param===undefined?original:original.replaceAll('?',"'"+param+"'");
    if(!sql.startsWith('SELECT ') || sql.includes('FOR UPDATE')) throw Error(id);
    entries.push({id,feature,line,original,sql,param});
  });
}
if (optimized) {
 const cache=fs.readFileSync('category_cache.php','utf8').split('\n');
 for(const [id,needle] of [['categories','SELECT id,name FROM categories'],['category_revision','SELECT revision FROM category_cache_revision']]){
  const line=cache.findIndex(s=>s.includes(needle))+1;
  const sql=cache[line-1].match(/query\('([^']+)'\)/)[1];
  entries.push({id,feature:'Produk',line,file:'category_cache.php',original:sql,sql});
 }
 add('Transaksi',16,['product_options']);
 add('Transaksi',17,['customer_options']);
 add('Dashboard',23,['count_products','count_customers','count_sales','sum_sales','recent_sales']);
 const variants=[...src[23].matchAll(/'(SELECT p\.\*[^']+)'/g)].map(m=>m[1]);
 if(variants.length!==2) throw Error('Product query variants');
 for(const [i,id,param] of [[0,'product_list','%%'],[1,'product_search','%GENP0000001%']]){
  const original=variants[i];
  entries.push({id,feature:i?'Pencarian':'Produk',line:24,original,param,sql:original.replaceAll('?',"'"+param+"'")});
 }
 add('Transaksi',26,['sales_list']);
 add('Laporan',27,['daily_sales','top_products']);
} else {
 add('Semua GET HTML',13,['categories','product_options','customer_options']);
 add('Dashboard',18,['count_products','count_customers','count_sales','sum_sales','recent_sales']);
 add('Produk',19,['product_list'],'%%');
 add('Pencarian',19,['product_search'],'%GENP0000001%');
 add('Transaksi',21,['sales_list']);
 add('Laporan',22,['daily_sales','top_products']);
}
out('summary/queries.json',JSON.stringify(entries,null,2)+'\n');
out('summary/queries.sql',entries.map(q=>'-- '+q.id+' | '+(q.file||'index.php')+':'+q.line+'\n'+q.sql+';').join('\n\n')+'\n');
const tables=['categories','products','customers','sales','sale_details'];
const count=tables.map(t=>"SELECT '"+t+"' AS tabel, COUNT(*) AS records FROM "+t).join(' UNION ALL ');
const index=()=>tables.map(t=>mysql('SHOW INDEX FROM '+t));
const schema=()=>tables.map(t=>mysql('SHOW CREATE TABLE '+t));
const hashes=()=>['index.php','config.php','seed_data.php','database.sql','compose.yaml'].map(p=>p+' '+crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex')).join('\n');
const running=os('docker',['ps','--format','{{.Image}} {{.Names}}']);
if (/grafana\/k6|demo_toko-k6/.test(running)) throw Error('k6 masih aktif');
out('diagnostics/containers.txt',running);
const before=mysql(count);
const idx=index(), ddl=schema(), sha=hashes();
out('diagnostics/count-before.tsv',before);
out('diagnostics/source-before.txt',sha+'\n');
tables.forEach((t,i)=>{
  out('indexes/'+t+'.tsv',idx[i]); out('indexes/'+t+'-ddl.tsv',ddl[i]);
});
if(optimized){
 out('indexes/category_cache_revision.tsv',mysql('SHOW INDEX FROM category_cache_revision'));
 out('indexes/category_cache_revision-ddl.tsv',mysql('SHOW CREATE TABLE category_cache_revision'));
 const prior=JSON.parse(fs.readFileSync('results/phase3-20261226T090927Z/summary/queries.json','utf8'));
 const parity=[];
 for(const id of ['daily_sales','top_products','product_search']){
  const original=prior.find(q=>q.id===id).sql;
  const a=mysql(id==='top_products'?original.replace('ORDER BY qty DESC LIMIT','ORDER BY qty DESC,p.id LIMIT'):original);
  const b=mysql(entries.find(q=>q.id===id).sql);
  if(a!==b) throw Error('SQL result mismatch: '+id);
  parity.push(id+'\tidentik\t'+(a.trim().split('\n').length-1)+' rows');
 }
 for(const pattern of ['%Demo 1%','%GENP0000001%','%PRD%','%__%','%no-such-product-4e73%']){
  const original=prior.find(q=>q.id==='product_search').original;
  const changed=entries.find(q=>q.id==='product_search').original;
  const bind=sql=>sql.replaceAll('?',"'"+pattern+"'");
  if(mysql(bind(original))!==mysql(bind(changed))) throw Error('Search parity: '+pattern);
  parity.push('product_search '+pattern+'\tidentik\tJOIN, urutan, limit');
 }
 out('diagnostics/time-zone.tsv',mysql('SELECT @@session.time_zone, @@global.time_zone, @@system_time_zone'));
 out('summary/result-parity.tsv','query\tparity\trows\n'+parity.join('\n')+'\n');
}
const diag=phase=>{
 const queries=['SELECT VERSION(), @@performance_schema','SHOW FULL PROCESSLIST',
 "SHOW GLOBAL STATUS WHERE Variable_name IN ('Threads_connected','Threads_running','Created_tmp_tables','Created_tmp_disk_tables','Innodb_row_lock_current_waits','Innodb_row_lock_waits')",
 'SELECT COUNT(*) AS data_lock_waits FROM performance_schema.data_lock_waits',
 'SELECT NAME,ENABLED FROM performance_schema.setup_consumers WHERE NAME LIKE \'events_statements%\'',
 'SELECT LEFT(DIGEST_TEXT,220) AS digest, COUNT_STAR, ROUND(AVG_TIMER_WAIT/1e9,3) AS avg_ms, SUM_ROWS_EXAMINED, SUM_CREATED_TMP_TABLES, SUM_CREATED_TMP_DISK_TABLES FROM performance_schema.events_statements_summary_by_digest WHERE SCHEMA_NAME=DATABASE() ORDER BY SUM_TIMER_WAIT DESC LIMIT 15'];
 out('diagnostics/'+phase+'.txt',queries.map(sql=>sql+';\n'+mysql(sql,true,true)).join('\n'));
};
diag('before');
for(const q of entries){
 const plan=mysql('EXPLAIN '+q.sql);
 const analyzed=mysql('EXPLAIN ANALYZE '+q.sql);
 out('explain/'+q.id+'.tsv',plan);
 out('explain-analyze/'+q.id+'.txt',analyzed.replaceAll('\\n','\n'));
 const run='SET @t=NOW(6); '+q.sql+"; SELECT CONCAT('PHASE3_MS=',TIMESTAMPDIFF(MICROSECOND,@t,NOW(6))/1000)";
 const repeats=mysql(Array(6).fill(run).join('; '));
 const ms=[...repeats.matchAll(/^PHASE3_MS=([\d.]+)$/gm)].map(m=>Number(m[1]));
 if(ms.length!==6) throw Error('Timing '+q.id);
 out('query-timing/'+q.id+'.tsv','run\tms\n'+ms.slice(1).map((v,i)=>(i+1)+'\t'+v).join('\n')+'\n');
}
const routes=[
 ['dashboard','page=dashboard','<h1>Dashboard</h1>'],['products','page=products','<h1>Data Produk</h1>'],
 ['search','page=products&q=GENP0000001','<td>GENP0000001</td>'],['sales','page=sales','<h1>Transaksi Penjualan</h1>'],
 ['reports','page=reports','<h1>Laporan Penjualan</h1>']
];
const fetchPage=(route,marker)=>{
 const body=os('curl',['-fsS','--max-time','15','-w','\n%{http_code}','http://localhost:8080/index.php?'+route]);
 if(!body.endsWith('\n200') || !body.includes(marker)) throw Error(route);
};
const settings=()=>mysql('SELECT @@global.general_log AS general_log, @@global.log_output AS log_output',true);
const original=settings();
out('general-log/settings-before.tsv',original);
const [enabled,dest]=original.trim().split('\n')[1].split('\t');
if(!/^[01]$/.test(enabled)||!/^(?:FILE|TABLE|NONE)(?:,(?:FILE|TABLE))*$/.test(dest)) throw Error('Unknown settings');
const value=sql=>mysql(sql,true).trim().split('\n')[1];
const results=['feature\tthread_id\tqueries\trepeated\tstart\tend'];
const finish=()=>{
 mysql("SET GLOBAL log_output='"+dest+"'; SET GLOBAL general_log="+enabled,true);
 const restored=settings();
 out('general-log/settings-after.tsv',restored);
 if(restored!==original) throw Error('General Log restoration mismatch');
};
let active=false;
for(const signal of ['SIGINT','SIGTERM','SIGHUP']) process.on(signal,()=>{if(active)finish();process.exit(1);});
try{
 active=true;
 mysql("SET GLOBAL log_output='TABLE'; SET GLOBAL general_log=ON",true);
 for(const [name,route,marker] of routes){
  if(optimized) fetchPage(route,marker);
  const start=value('SELECT NOW(6) AS t');
  fetchPage(route,marker);
  const end=value('SELECT NOW(6) AS t');
  const where="event_time BETWEEN '"+start+"' AND '"+end+"'";
  const anchor=optimized ? entries.find(q=>q.id===({dashboard:'count_products',products:'category_revision',search:'category_revision',sales:'product_options',reports:'daily_sales'}[name])).sql : 'SELECT id,name FROM categories ORDER BY name';
  const encoded=Buffer.from(anchor).toString('hex');
  const threads=mysql("SELECT DISTINCT thread_id FROM mysql.general_log WHERE "+where+" AND command_type IN ('Query','Execute') AND argument=0x"+encoded,true).trim().split('\n').slice(1);
  if(threads.length!==1 || !/^\d+$/.test(threads[0])) throw Error('Thread attribution '+name);
  const sql="SELECT event_time,thread_id,command_type,argument FROM mysql.general_log WHERE "+where+" AND thread_id="+threads[0]+" AND command_type IN ('Query','Prepare','Execute') ORDER BY event_time";
  const log=mysql(sql,true);
  out('general-log/'+name+'.sql',sql+';\n');
  out('general-log/'+name+'.tsv',log);
  const counts={};
  for(const row of log.trim().split('\n').slice(1)){
   const [, , type, argument]=row.split('\t');
   if(['Query','Execute'].includes(type)&&/^SELECT /i.test(argument)) counts[argument]=(counts[argument]||0)+1;
  }
  results.push([name,threads[0],Object.values(counts).reduce((a,b)=>a+b,0),Object.values(counts).filter(n=>n>1).length,start,end].join('\t'));
 }
}finally{ if(active){finish();active=false;} }
out('query-count/requests.tsv',results.join('\n')+'\n');
diag('after');
const after=mysql(count), idxAfter=index(), ddlAfter=schema(), shaAfter=hashes();
out('diagnostics/count-after.tsv',after);
out('diagnostics/source-after.txt',shaAfter+'\n');
for(const [name,route,marker] of routes)fetchPage(route,marker);
const structural=rows=>rows.map(file=>file.trim().split('\n').map(line=>line.split('\t').filter((_,i)=>i!==6).join('\t')).join('\n'));
if(before!==after || sha!==shaAfter || JSON.stringify(ddl)!==JSON.stringify(ddlAfter) ||
 JSON.stringify(structural(idx))!==JSON.stringify(structural(idxAfter))) throw Error('Invariant changed');
out('summary/validation.txt','5 endpoint HTTP 200 + penanda konten valid\nCOUNT identik\nSHA-256 source identik\nDefinisi tabel dan indeks identik\nGeneral Log dipulihkan\n');
console.log(root);
