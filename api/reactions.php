<?php
require_once __DIR__ . '/../config.php';

header('Content-Type: application/json; charset=utf-8');

$pdo = getDBConnection();
$user = validateSession($pdo);
$method = $_SERVER['REQUEST_METHOD'];

switch ($method) {
    case 'GET':
        getReactions($pdo, $user);
        break;
        
    case 'POST':
        addReaction($pdo, $user);
        break;
        
    case 'DELETE':
        removeReaction($pdo, $user);
        break;
        
    default:
        jsonResponse(['error' => 'Desteklenmeyen method'], 405);
}

function getReactions($pdo, $user) {
    try {
        $messageId = intval($_GET['message_id'] ?? 0);
        $messageType = $_GET['type'] ?? 'channel'; // 'channel' veya 'dm'
        
        if (!$messageId) {
            jsonResponse(['error' => 'Mesaj ID gerekli'], 400);
            return;
        }
        
        // Tablo ismini kontrol et
        $table = $messageType === 'dm' ? 'dm_reactions' : 'message_reactions';
        
        // Tablo varlığını kontrol et
        $checkTable = $pdo->query("SHOW TABLES LIKE '$table'")->fetch();
        if (!$checkTable) {
            // Tablo yoksa boş array dön
            jsonResponse(['success' => true, 'reactions' => []]);
            return;
        }
        
        // Reactions'ı al - SQL ONLY_FULL_GROUP_BY uyumlu
        $stmt = $pdo->prepare("
            SELECT 
                r.emoji, 
                COUNT(*) as count,
                MAX(r.user_id) as user_id,
                MAX(u.username) as username,
                MAX(u.display_name) as display_name,
                MAX(u.avatar) as avatar
            FROM $table r
            LEFT JOIN users u ON r.user_id = u.id
            WHERE r.message_id = ?
            GROUP BY r.emoji
            ORDER BY MIN(r.created_at) ASC
        ");
        $stmt->execute([$messageId]);
        $reactions = $stmt->fetchAll(PDO::FETCH_ASSOC);
        
        // Kullanıcının tepkilerini işaretle
        foreach ($reactions as &$reaction) {
            $stmt = $pdo->prepare("
                SELECT COUNT(*) FROM $table 
                WHERE message_id = ? AND user_id = ? AND emoji = ?
            ");
            $stmt->execute([$messageId, $user['user_id'], $reaction['emoji']]);
            $reaction['user_reacted'] = (bool)$stmt->fetchColumn();
            
            // Count'u integer yap
            $reaction['count'] = (int)$reaction['count'];
        }
        
        jsonResponse(['success' => true, 'reactions' => $reactions]);
        
    } catch (Exception $e) {
        error_log('Reactions getReactions error: ' . $e->getMessage());
        // Hata durumunda boş array dön, crash'i önle
        jsonResponse(['success' => true, 'reactions' => []]);
    }
}

function addReaction($pdo, $user) {
    $data = getInput();
    $messageId = intval($data['message_id'] ?? 0);
    $emoji = sanitizeInput($data['emoji'] ?? '');
    $messageType = $data['type'] ?? 'channel';
    
    if (!$messageId || empty($emoji)) {
        jsonResponse(['error' => 'Mesaj ID ve emoji gerekli'], 400);
    }
    
    $table = $messageType === 'dm' ? 'dm_reactions' : 'message_reactions';
    
    try {
        $stmt = $pdo->prepare("
            INSERT INTO $table (message_id, user_id, emoji) 
            VALUES (?, ?, ?)
            ON DUPLICATE KEY UPDATE created_at = created_at
        ");
        $stmt->execute([$messageId, $user['user_id'], $emoji]);
        
        jsonResponse(['success' => true, 'message' => 'Tepki eklendi']);
    } catch (Exception $e) {
        jsonResponse(['error' => 'Tepki eklenemedi: ' . $e->getMessage()], 500);
    }
}

function removeReaction($pdo, $user) {
    $data = getInput();
    $messageId = intval($data['message_id'] ?? 0);
    $emoji = sanitizeInput($data['emoji'] ?? '');
    $messageType = $data['type'] ?? 'channel';
    
    if (!$messageId || empty($emoji)) {
        jsonResponse(['error' => 'Mesaj ID ve emoji gerekli'], 400);
    }
    
    $table = $messageType === 'dm' ? 'dm_reactions' : 'message_reactions';
    
    $stmt = $pdo->prepare("
        DELETE FROM $table 
        WHERE message_id = ? AND user_id = ? AND emoji = ?
    ");
    $stmt->execute([$messageId, $user['user_id'], $emoji]);
    
    jsonResponse(['success' => true, 'message' => 'Tepki kaldırıldı']);
}
?>

