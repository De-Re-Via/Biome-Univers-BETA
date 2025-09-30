<?php


declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');
session_name('BIOMESESSID');
session_set_cookie_params(['path' => '/', 'httponly' => true, 'samesite' => 'Lax']);
session_start();

echo json_encode([
  'ok'   => isset($_SESSION['user']),
  'user' => $_SESSION['user'] ?? null
]);
