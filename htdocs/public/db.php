<?php


declare(strict_types=1);

$host = 'sql111.infinityfree.com';
$db   = 'if0_39846649_biomeunivers';
$user = 'if0_39846649';
$pass = 'TANK16jube'; // ton mot de passe InfinityFree

$dsn = "mysql:host={$host};dbname={$db};charset=utf8mb4";
$options = [
  PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
  PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
  PDO::ATTR_EMULATE_PREPARES   => false,
];

$pdo = new PDO($dsn, $user, $pass, $options);
