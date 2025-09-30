<?php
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
if (!$eventId) { echo json_encode(['ok'=>false,'error'=>'missing event_id']); exit; }

// event + catalog (pour récupérer code/titre + deltas)
$st = $pdo->prepare("
  SELECT e.id, e.status, e.title_override, e.catalog_id,
         c.code, c.title AS def_title,
         c.energy_delta, c.biodiv_delta, c.food_delta,
         c.social_delta, c.resilience_delta, c.tech_delta
  FROM world_events e
  JOIN world_event_catalog c ON c.id = e.catalog_id
  WHERE e.id = ?
");
$st->execute([$eventId]);
$ev = $st->fetch(PDO::FETCH_ASSOC);
if (!$ev) { echo json_encode(['ok'=>false,'error'=>'not_found']); exit; }

try {
  $pdo->beginTransaction();

  // Passe l’event en "active" (idempotent)
  if ($ev['status'] !== 'active') {
    $pdo->prepare("UPDATE world_events SET status='active' WHERE id=?")->execute([$eventId]);
  }

  // Push dans l'inbox de TOUTES les personnes role=explorer (idempotent)
  $title = $ev['title_override'] ?: ($ev['def_title'] ?: $ev['code']);
  $message = 'Événement ' . ($ev['code'] ?? 'Monde');

  $users = $pdo->query("SELECT id FROM users WHERE TRIM(LOWER(role))='explorer'")
               ->fetchAll(PDO::FETCH_COLUMN) ?: [];

  $inserted = 0;
  if ($users) {
    // IMPORTANT : placeholders positionnels (pas de doublons)
    $sql = "
      INSERT INTO player_event_inbox
        (user_id, event_id, title, message,
         energy_delta, biodiv_delta, food_delta, social_delta, resilience_delta, tech_delta)
      SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
      WHERE NOT EXISTS (
        SELECT 1 FROM player_event_inbox i WHERE i.user_id = ? AND i.event_id = ?
      )
    ";
    $ins = $pdo->prepare($sql);
    foreach ($users as $uid) {
      $params = [
        (int)$uid, (int)$eventId, $title, $message,
        (int)$ev['energy_delta'], (int)$ev['biodiv_delta'], (int)$ev['food_delta'],
        (int)$ev['social_delta'], (int)$ev['resilience_delta'], (int)$ev['tech_delta'],
        (int)$uid, (int)$eventId
      ];
      $ins->execute($params);
      $inserted += $ins->rowCount();
    }
  }

  $pdo->commit();
  echo json_encode(['ok'=>true,'pushed'=>$inserted]);
} catch (Throwable $e) {
  $pdo->rollBack();
  echo json_encode(['ok'=>false,'error'=>$e->getMessage()]);
}
