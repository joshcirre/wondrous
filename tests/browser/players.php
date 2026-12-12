<?php

use App\Game\ComputerOpponent;
use App\Game\GameEngine;
use App\Game\Scenarios\FirstMatch;
use App\Models\Game;
use App\Models\User;
use Illuminate\Contracts\Console\Kernel;
use Illuminate\Support\Str;
use Tests\Fixtures\TacticalLoss;

require __DIR__.'/../../vendor/autoload.php';
$app = require __DIR__.'/../../bootstrap/app.php';
$app->make(Kernel::class)->bootstrap();
if (! $app->environment('local') || config('database.default') !== 'sqlite'
    || basename(config('database.connections.sqlite.database')) !== 'browser.sqlite') {
    throw new RuntimeException('Browser fixtures require the disposable test database.');
}

foreach (['mira' => 'Mira Gale', 'orin' => 'Orin Vale', 'lark' => 'Lark', 'finch' => 'Finch', 'casey' => 'Casey', 'ash' => 'Ash', 'brook' => 'Brook'] as $login => $name) {
    $user = User::create(['name' => $name, 'username' => $login, 'email' => $login.'@example.test', 'password' => 'wondrous-demo']);
    if ($login === 'casey') {
        TacticalLoss::save($user);
    }
    $engine = new GameEngine;
    $opening = $engine->create($user->id, $name);
    $both = $engine->apply($opening, ComputerOpponent::ID, 'join', ['id' => ComputerOpponent::ID, 'name' => 'CPU']);
    $battle = FirstMatch::begin($both);
    foreach ([ComputerOpponent::ID, $user->id] as $loser) {
        Game::create([
            'id' => (string) Str::ulid(), 'code' => strtoupper(Str::random(6)), 'name' => 'First match',
            'host_id' => $user->id, 'phase' => 'finished', 'mode' => 'practice', 'ranked' => false,
            'state' => $engine->apply($battle, $loser, 'resign', []),
        ]);
    }
}
