<?php
require_once __DIR__ . '/../config.php';

header('Content-Type: application/json; charset=utf-8');

try {
    $pdo = getDBConnection();
    $user = validateSession($pdo);
    $method = $_SERVER['REQUEST_METHOD'];
    
    error_log("Roles API - Method: $method, Action: " . ($_GET['action'] ?? 'default'));
    
    switch ($method) {
        case 'GET':
            $action = $_GET['action'] ?? 'list';
            if ($action === 'list') {
                listRoles($pdo, $user);
            } elseif ($action === 'permissions') {
                getPermissions($pdo, $user);
            } elseif ($action === 'user_roles') {
                getUserRoles($pdo, $user);
            } else {
                jsonResponse(['error' => 'Geçersiz action'], 400);
            }
            break;
            
        case 'POST':
            $action = $_GET['action'] ?? 'create';
            if ($action === 'create') {
                createRole($pdo, $user);
            } elseif ($action === 'assign') {
                assignRole($pdo, $user);
            } else {
                jsonResponse(['error' => 'Geçersiz action'], 400);
            }
            break;
            
        case 'PUT':
            updateRole($pdo, $user);
            break;
            
        case 'DELETE':
            $action = $_GET['action'] ?? 'delete';
            if ($action === 'delete') {
                deleteRole($pdo, $user);
            } elseif ($action === 'remove') {
                removeRole($pdo, $user);
            } else {
                jsonResponse(['error' => 'Geçersiz action'], 400);
            }
            break;
            
        default:
            jsonResponse(['error' => 'Desteklenmeyen method'], 405);
    }
} catch (Exception $e) {
    error_log("Roles API Error: " . $e->getMessage());
    error_log("Stack trace: " . $e->getTraceAsString());
    jsonResponse(['error' => 'İç sunucu hatası: ' . $e->getMessage()], 500);
}

