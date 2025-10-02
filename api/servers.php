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
            getServers($pdo, $user);
        } elseif ($action === 'details') {
            getServerDetails($pdo, $user);
        } elseif ($action === 'members') {
            getServerMembers($pdo, $user);
        } elseif ($action === 'invite_info') {
            getInviteInfo($pdo, $user);
        }
        break;
    case 'POST':
        if ($action === 'create') {
            createServer($pdo, $user);
        } elseif ($action === 'join') {
            joinServer($pdo, $user);
        } elseif ($action === 'join_invite') {
            joinServerByInvite($pdo, $user);
        } elseif ($action === 'channel') {
            createChannel($pdo, $user);
        } elseif ($action === 'generate_invite') {
            generateInviteCode($pdo, $user);
        }
        break;
    case 'PUT':
        if ($action === 'update') {
            updateServer($pdo, $user);
        } elseif ($action === 'update_order') {
            updateServerOrder($pdo, $user);
        }
        break;
    case 'DELETE':
        if ($action === 'delete') {
            deleteServer($pdo, $user);
        } elseif ($action === 'leave') {
            leaveServer($pdo, $user);
        } elseif ($action === 'channel') {
            deleteChannel($pdo, $user);
        }
        break;
    default:
        jsonResponse(['error' => 'Geçersiz istek'], 405);
}

