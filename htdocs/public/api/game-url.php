<?php


declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');

session_name('BIOMESESSID');
session_set_cookie_params(['path' => '/', 'httponly' => true, 'samesite' => 'Lax']);
session_start();

$config = require __DIR__ . '/../config.prod.php';   // adapte si besoin
$secret = (string)($config['SECRET'] ?? '');
if (!isset($_SESSION['user']) || !$secret) { http_response_code(401); echo json_encode(['ok'=>false]); exit; }

$userId = (int)$_SESSION['user']['id'];
$exp = time() + 1800;
$sig = hash_hmac('sha256', $userId.'|'.$exp, $secret);

$query = http_build_query(['uid'=>$userId,'exp'=>$exp,'sig'=>$sig,'api'=>'/public/biome.php']);
$url   = '/public/game/?'.$query;

echo json_encode(['ok'=>true,'url'=>$url]);
