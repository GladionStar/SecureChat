<?php
require_once __DIR__ . '/../config.php';

header('Content-Type: application/json; charset=utf-8');

$pdo = getDBConnection();
$user = validateSession($pdo);
$method = $_SERVER['REQUEST_METHOD'];

switch ($method) {
    case 'GET':
        $action = $_GET['action'] ?? 'list';
        if ($action === 'list') {
            listCategories($pdo, $user);
        } else {
            jsonResponse(['error' => 'Geçersiz action'], 400);
        }
        break;
        
    case 'POST':
        createCategory($pdo, $user);
        break;
        
    case 'PUT':
        $action = $_GET['action'] ?? '';
        if ($action === 'update_order') {
            updateCategoryOrder($pdo, $user);
        } else {
            updateCategory($pdo, $user);
        }
        break;
        
    case 'DELETE':
        deleteCategory($pdo, $user);
        break;
        
    default:
        jsonResponse(['error' => 'Desteklenmeyen method'], 405);
}

function listCategories($pdo, $user) {
    $serverId = intval($_GET['server_id'] ?? 0);
    
    if (!$serverId) {
        jsonResponse(['error' => 'Sunucu ID gerekli'], 400);
    }
    
    try {
        // Kullanıcının sunucu üyesi olduğunu kontrol et
        $stmt = $pdo->prepare("
            SELECT COUNT(*) FROM server_members 
            WHERE server_id = ? AND user_id = ?
        ");
        $stmt->execute([$serverId, $user['user_id']]);
        
        if ($stmt->fetchColumn() == 0) {
            jsonResponse(['error' => 'Bu sunucuya erişim yetkiniz yok'], 403);
        }
        
        // Kategorileri getir - tablo yoksa boş array döndür
        try {
            $stmt = $pdo->prepare("
                SELECT id, name, position 
                FROM categories 
                WHERE server_id = ? 
                ORDER BY position ASC, id ASC
            ");
            $stmt->execute([$serverId]);
            $categories = $stmt->fetchAll();
        } catch (Exception $e) {
            // Tablo yoksa boş array döndür
            $categories = [];
        }
        
        jsonResponse(['success' => true, 'categories' => $categories]);
    } catch (Exception $e) {
        error_log("Categories list error: " . $e->getMessage());
        jsonResponse(['error' => 'Kategoriler yüklenirken hata: ' . $e->getMessage()], 500);
    }
}

function createCategory($pdo, $user) {
    $data = getInput();
    $serverId = intval($data['server_id'] ?? 0);
    $name = sanitizeInput($data['name'] ?? '');
    
    if (!$serverId || empty($name)) {
        jsonResponse(['error' => 'Sunucu ID ve kategori adı gerekli'], 400);
    }
    
    // Kullanıcının sunucu sahibi veya admin olduğunu kontrol et
    $stmt = $pdo->prepare("
        SELECT role FROM server_members 
        WHERE server_id = ? AND user_id = ?
    ");
    $stmt->execute([$serverId, $user['user_id']]);
    $member = $stmt->fetch();
    
    if (!$member || !in_array($member['role'], ['owner', 'admin'])) {
        jsonResponse(['error' => 'Bu işlem için yetkiniz yok'], 403);
    }
    
    // Son pozisyonu bul
    $stmt = $pdo->prepare("
        SELECT MAX(position) as max_pos FROM categories WHERE server_id = ?
    ");
    $stmt->execute([$serverId]);
    $maxPos = $stmt->fetchColumn() ?? -1;
    
    // Kategoriyi oluştur
    $stmt = $pdo->prepare("
        INSERT INTO categories (server_id, name, position) 
        VALUES (?, ?, ?)
    ");
    $stmt->execute([$serverId, $name, $maxPos + 1]);
    
    jsonResponse([
        'success' => true,
        'message' => 'Kategori oluşturuldu',
        'category' => [
            'id' => $pdo->lastInsertId(),
            'name' => $name,
            'position' => $maxPos + 1
        ]
    ]);
}

function updateCategory($pdo, $user) {
    $data = getInput();
    $categoryId = intval($data['category_id'] ?? 0);
    $name = sanitizeInput($data['name'] ?? '');
    
    if (!$categoryId || empty($name)) {
        jsonResponse(['error' => 'Kategori ID ve isim gerekli'], 400);
    }
    
    // Kategoriyi ve sunucu yetkisini kontrol et
    $stmt = $pdo->prepare("
        SELECT c.server_id, sm.role 
        FROM categories c
        LEFT JOIN server_members sm ON c.server_id = sm.server_id AND sm.user_id = ?
        WHERE c.id = ?
    ");
    $stmt->execute([$user['user_id'], $categoryId]);
    $category = $stmt->fetch();
    
    if (!$category) {
        jsonResponse(['error' => 'Kategori bulunamadı'], 404);
    }
    
    if (!in_array($category['role'], ['owner', 'admin'])) {
        jsonResponse(['error' => 'Bu işlem için yetkiniz yok'], 403);
    }
    
    // Güncelle
    $stmt = $pdo->prepare("UPDATE categories SET name = ? WHERE id = ?");
    $stmt->execute([$name, $categoryId]);
    
    jsonResponse(['success' => true, 'message' => 'Kategori güncellendi']);
}

function updateCategoryOrder($pdo, $user) {
    $data = getInput();
    $serverId = intval($data['server_id'] ?? 0);
    $categoryIds = $data['category_ids'] ?? [];
    
    if (!$serverId || empty($categoryIds) || !is_array($categoryIds)) {
        jsonResponse(['error' => 'Sunucu ID ve kategori listesi gerekli'], 400);
    }
    
    try {
        // Yetki kontrolü
        $stmt = $pdo->prepare("
            SELECT role FROM server_members 
            WHERE server_id = ? AND user_id = ?
        ");
        $stmt->execute([$serverId, $user['user_id']]);
        $member = $stmt->fetch();
        
        if (!$member || !in_array($member['role'], ['owner', 'admin'])) {
            jsonResponse(['error' => 'Bu işlem için yetkiniz yok'], 403);
        }
        
        // Her kategorinin pozisyonunu güncelle
        foreach ($categoryIds as $position => $categoryId) {
            $categoryId = intval($categoryId);
            
            $stmt = $pdo->prepare("
                UPDATE categories 
                SET position = ? 
                WHERE id = ? AND server_id = ?
            ");
            $stmt->execute([$position, $categoryId, $serverId]);
        }
        
        jsonResponse(['success' => true, 'message' => 'Kategori sıralaması güncellendi']);
        
    } catch (Exception $e) {
        error_log("Category order update error: " . $e->getMessage());
        jsonResponse(['error' => 'Sıralama güncellenemedi'], 500);
    }
}

function deleteCategory($pdo, $user) {
    $data = getInput();
    $categoryId = intval($data['category_id'] ?? 0);
    
    if (!$categoryId) {
        jsonResponse(['error' => 'Kategori ID gerekli'], 400);
    }
    
    // Kategoriyi ve sunucu yetkisini kontrol et
    $stmt = $pdo->prepare("
        SELECT c.server_id, sm.role 
        FROM categories c
        LEFT JOIN server_members sm ON c.server_id = sm.server_id AND sm.user_id = ?
        WHERE c.id = ?
    ");
    $stmt->execute([$user['user_id'], $categoryId]);
    $category = $stmt->fetch();
    
    if (!$category) {
        jsonResponse(['error' => 'Kategori bulunamadı'], 404);
    }
    
    if (!in_array($category['role'], ['owner', 'admin'])) {
        jsonResponse(['error' => 'Bu işlem için yetkiniz yok'], 403);
    }
    
    // Kategorideki kanalları kategorisiz yap
    $stmt = $pdo->prepare("UPDATE channels SET category_id = NULL WHERE category_id = ?");
    $stmt->execute([$categoryId]);
    
    // Kategoriyi sil
    $stmt = $pdo->prepare("DELETE FROM categories WHERE id = ?");
    $stmt->execute([$categoryId]);
    
    jsonResponse(['success' => true, 'message' => 'Kategori silindi']);
}
?>

