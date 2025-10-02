<?php
// Veritabanı yapılandırması
define('DB_HOST', 'localhost');
define('DB_USER', 'root');
define('DB_PASS', '');
define('DB_NAME', 'secure_chat');

// Güvenlik ayarları
define('SESSION_LIFETIME', 86400); // 24 saat
define('BCRYPT_COST', 12);

// Hata raporlama - Production mode
error_reporting(E_ALL);
ini_set('display_errors', 0); // Browser'a hata gösterme (JSON API için)
ini_set('display_startup_errors', 0);
ini_set('log_errors', 1);
ini_set('error_log', __DIR__ . '/error.log');

// Custom error handler - JSON response döndür
set_error_handler(function($errno, $errstr, $errfile, $errline) {
    // Sadece log'a yaz, output'a yazma
    error_log("PHP Error [$errno]: $errstr in $errfile on line $errline");
    
    // Critical errors için JSON response
    if (in_array($errno, [E_ERROR, E_CORE_ERROR, E_COMPILE_ERROR, E_USER_ERROR])) {
        http_response_code(500);
        echo json_encode(['error' => 'Internal server error']);
        exit();
    }
    
    return true; // Default error handler'ı çağırma
});

// Fatal error handler
register_shutdown_function(function() {
    $error = error_get_last();
    if ($error && in_array($error['type'], [E_ERROR, E_PARSE, E_CORE_ERROR, E_COMPILE_ERROR])) {
        error_log("Fatal Error: " . json_encode($error));
        
        // Eğer henüz output gönderilmediyse
        if (!headers_sent()) {
            http_response_code(500);
            header('Content-Type: application/json');
            echo json_encode(['error' => 'Internal server error']);
        }
    }
});

// Timezone
date_default_timezone_set('Europe/Istanbul');

// CORS ayarları
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization');

// Content-Type'ı her API dosyası kendi set etmeli
// header('Content-Type: application/json; charset=utf-8'); // Duplicate header önlemek için kaldırıldı

// OPTIONS request için
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

// Veritabanı bağlantısı
function getDBConnection() {
    try {
        $pdo = new PDO(
            "mysql:host=" . DB_HOST . ";dbname=" . DB_NAME . ";charset=utf8mb4",
            DB_USER,
            DB_PASS,
            [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES => false,
            ]
        );
        return $pdo;
    } catch (PDOException $e) {
        http_response_code(500);
        echo json_encode(['error' => 'Veritabanı bağlantı hatası']);
        exit();
    }
}

// JSON yanıt döndürme
function jsonResponse($data, $statusCode = 200) {
    http_response_code($statusCode);
    echo json_encode($data);
    exit();
}

// Oturum doğrulama
function validateSession($pdo) {
    $headers = getallheaders();
    $token = $headers['Authorization'] ?? $_SERVER['HTTP_AUTHORIZATION'] ?? '';
    
    if (strpos($token, 'Bearer ') === 0) {
        $token = substr($token, 7);
    }
    
    if (empty($token)) {
        jsonResponse(['error' => 'Oturum token\'ı gerekli'], 401);
    }
    
    $stmt = $pdo->prepare("
        SELECT s.user_id, u.* 
        FROM sessions s 
        JOIN users u ON s.user_id = u.id 
        WHERE s.session_token = ? AND s.expires_at > NOW()
    ");
    $stmt->execute([$token]);
    $user = $stmt->fetch();
    
    if (!$user) {
        jsonResponse(['error' => 'Geçersiz veya süresi dolmuş oturum'], 401);
    }
    
    return $user;
}

// Güvenli token oluşturma
function generateSecureToken($length = 64) {
    return bin2hex(random_bytes($length / 2));
}

// Şifre hash'leme
function hashPassword($password) {
    return password_hash($password, PASSWORD_BCRYPT, ['cost' => BCRYPT_COST]);
}

// Input temizleme
function sanitizeInput($data) {
    if (is_array($data)) {
        return array_map('sanitizeInput', $data);
    }
    return htmlspecialchars(strip_tags(trim($data)), ENT_QUOTES, 'UTF-8');
}

// GET/POST verisi alma
function getInput() {
    $input = file_get_contents('php://input');
    return json_decode($input, true) ?? [];
}
?>