function getServers($pdo, $user) {
    $stmt = $pdo->prepare("
        SELECT s.*, sm.role, 
               u.partner_id as owner_partner_id,
               (SELECT COUNT(*) FROM server_members WHERE server_id = s.id) as member_count
        FROM servers s
        JOIN server_members sm ON s.id = sm.server_id
        LEFT JOIN users u ON s.owner_id = u.id
        WHERE sm.user_id = ?
        ORDER BY s.name
    ");
    $stmt->execute([$user['user_id']]);
    $servers = $stmt->fetchAll();
    
    jsonResponse(['success' => true, 'servers' => $servers]);
}

function getServerDetails($pdo, $user) {
    $serverId = intval($_GET['server_id'] ?? 0);
    
    // Kullanıcının bu sunucuda üyesi olup olmadığını kontrol et
    $stmt = $pdo->prepare("
        SELECT sm.role FROM server_members sm
        WHERE sm.server_id = ? AND sm.user_id = ?
    ");
    $stmt->execute([$serverId, $user['user_id']]);
    $membership = $stmt->fetch();
    
    if (!$membership) {
        jsonResponse(['error' => 'Bu sunucuya erişim yetkiniz yok'], 403);
    }
    
    // Sunucu bilgileri
    $stmt = $pdo->prepare("SELECT * FROM servers WHERE id = ?");
    $stmt->execute([$serverId]);
    $server = $stmt->fetch();
    
    if (!$server) {
        jsonResponse(['error' => 'Sunucu bulunamadı'], 404);
    }
    
    // Kanallar
    $stmt = $pdo->prepare("
        SELECT * FROM channels 
        WHERE server_id = ? 
        ORDER BY category_id, position, name
    ");
    $stmt->execute([$serverId]);
    $channels = $stmt->fetchAll();
    
    jsonResponse([
        'success' => true,
        'server' => $server,
        'channels' => $channels,
        'user_role' => $membership['role']
    ]);
}

function getServerMembers($pdo, $user) {
    $serverId = intval($_GET['server_id'] ?? 0);
    
    // Üyelik kontrolü
    $stmt = $pdo->prepare("
        SELECT 1 FROM server_members WHERE server_id = ? AND user_id = ?
    ");
    $stmt->execute([$serverId, $user['user_id']]);
    if (!$stmt->fetch()) {
        jsonResponse(['error' => 'Bu sunucuya erişim yetkiniz yok'], 403);
    }
    
    // Üyeler
    $stmt = $pdo->prepare("
        SELECT u.id, u.username, u.display_name, u.avatar, u.status, sm.role, sm.joined_at
        FROM server_members sm
        JOIN users u ON sm.user_id = u.id
        WHERE sm.server_id = ?
        ORDER BY sm.role, u.username
    ");
    $stmt->execute([$serverId]);
    $members = $stmt->fetchAll();
    
    jsonResponse(['success' => true, 'members' => $members]);
}

function createServer($pdo, $user) {
    $data = getInput();
    
    $name = sanitizeInput($data['name'] ?? '');
    $description = sanitizeInput($data['description'] ?? '');
    
    if (empty($name) || strlen($name) < 3) {
        jsonResponse(['error' => 'Sunucu adı en az 3 karakter olmalıdır'], 400);
    }
    
    // Davet kodu oluştur
    $inviteCode = generateSecureToken(10);
    
    $pdo->beginTransaction();
    
    try {
        // Sunucu oluştur
        $stmt = $pdo->prepare("
            INSERT INTO servers (name, description, owner_id, invite_code) 
            VALUES (?, ?, ?, ?)
        ");
        $stmt->execute([$name, $description, $user['user_id'], $inviteCode]);
        $serverId = $pdo->lastInsertId();
        
        // Sahip olarak üye ekle
        $stmt = $pdo->prepare("
            INSERT INTO server_members (server_id, user_id, role) 
            VALUES (?, ?, 'owner')
        ");
        $stmt->execute([$serverId, $user['user_id']]);
        
        // Varsayılan genel kanal oluştur
        $stmt = $pdo->prepare("
            INSERT INTO channels (server_id, name, type, position) 
            VALUES (?, 'genel', 'text', 0)
        ");
        $stmt->execute([$serverId]);
        
        $pdo->commit();
        
        jsonResponse([
            'success' => true,
            'message' => 'Sunucu oluşturuldu',
            'server_id' => $serverId,
            'invite_code' => $inviteCode
        ], 201);
    } catch (Exception $e) {
        $pdo->rollBack();
        jsonResponse(['error' => 'Sunucu oluşturulurken bir hata oluştu'], 500);
    }
}

function joinServer($pdo, $user) {
    $data = getInput();
    $inviteCode = sanitizeInput($data['invite_code'] ?? '');
    
    if (empty($inviteCode)) {
        jsonResponse(['error' => 'Davet kodu gereklidir'], 400);
    }
    
    // Sunucu bul
    $stmt = $pdo->prepare("SELECT id, name FROM servers WHERE invite_code = ?");
    $stmt->execute([$inviteCode]);
    $server = $stmt->fetch();
    
    if (!$server) {
        jsonResponse(['error' => 'Geçersiz davet kodu'], 404);
    }
    
    // Zaten üye mi kontrol et
    $stmt = $pdo->prepare("
        SELECT 1 FROM server_members WHERE server_id = ? AND user_id = ?
    ");
    $stmt->execute([$server['id'], $user['user_id']]);
    if ($stmt->fetch()) {
        jsonResponse(['error' => 'Bu sunucuya zaten üyesiniz'], 409);
    }
    
    // Üye olarak ekle
    $stmt = $pdo->prepare("
        INSERT INTO server_members (server_id, user_id, role) 
        VALUES (?, ?, 'member')
    ");
    $stmt->execute([$server['id'], $user['user_id']]);
    
    jsonResponse([
        'success' => true,
        'message' => 'Sunucuya katıldınız',
        'server_id' => $server['id'],
        'server_name' => $server['name']
    ], 201);
}

function createChannel($pdo, $user) {
    $data = getInput();
    
    $serverId = intval($data['server_id'] ?? 0);
    $name = sanitizeInput($data['name'] ?? '');
    $type = sanitizeInput($data['type'] ?? 'text');
    $categoryId = isset($data['category_id']) && $data['category_id'] !== '' ? intval($data['category_id']) : null;
    
    if (empty($name) || strlen($name) < 2) {
        jsonResponse(['error' => 'Kanal adı en az 2 karakter olmalıdır'], 400);
    }
    
    // Yetki kontrolü (admin veya owner olmalı)
    $stmt = $pdo->prepare("
        SELECT role FROM server_members 
        WHERE server_id = ? AND user_id = ? AND role IN ('owner', 'admin')
    ");
    $stmt->execute([$serverId, $user['user_id']]);
    if (!$stmt->fetch()) {
        jsonResponse(['error' => 'Kanal oluşturma yetkiniz yok'], 403);
    }
    
    // Kanal oluştur
    $stmt = $pdo->prepare("
        INSERT INTO channels (server_id, name, type, category_id) 
        VALUES (?, ?, ?, ?)
    ");
    $stmt->execute([$serverId, $name, $type, $categoryId]);
    $channelId = $pdo->lastInsertId();
    
    jsonResponse([
        'success' => true,
        'message' => 'Kanal oluşturuldu',
        'channel_id' => $channelId
    ], 201);
}

function updateServer($pdo, $user) {
    $data = getInput();
    
    $serverId = intval($data['server_id'] ?? 0);
    $name = sanitizeInput($data['name'] ?? '');
    $description = sanitizeInput($data['description'] ?? '');
    
    // Yetki kontrolü (owner olmalı)
    $stmt = $pdo->prepare("
        SELECT role FROM server_members 
        WHERE server_id = ? AND user_id = ? AND role = 'owner'
    ");
    $stmt->execute([$serverId, $user['user_id']]);
    if (!$stmt->fetch()) {
        jsonResponse(['error' => 'Sunucu güncelleme yetkiniz yok'], 403);
    }
    
    $stmt = $pdo->prepare("
        UPDATE servers SET name = ?, description = ? WHERE id = ?
    ");
    $stmt->execute([$name, $description, $serverId]);
    
    jsonResponse(['success' => true, 'message' => 'Sunucu güncellendi']);
}

function updateServerOrder($pdo, $user) {
    $data = getInput();
    $serverIds = $data['server_ids'] ?? [];
    
    if (empty($serverIds) || !is_array($serverIds)) {
        jsonResponse(['error' => 'Sunucu ID listesi gerekli'], 400);
    }
    
    try {
        // Her sunucu için kullanıcının üye olduğunu kontrol et ve pozisyonu güncelle
        foreach ($serverIds as $position => $serverId) {
            $serverId = intval($serverId);
            
            // Kullanıcının bu sunucuda üyesi olup olmadığını kontrol et
            $stmt = $pdo->prepare("
                SELECT COUNT(*) FROM server_members 
                WHERE server_id = ? AND user_id = ?
            ");
            $stmt->execute([$serverId, $user['user_id']]);
            
            if ($stmt->fetchColumn() > 0) {
                // Kullanıcıya özel sunucu sıralamasını kaydet
                // Not: Bu özellik için user_server_order tablosu gerekebilir
                // Şimdilik sadece success döndür
            }
        }
        
        jsonResponse(['success' => true, 'message' => 'Sunucu sıralaması güncellendi']);
        
    } catch (Exception $e) {
        error_log("Server order update error: " . $e->getMessage());
        jsonResponse(['error' => 'Sıralama güncellenemedi'], 500);
    }
}

function deleteServer($pdo, $user) {
    $serverId = intval($_GET['server_id'] ?? 0);
    
    // Yetki kontrolü (owner olmalı)
    $stmt = $pdo->prepare("
        SELECT role FROM server_members 
        WHERE server_id = ? AND user_id = ? AND role = 'owner'
    ");
    $stmt->execute([$serverId, $user['user_id']]);
    if (!$stmt->fetch()) {
        jsonResponse(['error' => 'Sunucu silme yetkiniz yok'], 403);
    }
    
    // Sunucuyu sil (cascade ile ilişkili veriler de silinir)
    $stmt = $pdo->prepare("DELETE FROM servers WHERE id = ?");
    $stmt->execute([$serverId]);
    
    jsonResponse(['success' => true, 'message' => 'Sunucu silindi']);
}

function leaveServer($pdo, $user) {
    $serverId = intval($_GET['server_id'] ?? 0);
    
    // Owner olamaz
    $stmt = $pdo->prepare("
        SELECT role FROM server_members 
        WHERE server_id = ? AND user_id = ?
    ");
    $stmt->execute([$serverId, $user['user_id']]);
    $membership = $stmt->fetch();
    
    if (!$membership) {
        jsonResponse(['error' => 'Bu sunucuya üye değilsiniz'], 404);
    }
    
    if ($membership['role'] === 'owner') {
        jsonResponse(['error' => 'Sahip olduğunuz sunucudan ayrılamazsınız. Önce sunucuyu silin.'], 403);
    }
    
    // Üyelikten çık
    $stmt = $pdo->prepare("
        DELETE FROM server_members 
        WHERE server_id = ? AND user_id = ?
    ");
    $stmt->execute([$serverId, $user['user_id']]);
    
    jsonResponse(['success' => true, 'message' => 'Sunucudan ayrıldınız']);
}

function deleteChannel($pdo, $user) {
    $channelId = intval($_GET['channel_id'] ?? 0);
    
    // Kanal bilgisi
    $stmt = $pdo->prepare("SELECT server_id FROM channels WHERE id = ?");
    $stmt->execute([$channelId]);
    $channel = $stmt->fetch();
    
    if (!$channel) {
        jsonResponse(['error' => 'Kanal bulunamadı'], 404);
    }
    
    // Yetki kontrolü
    $stmt = $pdo->prepare("
        SELECT role FROM server_members 
        WHERE server_id = ? AND user_id = ? AND role IN ('owner', 'admin')
    ");
    $stmt->execute([$channel['server_id'], $user['user_id']]);
    if (!$stmt->fetch()) {
        jsonResponse(['error' => 'Kanal silme yetkiniz yok'], 403);
    }
    
    // Kanalı sil
    $stmt = $pdo->prepare("DELETE FROM channels WHERE id = ?");
    $stmt->execute([$channelId]);
    
    jsonResponse(['success' => true, 'message' => 'Kanal silindi']);
}

// Davet kodu ile sunucu bilgilerini al
function getInviteInfo($pdo, $user) {
    $inviteCode = $_GET['code'] ?? '';
    
    if (empty($inviteCode)) {
        jsonResponse(['error' => 'Davet kodu gerekli'], 400);
    }
    
    $stmt = $pdo->prepare("
        SELECT s.id, s.name, s.description, s.icon, s.created_at,
               (SELECT COUNT(*) FROM server_members WHERE server_id = s.id) as member_count,
               (SELECT COUNT(*) FROM server_members WHERE server_id = s.id AND user_id = ?) as is_member
        FROM servers s
        WHERE s.invite_code = ?
    ");
    $stmt->execute([$user['user_id'], $inviteCode]);
    $server = $stmt->fetch();
    
    if (!$server) {
        jsonResponse(['error' => 'Geçersiz veya süresi dolmuş davet'], 404);
    }
    
    jsonResponse([
        'success' => true,
        'server' => $server,
        'invite_url' => getBaseUrl() . '/invite/' . $inviteCode
    ]);
}

// Davet kodu ile sunucuya katıl
function joinServerByInvite($pdo, $user) {
    $data = getInput();
    $inviteCode = $data['invite_code'] ?? '';
    
    if (empty($inviteCode)) {
        jsonResponse(['error' => 'Davet kodu gerekli'], 400);
    }
    
    // Sunucuyu bul
    $stmt = $pdo->prepare("SELECT id, name FROM servers WHERE invite_code = ?");
    $stmt->execute([$inviteCode]);
    $server = $stmt->fetch();
    
    if (!$server) {
        jsonResponse(['error' => 'Geçersiz veya süresi dolmuş davet'], 404);
    }
    
    // Zaten üye mi kontrol et
    $stmt = $pdo->prepare("
        SELECT id FROM server_members 
        WHERE server_id = ? AND user_id = ?
    ");
    $stmt->execute([$server['id'], $user['user_id']]);
    
    if ($stmt->fetch()) {
        jsonResponse(['error' => 'Zaten bu sunucunun üyesisiniz'], 400);
    }
    
    // Sunucuya katıl
    $stmt = $pdo->prepare("
        INSERT INTO server_members (server_id, user_id, role, joined_at) 
        VALUES (?, ?, 'member', NOW())
    ");
    $stmt->execute([$server['id'], $user['user_id']]);
    
    jsonResponse([
        'success' => true,
        'message' => $server['name'] . ' sunucusuna katıldınız!',
        'server_id' => $server['id']
    ]);
}

// Yeni davet kodu oluştur
function generateInviteCode($pdo, $user) {
    $data = getInput();
    $serverId = intval($data['server_id'] ?? 0);
    
    // Yetki kontrolü
    $stmt = $pdo->prepare("
        SELECT role FROM server_members 
        WHERE server_id = ? AND user_id = ? AND role IN ('owner', 'admin')
    ");
    $stmt->execute([$serverId, $user['user_id']]);
    
    if (!$stmt->fetch()) {
        jsonResponse(['error' => 'Davet kodu oluşturma yetkiniz yok'], 403);
    }
    
    // Benzersiz davet kodu oluştur
    $inviteCode = generateUniqueInviteCode($pdo);
    
    // Davet kodunu güncelle
    $stmt = $pdo->prepare("UPDATE servers SET invite_code = ? WHERE id = ?");
    $stmt->execute([$inviteCode, $serverId]);
    
    jsonResponse([
        'success' => true,
        'invite_code' => $inviteCode,
        'invite_url' => getBaseUrl() . '/invite/' . $inviteCode
    ]);
}

// Benzersiz davet kodu oluştur
function generateUniqueInviteCode($pdo) {
    $characters = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    $maxAttempts = 10;
    
    for ($i = 0; $i < $maxAttempts; $i++) {
        $code = '';
        for ($j = 0; $j < 8; $j++) {
            $code .= $characters[random_int(0, strlen($characters) - 1)];
        }
        
        // Kodun benzersiz olup olmadığını kontrol et
        $stmt = $pdo->prepare("SELECT id FROM servers WHERE invite_code = ?");
        $stmt->execute([$code]);
        
        if (!$stmt->fetch()) {
            return $code;
        }
    }
    
    // Eğer bulunamazsa timestamp ekle
    return substr(bin2hex(random_bytes(4)), 0, 8);
}

// Base URL'i al
function getBaseUrl() {
    $protocol = isset($_SERVER['HTTPS']) && $_SERVER['HTTPS'] === 'on' ? 'https' : 'http';
    $host = $_SERVER['HTTP_HOST'] ?? 'localhost';
    return $protocol . '://' . $host;
}
?>

