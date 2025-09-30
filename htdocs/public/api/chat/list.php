<?php
declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');

session_name('BIOMESESSID');
session_set_cookie_params(['path'=>'/','httponly'=>true,'samesite'=>'Lax']);
session_start();

require __DIR__ . '/../../db.php';


$sinceId = isset($_GET['since_id']) ? (int)$_GET['since_id'] : 0;

if ($sinceId > 0) {
  $stmt = $pdo->prepare('SELECT id,user_id,author_name,body,created_at,deleted_at,deleted_by
                         FROM chat_messages WHERE id > ? ORDER BY id ASC');
  $stmt->execute([$sinceId]);
  $rows = $stmt->fetchAll();
  echo json_encode(['ok'=>true,'messages'=>$rows]); exit;
}

$stmt = $pdo->query('SELECT id,user_id,author_name,body,created_at,deleted_at,deleted_by
                     FROM chat_messages ORDER BY id DESC LIMIT 50');
$rows = $stmt->fetchAll();
$rows = array_reverse($rows);
echo json_encode(['ok'=>true,'messages'=>$rows]);
