<?php
declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');

session_name('BIOMESESSID');
session_set_cookie_params(['path'=>'/','httponly'=>true,'samesite'=>'Lax']);
session_start();

require __DIR__ . '/../../db.php';


$user = $_SESSION['user'] ?? null;
if (!$user) { http_response_code(401); echo json_encode(['ok'=>false,'error'=>'not_authenticated']); exit; }

$raw  = file_get_contents('php://input');
$in   = json_decode($raw, true) ?: [];
$body = trim((string)($in['body'] ?? ''));

if ($body === '' || mb_strlen($body) > 1000) {
  http_response_code(400); echo json_encode(['ok'=>false,'error'=>'bad_message']); exit;
}

$stmt = $pdo->prepare('SELECT created_at FROM chat_messages WHERE user_id=? ORDER BY id DESC LIMIT 1');
$stmt->execute([$user['id']]);
$last = $stmt->fetch();
if ($last && (time() - strtotime((string)$last['created_at'])) < 2) {
  http_response_code(429); echo json_encode(['ok'=>false,'error'=>'rate_limited']); exit;
}

$stmt = $pdo->prepare('INSERT INTO chat_messages (user_id,author_name,body) VALUES (?,?,?)');
$stmt->execute([$user['id'], $user['name'], $body]);

echo json_encode(['ok'=>true,'id'=>(int)$pdo->lastInsertId()]);
