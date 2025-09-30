<?php
// /public/api/events/finish.php
declare(strict_types=1);
session_name('BIOMESESSID');
if (session_status() === PHP_SESSION_NONE) session_start();
header('Content-Type: application/json; charset=utf-8');

$role = $_SESSION['user']['role'] ?? ($_SESSION['auth']['user']['role'] ?? '');
if (!in_array(strtolower((string)$role), ['admin','explorer_master'], true)) {
  echo json_encode(['ok'=>false,'error'=>'forbidden']); exit;
}

require_once __DIR__ . '/../../db.php';

$in = json_decode(file_get_contents('php://input'), true) ?: [];
$eventId = (int)($in['event_id'] ?? 0);
if (!$eventId) { echo json_encode(['ok'=>false,'error'=>'missing_event_id']); exit; }

$st = $pdo->prepare("UPDATE world_events SET status='finished' WHERE id=:id");
$st->execute([':id'=>$eventId]);

echo json_encode(['ok'=>true]);