// Sunucunun tüm rollerini listele
function listRoles($pdo, $user) {
    try {
        $serverId = intval($_GET['server_id'] ?? 0);
        
        if (!$serverId) {
            jsonResponse(['error' => 'Sunucu ID gerekli'], 400);
        }
        
        // Kullanıcının sunucu üyesi olduğunu kontrol et
        $stmt = $pdo->prepare("
            SELECT COUNT(*) FROM server_members 
            WHERE server_id = ? AND user_id = ?
        ");
        $stmt->execute([$serverId, $user['user_id']]);
        
        if ($stmt->fetchColumn() == 0) {
            jsonResponse(['error' => 'Bu sunucuya erişim yetkiniz yok'], 403);
        }
        
        // Rolleri getir
        $stmt = $pdo->prepare("
            SELECT id, name, color, position, permissions, hoist, mentionable,
                   created_at, updated_at
            FROM server_roles 
            WHERE server_id = ? 
            ORDER BY position DESC, id ASC
        ");
        $stmt->execute([$serverId]);
        $roles = $stmt->fetchAll();
        
        jsonResponse(['success' => true, 'roles' => $roles]);
    } catch (Exception $e) {
        error_log("listRoles error: " . $e->getMessage());
        jsonResponse(['error' => 'Roller yüklenemedi: ' . $e->getMessage()], 500);
    }
}

// Kullanıcının yetki listesini al
function getPermissions($pdo, $user) {
    try {
        $serverId = intval($_GET['server_id'] ?? 0);
        $userId = intval($_GET['user_id'] ?? $user['user_id']);
        
        if (!$serverId) {
            jsonResponse(['error' => 'Sunucu ID gerekli'], 400);
        }
        
        $permissions = calculateUserPermissions($pdo, $serverId, $userId);
        
        jsonResponse([
            'success' => true,
            'permissions' => $permissions,
            'is_admin' => ($permissions & (1 << 24)) > 0  // ADMINISTRATOR
        ]);
    } catch (Exception $e) {
        error_log("getPermissions error: " . $e->getMessage());
        jsonResponse(['error' => 'Yetkiler alınamadı: ' . $e->getMessage()], 500);
    }
}

// Kullanıcının rollerini al
function getUserRoles($pdo, $user) {
    try {
        $serverId = intval($_GET['server_id'] ?? 0);
        $userId = intval($_GET['user_id'] ?? $user['user_id']);
        
        if (!$serverId) {
            jsonResponse(['error' => 'Sunucu ID gerekli'], 400);
        }
        
        $stmt = $pdo->prepare("
            SELECT r.id, r.name, r.color, r.position, r.permissions
            FROM user_roles ur
            LEFT JOIN server_roles r ON ur.role_id = r.id
            WHERE ur.user_id = ? AND ur.server_id = ?
            ORDER BY r.position DESC
        ");
        $stmt->execute([$userId, $serverId]);
        $roles = $stmt->fetchAll();
        
        jsonResponse(['success' => true, 'roles' => $roles]);
    } catch (Exception $e) {
        error_log("getUserRoles error: " . $e->getMessage());
        jsonResponse(['error' => 'Kullanıcı rolleri alınamadı: ' . $e->getMessage()], 500);
    }
}

// Yeni rol oluştur
function createRole($pdo, $user) {
    $data = getInput();
    $serverId = intval($data['server_id'] ?? 0);
    $name = sanitizeInput($data['name'] ?? 'Yeni Rol');
    $color = sanitizeInput($data['color'] ?? '#99AAB5');
    $permissions = intval($data['permissions'] ?? 104324673);  // Varsayılan
    $hoist = intval($data['hoist'] ?? 0);
    $mentionable = intval($data['mentionable'] ?? 0);
    
    if (!$serverId) {
        jsonResponse(['error' => 'Sunucu ID gerekli'], 400);
    }
    
    // Yetki kontrolü
    if (!checkPermission($pdo, $serverId, $user['user_id'], 'MANAGE_ROLES')) {
        jsonResponse(['error' => 'Rol oluşturma yetkiniz yok'], 403);
    }
    
    try {
        // En yüksek pozisyonu bul
        $stmt = $pdo->prepare("
            SELECT MAX(position) as max_pos FROM server_roles WHERE server_id = ?
        ");
        $stmt->execute([$serverId]);
        $maxPos = $stmt->fetchColumn() ?? 0;
        
        // Rolü oluştur
        $stmt = $pdo->prepare("
            INSERT INTO server_roles 
            (server_id, name, color, position, permissions, hoist, mentionable) 
            VALUES (?, ?, ?, ?, ?, ?, ?)
        ");
        $stmt->execute([
            $serverId, $name, $color, 
            $maxPos + 1, $permissions, 
            $hoist, $mentionable
        ]);
        
        $roleId = $pdo->lastInsertId();
        
        jsonResponse([
            'success' => true,
            'message' => 'Rol oluşturuldu',
            'role' => [
                'id' => $roleId,
                'name' => $name,
                'color' => $color,
                'position' => $maxPos + 1,
                'permissions' => $permissions
            ]
        ]);
        
    } catch (Exception $e) {
        error_log("Role create error: " . $e->getMessage());
        jsonResponse(['error' => 'Rol oluşturulamadı: ' . $e->getMessage()], 500);
    }
}

// Rol güncelle
function updateRole($pdo, $user) {
    try {
        $data = getInput();
        $roleId = intval($data['role_id'] ?? 0);
        
        if (!$roleId) {
            jsonResponse(['error' => 'Rol ID gerekli'], 400);
        }
        
        // Rolün sunucusunu bul
        $stmt = $pdo->prepare("SELECT server_id FROM server_roles WHERE id = ?");
        $stmt->execute([$roleId]);
        $role = $stmt->fetch();
        
        if (!$role) {
            jsonResponse(['error' => 'Rol bulunamadı'], 404);
        }
        
        // Yetki kontrolü
        if (!checkPermission($pdo, $role['server_id'], $user['user_id'], 'MANAGE_ROLES')) {
            jsonResponse(['error' => 'Rol düzenleme yetkiniz yok'], 403);
        }
        
        $updates = [];
        $params = [];
        
        if (isset($data['name'])) {
            $updates[] = "name = ?";
            $params[] = sanitizeInput($data['name']);
        }
        
        if (isset($data['color'])) {
            $updates[] = "color = ?";
            $params[] = sanitizeInput($data['color']);
        }
        
        if (isset($data['permissions'])) {
            $updates[] = "permissions = ?";
            $params[] = intval($data['permissions']);
        }
        
        if (isset($data['hoist'])) {
            $updates[] = "hoist = ?";
            $params[] = intval($data['hoist']);
        }
        
        if (isset($data['mentionable'])) {
            $updates[] = "mentionable = ?";
            $params[] = intval($data['mentionable']);
        }
        
        if (isset($data['position'])) {
            $updates[] = "position = ?";
            $params[] = intval($data['position']);
        }
        
        if (empty($updates)) {
            jsonResponse(['error' => 'Güncellenecek alan yok'], 400);
        }
        
        $params[] = $roleId;
        
        $stmt = $pdo->prepare("
            UPDATE server_roles 
            SET " . implode(', ', $updates) . " 
            WHERE id = ?
        ");
        $stmt->execute($params);
        
        jsonResponse(['success' => true, 'message' => 'Rol güncellendi']);
    } catch (Exception $e) {
        error_log("updateRole error: " . $e->getMessage());
        jsonResponse(['error' => 'Rol güncellenemedi: ' . $e->getMessage()], 500);
    }
}

// Rol sil
function deleteRole($pdo, $user) {
    try {
        $data = getInput();
        $roleId = intval($data['role_id'] ?? 0);
        
        if (!$roleId) {
            jsonResponse(['error' => 'Rol ID gerekli'], 400);
        }
        
        // Rolün sunucusunu bul
        $stmt = $pdo->prepare("SELECT server_id, name FROM server_roles WHERE id = ?");
        $stmt->execute([$roleId]);
        $role = $stmt->fetch();
        
        if (!$role) {
            jsonResponse(['error' => 'Rol bulunamadı'], 404);
        }
        
        // @everyone rolü silinemez
        if ($role['name'] === '@everyone') {
            jsonResponse(['error' => '@everyone rolü silinemez'], 400);
        }
        
        // Yetki kontrolü
        if (!checkPermission($pdo, $role['server_id'], $user['user_id'], 'MANAGE_ROLES')) {
            jsonResponse(['error' => 'Rol silme yetkiniz yok'], 403);
        }
        
        $stmt = $pdo->prepare("DELETE FROM server_roles WHERE id = ?");
        $stmt->execute([$roleId]);
        
        jsonResponse(['success' => true, 'message' => 'Rol silindi']);
    } catch (Exception $e) {
        error_log("deleteRole error: " . $e->getMessage());
        jsonResponse(['error' => 'Rol silinemedi: ' . $e->getMessage()], 500);
    }
}

// Kullanıcıya rol ata
function assignRole($pdo, $user) {
    $data = getInput();
    $targetUserId = intval($data['user_id'] ?? 0);
    $serverId = intval($data['server_id'] ?? 0);
    $roleId = intval($data['role_id'] ?? 0);
    
    if (!$targetUserId || !$serverId || !$roleId) {
        jsonResponse(['error' => 'User ID, Server ID ve Role ID gerekli'], 400);
    }
    
    // Yetki kontrolü
    if (!checkPermission($pdo, $serverId, $user['user_id'], 'MANAGE_ROLES')) {
        jsonResponse(['error' => 'Rol atama yetkiniz yok'], 403);
    }
    
    try {
        $stmt = $pdo->prepare("
            INSERT INTO user_roles (user_id, server_id, role_id, assigned_by) 
            VALUES (?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE assigned_at = NOW(), assigned_by = ?
        ");
        $stmt->execute([
            $targetUserId, $serverId, $roleId, 
            $user['user_id'], $user['user_id']
        ]);
        
        jsonResponse(['success' => true, 'message' => 'Rol atandı']);
        
    } catch (Exception $e) {
        error_log("Role assign error: " . $e->getMessage());
        jsonResponse(['error' => 'Rol atanamadı'], 500);
    }
}

// Kullanıcıdan rol kaldır
function removeRole($pdo, $user) {
    try {
        $data = getInput();
        $targetUserId = intval($data['user_id'] ?? 0);
        $serverId = intval($data['server_id'] ?? 0);
        $roleId = intval($data['role_id'] ?? 0);
        
        if (!$targetUserId || !$serverId || !$roleId) {
            jsonResponse(['error' => 'User ID, Server ID ve Role ID gerekli'], 400);
        }
        
        // Yetki kontrolü
        if (!checkPermission($pdo, $serverId, $user['user_id'], 'MANAGE_ROLES')) {
            jsonResponse(['error' => 'Rol kaldırma yetkiniz yok'], 403);
        }
        
        $stmt = $pdo->prepare("
            DELETE FROM user_roles 
            WHERE user_id = ? AND server_id = ? AND role_id = ?
        ");
        $stmt->execute([$targetUserId, $serverId, $roleId]);
        
        jsonResponse(['success' => true, 'message' => 'Rol kaldırıldı']);
    } catch (Exception $e) {
        error_log("removeRole error: " . $e->getMessage());
        jsonResponse(['error' => 'Rol kaldırılamadı: ' . $e->getMessage()], 500);
    }
}

// Yardımcı Fonksiyonlar

// Kullanıcının toplam yetkilerini hesapla (tüm rolleri birleştir)
function calculateUserPermissions($pdo, $serverId, $userId) {
    // Kullanıcının rollerini al
    $stmt = $pdo->prepare("
        SELECT r.permissions 
        FROM user_roles ur
        LEFT JOIN server_roles r ON ur.role_id = r.id
        WHERE ur.user_id = ? AND ur.server_id = ?
    ");
    $stmt->execute([$userId, $serverId]);
    $roles = $stmt->fetchAll(PDO::FETCH_COLUMN);
    
    // @everyone rolünü ekle
    $stmt = $pdo->prepare("
        SELECT permissions FROM server_roles 
        WHERE server_id = ? AND name = '@everyone'
    ");
    $stmt->execute([$serverId]);
    $everyonePerms = $stmt->fetchColumn();
    
    if ($everyonePerms !== false) {
        $roles[] = $everyonePerms;
    }
    
    // Tüm yetkileri birleştir (bitwise OR)
    $totalPermissions = 0;
    foreach ($roles as $perms) {
        $totalPermissions |= intval($perms);
    }
    
    return $totalPermissions;
}

// Belirli bir yetkiyi kontrol et
function checkPermission($pdo, $serverId, $userId, $permission) {
    $permissions = calculateUserPermissions($pdo, $serverId, $userId);
    
    // İsim ile yetki kontrolü
    $permissionValues = [
        'VIEW_CHANNELS' => 1 << 0,
        'SEND_MESSAGES' => 1 << 1,
        'MANAGE_MESSAGES' => 1 << 2,
        'EMBED_LINKS' => 1 << 3,
        'ATTACH_FILES' => 1 << 4,
        'READ_MESSAGE_HISTORY' => 1 << 5,
        'MENTION_EVERYONE' => 1 << 6,
        'USE_EXTERNAL_EMOJIS' => 1 << 7,
        'ADD_REACTIONS' => 1 << 8,
        'CONNECT' => 1 << 10,
        'SPEAK' => 1 << 11,
        'MUTE_MEMBERS' => 1 << 12,
        'DEAFEN_MEMBERS' => 1 << 13,
        'MOVE_MEMBERS' => 1 << 14,
        'CHANGE_NICKNAME' => 1 << 16,
        'MANAGE_NICKNAMES' => 1 << 17,
        'MANAGE_ROLES' => 1 << 18,
        'MANAGE_WEBHOOKS' => 1 << 19,
        'MANAGE_CHANNELS' => 1 << 20,
        'KICK_MEMBERS' => 1 << 22,
        'BAN_MEMBERS' => 1 << 23,
        'ADMINISTRATOR' => 1 << 24,
        'MANAGE_SERVER' => 1 << 25,
        'VIEW_AUDIT_LOG' => 1 << 27,
        'VIEW_SERVER_INSIGHTS' => 1 << 28
    ];
    
    // ADMINISTRATOR her şeyi yapabilir
    if (($permissions & (1 << 24)) > 0) {
        return true;
    }
    
    $permValue = $permissionValues[$permission] ?? 0;
    return ($permissions & $permValue) > 0;
}
?>




