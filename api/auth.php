<?php
require_once '../config.php';

header('Content-Type: application/json; charset=utf-8');

$pdo = getDBConnection();
$method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? '';

switch ($method) {
    case 'POST':
        if ($action === 'register') {
            register($pdo);
        } elseif ($action === 'login') {
            login($pdo);
        } elseif ($action === 'logout') {
            logout($pdo);
        }
        break;
    default:
        jsonResponse(['error' => 'Geçersiz istek'], 405);
}

function register($pdo) {
    $data = getInput();
    
    $username = sanitizeInput($data['username'] ?? '');
    $email = sanitizeInput($data['email'] ?? '');
    $password = $data['password'] ?? '';
    $displayName = sanitizeInput($data['display_name'] ?? $username);
    $publicKey = $data['public_key'] ?? '';
    
    // Validasyon
    if (empty($username) || empty($email) || empty($password)) {
        jsonResponse(['error' => 'Tüm alanlar zorunludur'], 400);
    }
    
    if (strlen($username) < 3 || strlen($username) > 50) {
        jsonResponse(['error' => 'Kullanıcı adı 3-50 karakter arası olmalıdır'], 400);
    }
    
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        jsonResponse(['error' => 'Geçersiz email adresi'], 400);
    }
    
    if (strlen($password) < 8) {
        jsonResponse(['error' => 'Şifre en az 8 karakter olmalıdır'], 400);
    }
    
    // Kullanıcı var mı kontrol et
    $stmt = $pdo->prepare("SELECT id FROM users WHERE username = ? OR email = ?");
    $stmt->execute([$username, $email]);
    if ($stmt->fetch()) {
        jsonResponse(['error' => 'Bu kullanıcı adı veya email zaten kullanılıyor'], 409);
    }
    
    // Yeni kullanıcı oluştur
    $passwordHash = hashPassword($password);
    
    $stmt = $pdo->prepare("
        INSERT INTO users (username, email, password_hash, display_name, public_key, status) 
        VALUES (?, ?, ?, ?, ?, 'online')
    ");
    
    try {
        $stmt->execute([$username, $email, $passwordHash, $displayName, $publicKey]);
        $userId = $pdo->lastInsertId();
        
        // Oturum oluştur
        $sessionToken = generateSecureToken();
        $expiresAt = date('Y-m-d H:i:s', time() + SESSION_LIFETIME);
        
        $stmt = $pdo->prepare("
            INSERT INTO sessions (user_id, session_token, expires_at) 
            VALUES (?, ?, ?)
        ");
        $stmt->execute([$userId, $sessionToken, $expiresAt]);
        
        jsonResponse([
            'success' => true,
            'message' => 'Kayıt başarılı',
            'token' => $sessionToken,
            'user' => [
                'id' => $userId,
                'username' => $username,
                'email' => $email,
                'display_name' => $displayName
            ]
        ], 201);
    } catch (PDOException $e) {
        jsonResponse(['error' => 'Kayıt sırasında bir hata oluştu'], 500);
    }
}

function login($pdo) {
    $data = getInput();
    
    $username = sanitizeInput($data['username'] ?? '');
    $password = $data['password'] ?? '';
    $publicKey = $data['public_key'] ?? '';
    
    if (empty($username) || empty($password)) {
        jsonResponse(['error' => 'Kullanıcı adı ve şifre gereklidir'], 400);
    }
    
    // Kullanıcıyı bul
    $stmt = $pdo->prepare("SELECT * FROM users WHERE username = ? OR email = ?");
    $stmt->execute([$username, $username]);
    $user = $stmt->fetch();
    
    if (!$user || !password_verify($password, $user['password_hash'])) {
        jsonResponse(['error' => 'Geçersiz kullanıcı adı veya şifre'], 401);
    }
    
    // Public key güncelle (değişmişse)
    if (!empty($publicKey) && $publicKey !== $user['public_key']) {
        $stmt = $pdo->prepare("UPDATE users SET public_key = ? WHERE id = ?");
        $stmt->execute([$publicKey, $user['id']]);
    }
    
    // Durumu online yap
    $stmt = $pdo->prepare("UPDATE users SET status = 'online' WHERE id = ?");
    $stmt->execute([$user['id']]);
    
    // Yeni oturum oluştur
    $sessionToken = generateSecureToken();
    $expiresAt = date('Y-m-d H:i:s', time() + SESSION_LIFETIME);
    
    $stmt = $pdo->prepare("
        INSERT INTO sessions (user_id, session_token, expires_at) 
        VALUES (?, ?, ?)
    ");
    $stmt->execute([$user['id'], $sessionToken, $expiresAt]);
    
    jsonResponse([
        'success' => true,
        'message' => 'Giriş başarılı',
        'token' => $sessionToken,
        'user' => [
            'id' => $user['id'],
            'username' => $user['username'],
            'email' => $user['email'],
            'display_name' => $user['display_name'],
            'avatar' => $user['avatar'],
            'status' => 'online',
            'public_key' => $publicKey ?: $user['public_key']
        ]
    ]);
}

function logout($pdo) {
    $user = validateSession($pdo);
    
    // Oturumu sil
    $headers = getallheaders();
    $token = $headers['Authorization'] ?? $_SERVER['HTTP_AUTHORIZATION'] ?? '';
    if (strpos($token, 'Bearer ') === 0) {
        $token = substr($token, 7);
    }
    
    $stmt = $pdo->prepare("DELETE FROM sessions WHERE session_token = ?");
    $stmt->execute([$token]);
    
    // Durumu offline yap
    $stmt = $pdo->prepare("UPDATE users SET status = 'offline' WHERE id = ?");
    $stmt->execute([$user['user_id']]);
    
    jsonResponse(['success' => true, 'message' => 'Çıkış başarılı']);
}
?>


