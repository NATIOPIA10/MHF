<?php
/**
 * Modern Home Finishing (MHF) - REST API Front Controller
 * Works via Apache rewrite (/api/auth/login) OR query param (/api/index.php?route=/auth/login).
 */

declare(strict_types=1);

define('MHF_API_ENTRY', true);

require_once __DIR__ . '/_bootstrap.php';
require_once __DIR__ . '/routes/auth.php';
require_once __DIR__ . '/routes/admin_ops.php';
require_once __DIR__ . '/routes/catalog.php';
require_once __DIR__ . '/routes/public_site.php';

configureOptionalDevCors();

$method = strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET'));
if ($method === 'OPTIONS') {
    http_response_code(204);
    exit;
}

startApiSession();

// Resolve route from ?route=... (works on Apache, Nginx, and Laragon without rewrite) or PATH_INFO
$rawRoute = '';
if (isset($_GET['route']) && is_string($_GET['route'])) {
    $rawRoute = $_GET['route'];
} elseif (!empty($_SERVER['REQUEST_URI'])) {
    $queryStr = (string) (parse_url((string) $_SERVER['REQUEST_URI'], PHP_URL_QUERY) ?? '');
    if ($queryStr !== '') {
        parse_str($queryStr, $queryParams);
        if (isset($queryParams['route']) && is_string($queryParams['route'])) {
            $rawRoute = $queryParams['route'];
        }
    }
}
if ($rawRoute === '' && isset($_SERVER['PATH_INFO']) && is_string($_SERVER['PATH_INFO'])) {
    $rawRoute = $_SERVER['PATH_INFO'];
}
if ($rawRoute === '' && isset($_SERVER['REQUEST_URI'])) {
    $uriPath = (string) parse_url((string) $_SERVER['REQUEST_URI'], PHP_URL_PATH);
    $scriptDir = rtrim(str_replace('\\', '/', dirname((string) ($_SERVER['SCRIPT_NAME'] ?? ''))), '/');
    if ($scriptDir !== '' && str_starts_with($uriPath, $scriptDir)) {
        $rawRoute = substr($uriPath, strlen($scriptDir));
    }
    $rawRoute = (string) preg_replace('#^/?index\.php(?:/|$)#', '/', $rawRoute);
}

$cleanRoute = trim($rawRoute, '/');
$segments = $cleanRoute === '' ? [] : explode('/', $cleanRoute);

$pdo = getPdo();

if ($method === 'GET' && ($segments[0] ?? '') === 'health') {
    $pdo->query('SELECT 1')->fetchColumn();
    apiJson(['ok' => true, 'database' => 'connected']);
}

// Public quote creation has its own rate limit; all other mutations require a valid CSRF token.
$isPublicInquiryCreate = $method === 'POST' && ($segments[0] ?? '') === 'inquiries' && !isset($segments[1]) && !isset($_SESSION['user_id']);
$isLoginRoute = $method === 'POST' && ($segments[0] ?? '') === 'auth' && ($segments[1] ?? '') === 'login';

if (!$isPublicInquiryCreate && !$isLoginRoute) {
    verifyCsrfToken();
}

if (handlePublicSiteRoute($pdo, $method, $segments)) {
    exit;
}

if (handleAuthRoute($pdo, $method, $segments)) {
    exit;
}

if (handleAdminOpsRoute($pdo, $method, $segments)) {
    exit;
}

if (handleCatalogRoute($pdo, $method, $segments)) {
    exit;
}

apiError(404, 'API endpoint not found.');
