<?php


declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');

session_name('BIOMESESSID');
session_set_cookie_params(['path' => '/', 'httponly' => true, 'samesite' => 'Lax']);
session_start();

require __DIR__ . '/../../db.php'; // <-- chemin vers db.php
$raw = file_get_contents('php://input');
$in  = json_decode($raw, true);
if (!is_array($in)) { http_response_code(400); echo json_encode(['ok'=>false,'error'=>'bad_json']); exit; }

$email    = trim((string)($in['email'] ?? ''));
$password = (string)($in['password'] ?? '');

if ($email === '' || $password === '') { http_response_code(400); echo json_encode(['ok'=>false,'error'=>'missing_fields']); exit; }

$stmt = $pdo->prepare('SELECT id, name, email, password_hash, role FROM users WHERE email = ? LIMIT 1');
$stmt->execute([$email]);
$user = $stmt->fetch(PDO::FETCH_ASSOC);
if (!$user || !password_verify($password, $user['password_hash'])) {
  http_response_code(401);
  echo json_encode(['ok'=>false,'error'=>'invalid_credentials']);
  exit;
}

$_SESSION['user'] = [
  'id'   => (int)$user['id'],
  'name' => (string)$user['name'],
  'email'=> (string)$user['email'],
  'role' => (string)$user['role'],
];

echo json_encode(['ok'=>true, 'user'=>$_SESSION['user']]);
