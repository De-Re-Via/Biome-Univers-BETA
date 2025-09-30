<?php
declare(strict_types=1);

/**
 * Auto-apply des events "active" pour un joueur.
 * - applique chaque event au plus une fois par (event,user) via world_event_impacts UNIQUE(event_id,user_id)
 * - clamp axes [0..100]
 * - renvoie notifications + axes à jour
 */
function auto_apply_pending(PDO $pdo, int $uid): array
{
    if ($uid <= 0) {
        return ['applied'=>0,'notifications'=>[], 'axes'=>null];
    }

    // S'assurer que la ligne biome_state existe
    $pdo->prepare("
        INSERT IGNORE INTO biome_state
          (user_id, cycle, energy, biodiv, food, social, resilience, tech, board, version, updated_at)
        VALUES
          (?, 1, 50, 50, 50, 50, 50, 50, '{}', 1, NOW())
    ")->execute([$uid]);

    // Events actifs + deltas
    $q = $pdo->query("
        SELECT e.id AS event_id,
               COALESCE(e.title_override, c.title) AS title,
               c.code,
               c.description,
               c.energy_delta, c.biodiv_delta, c.food_delta, c.social_delta, c.resilience_delta, c.tech_delta
        FROM world_events e
        JOIN world_event_catalog c ON c.id = e.catalog_id
        WHERE e.status = 'active'
        ORDER BY e.created_at ASC, e.id ASC
    ");

    $insImpact = $pdo->prepare("
        INSERT INTO world_event_impacts(event_id, user_id, applied_at)
        VALUES (?, ?, NOW())
    ");
    $updAxes = $pdo->prepare("
        UPDATE biome_state SET
          energy     = LEAST(100, GREATEST(0, energy     + ?)),
          biodiv     = LEAST(100, GREATEST(0, biodiv     + ?)),
          food       = LEAST(100, GREATEST(0, food       + ?)),
          social     = LEAST(100, GREATEST(0, social     + ?)),
          resilience = LEAST(100, GREATEST(0, resilience + ?)),
          tech       = LEAST(100, GREATEST(0, tech       + ?)),
          updated_at = NOW()
        WHERE user_id = ?
    ");

    $applied = 0;
    $notifs  = [];

    while ($ev = $q->fetch(PDO::FETCH_ASSOC)) {
        $eid = (int)$ev['event_id'];

        // Déjà appliqué pour ce joueur ?
        $exists = $pdo->prepare("SELECT 1 FROM world_event_impacts WHERE event_id=? AND user_id=?");
        $exists->execute([$eid, $uid]);
        if ($exists->fetchColumn()) continue;

        // Empreinte anti-doublon
        $insImpact->execute([$eid, $uid]);

        // Appliquer
        $de = (int)$ev['energy_delta'];
        $db = (int)$ev['biodiv_delta'];
        $df = (int)$ev['food_delta'];
        $ds = (int)$ev['social_delta'];
        $dr = (int)$ev['resilience_delta'];
        $dt = (int)$ev['tech_delta'];
        $updAxes->execute([$de,$db,$df,$ds,$dr,$dt,$uid]);

        $applied++;
        $title = $ev['title'] ?: $ev['code'] ?: 'Événement';
        $notifs[] = [
            'event_id' => $eid,
            'title'    => $title,
            'message'  => 'Événement “'.$title.'” appliqué à votre biome.',
            'deltas'   => [
                'energy'=>$de,'biodiv'=>$db,'food'=>$df,'social'=>$ds,'resilience'=>$dr,'tech'=>$dt
            ],
        ];
    }

    // Axes à jour
    $s = $pdo->prepare("SELECT energy,biodiv,food,social,resilience,tech FROM biome_state WHERE user_id=?");
    $s->execute([$uid]);
    $axes = $s->fetch(PDO::FETCH_ASSOC) ?: null;

    return ['applied'=>$applied, 'notifications'=>$notifs, 'axes'=>$axes];
}
