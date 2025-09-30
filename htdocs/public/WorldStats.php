<?php
declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');

session_name('BIOMESESSID');
if (session_status() === PHP_SESSION_NONE) session_start();

require __DIR__ . '/db.php'; // $pdo
$pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

function clamp100($v){ $n = (int)round($v); return max(0, min(100, $n)); }
function ok(array $d=[]){ echo json_encode(['ok'=>true]+$d, JSON_UNESCAPED_UNICODE); exit; }

/**
 * Sous-ensemble "latest by user" sans colonne id :
 * On prend la ligne s telle qu'il n'existe PAS de s2 du même user
 * avec un (updated_at, cycle) strictement plus récent.
 */
$latestPerUserSQL = "
  SELECT s.user_id, s.energy, s.biodiv, s.food, s.social, s.resilience, s.tech, s.updated_at, s.cycle
  FROM biome_state s
  WHERE NOT EXISTS (
    SELECT 1
    FROM biome_state s2
    WHERE s2.user_id = s.user_id
      AND (
        s2.updated_at > s.updated_at
        OR (s2.updated_at = s.updated_at AND s2.cycle > s.cycle)
      )
  )
";

try {
  // 1) Récupère toutes les dernières lignes (une par user)
  $rows = $pdo->query($latestPerUserSQL)->fetchAll(PDO::FETCH_ASSOC) ?: [];

  $count = count($rows);
  $avg   = ['energy'=>0,'biodiv'=>0,'food'=>0,'social'=>0,'resilience'=>0,'tech'=>0];
  $updated = '';

  if ($count > 0) {
    $sum = ['energy'=>0,'biodiv'=>0,'food'=>0,'social'=>0,'resilience'=>0,'tech'=>0];
    foreach ($rows as $r) {
      $sum['energy']     += (int)$r['energy'];
      $sum['biodiv']     += (int)$r['biodiv'];
      $sum['food']       += (int)$r['food'];
      $sum['social']     += (int)$r['social'];
      $sum['resilience'] += (int)$r['resilience'];
      $sum['tech']       += (int)$r['tech'];
      if ($updated === '' || $r['updated_at'] > $updated) $updated = $r['updated_at'];
    }
    foreach ($avg as $k=>$_) $avg[$k] = clamp100($sum[$k] / $count);
  }

  if (isset($_GET['debug'])) {
    ok([
      'players_count' => $count,
      'latest_samples'=> array_slice($rows, 0, 5),
      'final'         => $avg,
      'updated_at'    => $updated
    ]);
  }

  ok([
    'final'      => $avg,       // valeurs à afficher
    'updated_at' => $updated,   // info "Dernière mise à jour"
  ]);
} catch (Throwable $e) {
  ok(['final'=>['energy'=>0,'biodiv'=>0,'food'=>0,'social'=>0,'resilience'=>0,'tech'=>0], 'updated_at'=>'']);
}
