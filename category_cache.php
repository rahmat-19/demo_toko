<?php
declare(strict_types=1);

function cachedCategories(PDO $pdo, int $ttl = 60): array
{
    $revision = $pdo->query('SELECT revision FROM category_cache_revision WHERE id=1')->fetchColumn();
    if (!is_string($revision) || $revision === '') {
        throw new RuntimeException('Revisi cache kategori tidak tersedia');
    }
    $path = sys_get_temp_dir() . '/demo-toko-categories-' . hash('sha256', (string) getenv('DB_DATABASE')) . '.json';
    $payload = is_file($path) ? json_decode((string) @file_get_contents($path), true) : null;
    if (is_array($payload) && ($payload['revision'] ?? null) === $revision
        && ($payload['expires'] ?? 0) > time() && is_array($payload['rows'] ?? null)) {
        return $payload['rows'];
    }

    $rows = $pdo->query('SELECT id,name FROM categories ORDER BY name')->fetchAll();
    $temp = tempnam(sys_get_temp_dir(), 'demo-toko-categories-');
    if ($temp !== false) {
        try {
            $encoded = json_encode(['revision' => $revision, 'expires' => time() + $ttl, 'rows' => $rows], JSON_THROW_ON_ERROR);
            if (file_put_contents($temp, $encoded) !== false) {
                rename($temp, $path);
            }
        } finally {
            if (is_file($temp)) {
                unlink($temp);
            }
        }
    }
    return $rows;
}
