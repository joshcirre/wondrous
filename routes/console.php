<?php

use App\Services\Matchmaker;
use App\Services\MatchService;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Artisan::command('games:expire', function (MatchService $matches, Matchmaker $maker) {
    $maker->prune();
    $this->info('Expired '.$matches->expireDue().' matches.');
})->purpose('Prune inactive searches and resolve overdue live and correspondence matches');

Schedule::command('games:expire')->everyMinute()->withoutOverlapping();
