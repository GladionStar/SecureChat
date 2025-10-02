<?php
require_once '../config.php';

header('Content-Type: application/json; charset=utf-8');

$pdo = getDBConnection();
$user = validateSession($pdo);
$method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? '';

switch ($method) {
    case 'GET':
        if ($action === 'profile') {
            getProfile($pdo, $user);
        } elseif ($action === 'notifications') {
            getNotifications($pdo, $user);
        } elseif ($action === 'publickey') {
            getPublicKey($pdo, $user);
        } else {
            jsonResponse(['error' => 'Geçersiz action parametresi'], 400);
        }
        break;
    case 'PUT':
        if ($action === 'profile') {
            updateProfile($pdo, $user);
        } elseif ($action === 'status') {
            updateStatus($pdo, $user);
        } elseif ($action === 'theme') {
            updateTheme($pdo, $user);
        }
        break;
    case 'DELETE':
        if ($action === 'notification') {
            deleteNotification($pdo, $user);
        }
        break;
    default:
        jsonResponse(['error' => 'Geçersiz istek'], 405);
}

function getProfile($pdo, $user) {
    $userId = intval($_GET['user_id'] ?? $user['user_id']);
    
    $stmt = $pdo->prepare("
        SELECT id, username, email, display_name, avatar, banner, bio, status, status_message, theme, created_at, last_seen
        FROM users WHERE id = ?
    ");
    $stmt->execute([$userId]);
    $profile = $stmt->fetch();
    
    if (!$profile) {
        jsonResponse(['error' => 'Kullanıcı bulunamadı'], 404);
    }
    
    // Eğer başka kullanıcının profilini görüyorsa email'i gösterme
    if ($userId !== $user['user_id']) {
        unset($profile['email']);
    }
    
    jsonResponse(['success' => true, 'profile' => $profile]);
}

function updateProfile($pdo, $user) {
    $data = getInput();
    
    $displayName = sanitizeInput($data['display_name'] ?? '');
    $email = sanitizeInput($data['email'] ?? '');
    $bio = sanitizeInput($data['bio'] ?? '');
    $statusMessage = sanitizeInput($data['status_message'] ?? '');
    $currentPassword = $data['current_password'] ?? '';
    $newPassword = $data['new_password'] ?? '';
    
    $updates = [];
    $params = [];
    
    if (!empty($displayName)) {
        $updates[] = "display_name = ?";
        $params[] = $displayName;
    }
    
    if (!empty($email)) {
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            jsonResponse(['error' => 'Geçersiz email adresi'], 400);
        }
        $updates[] = "email = ?";
        $params[] = $email;
    }
    
    if (isset($data['bio'])) {
        $updates[] = "bio = ?";
        $params[] = $bio;
    }
    
    if (isset($data['status_message'])) {
        $updates[] = "status_message = ?";
        $params[] = $statusMessage;
    }
    
    if (!empty($newPassword)) {
        if (empty($currentPassword)) {
            jsonResponse(['error' => 'Mevcut şifre gereklidir'], 400);
        }
        
        // Mevcut şifreyi kontrol et
        $stmt = $pdo->prepare("SELECT password_hash FROM users WHERE id = ?");
        $stmt->execute([$user['user_id']]);
        $userData = $stmt->fetch();
        
        if (!password_verify($currentPassword, $userData['password_hash'])) {
            jsonResponse(['error' => 'Mevcut şifre yanlış'], 401);
        }
        
        if (strlen($newPassword) < 8) {
            jsonResponse(['error' => 'Yeni şifre en az 8 karakter olmalıdır'], 400);
        }
        
        $updates[] = "password_hash = ?";
        $params[] = hashPassword($newPassword);
    }
    
    if (empty($updates)) {
        jsonResponse(['error' => 'Güncellenecek alan bulunamadı'], 400);
    }
    
    $params[] = $user['user_id'];
    $sql = "UPDATE users SET " . implode(", ", $updates) . " WHERE id = ?";
    
    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    
    jsonResponse(['success' => true, 'message' => 'Profil güncellendi']);
}

function updateStatus($pdo, $user) {
    $data = getInput();
    $status = sanitizeInput($data['status'] ?? '');
    
    $validStatuses = ['online', 'away', 'busy', 'offline'];
    if (!in_array($status, $validStatuses)) {
        jsonResponse(['error' => 'Geçersiz durum'], 400);
    }
    
    $stmt = $pdo->prepare("UPDATE users SET status = ? WHERE id = ?");
    $stmt->execute([$status, $user['user_id']]);
    
    jsonResponse(['success' => true, 'message' => 'Durum güncellendi']);
}

function getNotifications($pdo, $user) {
    $stmt = $pdo->prepare("
        SELECT * FROM notifications 
        WHERE user_id = ? 
        ORDER BY created_at DESC 
        LIMIT 50
    ");
    $stmt->execute([$user['user_id']]);
    $notifications = $stmt->fetchAll();
    
    // Bildirim içeriklerini parse et
    foreach ($notifications as &$notif) {
        $notif['content'] = json_decode($notif['content'], true);
    }
    
    jsonResponse(['success' => true, 'notifications' => $notifications]);
}

function deleteNotification($pdo, $user) {
    $notificationId = intval($_GET['notification_id'] ?? 0);
    
    $stmt = $pdo->prepare("
        DELETE FROM notifications WHERE id = ? AND user_id = ?
    ");
    $stmt->execute([$notificationId, $user['user_id']]);
    
    if ($stmt->rowCount() === 0) {
        jsonResponse(['error' => 'Bildirim bulunamadı'], 404);
    }
    
    jsonResponse(['success' => true, 'message' => 'Bildirim silindi']);
}

function getPublicKey($pdo, $user) {
    $userId = intval($_GET['user_id'] ?? 0);
    
    $stmt = $pdo->prepare("SELECT public_key FROM users WHERE id = ?");
    $stmt->execute([$userId]);
    $result = $stmt->fetch();
    
    if (!$result) {
        jsonResponse(['error' => 'Kullanıcı bulunamadı'], 404);
    }
    
    jsonResponse(['success' => true, 'public_key' => $result['public_key']]);
}

function updateTheme($pdo, $user) {
    $data = getInput();
    $theme = sanitizeInput($data['theme'] ?? '');
    
    $validThemes = ['dark', 'amoled', 'light', 'nord', 'dracula', 'monokai', 'gruvbox', 'ocean', 'sunset', 'forest'];
    if (!in_array($theme, $validThemes)) {
        jsonResponse(['error' => 'Geçersiz tema'], 400);
    }
    
    $stmt = $pdo->prepare("UPDATE users SET theme = ? WHERE id = ?");
    $stmt->execute([$theme, $user['user_id']]);
    
    jsonResponse(['success' => true, 'message' => 'Tema kaydedildi', 'theme' => $theme]);
}
?>

