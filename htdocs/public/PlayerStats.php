<?php
declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');

/* Session identique à /public/api/auth/me.php */
session_name('BIOMESESSID');
session_set_cookie_params(['path'=>'/','httponly'=>true,'samesite'=>'Lax']);
if (session_status() === PHP_SESSION_NONE) session_start();

/* DB */
require __DIR__ . '/db.php'; // doit définir $pdo (PDO)
$pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

function clamp100($v){ $n=(int)$v; return max(0, min(100, $n)); }
function ok(array $d=[]){ echo json_encode(['ok'=>true]+$d, JSON_UNESCAPED_UNICODE); exit; }

/* User côté site (pas l'iframe). debug_uid pour test direct si besoin */
$userId = 0;
if (!empty($_GET['debug_uid'])) {
  $userId = (int)$_GET['debug_uid'];
} elseif (!empty($_SESSION['user']['id'])) {
  $userId = (int)$_SESSION['user']['id'];
} elseif (!empty($_SESSION['auth']['user']['id'])) {
  $userId = (int)$_SESSION['auth']['user']['id'];
}

if (isset($_GET['debug'])) {
  // mini diag lisible
  ok([
    'debug'=>[
      'session_name'=>session_name(),
      'userId_detected'=>$userId,
    ]
  ]);
}

if ($userId <= 0) ok(['state'=>null]);

try {
  $st = $pdo->prepare("
    SELECT energy, biodiv, food, social, resilience, tech, updated_at
    FROM biome_state
    WHERE user_id = :uid
    ORDER BY updated_at DESC, cycle DESC
    LIMIT 1
  ");
  $st->execute([':uid'=>$userId]);
  $row = $st->fetch(PDO::FETCH_ASSOC);

  if (!$row) ok(['state'=>null]);

  $state = [
    'energy'     => clamp100($row['energy'] ?? 0),
    'biodiv'     => clamp100($row['biodiv'] ?? 0),
    'food'       => clamp100($row['food'] ?? 0),
    'social'     => clamp100($row['social'] ?? 0),
    'resilience' => clamp100($row['resilience'] ?? 0),
    'tech'       => clamp100($row['tech'] ?? 0),
    'updated_at' => (string)($row['updated_at'] ?? ''),
  ];
  ok(['state'=>$state]);
} catch (Throwable $e) {
  ok(['state'=>null]);
}
