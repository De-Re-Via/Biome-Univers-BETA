<?php
declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');

// ------- Session / Auth -------
session_name('BIOMESESSID');                // même nom que ton site
session_set_cookie_params(['path'=>'/','httponly'=>true,'samesite'=>'Lax']);
session_start();

if (!isset($_SESSION['user']['id'])) {
  http_response_code(401);
  echo json_encode(['ok'=>false,'error'=>'unauthorized']);
  exit;
}
$userId = (int)$_SESSION['user']['id'];

// ------- DB -------
require __DIR__ . '/db.php'; // doit fournir $pdo (PDO MySQL)
$pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

// ------- Helpers -------
function ok($data = []) { echo json_encode(['ok'=>true] + $data, JSON_UNESCAPED_UNICODE); exit; }
function fail(int $code, string $err){ http_response_code($code); echo json_encode(['ok'=>false,'error'=>$err]); exit; }
function clampInt($v, int $min, int $max): int {
  $v = (int)$v; if ($v<$min) $v=$min; if ($v>$max) $v=$max; return $v;
}

// ------- Routes -------
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

if ($method === 'GET') {

  // 1) Appliquer AUTOMATIQUEMENT les events en attente (méthode 1)
  $pdo->beginTransaction();
  try {
    // S’assurer qu’une ligne biome_state existe
    $pdo->prepare("
      INSERT IGNORE INTO biome_state(user_id,cycle,energy,biodiv,food,social,resilience,tech,board,version,updated_at)
      VALUES(?,1,50,50,50,50,50,50,NULL,1,NOW())
    ")->execute([$userId]);

    // Lire les events non appliqués
    $q = $pdo->prepare("
      SELECT id, event_id, title, message,
             COALESCE(energy_delta,0)      AS de,
             COALESCE(biodiv_delta,0)      AS db,
             COALESCE(food_delta,0)        AS df,
             COALESCE(social_delta,0)      AS ds,
             COALESCE(resilience_delta,0)  AS dr,
             COALESCE(tech_delta,0)        AS dt
      FROM player_event_inbox
      WHERE user_id = ?
        AND (applied_at IS NULL OR applied_at='0000-00-00 00:00:00')
      FOR UPDATE
    ");
    $q->execute([$userId]);
    $rows = $q->fetchAll(PDO::FETCH_ASSOC);

    $notifications = [];
    if ($rows) {
      // Somme des deltas
      $sum = ['de'=>0,'db'=>0,'df'=>0,'ds'=>0,'dr'=>0,'dt'=>0];
      $ids = [];
      foreach ($rows as $r) {
        $sum['de'] += (int)$r['de'];
        $sum['db'] += (int)$r['db'];
        $sum['df'] += (int)$r['df'];
        $sum['ds'] += (int)$r['ds'];
        $sum['dr'] += (int)$r['dr'];
        $sum['dt'] += (int)$r['dt'];
        $ids[] = (int)$r['id'];

        $notifications[] = [
          'title'   => $r['title']   ?: 'Événement',
          'message' => $r['message'] ?: '',
          'deltas'  => [
            'energy'=>(int)$r['de'], 'biodiv'=>(int)$r['db'], 'food'=>(int)$r['df'],
            'social'=>(int)$r['ds'], 'resilience'=>(int)$r['dr'], 'tech'=>(int)$r['dt']
          ],
          'event_id'=>(int)$r['event_id'],
          'inbox_id'=>(int)$r['id'],
        ];
      }

      // Applique sur biome_state (borné 0..100)
      $pdo->prepare("
        UPDATE biome_state SET
          energy     = LEAST(100, GREATEST(0, energy     + ?)),
          biodiv     = LEAST(100, GREATEST(0, biodiv     + ?)),
          food       = LEAST(100, GREATEST(0, food       + ?)),
          social     = LEAST(100, GREATEST(0, social     + ?)),
          resilience = LEAST(100, GREATEST(0, resilience + ?)),
          tech       = LEAST(100, GREATEST(0, tech       + ?)),
          updated_at = NOW()
        WHERE user_id = ?
      ")->execute([$sum['de'],$sum['db'],$sum['df'],$sum['ds'],$sum['dr'],$sum['dt'],$userId]);

      // Marque appliqué
      $in = implode(',', array_fill(0, count($ids), '?'));
      $mark = $pdo->prepare("UPDATE player_event_inbox SET applied_at = NOW() WHERE id IN ($in)");
      $mark->execute($ids);
    }

    // 2) Lire l’état final et renvoyer
    $sql = "SELECT user_id, cycle, energy, biodiv, food, social, resilience, tech, board, version, updated_at
            FROM biome_state
            WHERE user_id = ?
            ORDER BY updated_at DESC, user_id DESC
            LIMIT 1";
    $st = $pdo->prepare($sql);
    $st->execute([$userId]);
    $row = $st->fetch(PDO::FETCH_ASSOC);

    if (!$row) {
      $pdo->commit();
      ok(['state'=>[
        'user_id'=>$userId,'cycle'=>1,
        'energy'=>50,'biodiv'=>50,'food'=>50,'social'=>50,'resilience'=>50,'tech'=>50,
        'board'=>null,'version'=>1,'updated_at'=>null
      ], 'notifications'=>$notifications]);
    }

    $board = null;
    if (!empty($row['board'])) {
      $tmp = json_decode($row['board'], true);
      if (json_last_error() === JSON_ERROR_NONE) $board = $tmp;
    }

    $pdo->commit();
    ok([
      'state'=>[
        'user_id'=>(int)$row['user_id'],
        'cycle'  =>(int)$row['cycle'],
        'energy' =>(int)$row['energy'],
        'biodiv' =>(int)$row['biodiv'],
        'food'   =>(int)$row['food'],
        'social' =>(int)$row['social'],
        'resilience'=>(int)$row['resilience'],
        'tech'   =>(int)$row['tech'],
        'board'  =>$board,
        'version'=>(int)($row['version'] ?? 1),
        'updated_at'=>$row['updated_at'] ?? null
      ],
      'notifications'=>$notifications
    ]);

  } catch (Throwable $e) {
    $pdo->rollBack();
    fail(500, $e->getMessage());
  }
}

if ($method === 'POST') {
  $raw = file_get_contents('php://input');
  $in  = json_decode($raw, true);
  if (!is_array($in)) fail(400, 'bad_json');

  $axes = $in['axes'] ?? $in;
  $cycle      = max(0, (int)($in['cycle'] ?? 0));
  $energy     = clampInt($axes['energy']     ?? 50, 0, 100);
  $biodiv     = clampInt($axes['biodiv']     ?? 50, 0, 100);
  $food       = clampInt($axes['food']       ?? 50, 0, 100);
  $social     = clampInt($axes['social']     ?? 50, 0, 100);
  $resilience = clampInt($axes['resilience'] ?? 50, 0, 100);
  $tech       = clampInt($axes['tech']       ?? 50, 0, 100);
  $version    = (int)($in['version'] ?? 1);

  $boardJson = null;
  if (array_key_exists('board', $in)) {
    $boardJson = json_encode($in['board'], JSON_UNESCAPED_UNICODE);
    if ($boardJson === false) $boardJson = null;
    if ($boardJson !== null && strlen($boardJson) > 1024*1024) {
      $boardJson = substr($boardJson, 0, 1024*1024);
    }
  }

  // upsert "manuel"
  $exists = $pdo->prepare("SELECT user_id FROM biome_state WHERE user_id=? LIMIT 1");
  $exists->execute([$userId]);
  $has = (bool)$exists->fetchColumn();

  if ($has) {
    $sql = "UPDATE biome_state
            SET cycle=?, energy=?, biodiv=?, food=?, social=?, resilience=?, tech=?, board=?, version=?, updated_at=NOW()
            WHERE user_id=?";
    $pdo->prepare($sql)->execute([$cycle,$energy,$biodiv,$food,$social,$resilience,$tech,$boardJson,$version,$userId]);
  } else {
    $sql = "INSERT INTO biome_state (user_id, cycle, energy, biodiv, food, social, resilience, tech, board, version, updated_at)
            VALUES (?,?,?,?,?,?,?,?,?,?,?,NOW())";
    $pdo->prepare($sql)->execute([$userId,$cycle,$energy,$biodiv,$food,$social,$resilience,$tech,$boardJson,$version]);
  }

  // journalisation facultative
  try {
    $pdo->prepare('INSERT INTO biome_events_log (user_id, cycle, kind, payload, axes_delta, created_at) VALUES (?,?,?,?,NULL,NOW())')
        ->execute([$userId, $cycle, 'save', json_encode($in, JSON_UNESCAPED_SLASHES)]);
  } catch (\Throwable $e) {}

  ok(['saved'=>true]);
}

fail(405, 'method_not_allowed');
