<?php
/**
 * Authentication routes:
 *   GET  /auth/me
 *   POST /auth/login
 *   POST /auth/logout
 */

declare(strict_types=1);

if (!defined('MHF_API_ENTRY')) {
    http_response_code(403);
    exit('Forbidden');
}

function handleAuthRoute(PDO $pdo, string $method, array $segments): bool
{
    if (($segments[0] ?? '') !== 'auth') {
        return false;
    }

    $action = $segments[1] ?? '';

    if ($method === 'GET' && $action === 'me') {
        $csrf = (string) ($_SESSION['csrf_token'] ?? '');
        if (!isset($_SESSION['user_id'])) {
            apiJson(['user' => null, 'csrfToken' => $csrf]);
        }

        $stmt = $pdo->prepare(
            'SELECT id, name, email, role, is_active, last_login_at, created_at, updated_at '
            . 'FROM users WHERE id = :id AND deleted_at IS NULL LIMIT 1'
        );
        $stmt->execute([':id' => (int) $_SESSION['user_id']]);
        $row = $stmt->fetch();
        if (!$row || ((int) $row['is_active']) !== 1) {
            $_SESSION = [];
            apiJson(['user' => null, 'csrfToken' => $csrf]);
        }

        apiJson([
            'user'      => formatPublicUser($row),
            'csrfToken' => $csrf,
        ]);
    }

    if ($method === 'POST' && $action === 'login') {
        $body = readJsonBody();
        $email = mb_strtolower(trim((string) ($body['email'] ?? '')), 'UTF-8');
        $password = (string) ($body['password'] ?? '');
        $ip = getClientIp();

        if ($email === '' || $password === '') {
            apiError(400, 'Email and password are required.');
        }

        // Check IP-based rate limit over last 15 minutes
        $ipStmt = $pdo->prepare(
            'SELECT COUNT(*) AS cnt FROM login_attempts '
            . 'WHERE ip_address = :ip AND success = 0 AND attempted_at >= (NOW() - INTERVAL 15 MINUTE)'
        );
        $ipStmt->execute([':ip' => $ip]);
        if ((int) ($ipStmt->fetch()['cnt'] ?? 0) >= 15) {
            apiError(429, 'Too many failed login attempts. Please wait 15 minutes.');
        }

        $stmt = $pdo->prepare(
            'SELECT id, name, email, password_hash, role, is_active, failed_logins, locked_until, '
            . 'last_login_at, created_at, updated_at '
            . 'FROM users WHERE email = :email AND deleted_at IS NULL LIMIT 1'
        );
        $stmt->execute([':email' => $email]);
        $userRow = $stmt->fetch();

        if ($userRow && !empty($userRow['locked_until'])) {
            $lockTs = strtotime((string) $userRow['locked_until']);
            if ($lockTs !== false && $lockTs > time()) {
                $remaining = $lockTs - time();
                apiError(429, "Account temporarily locked. Try again in {$remaining}s.");
            }
        }

        $verified = $userRow && password_verify($password, (string) $userRow['password_hash']);

        $attemptStmt = $pdo->prepare(
            'INSERT INTO login_attempts (email, ip_address, success) VALUES (:email, :ip, :success)'
        );
        $attemptStmt->execute([
            ':email'   => substr($email, 0, 191),
            ':ip'      => $ip,
            ':success' => $verified ? 1 : 0,
        ]);

        if (!$verified) {
            if ($userRow) {
                $nextFailed = ((int) $userRow['failed_logins']) + 1;
                $lockSql = $nextFailed >= 5 ? 'DATE_ADD(NOW(), INTERVAL 15 MINUTE)' : 'NULL';
                $failStmt = $pdo->prepare(
                    "UPDATE users SET failed_logins = :failed, locked_until = {$lockSql} WHERE id = :id"
                );
                $failStmt->execute([
                    ':failed' => $nextFailed,
                    ':id'     => (int) $userRow['id'],
                ]);
            }
            apiError(401, 'Invalid email or password.');
        }

        if (((int) $userRow['is_active']) !== 1) {
            apiError(403, 'This account is currently disabled.');
        }

        $updateStmt = $pdo->prepare(
            'UPDATE users SET failed_logins = 0, locked_until = NULL, last_login_at = NOW() WHERE id = :id'
        );
        $updateStmt->execute([':id' => (int) $userRow['id']]);

        session_regenerate_id(true);
        $_SESSION['user_id'] = (int) $userRow['id'];
        $_SESSION['last_active_at'] = time();
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));

        logActivity($pdo, (int) $userRow['id'], 'login', 'auth', (string) $userRow['id'], 'Signed in to admin portal');

        $freshStmt = $pdo->prepare(
            'SELECT id, name, email, role, is_active, last_login_at, created_at, updated_at '
            . 'FROM users WHERE id = :id LIMIT 1'
        );
        $freshStmt->execute([':id' => (int) $userRow['id']]);
        $freshUser = $freshStmt->fetch();

        apiJson([
            'user'      => formatPublicUser($freshUser ?: $userRow),
            'csrfToken' => $_SESSION['csrf_token'],
        ]);
    }

    if ($method === 'POST' && $action === 'logout') {
        verifyCsrfToken();
        $uid = isset($_SESSION['user_id']) ? (int) $_SESSION['user_id'] : null;
        if ($uid !== null) {
            logActivity($pdo, $uid, 'logout', 'auth', (string) $uid, 'Signed out of admin portal');
        }
        $_SESSION = [];
        if (ini_get('session.use_cookies')) {
            $params = session_get_cookie_params();
            setcookie(session_name(), '', [
                'expires'  => time() - 3600,
                'path'     => $params['path'],
                'domain'   => $params['domain'],
                'secure'   => $params['secure'],
                'httponly' => $params['httponly'],
                'samesite' => $params['samesite'] ?? (isHttpsRequest() ? 'None' : 'Lax'),
            ]);
        }
        session_destroy();
        apiJson(['ok' => true]);
    }

    apiError(404, 'Auth endpoint not found.');
}
