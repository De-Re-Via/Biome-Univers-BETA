<?php
declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');

session_name('BIOMESESSID');
session_set_cookie_params(['path'=>'/','httponly'=>true,'samesite'=>'Lax']);
session_start();

require __DIR__ . '/../../db.php';

$user = $_SESSION['user'] ?? null;
if (!$user) {
  http_response_code(401);
  echo json_encode(['ok'=>false,'error'=>'not_authenticated']);
  exit;
}

$in = json_decode(file_get_contents('php://input'), true) ?: [];
$id = (int)($in['id'] ?? 0);
if ($id <= 0) {
  http_response_code(400);
  echo json_encode(['ok'=>false,'error'=>'bad_id']);
  exit;
}

// Récup auteur du message
$stmt = $pdo->prepare('SELECT user_id FROM chat_messages WHERE id = ? LIMIT 1');
$stmt->execute([$id]);
$row = $stmt->fetch();
if (!$row) {
  http_response_code(404);
  echo json_encode(['ok'=>false,'error'=>'not_found']);
  exit;
}

$ownerId = (int)$row['user_id'];

// Rôles : moderateurs = admin OU explorer_master
$role = strtolower((string)($user['role'] ?? ''));
$isModerator = (strpos($role, 'admin') !== false) || (strpos($role, 'explorer_master') !== false);

$canDelete = $isModerator || ((int)$ownerId === (int)$user['id']);
if (!$canDelete) {
  http_response_code(403);
  echo json_encode(['ok'=>false,'error'=>'forbidden']);
  exit;
}

// Soft delete
$upd = $pdo->prepare('UPDATE chat_messages
  SET body="(message supprimé)", deleted_at=NOW(), deleted_by=?
  WHERE id=?');
$upd->execute([(int)$user['id'], $id]);

echo json_encode(['ok'=>true]);
