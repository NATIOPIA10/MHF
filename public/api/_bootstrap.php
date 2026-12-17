<?php
/**
 * Modern Home Finishing (MHF) - Shared PHP API Bootstrap & Security Helpers
 * Compatible with PHP 8.1+ on Laragon (Windows) and Plesk (Shared Linux).
 */

declare(strict_types=1);

if (!defined('MHF_API_ENTRY')) {
    http_response_code(403);
    exit('Forbidden');
}

// Never emit HTML error fragments from JSON API endpoints.
@ini_set('display_errors', '0');
@ini_set('display_startup_errors', '0');
@ini_set('html_errors', '0');
@ini_set('log_errors', '1');

if (ob_get_level() === 0) {
    ob_start();
}

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');

function mhfTruncate(string $value, int $max): string
{
    if ($max <= 0) {
        return '';
    }
    if (function_exists('mb_substr')) {
        return mb_substr($value, 0, $max, 'UTF-8');
    }
    return substr($value, 0, $max);
}

function mhfEmitJsonErrorAndExit(int $status, string $message): never
{
    while (ob_get_level() > 0) {
        @ob_end_clean();
    }
    if (!headers_sent()) {
        http_response_code($status);
        header('Content-Type: application/json; charset=utf-8');
        header('X-Content-Type-Options: nosniff');
        header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
    }
    echo json_encode(['error' => $message], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

set_error_handler(static function (int $severity, string $message, string $file, int $line): bool {
    if (!(error_reporting() & $severity)) {
        return false;
    }
    error_log(sprintf('MHF API PHP error [%d]: %s in %s:%d', $severity, $message, $file, $line));
    if (in_array($severity, [E_USER_ERROR, E_RECOVERABLE_ERROR], true)) {
        throw new ErrorException($message, 0, $severity, $file, $line);
    }
    return true;
});

set_exception_handler(static function (Throwable $e): void {
    error_log(sprintf(
        'MHF API uncaught %s: %s in %s:%d',
        $e::class,
        $e->getMessage(),
        $e->getFile(),
        $e->getLine()
    ));
    mhfEmitJsonErrorAndExit(500, 'Server error while processing your request.');
});

register_shutdown_function(static function (): void {
    $err = error_get_last();
    if ($err === null) {
        return;
    }
    $fatalTypes = [E_ERROR, E_PARSE, E_CORE_ERROR, E_COMPILE_ERROR, E_USER_ERROR];
    if (in_array($err['type'], $fatalTypes, true)) {
        error_log(sprintf(
            'MHF API fatal error [%d]: %s in %s:%d',
            $err['type'],
            $err['message'],
            $err['file'],
            $err['line']
        ));
        mhfEmitJsonErrorAndExit(500, 'Server encountered an unexpected error.');
    }
});

function apiError(int $status, string $message): never
{
    mhfEmitJsonErrorAndExit($status, $message);
}

function apiJson(mixed $data, int $status = 200): never
{
    while (ob_get_level() > 0) {
        @ob_end_clean();
    }
    if (!headers_sent()) {
        http_response_code($status);
        header('Content-Type: application/json; charset=utf-8');
        header('X-Content-Type-Options: nosniff');
        header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
    }
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function isHttpsRequest(): bool
{
    if (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') {
        return true;
    }
    if (($_SERVER['SERVER_PORT'] ?? null) === '443') {
        return true;
    }
    return (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
}

function configureOptionalDevCors(): void
{
    // Only allow an explicitly configured local dev origin (never wildcard '*' with credentials).
    $allowedOrigin = getenv('MHF_ALLOWED_ORIGIN') ?: '';
    $requestOrigin = $_SERVER['HTTP_ORIGIN'] ?? '';
    if ($allowedOrigin !== '' && $requestOrigin !== '' && hash_equals($allowedOrigin, $requestOrigin)) {
        header('Access-Control-Allow-Origin: ' . $allowedOrigin);
        header('Access-Control-Allow-Credentials: true');
        header('Access-Control-Allow-Headers: Content-Type, X-CSRF-Token');
        header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
        header('Vary: Origin');
    }
}

function startApiSession(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }
    ini_set('session.use_strict_mode', '1');
    ini_set('session.use_only_cookies', '1');
    ini_set('session.gc_maxlifetime', '3600');
    session_name('MHF_ADMIN_SESS');
    $https = isHttpsRequest();
    session_set_cookie_params([
        'lifetime' => 0,
        'path'     => '/',
        'domain'   => '',
        'secure'   => $https,
        'httponly' => true,
        'samesite' => $https ? 'None' : 'Lax',
    ]);
    session_start();

    // Enforce 30-minute idle timeout matching AdminAuthContext
    $now = time();
    if (isset($_SESSION['last_active_at']) && ($now - (int) $_SESSION['last_active_at']) > 1800) {
        $_SESSION = [];
        session_regenerate_id(true);
    }
    if (isset($_SESSION['user_id'])) {
        $_SESSION['last_active_at'] = $now;
    }
    if (empty($_SESSION['csrf_token'])) {
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    }
}

function loadDbConfig(): array
{
    $envUrl = getenv('MHF_DB_URL') ?: getenv('MYSQL_URL') ?: getenv('DATABASE_URL');
    if (is_string($envUrl) && trim($envUrl) !== '') {
        $parts = parse_url(trim($envUrl));
        if (is_array($parts) && isset($parts['host'])) {
            $dbPath = ltrim((string) ($parts['path'] ?? ''), '/');
            if ($dbPath !== '') {
                return [
                    'host'   => (string) $parts['host'],
                    'port'   => (string) ($parts['port'] ?? '3306'),
                    'dbname' => urldecode($dbPath),
                    'user'   => isset($parts['user']) ? urldecode((string) $parts['user']) : 'root',
                    'pass'   => isset($parts['pass']) ? urldecode((string) $parts['pass']) : '',
                ];
            }
        }
    }

    $envHost = getenv('MHF_DB_HOST');
    $envName = getenv('MHF_DB_NAME');
    $envUser = getenv('MHF_DB_USER');
    $envPass = getenv('MHF_DB_PASS');
    $envPort = getenv('MHF_DB_PORT') ?: '3306';

    if ($envHost !== false && $envName !== false && $envUser !== false && $envPass !== false) {
        return [
            'host'   => $envHost,
            'port'   => (string) $envPort,
            'dbname' => $envName,
            'user'   => $envUser,
            'pass'   => $envPass,
        ];
    }

    $candidates = [];
    $customConfig = getenv('MHF_DB_CONFIG');
    if ($customConfig !== false && $customConfig !== '') {
        $candidates[] = $customConfig;
    }
    // Plesk layout: /var/www/vhosts/domain/mhf-config/db.php (api/ sits inside httpdocs/api/)
    $candidates[] = dirname(__DIR__, 2) . DIRECTORY_SEPARATOR . 'mhf-config' . DIRECTORY_SEPARATOR . 'db.php';
    // Laragon layout: C:\laragon\mhf-config\db.php (api/ sits inside C:\laragon\www\mhf\api\)
    $candidates[] = dirname(__DIR__, 3) . DIRECTORY_SEPARATOR . 'mhf-config' . DIRECTORY_SEPARATOR . 'db.php';

    foreach ($candidates as $path) {
        if (is_file($path) && is_readable($path)) {
            $loaded = require $path;
            if (is_array($loaded) && isset($loaded['host'], $loaded['dbname'], $loaded['user'], $loaded['pass'])) {
                return [
                    'host'   => (string) $loaded['host'],
                    'port'   => (string) ($loaded['port'] ?? '3306'),
                    'dbname' => (string) $loaded['dbname'],
                    'user'   => (string) $loaded['user'],
                    'pass'   => (string) $loaded['pass'],
                ];
            }
        }
    }

    error_log('MHF API: Database config not found outside web root.');
    apiError(500, 'Server database configuration is not available.');
}

function getPdo(): PDO
{
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }

    $config = loadDbConfig();
    $dsn = sprintf(
        'mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4',
        $config['host'],
        $config['port'],
        $config['dbname']
    );

    try {
        $pdo = new PDO($dsn, $config['user'], $config['pass'], [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES   => false,
        ]);
        return $pdo;
    } catch (PDOException $e) {
        error_log('MHF API DB connection error: ' . $e->getMessage());
        apiError(500, 'Database connection unavailable.');
    }
}

function readJsonBody(): array
{
    $raw = file_get_contents('php://input');
    if ($raw === false || trim($raw) === '') {
        return [];
    }
    $decoded = json_decode($raw, true);
    if (!is_array($decoded)) {
        apiError(400, 'Invalid JSON request payload.');
    }
    return $decoded;
}

function verifyCsrfToken(): void
{
    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
    if (in_array($method, ['GET', 'HEAD', 'OPTIONS'], true)) {
        return;
    }

    $sessionToken = (string) ($_SESSION['csrf_token'] ?? '');
    $headerToken = (string) ($_SERVER['HTTP_X_CSRF_TOKEN'] ?? '');
    if ($headerToken === '' && function_exists('getallheaders')) {
        $allHeaders = getallheaders();
        if (is_array($allHeaders)) {
            foreach ($allHeaders as $name => $val) {
                if (strtolower((string) $name) === 'x-csrf-token') {
                    $headerToken = (string) $val;
                    break;
                }
            }
        }
    }
    if ($sessionToken === '' || $headerToken === '' || !hash_equals($sessionToken, $headerToken)) {
        apiError(403, 'Invalid or missing CSRF token.');
    }
}

function formatPublicUser(array $row): array
{
    return [
        'id'          => (string) $row['id'],
        'name'        => (string) $row['name'],
        'email'       => (string) $row['email'],
        'role'        => (string) $row['role'],
        'active'      => ((int) $row['is_active']) === 1,
        'lastLoginAt' => toIsoDate($row['last_login_at'] ?? null),
        'createdAt'   => toIsoDate($row['created_at'] ?? null) ?? gmdate('c'),
        'updatedAt'   => toIsoDate($row['updated_at'] ?? null) ?? gmdate('c'),
    ];
}

function requireAuth(PDO $pdo): array
{
    $userId = $_SESSION['user_id'] ?? null;
    if ($userId === null) {
        apiError(401, 'Authentication required.');
    }

    $stmt = $pdo->prepare(
        'SELECT id, name, email, role, is_active, last_login_at, created_at, updated_at '
        . 'FROM users WHERE id = :id AND deleted_at IS NULL LIMIT 1'
    );
    $stmt->execute([':id' => (int) $userId]);
    $user = $stmt->fetch();

    if (!$user || ((int) $user['is_active']) !== 1) {
        $_SESSION = [];
        apiError(401, 'Your session is no longer active.');
    }

    return formatPublicUser($user);
}

function requireRole(array $user, string $role): void
{
    if (($user['role'] ?? '') !== $role) {
        apiError(403, 'You do not have permission for this action.');
    }
}

function toIsoDate(?string $mysqlDate): ?string
{
    if ($mysqlDate === null || $mysqlDate === '') {
        return null;
    }
    $ts = strtotime($mysqlDate);
    if ($ts === false) {
        return $mysqlDate;
    }
    return gmdate('c', $ts);
}

function toMysqlDateTime(?string $input, ?string $default = null, bool $endOfDay = false): ?string
{
    if ($input === null || trim($input) === '') {
        return $default;
    }
    $trimmed = trim($input);
    if ($endOfDay && preg_match('/^\d{4}-\d{2}-\d{2}$/', $trimmed)) {
        $trimmed .= ' 23:59:59';
    }
    $ts = strtotime($trimmed);
    if ($ts === false) {
        return $default;
    }
    return gmdate('Y-m-d H:i:s', $ts);
}

function getClientIp(): string
{
    $ip = (string) ($_SERVER['REMOTE_ADDR'] ?? '0.0.0.0');
    return substr($ip, 0, 45);
}

function isSafeLinkUrl(string $url, bool $allowHttp = false): bool
{
    $trimmed = trim($url);
    if ($trimmed === '') {
        return false;
    }
    if (preg_match('/[\s<>"\'`]/', $trimmed)) {
        return false;
    }
    if (str_starts_with($trimmed, '#')) {
        return strlen($trimmed) > 1;
    }
    if (str_starts_with($trimmed, '/')) {
        return !str_starts_with($trimmed, '//');
    }
    $lower = strtolower($trimmed);
    if (str_starts_with($lower, 'https://')) {
        return filter_var($trimmed, FILTER_VALIDATE_URL) !== false;
    }
    if ($allowHttp && str_starts_with($lower, 'http://')) {
        return filter_var($trimmed, FILTER_VALIDATE_URL) !== false;
    }
    return false;
}

function getAppBasePath(): string
{
    $scriptName = str_replace('\\', '/', (string) ($_SERVER['SCRIPT_NAME'] ?? ''));
    if ($scriptName !== '' && preg_match('#^(.*)/api/index\.php$#i', $scriptName, $matches)) {
        return rtrim($matches[1], '/');
    }
    return '';
}

function stripAppBasePath(string $url): string
{
    $trimmed = trim($url);
    if ($trimmed === '' || !str_starts_with($trimmed, '/')) {
        return $trimmed;
    }
    $base = getAppBasePath();
    if ($base !== '' && str_starts_with($trimmed, $base . '/')) {
        $withoutBase = substr($trimmed, strlen($base));
        if (
            str_starts_with($withoutBase, '/uploads/')
            || str_starts_with($withoutBase, '/src/assets/')
            || str_starts_with($withoutBase, '/assets/')
        ) {
            return $withoutBase;
        }
    }
    return $trimmed;
}

function isValidStoredMediaRef(?string $src): bool
{
    $trimmed = trim((string) $src);
    if ($trimmed === '') {
        return false;
    }
    if (str_starts_with(strtolower($trimmed), 'data:')) {
        if (preg_match('#^data:image/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=\r\n]+)$#i', $trimmed, $m)) {
            $bin = base64_decode(str_replace(["\r", "\n"], '', $m[2]), true);
            return $bin !== false && strlen($bin) > 32;
        }
        return false;
    }
    return isSafeLinkUrl($trimmed, false);
}

function formatPublicMediaUrl(?string $path): ?string
{
    $trimmed = trim((string) $path);
    if (!isValidStoredMediaRef($trimmed)) {
        return null;
    }
    if (str_starts_with($trimmed, '/')) {
        $canonical = stripAppBasePath($trimmed);
        $base = getAppBasePath();
        if (
            $base !== ''
            && (
                str_starts_with($canonical, '/uploads/')
                || str_starts_with($canonical, '/src/assets/')
                || str_starts_with($canonical, '/assets/')
            )
        ) {
            return $base . $canonical;
        }
        return $canonical;
    }
    return $trimmed;
}

function storeBase64ImageUpload(string $dataUri): array
{
    if (!preg_match('#^data:image/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=\r\n]+)$#i', $dataUri, $matches)) {
        throw new RuntimeException('Uploaded image must be a valid JPG, PNG, or WebP file.');
    }

    $binary = base64_decode(str_replace(["\r", "\n"], '', $matches[2]), true);
    if ($binary === false || $binary === '' || strlen($binary) > 8 * 1024 * 1024) {
        throw new RuntimeException('Uploaded image is invalid or exceeds the 8 MB limit.');
    }

    $imgInfo = @getimagesizefromstring($binary);
    if (!is_array($imgInfo) || !in_array($imgInfo[2], [IMAGETYPE_JPEG, IMAGETYPE_PNG, IMAGETYPE_WEBP], true)) {
        throw new RuntimeException('Uploaded image must be a valid JPG, PNG, or WebP file.');
    }

    [$ext, $mimeType] = match ($imgInfo[2]) {
        IMAGETYPE_PNG  => ['png', 'image/png'],
        IMAGETYPE_WEBP => ['webp', 'image/webp'],
        default        => ['jpg', 'image/jpeg'],
    };

    $uploadDir = dirname(__DIR__) . DIRECTORY_SEPARATOR . 'uploads';
    if (!is_dir($uploadDir) && !@mkdir($uploadDir, 0755, true) && !is_dir($uploadDir)) {
        throw new RuntimeException('Unable to create server uploads directory.');
    }

    $indexFile = $uploadDir . DIRECTORY_SEPARATOR . 'index.html';
    if (!is_file($indexFile)) {
        @file_put_contents($indexFile, '');
    }

    $safeHtaccess = "<FilesMatch \"\\.(php|phtml|php\\d|phar|cgi|pl|py|sh)$\">\n"
        . "  <IfModule mod_authz_core.c>\n"
        . "    Require all denied\n"
        . "  </IfModule>\n"
        . "  <IfModule !mod_authz_core.c>\n"
        . "    Order allow,deny\n"
        . "    Deny from all\n"
        . "  </IfModule>\n"
        . "</FilesMatch>\n";
    $htaccessPath = $uploadDir . DIRECTORY_SEPARATOR . '.htaccess';
    $existingHtaccess = is_file($htaccessPath) ? (string) @file_get_contents($htaccessPath) : '';
    if (!is_file($htaccessPath) || str_contains($existingHtaccess, 'Options -Indexes')) {
        @file_put_contents($htaccessPath, $safeHtaccess);
    }

    $hash = hash('sha256', $binary);
    $filename = 'mhf_' . substr($hash, 0, 32) . '.' . $ext;
    $destPath = $uploadDir . DIRECTORY_SEPARATOR . $filename;
    if (!is_file($destPath)) {
        if (@file_put_contents($destPath, $binary) === false) {
            throw new RuntimeException('Unable to write uploaded image file to disk.');
        }
    }

    return [
        'stored' => '/uploads/' . $filename,
        'orig'   => $filename,
        'mime'   => $mimeType,
        'size'   => strlen($binary),
        'width'  => (int) $imgInfo[0],
        'height' => (int) $imgInfo[1],
    ];
}

function storeUploadedVideoFile(array $fileInfo): array
{
    $errCode = (int) ($fileInfo['error'] ?? UPLOAD_ERR_NO_FILE);
    if ($errCode !== UPLOAD_ERR_OK) {
        $msg = match ($errCode) {
            UPLOAD_ERR_INI_SIZE, UPLOAD_ERR_FORM_SIZE => 'Uploaded video exceeds the server maximum upload size limit.',
            UPLOAD_ERR_PARTIAL => 'Video upload was interrupted. Please try again.',
            UPLOAD_ERR_NO_FILE => 'No video file was received.',
            default => 'Server could not process the uploaded video.',
        };
        throw new RuntimeException($msg);
    }

    $tmpPath = (string) ($fileInfo['tmp_name'] ?? '');
    if ($tmpPath === '' || !is_uploaded_file($tmpPath)) {
        throw new RuntimeException('Invalid uploaded video file.');
    }

    $size = (int) ($fileInfo['size'] ?? 0);
    $maxBytes = 300 * 1024 * 1024; // 300 MB
    if ($size <= 0 || $size > $maxBytes) {
        throw new RuntimeException('Video file must be larger than 0 bytes and at most 300 MB.');
    }

    $finfo = new finfo(FILEINFO_MIME_TYPE);
    $detectedMime = strtolower((string) $finfo->file($tmpPath));

    // Read header bytes for strict container signature check (MP4/MOV/M4V ftyp or WebM EBML)
    $fh = @fopen($tmpPath, 'rb');
    if ($fh === false) {
        throw new RuntimeException('Unable to inspect uploaded video file.');
    }
    $head = (string) @fread($fh, 16);
    @fclose($fh);

    if (strlen($head) < 12) {
        throw new RuntimeException('Uploaded video file is too small or corrupted.');
    }

    $isWebm = substr($head, 0, 4) === "\x1A\x45\xDF\xA3";
    $isIsoBmff = substr($head, 4, 4) === 'ftyp';

    if ($isWebm && in_array($detectedMime, ['video/webm', 'application/octet-stream'], true)) {
        $ext = 'webm';
        $mimeType = 'video/webm';
    } elseif ($isIsoBmff && in_array($detectedMime, ['video/mp4', 'video/quicktime', 'video/x-m4v', 'application/mp4'], true)) {
        $ext = $detectedMime === 'video/quicktime' ? 'mov' : 'mp4';
        $mimeType = $detectedMime === 'video/quicktime' ? 'video/quicktime' : 'video/mp4';
    } else {
        throw new RuntimeException('Unsupported video format. Upload a valid MP4, WebM, or MOV video file.');
    }

    $uploadDir = dirname(__DIR__) . DIRECTORY_SEPARATOR . 'uploads';
    if (!is_dir($uploadDir) && !@mkdir($uploadDir, 0755, true) && !is_dir($uploadDir)) {
        throw new RuntimeException('Unable to create server uploads directory.');
    }

    $indexFile = $uploadDir . DIRECTORY_SEPARATOR . 'index.html';
    if (!is_file($indexFile)) {
        @file_put_contents($indexFile, '');
    }

    $safeHtaccess = "<FilesMatch \"\\.(php|phtml|php\\d|phar|cgi|pl|py|sh)$\">\n"
        . "  <IfModule mod_authz_core.c>\n"
        . "    Require all denied\n"
        . "  </IfModule>\n"
        . "  <IfModule !mod_authz_core.c>\n"
        . "    Order allow,deny\n"
        . "    Deny from all\n"
        . "  </IfModule>\n"
        . "</FilesMatch>\n";
    $htaccessPath = $uploadDir . DIRECTORY_SEPARATOR . '.htaccess';
    $existingHtaccess = is_file($htaccessPath) ? (string) @file_get_contents($htaccessPath) : '';
    if (!is_file($htaccessPath) || str_contains($existingHtaccess, 'Options -Indexes')) {
        @file_put_contents($htaccessPath, $safeHtaccess);
    }

    $hash = hash_file('sha256', $tmpPath);
    if ($hash === false) {
        throw new RuntimeException('Unable to hash uploaded video file.');
    }

    $filename = 'mhf_vid_' . substr($hash, 0, 32) . '.' . $ext;
    $destPath = $uploadDir . DIRECTORY_SEPARATOR . $filename;
    if (!is_file($destPath)) {
        if (!@move_uploaded_file($tmpPath, $destPath)) {
            throw new RuntimeException('Unable to save uploaded video file to server storage.');
        }
    }

    $rawOrig = basename((string) ($fileInfo['name'] ?? $filename));
    $safeOrig = preg_replace('/[^a-zA-Z0-9._-]/', '_', $rawOrig) ?: $filename;

    return [
        'stored' => '/uploads/' . $filename,
        'orig'   => mhfTruncate($safeOrig, 255),
        'mime'   => $mimeType,
        'size'   => $size,
    ];
}

function logActivity(
    PDO $pdo,
    ?int $userId,
    string $action,
    string $module,
    ?string $recordId,
    string $summary
): void {
    $stmt = $pdo->prepare(
        'INSERT INTO activity_log (user_id, action, module, record_id, summary, ip_address) '
        . 'VALUES (:user_id, :action, :module, :record_id, :summary, :ip)'
    );
    $stmt->execute([
        ':user_id'   => $userId,
        ':action'    => $action,
        ':module'    => substr($module, 0, 60),
        ':record_id' => $recordId !== null ? substr($recordId, 0, 64) : null,
        ':summary'   => mhfTruncate($summary, 500),
        ':ip'        => getClientIp(),
    ]);
}

function validatePasswordStrength(string $password): ?string
{
    if (strlen($password) < 12) {
        return 'Password must be at least 12 characters long.';
    }
    if (trim($password) !== $password) {
        return 'Password must not begin or end with whitespace.';
    }
    if (!preg_match('/[A-Z]/', $password)) {
        return 'Password must contain at least one uppercase letter.';
    }
    if (!preg_match('/[a-z]/', $password)) {
        return 'Password must contain at least one lowercase letter.';
    }
    if (!preg_match('/[0-9]/', $password)) {
        return 'Password must contain at least one number.';
    }
    if (!preg_match('/[^A-Za-z0-9]/', $password)) {
        return 'Password must contain at least one special character.';
    }
    return null;
}

function parseNumericId(string $id): int
{
    if (!ctype_digit($id) || (int) $id <= 0) {
        apiError(400, 'Invalid record ID.');
    }
    return (int) $id;
}
