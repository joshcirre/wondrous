<?php

use App\Game\GameRuleException;
use App\Http\Middleware\HandleInertiaRequests;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Exceptions\ThrottleRequestsException;
use Illuminate\Http\Request;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
        channels: __DIR__.'/../routes/channels.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->web(append: [HandleInertiaRequests::class]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->render(function (ThrottleRequestsException $e, Request $request) {
            if ($request->header('X-Inertia') && $request->is('login', 'register')) {
                $seconds = (int) ($e->getHeaders()['Retry-After'] ?? 60);

                return to_route('login')->withErrors(['username' => "Too many sign-in attempts. Try again in {$seconds} seconds."]);
            }
        });
        $exceptions->render(function (GameRuleException $e, Request $request) {
            return response()->json(['message' => $e->getMessage()], 422);
        });
    })->create();
