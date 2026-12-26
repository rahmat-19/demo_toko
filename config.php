<?php
declare(strict_types=1);
$host=getenv('DB_HOST') ?: 'db';
$port=getenv('DB_PORT') ?: '3306';
$db=getenv('DB_DATABASE') ?: 'demo_toko';
$user=getenv('DB_USERNAME') ?: 'demo_toko';
$pass=getenv('DB_PASSWORD') ?: 'demo_toko_password';
try {
 $pdo=new PDO("mysql:host=$host;port=$port;dbname=$db;charset=utf8mb4",$user,$pass,[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION,PDO::ATTR_DEFAULT_FETCH_MODE=>PDO::FETCH_ASSOC,PDO::ATTR_EMULATE_PREPARES=>false]);
} catch(PDOException $e) { http_response_code(500); exit('Koneksi database gagal. Periksa config.php dan pastikan MySQL aktif. '.htmlspecialchars($e->getMessage())); }
