<?php
// /public/api/events/bootstrap.php
declare(strict_types=1);
session_name('BIOMESESSID');
if (session_status() === PHP_SESSION_NONE) session_start();
header('Content-Type: application/json; charset=utf-8');

$role = $_SESSION['user']['role'] ?? ($_SESSION['auth']['user']['role'] ?? '');
if (!in_array(strtolower((string)$role), ['admin','explorer_master'], true)) {
  echo json_encode(['ok'=>false,'error'=>'forbidden']); exit;
}
require_once __DIR__ . '/../../db.php';

// catalog
$st = $pdo->query("SELECT id, code, title FROM world_event_catalog ORDER BY code ASC");
$catalog = $st->fetchAll(PDO::FETCH_ASSOC) ?: [];

// events (hors finished)
$sql = "
SELECT e.id, e.catalog_id, e.title_override, e.status, e.created_at,
       c.code AS def_code, c.title AS def_title
FROM world_events e
JOIN world_event_catalog c ON c.id = e.catalog_id
WHERE e.status <> 'finished'
ORDER BY e.created_at DESC, e.id DESC
";
$events = $pdo->query($sql)->fetchAll(PDO::FETCH_ASSOC) ?: [];

echo json_encode(['ok'=>true,'catalog'=>$catalog,'events'=>$events]);
