<?php
// /public/api/events/events_create.php
declare(strict_types=1);
session_name('BIOMESESSID');
if (session_status() === PHP_SESSION_NONE) session_start();
header('Content-Type: application/json; charset=utf-8');

$role = $_SESSION['user']['role'] ?? ($_SESSION['auth']['user']['role'] ?? '');
if (!in_array($role, ['admin','explorer_master'], true)) {
  echo json_encode(['ok'=>false,'error'=>'forbidden']); exit;
}

require_once __DIR__ . '/../../db.php';

$in = json_decode(file_get_contents('php://input'), true) ?: [];
$catalog_id = (int)($in['catalog_id'] ?? 0);
$title      = trim((string)($in['title'] ?? ''));

if (!$catalog_id || $title === '') { echo json_encode(['ok'=>false,'error'=>'missing fields']); exit; }

$st = $pdo->prepare("INSERT INTO world_events (catalog_id, title_override, status, created_by, created_at)
                     VALUES (:c, :t, 'planned', :u, NOW())");
$st->execute([
  ':c' => $catalog_id,
  ':t' => $title,
  ':u' => (int)($_SESSION['auth']['user']['id'] ?? 0),
]);

echo json_encode(['ok'=>true,'id'=>(int)$pdo->lastInsertId()]);
