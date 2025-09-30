<?php
declare(strict_types=1);
error_reporting(E_ALL);
ini_set('display_errors', '0');

// --- Session unifiée (même nom que l'auth/me.php & APIs) ---
session_name('BIOMESESSID');
session_set_cookie_params(['path'=>'/','httponly'=>true,'samesite'=>'Lax']);
if (session_status() === PHP_SESSION_NONE) {
  session_start();
}

// CSRF pour les formulaires
if (empty($_SESSION['csrf'])) {
  $_SESSION['csrf'] = bin2hex(random_bytes(16));
}
$csrf = $_SESSION['csrf'];

// Config + secret HMAC
$config = require __DIR__ . '/config.prod.php';
$secret = (string)($config['SECRET'] ?? '');
$apiUrl = '/public/biome.php'; // API locale vers la BDD

// Utilisateur connecté ?
$user   = $_SESSION['user'] ?? null;
$userId = (is_array($user) && isset($user['id'])) ? (int)$user['id'] : 0;

// Rôle (compat: user.role d'abord, puis auth.user.role)
$__role = $_SESSION['user']['role'] ?? ($_SESSION['auth']['user']['role'] ?? '');

// Autorisation du panneau Events
$__canEvents = in_array($__role, ['admin','explorer_master'], true);

// URL du jeu signée si connecté
$gameUrl = null;
if ($userId > 0 && $secret !== '') {
  $exp = time() + 1800; // 30 min
  $sig = hash_hmac('sha256', $userId . '|' . $exp, $secret);
  $gameUrl = '/public/game/?' . http_build_query([
    'uid' => $userId,
    'exp' => $exp,
    'sig' => $sig,
    'api' => $apiUrl,
    't'   => (string)$exp, // cache-busting
  ]);
}
?>








<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>Biome Univers — Maquette</title>
  <link rel="icon" href="../public/favicon.ico">
  <!-- CSS principal -->
  <link rel="stylesheet" href="assets/css/style.css" />
