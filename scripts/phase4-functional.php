<?php
declare(strict_types=1);
require getcwd().'/config.php';
require getcwd().'/category_cache.php';

if (getenv('DB_DATABASE') !== 'demo_toko_phase4_test') {
    throw new RuntimeException('Gunakan hanya skema uji Phase 4');
}
function verify(bool $ok, string $label): void {
    if (!$ok) {
        throw new RuntimeException($label);
    }
    echo "PASS\t$label\n";
}
function request(string $query, array $form = [], string $cookie = ''): array {
    $options = ['ignore_errors' => true, 'follow_location' => 0, 'timeout' => 10];
    if ($form) {
        $options += ['method'=>'POST','content'=>http_build_query($form)];
        $options['header'] = "Content-Type: application/x-www-form-urlencoded\r\nCookie: $cookie";
    }
    $body = file_get_contents('http://127.0.0.1:8094/index.php?'.$query, false, stream_context_create(['http'=>$options]));
    return [$body, implode("\n", $http_response_header)];
}
function state(PDO $pdo, int $id): array {
    $row=$pdo->query("SELECT stock,(SELECT COUNT(*) FROM sales) sales_n,(SELECT COUNT(*) FROM sale_details) details_n FROM products WHERE id=$id")->fetch();
    return array_map('intval', $row);
}
[$page,$headers]=request('page=sales');
verify(str_contains($headers,'200 OK'), 'form transaksi HTTP 200');
preg_match('/Set-Cookie: (PHPSESSID=[^;\s]+)/i',$headers,$cookie);
preg_match('/name="csrf" value="([^"]+)"/',$page,$csrf);
verify(isset($cookie[1],$csrf[1]),'cookie sesi dan token CSRF tersedia');
$product=$pdo->query('SELECT id,sku,price FROM products WHERE stock>=3 ORDER BY id LIMIT 1')->fetch();
$id=(int)$product['id'];
$form=['csrf'=>$csrf[1],'action'=>'create_sale','product_id'=>$id,'customer_id'=>0,'qty'=>1];
$before=state($pdo,$id);
[, $response]=request('page=sales',$form,$cookie[1]);
verify(str_contains($response,'302 Found') && str_contains($response,'Transaksi+berhasil'),'stok cukup menghasilkan redirect sukses');
$after=state($pdo,$id);
verify($after===['stock'=>$before['stock']-1,'sales_n'=>$before['sales_n']+1,'details_n'=>$before['details_n']+1],'stok -1, sales +1, detail +1');
$sale=$pdo->query('SELECT s.customer_id,s.total_amount,d.product_id,d.qty,d.price,d.subtotal FROM sales s JOIN sale_details d ON d.sale_id=s.id ORDER BY s.id DESC LIMIT 1')->fetch();
verify($sale['customer_id']===null && (int)$sale['product_id']===$id && (int)$sale['qty']===1 &&
    $sale['total_amount']===$product['price'] && $sale['subtotal']===$product['price'] &&
    $sale['price']===$product['price'],'FK, qty dan nilai transaksi konsisten');
[, $response]=request('page=sales',array_replace($form,['qty'=>$after['stock']+1]),$cookie[1]);
verify(str_contains($response,'Stok+tidak+cukup') && state($pdo,$id)===$after,'stok kurang ditolak, hash keadaan logis tetap sama');
$stock=$after['stock'];
$sku=$pdo->quote($product['sku']);
$pdo->exec("ALTER TABLE products ADD CONSTRAINT phase4_test_rollback CHECK (sku<>$sku OR stock>=$stock)");
try {
    [, $response]=request('page=sales',$form,$cookie[1]);
    verify(str_contains($response,'phase4_test_rollback') && state($pdo,$id)===$after,'kesalahan UPDATE setelah INSERT membatalkan stok, header dan detail');
} finally {
    $pdo->exec('ALTER TABLE products DROP CHECK phase4_test_rollback');
}

$pdo->exec("UPDATE categories SET name='Phase4 cache awal' WHERE id=1");
$path=sys_get_temp_dir().'/demo-toko-categories-'.hash('sha256',(string)getenv('DB_DATABASE')).'.json';
if(is_file($path))unlink($path);
$t=hrtime(true);
[$cold]=request('page=products');
$coldMs=(hrtime(true)-$t)/1e6;
$payload=file_get_contents($path);
$inode=fileinode($path);
verify(str_contains($cold,'Phase4 cache awal') && json_decode($payload,true)['expires']>time(),'cold cache mengisi file dengan TTL aktif');
$t=hrtime(true);
[$warm]=request('page=products');
$warmMs=(hrtime(true)-$t)/1e6;
clearstatcache(true,$path);
verify(str_contains($warm,'Phase4 cache awal') && file_get_contents($path)===$payload && fileinode($path)===$inode,
    'warm cache memakai payload dan inode yang sama');
$pdo->exec("UPDATE categories SET name='Phase4 cache baru' WHERE id=1");
[$new]=request('page=products');
verify(str_contains($new,'Phase4 cache baru') && json_decode(file_get_contents($path),true)['revision']!==json_decode($payload,true)['revision'],'perubahan kategori memicu cache miss dan revision baru');
$pdo->exec("INSERT INTO categories(name) VALUES ('Phase4 cache insert')");
$categoryId=(int)$pdo->lastInsertId();
[$inserted]=request('page=products');
verify(str_contains($inserted,'Phase4 cache insert'),'INSERT kategori terlihat setelah invalidasi');
$pdo->exec("DELETE FROM categories WHERE id=$categoryId");
[$deleted]=request('page=products');
verify(!str_contains($deleted,'Phase4 cache insert'),'DELETE kategori terlihat setelah invalidasi');
unlink($path);
cachedCategories($pdo,1);
$old=json_decode(file_get_contents($path),true);
sleep(2);
cachedCategories($pdo,1);
verify(json_decode(file_get_contents($path),true)['expires']>$old['expires'],'cache kedaluwarsa dan terisi ulang');
printf("SAMPLE\tcold GET %.3f ms\twarm GET %.3f ms\n",$coldMs,$warmMs);
