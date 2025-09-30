<?php


declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');

session_name('BIOMESESSID');
session_set_cookie_params(['path' => '/', 'httponly' => true, 'samesite' => 'Lax']);
session_start();

require __DIR__ . '/../../db.php';

$raw = file_get_contents('php://input');
$in  = json_decode($raw, true);
if (!is_array($in)) { http_response_code(400); echo json_encode(['ok'=>false,'error'=>'bad_json']); exit; }

$name     = trim((string)($in['name'] ?? ''));
$email    = trim((string)($in['email'] ?? ''));
$password = (string)($in['password'] ?? '');

if ($name==='' || $email==='' || $password==='') { http_response_code(400); echo json_encode(['ok'=>false,'error'=>'missing_fields']); exit; }

$exists = $pdo->prepare('SELECT id FROM users WHERE email = ? LIMIT 1');
$exists->execute([$email]);
if ($exists->fetch()) { http_response_code(409); echo json_encode(['ok'=>false,'error'=>'email_exists']); exit; }

$hash = password_hash($password, PASSWORD_BCRYPT);
$ins  = $pdo->prepare('INSERT INTO users (name,email,password_hash,role,is_active,created_at,updated_at) VALUES (?,?,?,?,1,NOW(),NOW())');
$ins->execute([$name,$email,$hash,'explorer']);

$id = (int)$pdo->lastInsertId();
$_SESSION['user'] = ['id'=>$id,'name'=>$name,'email'=>$email,'role'=>'explorer'];

echo json_encode(['ok'=>true, 'user'=>$_SESSION['user']]);
