<?php
require_once __DIR__ . '/../config.php';

header('Content-Type: application/json; charset=utf-8');

$pdo = getDBConnection();
$user = validateSession($pdo);
$method = $_SERVER['REQUEST_METHOD'];

switch ($method) {
    case 'PUT':
        $action = $_GET['action'] ?? '';
        if ($action === 'update_position') {
            updateChannelPosition($pdo, $user);
        } elseif ($action === 'update') {
            updateChannel($pdo, $user);
        } else {
            jsonResponse(['error' => 'Geçersiz action'], 400);
        }
        break;
        
    default:
        jsonResponse(['error' => 'Desteklenmeyen method'], 405);
}

function updateChannelPosition($pdo, $user) {
    $data = getInput();
    $channelId = intval($data['channel_id'] ?? 0);
    $categoryId = isset($data['category_id']) && $data['category_id'] !== '' ? intval($data['category_id']) : null;
    $channelOrder = $data['channel_order'] ?? [];
    
    if (!$channelId) {
        jsonResponse(['error' => 'Kanal ID gerekli'], 400);
    }
    
    try {
        // Kanalın sunucusunu bul ve yetki kontrol et
        $stmt = $pdo->prepare("
            SELECT c.server_id, sm.role 
            FROM channels c
            LEFT JOIN server_members sm ON c.server_id = sm.server_id AND sm.user_id = ?
            WHERE c.id = ?
        ");
        $stmt->execute([$user['user_id'], $channelId]);
        $channel = $stmt->fetch();
        
        if (!$channel) {
            jsonResponse(['error' => 'Kanal bulunamadı'], 404);
        }
        
        if (!in_array($channel['role'], ['owner', 'admin'])) {
            jsonResponse(['error' => 'Bu işlem için yetkiniz yok'], 403);
        }
        
        // Kategoriyi güncelle
        $stmt = $pdo->prepare("UPDATE channels SET category_id = ? WHERE id = ?");
        $stmt->execute([$categoryId, $channelId]);
        
        // Tüm kanalların pozisyonlarını güncelle
        if (!empty($channelOrder)) {
            foreach ($channelOrder as $position => $cId) {
                $stmt = $pdo->prepare("UPDATE channels SET position = ? WHERE id = ?");
                $stmt->execute([$position, $cId]);
            }
        }
        
        jsonResponse([
            'success' => true,
            'message' => 'Kanal pozisyonu güncellendi'
        ]);
        
    } catch (Exception $e) {
        error_log("Channel position update error: " . $e->getMessage());
        jsonResponse(['error' => 'Pozisyon güncellenemedi: ' . $e->getMessage()], 500);
    }
}

function updateChannel($pdo, $user) {
    $data = getInput();
    $channelId = intval($data['channel_id'] ?? 0);
    $name = trim($data['name'] ?? '');
    
    if (!$channelId || !$name) {
        jsonResponse(['error' => 'Kanal ID ve isim gerekli'], 400);
    }
    
    try {
        // Kanalın sunucusunu bul ve yetki kontrol et
        $stmt = $pdo->prepare("
            SELECT c.server_id, sm.role 
            FROM channels c
            LEFT JOIN server_members sm ON c.server_id = sm.server_id AND sm.user_id = ?
            WHERE c.id = ?
        ");
        $stmt->execute([$user['user_id'], $channelId]);
        $channel = $stmt->fetch();
        
        if (!$channel) {
            jsonResponse(['error' => 'Kanal bulunamadı'], 404);
        }
        
        if (!in_array($channel['role'], ['owner', 'admin'])) {
            jsonResponse(['error' => 'Bu işlem için yetkiniz yok'], 403);
        }
        
        // Kanal adını güncelle
        $stmt = $pdo->prepare("UPDATE channels SET name = ? WHERE id = ?");
        $stmt->execute([$name, $channelId]);
        
        jsonResponse([
            'success' => true,
            'message' => 'Kanal adı güncellendi'
        ]);
        
    } catch (Exception $e) {
        error_log("Channel update error: " . $e->getMessage());
        jsonResponse(['error' => 'Kanal güncellenemedi: ' . $e->getMessage()], 500);
    }
}
?>


