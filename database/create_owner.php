#!/usr/bin/env php
<?php
/**
 * Modern Home Finishing (MHF) - CLI-Only Owner Account Bootstrap Script
 *
 * SECURITY:
 * - Refuses execution outside PHP CLI (never place inside a public web root).
 * - Reads DB credentials from environment variables or a config file outside web root.
 * - Never logs, echoes, or stores plaintext passwords.
 */

declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    if (!headers_sent()) {
        http_response_code(403);
        header('Content-Type: text/plain; charset=utf-8');
    }
    echo "Forbidden: CLI execution only.\n";
    exit(1);
}

/**
 * Load database configuration from environment variables or external PHP file.
 *
 * Expected config file return format:
 * return [
 *     'host'    => '127.0.0.1',
 *     'port'    => '3306',
 *     'dbname'  => 'mhf_db',
 *     'user'    => 'mhf_app',
 *     'pass'    => '...',
 * ];
 */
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
    $customConfigPath = getenv('MHF_DB_CONFIG');
    if ($customConfigPath !== false && $customConfigPath !== '') {
        $candidates[] = $customConfigPath;
    }
    // Default path outside web root (e.g. /var/www/vhosts/domain/mhf-config/db.php or Laragon sibling dir)
    $candidates[] = dirname(__DIR__, 2) . DIRECTORY_SEPARATOR . 'mhf-config' . DIRECTORY_SEPARATOR . 'db.php';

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

    fwrite(STDERR, "Error: Database configuration not found.\n");
    fwrite(STDERR, "Set MHF_DB_URL/MYSQL_URL/DATABASE_URL or MHF_DB_HOST, MHF_DB_NAME, MHF_DB_USER, MHF_DB_PASS\n");
    fwrite(STDERR, "or create an external config file at MHF_DB_CONFIG.\n");
    exit(1);
}

function promptLine(string $label): string
{
    fwrite(STDOUT, $label);
    $line = fgets(STDIN);
    if ($line === false) {
        fwrite(STDERR, "\nInput aborted.\n");
        exit(1);
    }
    return trim($line);
}

function promptSecret(string $label): string
{
    fwrite(STDOUT, $label);

    if (DIRECTORY_SEPARATOR === '\\') {
        // Windows (Laragon): use PowerShell SecureString prompt so keystrokes stay hidden
        $psCommand = '$p = Read-Host -AsSecureString; '
            . '$b = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($p); '
            . 'try { [Runtime.InteropServices.Marshal]::PtrToStringAuto($b) } '
            . 'finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($b) }';
        $descriptors = [
            0 => STDIN,
            1 => ['pipe', 'w'],
            2 => STDERR,
        ];
        $proc = proc_open('powershell -NoProfile -Command ' . escapeshellarg($psCommand), $descriptors, $pipes);
        if (is_resource($proc)) {
            $secret = stream_get_contents($pipes[1]);
            fclose($pipes[1]);
            proc_close($proc);
            fwrite(STDOUT, "\n");
            return rtrim((string) $secret, "\r\n");
        }
    } else {
        // Linux / macOS: disable terminal echo safely via stty
        $hasTty = function_exists('posix_isatty') ? posix_isatty(STDIN) : true;
        if ($hasTty) {
            @exec('stty -echo 2>/dev/null', $out, $code);
            if ($code === 0) {
                $secret = fgets(STDIN);
                @exec('stty echo 2>/dev/null');
                fwrite(STDOUT, "\n");
                if ($secret === false) {
                    exit(1);
                }
                return rtrim($secret, "\r\n");
            }
        }
    }

    fwrite(STDERR, "\nError: Unable to hide terminal echo for secure password entry. Use MHF_OWNER_EMAIL and MHF_OWNER_PASSWORD env vars in headless terminals.\n");
    exit(1);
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
} catch (PDOException $e) {
    fwrite(STDERR, "Database connection failed: " . $e->getMessage() . "\n");
    exit(1);
}

fwrite(STDOUT, "=== MHF Admin Owner Account Setup ===\n");

$envName = getenv('MHF_OWNER_NAME');
$envEmail = getenv('MHF_OWNER_EMAIL');
$envPass = getenv('MHF_OWNER_PASSWORD');

if (is_string($envEmail) && trim($envEmail) !== '' && is_string($envPass) && $envPass !== '') {
    $name = is_string($envName) && trim($envName) !== '' ? trim($envName) : 'Admin Owner';
    $email = mb_strtolower(trim($envEmail), 'UTF-8');
    $password = $envPass;
    $strengthError = validatePasswordStrength($password);
    if ($strengthError !== null) {
        fwrite(STDERR, "Weak password in MHF_OWNER_PASSWORD: {$strengthError}\n");
        exit(1);
    }
} else {
    $name = promptLine('Owner full name: ');
    if ($name === '' || mb_strlen($name) > 120) {
        fwrite(STDERR, "Invalid name (1-120 characters required).\n");
        exit(1);
    }

    $emailInput = promptLine('Owner email address: ');
    $email = mb_strtolower($emailInput, 'UTF-8');
    if (!filter_var($email, FILTER_VALIDATE_EMAIL) || mb_strlen($email) > 191) {
        fwrite(STDERR, "Invalid email address.\n");
        exit(1);
    }

    $password = promptSecret('Password (min 12 chars, upper/lower/digit/symbol): ');
    $strengthError = validatePasswordStrength($password);
    if ($strengthError !== null) {
        unset($password);
        fwrite(STDERR, "Weak password: {$strengthError}\n");
        exit(1);
    }

    $confirm = promptSecret('Confirm password: ');
    if (!hash_equals($password, $confirm)) {
        unset($password, $confirm);
        fwrite(STDERR, "Passwords do not match.\n");
        exit(1);
    }
    unset($confirm);
}

$passwordHash = password_hash($password, PASSWORD_DEFAULT);
unset($password, $confirm);

if ($passwordHash === false) {
    fwrite(STDERR, "Password hashing failed.\n");
    exit(1);
}

try {
    $pdo->beginTransaction();

    $checkStmt = $pdo->prepare('SELECT id FROM users WHERE email = :email LIMIT 1');
    $checkStmt->execute([':email' => $email]);
    if ($checkStmt->fetch()) {
        $pdo->rollBack();
        fwrite(STDERR, "Error: A user with email '{$email}' already exists.\n");
        exit(1);
    }

    $insertStmt = $pdo->prepare(
        'INSERT INTO users (name, email, password_hash, role, is_active) '
        . 'VALUES (:name, :email, :password_hash, :role, 1)'
    );
    $insertStmt->execute([
        ':name'          => $name,
        ':email'         => $email,
        ':password_hash' => $passwordHash,
        ':role'          => 'owner',
    ]);

    $ownerId = (string) $pdo->lastInsertId();

    $logStmt = $pdo->prepare(
        'INSERT INTO activity_log (user_id, action, module, record_id, summary) '
        . 'VALUES (:user_id, :action, :module, :record_id, :summary)'
    );
    $logStmt->execute([
        ':user_id'   => (int) $ownerId,
        ':action'    => 'create',
        ':module'    => 'users',
        ':record_id' => $ownerId,
        ':summary'   => 'Bootstrapped initial owner account via CLI script',
    ]);

    $pdo->commit();
    fwrite(STDOUT, "Success: Owner account created (ID: {$ownerId}, Email: {$email}).\n");
} catch (Throwable $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    fwrite(STDERR, "Failed to create owner account: " . $e->getMessage() . "\n");
    exit(1);
}
