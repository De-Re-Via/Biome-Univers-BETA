//  Production config SAMPLE, pour des raison de sécurité, le vrai fichier config.prod n'est pas publié ici


// Production config – InfinityFree
return [
    // MySQL
    'DB_HOST' => '----------------------',
    'DB_NAME' => '----------------------',
    'DB_USER' => '----------------------',
    'DB_PASS' => '----------------------',

    // DSN : 
    'DB_DSN'  => '----------------------',
    
    // HMAC 
    'SECRET' => '----------------------',

    /// ← l’URL de l’API PHP qui sauve/charge
    'API_URL' => '/public/biome.php',

    
    // ← la page du jeu hébergée chez InfinityFree
    'GAME_URL'=> 'https://biomeunivers.infinityfree.me/public/game/',
];
