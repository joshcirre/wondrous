<?php

use App\Game\CharacterCatalog;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\CollectionController;
use App\Http\Controllers\GameController;
use App\Http\Controllers\MatchmakingController;
use App\Http\Controllers\PasswordResetController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\TacticsController;
use App\Support\ReleaseVersion;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::get('/release', fn (ReleaseVersion $release) => response()->json(['version' => $release->current()])->header('Cache-Control', 'no-store, private'));

Route::get('/', [GameController::class, 'lobby'])->name('home');
Route::get('/tactics', [TacticsController::class, 'practice']);
Route::get('/login', fn () => Inertia::render('Auth'))->middleware('guest')->name('login');
Route::middleware(['guest', 'throttle:90,1,practice'])->group(function () {
    Route::get('/practice/lesson', [TacticsController::class, 'guest']);
    Route::get('/practice/state', [GameController::class, 'practiceState']);
    Route::post('/practice/actions', [GameController::class, 'practiceAction']);
});
Route::middleware(['guest', 'throttle:10,1,auth'])->group(function () {
    Route::post('/register', [AuthController::class, 'register']);
    Route::post('/login', [AuthController::class, 'login']);
});
Route::middleware('auth')->group(function () {
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::get('/matchmaking', [MatchmakingController::class, 'status'])->middleware('throttle:60,1,search-status');
    Route::post('/matchmaking', [MatchmakingController::class, 'search'])->middleware('throttle:12,1,search');
    Route::post('/matchmaking/update', [MatchmakingController::class, 'update'])->middleware('throttle:90,1,queue');
    Route::post('/games', [GameController::class, 'create'])->middleware('throttle:10,1,create');
    Route::get('/games/{code}', [GameController::class, 'show']);
    Route::get('/games/{code}/state', [GameController::class, 'state']);
    Route::get('/games/{code}/rematch', [MatchmakingController::class, 'invitation'])->middleware('throttle:60,1,rematch');
    Route::get('/games/{code}/lesson', [TacticsController::class, 'lesson'])->middleware('throttle:30,1,lesson');
    Route::get('/games/{code}/events', [GameController::class, 'events']);
    Route::get('/games/{code}/replay-data', [GameController::class, 'replayData']);
    Route::get('/games/{code}/replay', [GameController::class, 'replay']);
    Route::get('/replays', [GameController::class, 'replayArchive']);
    Route::post('/games/{code}/actions', [GameController::class, 'action'])->middleware('throttle:90,1,actions');
    Route::post('/games/{code}/claim', [CollectionController::class, 'claim'])->middleware('throttle:10,1,claim');
    Route::get('/collection', [CollectionController::class, 'index']);
    Route::post('/collection/loadout', [CollectionController::class, 'loadout']);
    Route::post('/collection/recruit', [CollectionController::class, 'recruit'])->middleware('throttle:10,1,recruit');
    Route::get('/rankings', [CollectionController::class, 'rankings']);
    Route::get('/guide', fn () => Inertia::render('Guide', ['catalog' => CharacterCatalog::all()]));
});

Route::middleware(['auth', 'throttle:20,1,profile'])->group(function () {
    Route::get('/profile', [ProfileController::class, 'show'])->name('profile');
    Route::patch('/profile', [ProfileController::class, 'update']);
    Route::put('/profile/password', [ProfileController::class, 'password']);
});
Route::middleware('guest')->group(function () {
    Route::get('/forgot-password', [PasswordResetController::class, 'request'])->name('password.request');
    Route::post('/forgot-password', [PasswordResetController::class, 'send'])->middleware('throttle:5,1,password-reset')->name('password.email');
    Route::get('/reset-password/{token}', [PasswordResetController::class, 'form'])->name('password.reset');
    Route::post('/reset-password', [PasswordResetController::class, 'reset'])->middleware('throttle:5,1,password-reset')->name('password.update');
});
