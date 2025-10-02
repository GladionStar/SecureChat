<?php
require_once '../config.php';

header('Content-Type: application/json; charset=utf-8');

$pdo = getDBConnection();
$user = validateSession($pdo);
$method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? '';

switch ($method) {
    case 'GET':
        if ($action === 'list') {
            getFriends($pdo, $user);
        } elseif ($action === 'requests') {
            getFriendRequests($pdo, $user);
        } elseif ($action === 'search') {
            searchUsers($pdo, $user);
        }
        break;
    case 'POST':
        if ($action === 'send') {
            sendFriendRequest($pdo, $user);
        } elseif ($action === 'accept') {
            acceptFriendRequest($pdo, $user);
        } elseif ($action === 'reject') {
            rejectFriendRequest($pdo, $user);
        }
        break;
    case 'DELETE':
        if ($action === 'remove') {
            removeFriend($pdo, $user);
        }
        break;
    default:
        jsonResponse(['error' => 'Geçersiz istek'], 405);
}

function getFriends($pdo, $user) {
    $stmt = $pdo->prepare("
        SELECT u.id, u.username, u.display_name, u.avatar, u.status, u.status_message, u.bio
        FROM users u
        INNER JOIN friends f ON (f.user_id = ? AND f.friend_id = u.id) OR (f.friend_id = ? AND f.user_id = u.id)
        WHERE f.status = 'accepted'
        ORDER BY u.display_name, u.username
    ");
    $stmt->execute([$user['user_id'], $user['user_id']]);
    $friends = $stmt->fetchAll();
    
    jsonResponse(['success' => true, 'friends' => $friends]);
}

function getFriendRequests($pdo, $user) {
    // Gelen istekler
    $stmt = $pdo->prepare("
        SELECT u.id, u.username, u.display_name, u.avatar, u.status
        FROM users u
        INNER JOIN friends f ON f.user_id = u.id
        WHERE f.friend_id = ? AND f.status = 'pending'
        ORDER BY f.created_at DESC
    ");
    $stmt->execute([$user['user_id']]);
    $incoming = $stmt->fetchAll();
    
    // Giden istekler
    $stmt = $pdo->prepare("
        SELECT u.id, u.username, u.display_name, u.avatar, u.status
        FROM users u
        INNER JOIN friends f ON f.friend_id = u.id
        WHERE f.user_id = ? AND f.status = 'pending'
        ORDER BY f.created_at DESC
    ");
    $stmt->execute([$user['user_id']]);
    $outgoing = $stmt->fetchAll();
    
    jsonResponse(['success' => true, 'incoming' => $incoming, 'outgoing' => $outgoing]);
}

function searchUsers($pdo, $user) {
    $query = sanitizeInput($_GET['q'] ?? '');
    
    if (strlen($query) < 2) {
        jsonResponse(['success' => true, 'users' => []]);
        return;
    }
    
    $stmt = $pdo->prepare("
        SELECT u.id, u.username, u.display_name, u.avatar, u.status
        FROM users u
        WHERE (u.username LIKE ? OR u.display_name LIKE ? OR u.email LIKE ?)
        AND u.id != ?
        AND u.id NOT IN (
            SELECT CASE 
                WHEN user_id = ? THEN friend_id 
                ELSE user_id 
            END
            FROM friends
            WHERE (user_id = ? OR friend_id = ?) AND status = 'accepted'
        )
        LIMIT 20
    ");
    
    $searchTerm = "%{$query}%";
    $stmt->execute([$searchTerm, $searchTerm, $searchTerm, $user['user_id'], $user['user_id'], $user['user_id'], $user['user_id']]);
    $users = $stmt->fetchAll();
    
    jsonResponse(['success' => true, 'users' => $users]);
}

function sendFriendRequest($pdo, $user) {
    $data = getInput();
    $friendId = intval($data['friend_id'] ?? 0);
    
    if ($friendId === $user['user_id']) {
        jsonResponse(['error' => 'Kendinize arkadaşlık isteği gönderemezsiniz'], 400);
    }
    
    // Kullanıcı var mı?
    $stmt = $pdo->prepare("SELECT id FROM users WHERE id = ?");
    $stmt->execute([$friendId]);
    if (!$stmt->fetch()) {
        jsonResponse(['error' => 'Kullanıcı bulunamadı'], 404);
    }
    
    // Zaten arkadaş mı?
    $stmt = $pdo->prepare("
        SELECT status FROM friends 
        WHERE ((user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?))
    ");
    $stmt->execute([$user['user_id'], $friendId, $friendId, $user['user_id']]);
    $existing = $stmt->fetch();
    
    if ($existing) {
        if ($existing['status'] === 'accepted') {
            jsonResponse(['error' => 'Zaten arkadaşsınız'], 400);
        } else {
            jsonResponse(['error' => 'Zaten bir arkadaşlık isteği var'], 400);
        }
    }
    
    // Arkadaşlık isteği gönder
    $stmt = $pdo->prepare("
        INSERT INTO friends (user_id, friend_id, status) 
        VALUES (?, ?, 'pending')
    ");
    $stmt->execute([$user['user_id'], $friendId]);
    
    jsonResponse(['success' => true, 'message' => 'Arkadaşlık isteği gönderildi']);
}

function acceptFriendRequest($pdo, $user) {
    $data = getInput();
    $friendId = intval($data['friend_id'] ?? 0);
    
    // İsteği güncelle
    $stmt = $pdo->prepare("
        UPDATE friends 
        SET status = 'accepted' 
        WHERE user_id = ? AND friend_id = ? AND status = 'pending'
    ");
    $stmt->execute([$friendId, $user['user_id']]);
    
    if ($stmt->rowCount() === 0) {
        jsonResponse(['error' => 'Arkadaşlık isteği bulunamadı'], 404);
    }
    
    jsonResponse(['success' => true, 'message' => 'Arkadaşlık isteği kabul edildi']);
}

function rejectFriendRequest($pdo, $user) {
    $data = getInput();
    $friendId = intval($data['friend_id'] ?? 0);
    
    // İsteği sil
    $stmt = $pdo->prepare("
        DELETE FROM friends 
        WHERE user_id = ? AND friend_id = ? AND status = 'pending'
    ");
    $stmt->execute([$friendId, $user['user_id']]);
    
    if ($stmt->rowCount() === 0) {
        jsonResponse(['error' => 'Arkadaşlık isteği bulunamadı'], 404);
    }
    
    jsonResponse(['success' => true, 'message' => 'Arkadaşlık isteği reddedildi']);
}

function removeFriend($pdo, $user) {
    $friendId = intval($_GET['friend_id'] ?? 0);
    
    // Arkadaşlığı sil
    $stmt = $pdo->prepare("
        DELETE FROM friends 
        WHERE ((user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?))
        AND status = 'accepted'
    ");
    $stmt->execute([$user['user_id'], $friendId, $friendId, $user['user_id']]);
    
    if ($stmt->rowCount() === 0) {
        jsonResponse(['error' => 'Arkadaşlık bulunamadı'], 404);
    }
    
    jsonResponse(['success' => true, 'message' => 'Arkadaşlıktan çıkarıldı']);
}
?>


