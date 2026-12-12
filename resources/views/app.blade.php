<!DOCTYPE html>
<html lang="en" class="scheme-only-dark">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="csrf-token" content="{{ csrf_token() }}">
<meta name="description" content="Command six champions on a fantasy chessboard. Play a guided match against the computer or challenge a friend in your browser.">
<meta name="theme-color" content="#101c31">
<link rel="icon" href="/images/court/icons/blue.webp" type="image/webp">
<link rel="preload" as="image" href="/images/court/glade.webp" fetchpriority="high">
@if(in_array($page['component'] ?? '', ['Game', 'Replay'], true))
<link rel="preload" as="image" href="/images/court/board.webp" fetchpriority="high">
@endif
@viteReactRefresh
@vite('resources/js/app.tsx')
@inertiaHead
</head>
<body class="antialiased">@inertia</body>
</html>
