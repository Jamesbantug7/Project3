<?php
require __DIR__ . '/config.php';

// Constants
const GIFTS = [
    'Candy Cane',
    'Snowflake',
    'Silver Bell',
    'Toy Train',
    'Golden Star',
    'Gift Box'
];
const THEMES = ['snowman', 'santa', 'gingerbread'];
const SIZES = [3, 4, 6, 8, 10];
const LEVELS = ['easy', 'normal', 'hard'];
const DUMMY_HASH = '$2y$10$usesomesillystringfore7hnbRJHxXVLeakoG8K30oukPsA.ztMG';


// Output functions
function out(array $data, int $code = 200): never {
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

function fail(string $message, int $code = 400): never {
    out(['error' => $message], $code);
}


// Profile function
function profile(PDO $pdo, int $uid): array {
    $statement = $pdo->prepare(
        'SELECT id, username FROM users WHERE id = :id LIMIT 1'
    );
    $statement->execute(['id' => $uid]);
    $user = $statement->fetch();
    if (!$user) {
        return [];
    }

    $counts = $pdo->prepare(
        'SELECT COUNT(*) AS games,
                SUM(CASE WHEN assisted = 0 THEN 1 ELSE 0 END) AS clean
         FROM games
         WHERE user_id = :id'
    );
    $counts->execute(['id' => $uid]);
    $countRow = $counts->fetch();

    $bests = $pdo->prepare(
        'SELECT MIN(duration) AS best_time, MIN(moves) AS best_moves
         FROM games
         WHERE user_id = :id AND assisted = 0'
    );
    $bests->execute(['id' => $uid]);
    $bestRow = $bests->fetch();

    $giftStatement = $pdo->prepare(
        'SELECT gift, COUNT(*) AS n
         FROM gifts
         WHERE user_id = :id
         GROUP BY gift
         ORDER BY MIN(created_at), gift'
    );
    $giftStatement->execute(['id' => $uid]);
    $gifts = array_map(
        static fn(array $row): array => [
            'gift' => (string) $row['gift'],
            'n' => (int) $row['n']
        ],
        $giftStatement->fetchAll()
    );

    $recentStatement = $pdo->prepare(
        'SELECT board_size, moves, duration, assisted
         FROM games
         WHERE user_id = :id
         ORDER BY created_at DESC, id DESC
         LIMIT 3'
    );
    $recentStatement->execute(['id' => $uid]);
    $recent = $recentStatement->fetchAll();

    $games = (int) $countRow['games'];
    $level = 'easy';
    if ($games >= 3 && count($recent) === 3) {
        $efficiency = 0.0;
        $assistedCount = 0;
        foreach ($recent as $game) {
            $assistedCount += (int) $game['assisted'];
            $tiles = ((int) $game['board_size']) ** 2;
            $efficiency += ((int) $game['moves']) / $tiles;
        }
        $efficiency /= count($recent);

        if ($assistedCount === 3) {
            $level = 'easy';
        } 
        elseif ($efficiency <= 10) {
            $level = 'hard';
        } 
        elseif ($efficiency <= 18) {
            $level = 'normal';
        } 
        else {
            $level = 'easy';
        }
    } 
    elseif ($games > 0) {
        $level = 'normal';
    }

    return [
        'user' => (string) $user['username'],
        'games' => $games,
        'clean' => (int) $countRow['clean'],
        'best_time' => $bestRow['best_time'] === null ? null : (int) $bestRow['best_time'],
        'best_moves' => $bestRow['best_moves'] === null ? null : (int) $bestRow['best_moves'],
        'level' => $level,
        'gifts' => $gifts
    ];
}


// Login function
function login_as(int $uid): void {
    session_regenerate_id(true);
    $_SESSION['uid'] = $uid;
}

// Database schema setup
function ensure_schema(PDO $pdo): void {
    $pdo->exec(
        'CREATE TABLE IF NOT EXISTS users (
            id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            username VARCHAR(20) NOT NULL UNIQUE,
            pass_hash VARCHAR(255) NOT NULL,
            created_at DATETIME NOT NULL
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4'
    );
    $pdo->exec(
        'CREATE TABLE IF NOT EXISTS games (
            id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            user_id INT UNSIGNED NOT NULL,
            theme VARCHAR(12) NOT NULL,
            board_size TINYINT UNSIGNED NOT NULL,
            level VARCHAR(6) NOT NULL,
            moves INT UNSIGNED NOT NULL,
            duration INT UNSIGNED NOT NULL,
            assisted TINYINT(1) NOT NULL DEFAULT 0,
            created_at DATETIME NOT NULL,
            INDEX idx_rank (board_size, assisted, duration, moves),
            INDEX idx_user (user_id),
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4'
    );
    $pdo->exec(
        'CREATE TABLE IF NOT EXISTS gifts (
            id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            user_id INT UNSIGNED NOT NULL,
            gift VARCHAR(40) NOT NULL,
            created_at DATETIME NOT NULL,
            INDEX idx_user (user_id),
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4'
    );
}


// Database connection
try {
    $pdo = new PDO(DB_DSN, DB_USER, DB_PASS, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false
    ]);
    ensure_schema($pdo);
} catch (PDOException $e) {
    error_log('Database setup failed: ' . $e->getMessage());
    fail('Database unavailable: ' . $e->getMessage(), 503);
}