</head>
<body>

  <main>
    <!-- =========================================================
         ONGLET UNIVERS
         ========================================================= -->
    <section id="tab-univers" class="tab-panel active" aria-labelledby="tab-univers-btn">

      <!-- HERO vidéo "sticky" (reste collée en haut ; le contenu glisse par-dessus) -->
      <div class="hero sticky">
        <video id="vid-univers" class="hero-video" playsinline muted autoplay loop preload="metadata"
               poster="../public/assets/media/univers-poster.jpg">
          <source src="../public/assets/media/univers-hero.mp4" type="video/mp4" />
        </video>
        <div class="hero-overlay"></div>
        <h1 class="hero-title neon">BIOMES UNIVERS</h1>
      </div>

      <!-- Barre d’onglets placée SOUS la vidéo (défile avec le contenu) -->
      <div class="tabs-wrap">
        <div class="tabs-bar">
          <!-- Slot utilisateur (rempli via JS) -->
          <div class="user-slot" aria-live="polite"></div>

          <nav class="tabs">

            <button class="tab neon active" data-tab="univers"  id="tab-univers-btn">Univers</button>
            <button class="tab" data-tab="explorer" id="tab-explorer-btn">Explorer</button>
            <button id="chat-toggle" class="tab-btn" title="Discussion">
              <img src="/public/assets/media/discussion.png" alt="Chat" style="height:20px;vertical-align:middle">
            </button>



          </nav>
        </div>
        <div class="tabs-underline neon-line"></div>
      </div>




      <!-- Contenu de l’onglet Univers -->
      <div class="section-content">
        <!-- ======================= Texte introductif ======================= -->
        <section id="intro" class="content-section">
          <h2>Embarquez dans l’aventure Biome Univers</h2>
          <p>
            Bienvenue dans <strong>Biome Univers</strong>, une expérience interactive qui mêle jeu et sensibilisation écologique.
            Ici, vous êtes invité à explorer, expérimenter et comprendre l’équilibre fragile entre la nature, les humains et la technologie.
            Que vous soyez simple curieux ou futur explorateur, rejoignez la communauté et découvrez comment vos choix peuvent façonner un monde meilleur.
          </p>
        </section>


        <section class="block"> 
          <h2 class="h-like">LE BIOME UNIVERS</h2>

          <div class="teaser-box" style="position:relative; border:none; height:auto; padding:0">
            <video
              id="teaserVideo"
              preload="metadata"
              playsinline
              muted
              loop
              poster="assets/media/biomeUnivers-poster.png"
              style="width:100%; height:auto; border-radius:12px; display:block">
              <source src="assets/media/biomeUnivers-c.mp4" type="video/mp4" />
              Votre navigateur ne supporte pas la vidéo HTML5.
              <a href="assets/media/biomeUnivers-c.mp4">Télécharger la vidéo</a>.
            </video>

            <!-- Bouton Activer le son -->
            <button id="unmuteBtn" aria-label="Activer le son"
              style="position:absolute; inset:auto 1rem 1rem auto; 
                    padding:.6rem .9rem; border:0; border-radius:.75rem;
                    background:#111; color:#fff; font-weight:600; cursor:pointer; 
                    box-shadow:0 6px 20px rgba(0,0,0,.25);">
              🔊 Activer le son
            </button>
          </div>
        </section>

        <script>
          document.addEventListener("DOMContentLoaded", () => {
            const video = document.getElementById("teaserVideo");
            const btn   = document.getElementById("unmuteBtn");

            // 1) autoplay muet 3 secondes après l’accès
            setTimeout(() => {
              video.play().catch(err => console.warn("Autoplay bloqué :", err));
            }, 3000);

            // 2) au clic/touch → activer le son
            const enableSound = () => {
              video.muted = false;      // activer le son
              video.volume = 1;         // volume max (ajuste si besoin)
              video.controls = true;    // montrer les contrôles (optionnel)
              btn.remove();             // retirer le bouton
              // relancer play() au cas où le navigateur le demande après unmute
              video.play().catch(() => {});
            };

            btn.addEventListener("click", enableSound);
            // Permet aussi un clic direct sur la vidéo pour activer le son :
            video.addEventListener("click", () => {
              if (video.muted) enableSound();
            });
          });
        </script>



        <section class="block world-stats" data-world-stats>
          <div style="display:flex;align-items:center;gap:12px;justify-content:space-between;">
            <h2 class="h-like" style="margin:0;">Stats Biome Monde (6 axes)</h2>
            <button type="button"
                    class="world-stats-refresh"
                    title="Rafraîchir maintenant"
                    style="padding:.4rem .8rem;border-radius:.5rem;border:1px solid rgba(255,255,255,.15);background:rgba(255,255,255,.06);color:#fff;cursor:pointer">
              ↻ Actualiser
            </button>
          </div>

          <p class="world-stats-updated muted" style="margin:-6px 0 10px 0;"></p>

          <ul class="gauges gauges-world">
            <li class="gauge"><span>Énergie</span>      <div class="bar"><i style="width:0%"></i></div><em>0</em></li>
            <li class="gauge"><span>Biodiversité</span> <div class="bar"><i style="width:0%"></i></div><em>0</em></li>
            <li class="gauge"><span>Production</span>   <div class="bar"><i style="width:0%"></i></div><em>0</em></li>
            <li class="gauge"><span>Cohésion</span>     <div class="bar"><i style="width:0%"></i></div><em>0</em></li>
            <li class="gauge"><span>Résilience</span>   <div class="bar"><i style="width:0%"></i></div><em>0</em></li>
            <li class="gauge"><span>Technologie</span>  <div class="bar"><i style="width:0%"></i></div><em>0</em></li>
          </ul>
        </section>



        <!-- ======================= Principe du projet ======================= -->
        <section id="projet" class="content-section">
          <h2>Un monde à construire ensemble</h2>
          <p>
            Dans <strong>Biome Explorer</strong>, chacun gère son propre biome virtuel en faisant des choix stratégiques sur six axes essentiels :
            énergie, biodiversité, alimentation, cohésion sociale, résilience et technologie.
            Vos décisions influencent directement votre monde personnel, mais aussi le <strong>Biome Monde</strong>,
            un univers collectif qui reflète la santé globale de tous les joueurs réunis.
          </p>
          <p>
            Régulièrement, des <strong>événements Monde</strong> viendront affecter l’ensemble des joueurs,
            rappelant que certains défis doivent être relevés collectivement.
            Grâce à la <strong>conversation instantanée intégrée</strong>, vous pouvez échanger avec les autres explorateurs
            et décider ensemble des meilleures stratégies pour préserver l’équilibre global.
          </p>
        </section>


        <!-- Footer : liens ouvrant des modaux -->
        <footer class="site-footer">
          <button data-open="about" class="linklike">À propos</button>
          <button data-open="legal" class="linklike">CGU • Mentions légales</button>
          <a href="https://instagram.com" target="_blank" rel="noreferrer">Instagram</a>
        </footer>
      </div>
    </section>

    <!-- =========================================================
         ONGLET EXPLORER
         ========================================================= -->
    <section id="tab-explorer" class="tab-panel" aria-labelledby="tab-explorer-btn">

      <!-- HERO vidéo "sticky" -->
      <div class="hero sticky">
        <video id="vid-explorer" class="hero-video" playsinline muted autoplay loop preload="metadata"
               poster="../public/assets/media/explorer-poster.jpg">
          <source src="../public/assets/media/explorer-hero.mp4" type="video/mp4" />
        </video>
        <div class="hero-overlay"></div>
        <h1 class="hero-title neon">BIOMES EXPLORER</h1>
      </div>

      <!-- Barre d’onglets (sous la vidéo) -->
      <div class="tabs-wrap">
        <nav class="tabs">
          <button class="tab" data-tab="univers">Univers</button>
          <button class="tab neon active" data-tab="explorer">Explorer</button>
          <button id="chat-toggle" class="tab-btn" title="Discussion">
            <img src="/public/assets/media/discussion.png" alt="Chat" style="height:20px;vertical-align:middle">
          </button>

        </nav>
        <div class="tabs-underline neon-line"></div>
      </div>

      <!-- Contenu de l’onglet Explorer -->
      <div class="section-content">
        <!-- ======================= Principe du jeu ======================= -->
        <section id="jeu" class="content-section">
          <h2>Jouez, apprenez, contribuez</h2>
          <p>
            Plongez dans un plateau vivant composé de tuiles hexagonales et relevez le défi de garder votre biome en équilibre
            face aux événements imprévus : catastrophes naturelles, innovations, bouleversements sociaux…
            Vos choix façonneront votre progression et impacteront le monde partagé.
          </p>
          <p>
            Mais attention : certains <strong>événements Monde</strong> viendront frapper tous les joueurs en même temps,
            testant la résilience collective et l’équilibre global du <strong>Biome Monde</strong>.
            Pour y faire face, vous pourrez compter sur la <strong>coopération et les échanges en temps réel</strong>
            avec les autres joueurs via le chat intégré.
          </p>
          <h3>Comment jouer ?</h3>
          <p>
            Votre aventure commence avec un biome vierge composé de tuiles hexagonales.
            À chaque cycle, vous choisissez quelles tuiles placer, améliorer ou remplacer :
            chacune a des effets positifs ou négatifs sur vos six axes (énergie, biodiversité, alimentation, cohésion sociale, résilience, technologie).
            Vos décisions déterminent l’évolution de votre monde.
            Plus vous parvenez à maintenir l’équilibre, plus vous progressez et contribuez à renforcer la santé collective du <strong>Biome Monde</strong>.
          </p>
          <p><strong>Jouez pour apprendre, contribuez pour agir, et vivez l’aventure Biome Explorer en direct avec les autres explorateurs.</strong></p>
        </section>



        <section class="block">
          <h2 class="h-like">Fenêtre du jeu</h2>

          <div id="explorer-actions"></div>
          <div id="game-root" class="game-box" style="position:relative; min-height: 640px;">

            <?php if ($gameUrl): ?>
              <iframe id="explorer-frame"
                src="<?= htmlspecialchars($gameUrl, ENT_QUOTES) ?>"
                title="Biome Explorer" loading="eager"
                style="border:0;width:100%;height:100%;display:block;border-radius:12px;background:#0b0f14;"
                allow="fullscreen; gamepad; clipboard-read; clipboard-write">
              </iframe>
            <?php else: ?>
              <div style="padding:24px;color:#fff;background:#0b0f14;border-radius:12px;">
                <p>Vous devez être connecté pour jouer et retrouver votre sauvegarde.</p>
                <p><a href="/public/login.php">Se connecter</a></p>
              </div>
            <?php endif; ?>

            <noscript>
              <p>Le jeu nécessite JavaScript.</p>
            </noscript>
          </div>


        </section>



        <section class="block">
          <div style="display:flex;align-items:center;gap:12px;justify-content:space-between;">
            <h2 class="h-like" style="margin:0;">Stats du joueur (6 axes)</h2>
            <button type="button"
                    class="player-stats-refresh"
                    title="Rafraîchir maintenant"
                    style="padding:.4rem .8rem;border-radius:.5rem;border:1px solid rgba(255,255,255,.15);background:rgba(255,255,255,.06);color:#fff;cursor:pointer">
              ↻ Actualiser
            </button>
          </div>

          <p id="player-stats-updated" class="muted" style="margin:-6px 0 10px 0;"></p>

          <ul class="gauges" id="gauges-player">
            <li class="gauge"><span>Énergie</span>       <div class="bar"><i style="width:0%"></i></div><em>0</em></li>
            <li class="gauge"><span>Biodiversité</span>  <div class="bar"><i style="width:0%"></i></div><em>0</em></li>
            <li class="gauge"><span>Production</span>    <div class="bar"><i style="width:0%"></i></div><em>0</em></li>
            <li class="gauge"><span>Cohésion</span>      <div class="bar"><i style="width:0%"></i></div><em>0</em></li>
            <li class="gauge"><span>Résilience</span>    <div class="bar"><i style="width:0%"></i></div><em>0</em></li>
            <li class="gauge"><span>Technologie</span>   <div class="bar"><i style="width:0%"></i></div><em>0</em></li>
          </ul>
        </section>



        <section class="block world-stats" data-world-stats>
          <div style="display:flex;align-items:center;gap:12px;justify-content:space-between;">
            <h2 class="h-like" style="margin:0;">Stats Biome Monde (6 axes)</h2>
            <button type="button"
                    class="world-stats-refresh"
                    title="Rafraîchir maintenant"
                    style="padding:.4rem .8rem;border-radius:.5rem;border:1px solid rgba(255,255,255,.15);background:rgba(255,255,255,.06);color:#fff;cursor:pointer">
              ↻ Actualiser
            </button>
          </div>

          <p class="world-stats-updated muted" style="margin:-6px 0 10px 0;"></p>

          <ul class="gauges gauges-world">
            <li class="gauge"><span>Énergie</span>      <div class="bar"><i style="width:0%"></i></div><em>0</em></li>
            <li class="gauge"><span>Biodiversité</span> <div class="bar"><i style="width:0%"></i></div><em>0</em></li>
            <li class="gauge"><span>Production</span>   <div class="bar"><i style="width:0%"></i></div><em>0</em></li>
            <li class="gauge"><span>Cohésion</span>     <div class="bar"><i style="width:0%"></i></div><em>0</em></li>
            <li class="gauge"><span>Résilience</span>   <div class="bar"><i style="width:0%"></i></div><em>0</em></li>
            <li class="gauge"><span>Technologie</span>  <div class="bar"><i style="width:0%"></i></div><em>0</em></li>
          </ul>
        </section>


        <!-- Events -->
        <?php
        if (session_status() === PHP_SESSION_NONE) {
          session_name('BIOMESESSID');
          session_set_cookie_params(['path'=>'/','httponly'=>true,'samesite'=>'Lax']);
          session_start();
        }
        ?>

        <!-- Bouton d'accès rapide au panneau Events (visible par tous) -->
        <div id="wep-entry" style="margin:18px 0;">
          <button id="wep-open-btn" class="btn">🛠️ Event Panel</button>
        </div>

        <!-- Container du panneau — rempli uniquement si admin/explorer_master -->
        <section id="world-events-admin" style="display:none;margin-top:12px;">
          <h2 class="h-like">🛠️ Admin / Game Master — Événements Monde</h2>

          <div id="wep-create" class="stack" style="margin-bottom:14px; gap:8px;">
            <label>Type :
              <select id="wep-type"></select>
            </label>
            <label>Libellé :
              <input id="wep-title" type="text" placeholder="Titre visible par les joueurs" />
            </label>
            <button id="wep-create-btn" class="btn small">Créer</button>
            <button id="wep-refresh-btn" class="btn small">Refresh</button>
          </div>

          <div id="wep-list"></div>
        </section>

        <!--JS du ppanneau d'affichage des events admin/explorer_master -->
        <script src="/assets/js/admin_events_button.js?v=5" defer></script>





        <!-- Footer : liens ouvrant des modaux -->
        <footer class="site-footer">
          <button data-open="about" class="linklike">À propos</button>
          <button data-open="legal" class="linklike">CGU • Mentions légales</button>
          <a href="https://instagram.com" target="_blank" rel="noreferrer">Instagram</a>
        </footer>
        
      </div>
    </section>
  </main>

  <!-- ====================== Modaux ====================== -->

  <!-- Auth (connexion / inscription) -->
  <dialog id="authModal" class="auth-modal">
    <form method="dialog" class="auth-card">
      <h3 class="neon">Connexion / Inscription</h3>
      <label>Nom (inscription)
        <input type="text" name="name" />
      </label>
      <label>Email
        <input type="email" name="email" required />
      </label>
      <label>Mot de passe
        <input type="password" name="password" required />
      </label>
      <div class="row">
        <button value="login" class="btn primary">Se connecter</button>
        <button value="register" class="btn ghost">Créer un compte</button>
        <button type="button" class="btn ghost" id="auth-cancel-btn">Annuler</button>
      </div>
      <input type="hidden" name="csrf" value="<?= htmlspecialchars($csrf, ENT_QUOTES) ?>">
    </form>
  </dialog>

  <!-- À propos -->
  <dialog id="aboutModal" class="legal-modal">
    <article class="legal-card">
      <header><h3 class="neon">À propos de Biome Univers</h3></header>
      <section>
        <p><strong>Biome Univers</strong> est un projet pédagogique mêlant
        sensibilisation environnementale et jeu web. Deux espaces :</p>
        <ul>
          <li><strong>Univers</strong> : présentation, teaser, indicateurs globaux (« Biome Monde »).</li>
          <li><strong>Explorer</strong> : le jeu <em>Biome Explorer</em> (Phaser) avec 6 axes suivis (Énergie, Biodiversité, Production, Cohésion, Résilience, Technologie).</li>
        </ul>
        <p>Technos prévues : PHP 8, HTML/CSS/JS, Phaser, MySQL/MariaDB, MongoDB (features sociales à venir).</p>
        <p><small>Statut : maquette fonctionnelle. Contenus/design amenés à évoluer.</small></p>
      </section>
      <section class="legal-aside">
        <p><strong>Contact</strong> : <a href="mailto:derevia.studio@gmail.com">derevia.studio@gmail.com</a></p>
      </section>
      <footer class="row end">
        <button class="btn ghost" data-close="about">Fermer</button>
      </footer>
    </article>
  </dialog>

  <!-- Mentions légales & CGU -->
  <dialog id="legalModal" class="legal-modal">
    <article class="legal-card">
      <header><h3 class="neon">Mentions légales & CGU</h3></header>

      <section>
        <h4>Éditeur</h4>
        <p>Projet pédagogique « Biome Univers ». Responsable de publication : <em>DeReVia Studio</em> — 
           Email : <a href="mailto:derevia.studio@gmail.com">derevia.studio@gmail.com</a></p>
      </section>

      <section>
        <h4>Hébergement</h4>
        <p>Production : Infinity Free.</p>
      </section>

      <section>
        <h4>Propriété intellectuelle</h4>
        <p>Textes, maquettes, médias et codes sont protégés. Toute reproduction nécessite autorisation. 
           Les médias tiers appartiennent à leurs ayants droit.</p>
      </section>

      <section>
        <h4>Données personnelles</h4>
        <p>Pas de collecte sans consentement. Les données de compte/joueur ne servent qu’au fonctionnement du jeu, sans prospection.</p>
        <p>Demande d’accès/suppression : <a href="mailto:derevia.studio@gmail.com">derevia.studio@gmail.com</a></p>
      </section>

      <section>
        <h4>Cookies</h4>
        <p>Pas de cookies de tracking. Des cookies techniques de session pourront être utilisés pour la connexion.</p>
      </section>

      <section>
        <h4>Conditions d’utilisation</h4>
        <ul>
          <li>Accès libre à « Univers ». « Explorer » pourra nécessiter un compte.</li>
          <li>Interdit de nuire au service, à la sécurité, ou aux droits des tiers.</li>
          <li>Service fourni « en l’état » dans un cadre d’apprentissage ; pas de garantie de disponibilité.</li>
        </ul>
      </section>

      <section class="legal-aside">
        <p><small>Dernière mise à jour : <?= date('d/m/Y'); ?></small></p>
      </section>

      <footer class="row end">
        <button class="btn ghost" data-close="legal">Fermer</button>
      </footer>
    </article>
  </dialog>

  <!-- Modal Event (hidden by default) -->
    <div id="event-modal" style="display:none; position:fixed; inset:0; z-index:99999; background:rgba(0,0,0,.55); align-items:center; justify-content:center;">
      <div style="width:min(540px,90%); background:#0f1220; color:#fff; border-radius:14px; padding:20px; box-shadow:0 12px 40px rgba(0,0,0,.5); font-family:Inter,system-ui,sans-serif;">
        <h3 id="event-modal-title" style="margin:0 0 8px 0; font-size:20px">Événement</h3>
        <p id="event-modal-text" style="margin:0 0 14px 0; opacity:.9">Un nouvel événement affecte votre biome.</p>
        <div id="event-modal-deltas" style="font-size:14px; opacity:.9; margin-bottom:14px"></div>
        <button id="event-modal-ok" class="btn">OK</button>
      </div>
    </div>

  <!-- Modal CHAT (hidden by default) -->
  <div id="chat-panel" inert>
    <div class="chat-header">
      <span>Discussion</span>
      <div class="chat-header-actions">
        <button id="chat-refresh" title="Rafraîchir la modération">✂</button>
        <button id="chat-close" aria-label="Fermer">✖</button>
      </div>
    </div>

    <div id="chat-feed" class="chat-feed"></div>

    <form id="chat-form" class="chat-form" autocomplete="off">
      <input id="chat-input" type="text" placeholder="Votre message…" maxlength="1000" required>
      <button type="submit">Envoyer</button>
    </form>
  </div>



  <!-- ====================== SCRIPTs ====================== -->

  <!-- Expose CSRF pour la suite (auth/API) -->
  <script>window.__APP__ = { csrf: "<?= htmlspecialchars($csrf, ENT_QUOTES) ?>" };</script>

  <!-- JS global (gère switch d’onglets, vidéos, modaux, jauges démo) -->
  <script src="assets/js/app.js"></script>

  <!-- JS STATS -->
  <script src="assets/js/playerstats.js" defer></script>
  <script src="assets/js/worldstats.js" defer></script>

  <!-- JS events 
  <script src="/assets/js/events_runner.js?v=1" defer></script>-->

  <!-- JS CHAT -->
  <script src="/public/assets/js/discussion.js?v=4" defer></script>



  <!-- SCRIPT: vExposer l’utilisateur connecté --> 
  <script>
    window.__CURRENT_USER__ = <?= json_encode($_SESSION['user'] ?? null, JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES) ?>;
  </script>


  <!-- SCRIPT: video -->        
  <script>
    document.addEventListener('DOMContentLoaded', () => {
      const heroUnivers  = document.getElementById('heroUnivers');
      const heroExplorer = document.getElementById('heroExplorer');
      const teaser       = document.getElementById('teaserVideo');
      const teaserBtn    = document.getElementById('teaserPlay');

      // Active les <source data-src=...> d’une vidéo (déclenche le vrai chargement)
      function armVideo(video) {
        if (!video || video.dataset.armed) return;
        const sources = video.querySelectorAll('source[data-src]');
        sources.forEach(s => { s.src = s.dataset.src; s.removeAttribute('data-src'); });
        video.dataset.armed = '1';
        video.preload = 'auto';
        video.load();
      }

      // Joue une vidéo, sinon montre un bouton
      async function safePlay(video, btn) {
        if (!video) return;
        try {
          await video.play();
          if (btn) btn.style.display = 'none';
        } catch {
          if (btn) btn.style.display = 'grid';
        }
      }

      // 1) HERO UNIVERS : priorité maximale
      if (heroUnivers) {
        // lancer le hero immédiatement
        armVideo(heroUnivers);           // (ici ça ne fera rien si ton hero a déjà src)
        safePlay(heroUnivers);

        // 2) TEASER : on attend que le hero soit prêt OU que le teaser soit visible
        let teaserArmed = false;
        function startTeaser() {
          if (teaserArmed) return;
          teaserArmed = true;
          armVideo(teaser);
          setTimeout(() => safePlay(teaser, teaserBtn), 150); // petit délai pour laisser démarrer le hero
        }

        // Démarrage après que le hero sait jouer
        if (heroUnivers.readyState >= 3) {
          startTeaser();
        } else {
          heroUnivers.addEventListener('canplaythrough', startTeaser, { once:true });
          // filet de sécurité (si l’événement traine)
          setTimeout(startTeaser, 2000);
        }

        // Démarrage quand le teaser entre dans le viewport (au cas où)
        if ('IntersectionObserver' in window && teaser) {
          const io = new IntersectionObserver((entries) => {
            if (entries.some(e => e.isIntersecting)) {
              startTeaser();
              io.disconnect();
            }
          }, { root:null, threshold:0.25 });
          io.observe(teaser);
        }

        // Bouton secours si autoplay bloqué
        if (teaserBtn) {
          teaserBtn.addEventListener('click', () => safePlay(teaser, teaserBtn));
        }
      }

      // 3) HERO EXPLORER : seulement quand on ouvre l’onglet
      // adapte ces sélecteurs à ton HTML de tabs
      const tabUnivers  = document.querySelector('[data-tab="univers"]');
      const tabExplorer = document.querySelector('[data-tab="explorer"]');

      function showUnivers() {
        if (heroExplorer && !heroExplorer.paused) heroExplorer.pause();
        if (heroUnivers) safePlay(heroUnivers);
      }
      function showExplorer() {
        if (heroExplorer) { armVideo(heroExplorer); safePlay(heroExplorer); }
        if (heroUnivers && !heroUnivers.paused) heroUnivers.pause();
      }

      if (tabUnivers)  tabUnivers .addEventListener('click', showUnivers);
      if (tabExplorer) tabExplorer.addEventListener('click', showExplorer);

      // 4) Reprise WebAudio/vidéos au premier geste utilisateur (Chrome autoplay)
      window.addEventListener('pointerdown', () => {
        try {
          const ctx = window.game?.sound?.context;
          if (ctx && ctx.state === 'suspended') ctx.resume();
        } catch {}
        if (teaser && teaser.paused) teaser.play().catch(() => {});
        if (heroUnivers && heroUnivers.paused) heroUnivers.play().catch(() => {});
      }, { once:true });

      // 5) Si on revient sur l’onglet, relancer au besoin
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
          if (tabExplorer?.classList?.contains('active')) {
            if (heroExplorer?.paused) heroExplorer.play().catch(() => {});
          } else {
            if (heroUnivers?.paused) heroUnivers.play().catch(() => {});
          }
        }
      });
    });
  </script>


  


</body>
</html>
