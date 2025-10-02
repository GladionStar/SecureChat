<?php
require_once '../config.php';

header('Content-Type: application/json; charset=utf-8');

$pdo = getDBConnection();
$user = validateSession($pdo);
$method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? '';

switch ($method) {
    case 'GET':
        if ($action === 'channel') {
            getChannelMessages($pdo, $user);
        } elseif ($action === 'dm') {
            getDirectMessages($pdo, $user);
        } elseif ($action === 'conversations') {
            getConversations($pdo, $user);
        }
        break;
    case 'POST':
        if ($action === 'channel') {
            sendChannelMessage($pdo, $user);
        } elseif ($action === 'dm') {
            sendDirectMessage($pdo, $user);
        }
        break;
    case 'PUT':
        if ($action === 'edit') {
            editMessage($pdo, $user);
        } elseif ($action === 'read') {
            markAsRead($pdo, $user);
        }
        break;
    case 'DELETE':
        deleteMessage($pdo, $user);
        break;
    default:
        jsonResponse(['error' => 'Geçersiz istek'], 405);
}

function getChannelMessages($pdo, $user) {
    $channelId = intval($_GET['channel_id'] ?? 0);
    $limit = min(intval($_GET['limit'] ?? 50), 100);
    $before = intval($_GET['before'] ?? 0);
    
    // Kanal erişim kontrolü
    $stmt = $pdo->prepare("
        SELECT c.server_id 
        FROM channels c
        JOIN server_members sm ON c.server_id = sm.server_id
        WHERE c.id = ? AND sm.user_id = ?
    ");
    $stmt->execute([$channelId, $user['user_id']]);
    if (!$stmt->fetch()) {
        jsonResponse(['error' => 'Bu kanala erişim yetkiniz yok'], 403);
    }
    
    // Mesajları al
    $sql = "
        SELECT m.*, u.username, u.display_name, u.avatar
        FROM messages m
        JOIN users u ON m.user_id = u.id
        WHERE m.channel_id = ?
    ";
    
    $params = [$channelId];
    
    if ($before > 0) {
        $sql .= " AND m.id < ?";
        $params[] = $before;
    }
    
    $sql .= " ORDER BY m.created_at DESC LIMIT ?";
    $params[] = $limit;
    
    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    $messages = array_reverse($stmt->fetchAll());
    
    jsonResponse(['success' => true, 'messages' => $messages]);
}

function sendChannelMessage($pdo, $user) {
    $data = getInput();
    
    $channelId = intval($data['channel_id'] ?? 0);
    $encryptedContent = $data['encrypted_content'] ?? '';
    $iv = $data['iv'] ?? '';
    $attachmentUrl = $data['attachment_url'] ?? null;
    $attachmentName = $data['attachment_name'] ?? null;
    $attachmentSize = $data['attachment_size'] ?? null;
    $attachmentType = $data['attachment_type'] ?? null;
    
    if (empty($encryptedContent) && empty($attachmentUrl)) {
        jsonResponse(['error' => 'Mesaj içeriği veya dosya gereklidir'], 400);
    }
    
    // Kanal erişim kontrolü
    $stmt = $pdo->prepare("
        SELECT c.server_id 
        FROM channels c
        JOIN server_members sm ON c.server_id = sm.server_id
        WHERE c.id = ? AND sm.user_id = ?
    ");
    $stmt->execute([$channelId, $user['user_id']]);
    if (!$stmt->fetch()) {
        jsonResponse(['error' => 'Bu kanala mesaj gönderme yetkiniz yok'], 403);
    }
    
    // Mesajı kaydet
    $stmt = $pdo->prepare("
        INSERT INTO messages (channel_id, user_id, encrypted_content, iv, attachment_url, attachment_name, attachment_size, attachment_type) 
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ");
    $stmt->execute([$channelId, $user['user_id'], $encryptedContent, $iv, $attachmentUrl, $attachmentName, $attachmentSize, $attachmentType]);
    $messageId = $pdo->lastInsertId();
    
    // Mesaj bilgilerini döndür
    $stmt = $pdo->prepare("
        SELECT m.*, u.username, u.display_name, u.avatar
        FROM messages m
        JOIN users u ON m.user_id = u.id
        WHERE m.id = ?
    ");
    $stmt->execute([$messageId]);
    $message = $stmt->fetch();
    
    jsonResponse([
        'success' => true,
        'message' => $message
    ], 201);
}

function getDirectMessages($pdo, $user) {
    $otherUserId = intval($_GET['user_id'] ?? 0);
    $limit = min(intval($_GET['limit'] ?? 50), 100);
    $before = intval($_GET['before'] ?? 0);
    
    // Arkadaş kontrolü
    $stmt = $pdo->prepare("
        SELECT 1 FROM friends 
        WHERE ((user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?))
        AND status = 'accepted'
    ");
    $stmt->execute([$user['user_id'], $otherUserId, $otherUserId, $user['user_id']]);
    if (!$stmt->fetch()) {
        jsonResponse(['error' => 'Bu kullanıcıyla mesajlaşma yetkiniz yok'], 403);
    }
    
    // Mesajları al
    $sql = "
        SELECT dm.*, 
               sender.username as sender_username, 
               sender.display_name as sender_display_name,
               sender.avatar as sender_avatar
        FROM direct_messages dm
        JOIN users sender ON dm.sender_id = sender.id
        WHERE ((dm.sender_id = ? AND dm.receiver_id = ?) OR (dm.sender_id = ? AND dm.receiver_id = ?))
    ";
    
    $params = [$user['user_id'], $otherUserId, $otherUserId, $user['user_id']];
    
    if ($before > 0) {
        $sql .= " AND dm.id < ?";
        $params[] = $before;
    }
    
    $sql .= " ORDER BY dm.created_at DESC LIMIT ?";
    $params[] = $limit;
    
    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    $messages = array_reverse($stmt->fetchAll());
    
    jsonResponse(['success' => true, 'messages' => $messages]);
}

function sendDirectMessage($pdo, $user) {
    $data = getInput();
    
    $receiverId = intval($data['receiver_id'] ?? 0);
    $encryptedContent = $data['encrypted_content'] ?? '';
    $iv = $data['iv'] ?? '';
    $attachmentUrl = $data['attachment_url'] ?? null;
    $attachmentName = $data['attachment_name'] ?? null;
    $attachmentSize = $data['attachment_size'] ?? null;
    $attachmentType = $data['attachment_type'] ?? null;
    
    if (empty($encryptedContent) && empty($attachmentUrl)) {
        jsonResponse(['error' => 'Mesaj içeriği veya dosya gereklidir'], 400);
    }
    
    if ($receiverId === $user['user_id']) {
        jsonResponse(['error' => 'Kendinize mesaj gönderemezsiniz'], 400);
    }
    
    // Arkadaş kontrolü
    $stmt = $pdo->prepare("
        SELECT 1 FROM friends 
        WHERE ((user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?))
        AND status = 'accepted'
    ");
    $stmt->execute([$user['user_id'], $receiverId, $receiverId, $user['user_id']]);
    if (!$stmt->fetch()) {
        jsonResponse(['error' => 'Bu kullanıcıya mesaj gönderme yetkiniz yok'], 403);
    }
    
    // Mesajı kaydet
    $stmt = $pdo->prepare("
        INSERT INTO direct_messages (sender_id, receiver_id, encrypted_content, iv, attachment_url, attachment_name, attachment_size, attachment_type) 
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ");
    $stmt->execute([$user['user_id'], $receiverId, $encryptedContent, $iv, $attachmentUrl, $attachmentName, $attachmentSize, $attachmentType]);
    $messageId = $pdo->lastInsertId();
    
    // Bildirim oluştur
    $stmt = $pdo->prepare("
        INSERT INTO notifications (user_id, type, content) 
        VALUES (?, 'message', ?)
    ");
    $notifContent = json_encode(['from_user_id' => $user['user_id'], 'from_username' => $user['username']]);
    $stmt->execute([$receiverId, $notifContent]);
    
    // Mesaj bilgilerini döndür
    $stmt = $pdo->prepare("
        SELECT dm.*, 
               sender.username as sender_username, 
               sender.display_name as sender_display_name,
               sender.avatar as sender_avatar
        FROM direct_messages dm
        JOIN users sender ON dm.sender_id = sender.id
        WHERE dm.id = ?
    ");
    $stmt->execute([$messageId]);
    $message = $stmt->fetch();
    
    jsonResponse([
        'success' => true,
        'message' => $message
    ], 201);
}

function getConversations($pdo, $user) {
    // Tüm DM konuşmalarını ve son mesajları al
    $stmt = $pdo->prepare("
        SELECT DISTINCT
            CASE 
                WHEN dm.sender_id = ? THEN dm.receiver_id
                ELSE dm.sender_id
            END as other_user_id,
            u.username, u.display_name, u.avatar, u.status,
            (SELECT encrypted_content FROM direct_messages 
             WHERE (sender_id = ? AND receiver_id = u.id) OR (sender_id = u.id AND receiver_id = ?)
             ORDER BY created_at DESC LIMIT 1) as last_message,
            (SELECT created_at FROM direct_messages 
             WHERE (sender_id = ? AND receiver_id = u.id) OR (sender_id = u.id AND receiver_id = ?)
             ORDER BY created_at DESC LIMIT 1) as last_message_time,
            (SELECT COUNT(*) FROM direct_messages 
             WHERE sender_id = u.id AND receiver_id = ? AND is_read = FALSE) as unread_count
        FROM direct_messages dm
        JOIN users u ON (dm.sender_id = u.id OR dm.receiver_id = u.id) AND u.id != ?
        WHERE dm.sender_id = ? OR dm.receiver_id = ?
        ORDER BY last_message_time DESC
    ");
    $stmt->execute([
        $user['user_id'], $user['user_id'], $user['user_id'],
        $user['user_id'], $user['user_id'], $user['user_id'],
        $user['user_id'], $user['user_id'], $user['user_id']
    ]);
    $conversations = $stmt->fetchAll();
    
    jsonResponse(['success' => true, 'conversations' => $conversations]);
}

function markAsRead($pdo, $user) {
    $data = getInput();
    $otherUserId = intval($data['user_id'] ?? 0);
    
    // Bu kullanıcıdan gelen okunmamış mesajları işaretle
    $stmt = $pdo->prepare("
        UPDATE direct_messages 
        SET is_read = TRUE 
        WHERE sender_id = ? AND receiver_id = ? AND is_read = FALSE
    ");
    $stmt->execute([$otherUserId, $user['user_id']]);
    
    jsonResponse(['success' => true, 'message' => 'Mesajlar okundu olarak işaretlendi']);
}

function editMessage($pdo, $user) {
    $data = getInput();
    
    $messageId = intval($data['message_id'] ?? 0);
    $encryptedContent = $data['encrypted_content'] ?? '';
    $messageType = $data['type'] ?? 'channel'; // 'channel' veya 'dm'
    
    if (empty($encryptedContent)) {
        jsonResponse(['error' => 'Mesaj içeriği gereklidir'], 400);
    }
    
    if ($messageType === 'channel') {
        // Kanal mesajı düzenleme
        $stmt = $pdo->prepare("
            UPDATE messages 
            SET encrypted_content = ?, edited_at = NOW() 
            WHERE id = ? AND user_id = ?
        ");
        $stmt->execute([$encryptedContent, $messageId, $user['user_id']]);
    } else {
        // DM düzenleme
        $stmt = $pdo->prepare("
            UPDATE direct_messages 
            SET encrypted_content = ? 
            WHERE id = ? AND sender_id = ?
        ");
        $stmt->execute([$encryptedContent, $messageId, $user['user_id']]);
    }
    
    if ($stmt->rowCount() === 0) {
        jsonResponse(['error' => 'Mesaj bulunamadı veya düzenleme yetkiniz yok'], 404);
    }
    
    jsonResponse(['success' => true, 'message' => 'Mesaj düzenlendi']);
}

function deleteMessage($pdo, $user) {
    $messageId = intval($_GET['message_id'] ?? 0);
    $messageType = $_GET['type'] ?? 'channel';
    
    if ($messageType === 'channel') {
        $stmt = $pdo->prepare("
            DELETE FROM messages WHERE id = ? AND user_id = ?
        ");
        $stmt->execute([$messageId, $user['user_id']]);
    } else {
        $stmt = $pdo->prepare("
            DELETE FROM direct_messages WHERE id = ? AND sender_id = ?
        ");
        $stmt->execute([$messageId, $user['user_id']]);
    }
    
    if ($stmt->rowCount() === 0) {
        jsonResponse(['error' => 'Mesaj bulunamadı veya silme yetkiniz yok'], 404);
    }
    
    jsonResponse(['success' => true, 'message' => 'Mesaj silindi']);
}
?>