// Request handling
$action = $_GET['action'] ?? '';
$isPost = $_SERVER['REQUEST_METHOD'] === 'POST';
$input = [];
$uid = 0;
$now = date('Y-m-d H:i:s');

session_start();
if (isset($_SESSION['uid']) && is_numeric($_SESSION['uid'])) {
    $uid = (int) $_SESSION['uid'];
}

if ($isPost) {
    $rawInput = file_get_contents('php://input');
    $decoded = json_decode($rawInput ?: '{}', true);
    if (!is_array($decoded)) {
        fail('Invalid JSON body.', 400);
    }
    $input = $decoded;
}


// Main action handler
try {
    switch ($action) {

        case 'me':
            // Get current user's profile
            if (!$uid) {
                out(['profile' => null]);
            }
            $currentProfile = profile($pdo, $uid);
            out(['profile' => $currentProfile ?: null]);

        case 'register':
            // Validate registration input
            // Create new user
            // Log user in
            // Return profile
            if (!$isPost) {
                fail('POST required.', 405);
            }
            $username = trim((string) ($input['username'] ?? ''));
            $password = (string) ($input['password'] ?? '');
            if (!preg_match('/\A[A-Za-z0-9_]{3,20}\z/', $username)) {
                fail('Username must be 3-20 letters, numbers, or underscores.');
            }
            if (strlen($password) < 8 || strlen($password) > 72) {
                fail('Password must be 8-72 characters.');
            }

            $hash = password_hash($password, PASSWORD_DEFAULT);
            if (!is_string($hash)) {
                fail('Could not create account.');
            }

            $insert = $pdo->prepare(
                'INSERT INTO users (username, pass_hash, created_at) VALUES (:username, :hash, :created)'
            );
            try {
                $insert->execute([
                    'username' => $username,
                    'hash' => $hash,
                    'created' => $now
                ]);
            } catch (PDOException $e) {
                if ((int) $e->errorInfo[1] === 1062) {
                    fail('Username is already taken.', 409);
                }
                throw $e;
            }

            $newUid = (int) $pdo->lastInsertId();
            login_as($newUid);
            out(['profile' => profile($pdo, $newUid)]);

        case 'login':
            // Find user
            // Verify password
            // Start session
            // Return profile
            if (!$isPost) {
                fail('POST required.', 405);
            }
            $username = trim((string) ($input['username'] ?? ''));
            $password = (string) ($input['password'] ?? '');

            $statement = $pdo->prepare(
                'SELECT id, pass_hash FROM users WHERE username = :username LIMIT 1'
            );
            $statement->execute(['username' => $username]);
            $user = $statement->fetch();

            $hash = $user ? (string) $user['pass_hash'] : DUMMY_HASH;
            $valid = password_verify($password, $hash);
            if (!$user || !$valid) {
                fail('Invalid username or password.', 401);
            }

            login_as((int) $user['id']);
            out(['profile' => profile($pdo, (int) $user['id'])]);

        case 'logout':
            // Clear session
            // Destroy session
            if (!$isPost) {
                fail('POST required.', 405);
            }
            $_SESSION = [];
            if (ini_get('session.use_cookies')) {
                $params = session_get_cookie_params();
                setcookie(
                    session_name(),
                    '',
                    time() - 42000,
                    $params['path'],
                    $params['domain'],
                    $params['secure'],
                    $params['httponly']
                );
            }
            session_destroy();
            out(['profile' => null]);

        case 'result':
            // Validate game result
            // Save game
            // Calculate gift reward
            // Save gift
            // Return updated profile
            if (!$isPost) {
                fail('POST required.', 405);
            }
            if (!$uid) {
                fail('Sign in to save game results.', 401);
            }

            $theme = (string) ($input['theme'] ?? '');
            $size = filter_var($input['size'] ?? null, FILTER_VALIDATE_INT);
            $level = (string) ($input['level'] ?? '');
            $moves = filter_var($input['moves'] ?? null, FILTER_VALIDATE_INT);
            $seconds = filter_var($input['seconds'] ?? null, FILTER_VALIDATE_INT);
            $assisted = filter_var(
                $input['assisted'] ?? false,
                FILTER_VALIDATE_BOOLEAN,
                FILTER_NULL_ON_FAILURE
            );

            if (!in_array($theme, THEMES, true)) {
                fail('Invalid theme.');
            }
            if ($size === false || !in_array($size, SIZES, true)) {
                fail('Invalid board size.');
            }
            if (!in_array($level, LEVELS, true)) {
                fail('Invalid difficulty level.');
            }
            if ($moves === false || $moves < 1 || $moves > 100000) {
                fail('Invalid move count.');
            }
            if ($seconds === false || $seconds < 0 || $seconds > 86400) {
                fail('Invalid duration.');
            }
            if (!is_bool($assisted)) {
                fail('Invalid assistance value.');
            }

            $pdo->beginTransaction();
            $gameInsert = $pdo->prepare(
                'INSERT INTO games
                    (user_id, theme, board_size, level, moves, duration, assisted, created_at)
                 VALUES
                    (:uid, :theme, :size, :level, :moves, :duration, :assisted, :created)'
            );
            $gameInsert->execute([
                'uid' => $uid,
                'theme' => $theme,
                'size' => $size,
                'level' => $level,
                'moves' => $moves,
                'duration' => $seconds,
                'assisted' => $assisted ? 1 : 0,
                'created' => $now
            ]);

            $gift = GIFTS[random_int(0, count(GIFTS) - 1)];
            $giftInsert = $pdo->prepare(
                'INSERT INTO gifts (user_id, gift, created_at) VALUES (:uid, :gift, :created)'
            );
            $giftInsert->execute([
                'uid' => $uid,
                'gift' => $gift,
                'created' => $now
            ]);
            $pdo->commit();

            out([
                'gift' => $gift,
                'profile' => profile($pdo, $uid)
            ]);

        case 'leaders':
            // Validate board size
            // Retrieve leaderboard
            // Return leaderboard
            $size = filter_var($_GET['size'] ?? null, FILTER_VALIDATE_INT);
            if ($size === false || !in_array($size, SIZES, true)) {
                fail('Invalid board size.');
            }

            $statement = $pdo->prepare(
                'SELECT u.username, g.theme, g.level, g.moves, g.duration,
                        g.created_at
                 FROM games g
                 JOIN users u ON u.id = g.user_id
                 WHERE g.board_size = :size AND g.assisted = 0
                 ORDER BY g.duration ASC, g.moves ASC, g.created_at ASC
                 LIMIT 10'
            );
            $statement->execute(['size' => $size]);
            $leaders = array_map(
                static fn(array $row): array => [
                    'username' => (string) $row['username'],
                    'theme' => (string) $row['theme'],
                    'level' => (string) $row['level'],
                    'moves' => (int) $row['moves'],
                    'duration' => (int) $row['duration'],
                    'created_at' => (string) $row['created_at']
                ],
                $statement->fetchAll()
            );
            out(['leaders' => $leaders]);

        default:
            // Unknown action
            fail('Unknown action.', 404);
    }

} catch (PDOException $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log('Database request failed: ' . $e->getMessage());
    fail('Server database error: ' . $e->getMessage(), 500);
}