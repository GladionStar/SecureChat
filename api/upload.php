<?php
require_once '../config.php';

header('Content-Type: application/json; charset=utf-8');

try {
    $pdo = getDBConnection();
    $user = validateSession($pdo);
    $action = $_GET['action'] ?? '';
    
    // Debug: Log the action
    error_log("Upload Action: $action");
    error_log("FILES: " . print_r($_FILES, true));
    
    // Dosya yükleme dizinleri
    $uploadDir = '../assets/uploads/';
    $avatarDir = $uploadDir . 'avatars/';
    $bannerDir = $uploadDir . 'banners/';
    $serverIconDir = $uploadDir . 'servers/';
    
    // Dizinleri oluştur
    if (!file_exists($avatarDir)) {
        mkdir($avatarDir, 0755, true);
    }
    if (!file_exists($bannerDir)) {
        mkdir($bannerDir, 0755, true);
    }
    if (!file_exists($serverIconDir)) {
        mkdir($serverIconDir, 0755, true);
    }
    
    if ($_SERVER['REQUEST_METHOD'] === 'POST') {
        if ($action === 'avatar') {
            uploadAvatar($pdo, $user);
        } elseif ($action === 'banner') {
            uploadBanner($pdo, $user);
        } elseif ($action === 'server' || $action === 'server_icon') {
            uploadServerIcon($pdo, $user);
        } elseif ($action === 'message_attachment') {
            uploadMessageAttachment($pdo, $user);
        } else {
            jsonResponse(['error' => 'Bilinmeyen action: ' . $action], 400);
        }
    } else {
        jsonResponse(['error' => 'Geçersiz istek metodu'], 405);
    }
} catch (Exception $e) {
    error_log("Upload Error: " . $e->getMessage());
    jsonResponse(['error' => 'Sunucu hatası: ' . $e->getMessage()], 500);
}

function uploadAvatar($pdo, $user) {
    error_log("uploadAvatar called for user: " . $user['user_id']);
    
    if (!isset($_FILES['avatar'])) {
        error_log("Avatar file not found in FILES");
        jsonResponse(['error' => 'Avatar dosyası bulunamadı'], 400);
    }
    
    $file = $_FILES['avatar'];
    error_log("Avatar file details: " . print_r($file, true));
    
    // Dosya kontrolü
    $allowed = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
    $maxSize = 2 * 1024 * 1024; // 2MB
    
    if (!in_array($file['type'], $allowed)) {
        error_log("Invalid file type: " . $file['type']);
        jsonResponse(['error' => 'Sadece JPG, PNG, GIF ve WebP formatları desteklenir'], 400);
    }
    
    if ($file['size'] > $maxSize) {
        error_log("File too large: " . $file['size']);
        jsonResponse(['error' => 'Dosya boyutu 2MB\'dan küçük olmalıdır'], 400);
    }
    
    if ($file['error'] !== UPLOAD_ERR_OK) {
        error_log("Upload error code: " . $file['error']);
        jsonResponse(['error' => 'Dosya yükleme hatası: ' . $file['error']], 500);
    }
    
    // Dizin oluştur
    $avatarDir = __DIR__ . '/../assets/uploads/avatars/';
    if (!file_exists($avatarDir)) {
        mkdir($avatarDir, 0755, true);
    }
    
    // Dosya adı oluştur
    $extension = pathinfo($file['name'], PATHINFO_EXTENSION);
    $fileName = 'avatar_' . $user['user_id'] . '_' . time() . '.' . $extension;
    $uploadPath = $avatarDir . $fileName;
    
    // Eski avatarı sil (default değilse)
    try {
        $stmt = $pdo->prepare("SELECT avatar FROM users WHERE id = ?");
        $stmt->execute([$user['user_id']]);
        $currentUser = $stmt->fetch();
        
        if ($currentUser && $currentUser['avatar'] && 
            $currentUser['avatar'] !== 'default-avatar.png') {
            $oldAvatarPath = __DIR__ . '/../assets/' . $currentUser['avatar'];
            if (file_exists($oldAvatarPath)) {
                @unlink($oldAvatarPath);
            }
        }
    } catch (Exception $e) {
        // Eski avatar silinmese de devam et
    }
    
    // Yeni dosyayı kaydet
    if (move_uploaded_file($file['tmp_name'], $uploadPath)) {
        // Veritabanını güncelle
        try {
            $stmt = $pdo->prepare("UPDATE users SET avatar = ? WHERE id = ?");
            $stmt->execute(['uploads/avatars/' . $fileName, $user['user_id']]);
            
            jsonResponse([
                'success' => true,
                'message' => 'Avatar güncellendi',
                'avatar' => 'uploads/avatars/' . $fileName
            ]);
        } catch (Exception $e) {
            jsonResponse(['error' => 'Veritabanı hatası: ' . $e->getMessage()], 500);
        }
    } else {
        jsonResponse(['error' => 'Dosya kaydedilemedi. Dizin yetkilerini kontrol edin.'], 500);
    }
}

function uploadBanner($pdo, $user) {
    error_log("uploadBanner called for user: " . $user['user_id']);
    
    if (!isset($_FILES['banner'])) {
        error_log("Banner file not found in FILES");
        jsonResponse(['error' => 'Banner dosyası bulunamadı'], 400);
    }
    
    $file = $_FILES['banner'];
    error_log("Banner file details: " . print_r($file, true));
    
    // Dosya kontrolü
    $allowed = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
    $maxSize = 5 * 1024 * 1024; // 5MB
    
    if (!in_array($file['type'], $allowed)) {
        error_log("Invalid file type: " . $file['type']);
        jsonResponse(['error' => 'Sadece JPG, PNG, GIF ve WebP formatları desteklenir'], 400);
    }
    
    if ($file['size'] > $maxSize) {
        error_log("File too large: " . $file['size']);
        jsonResponse(['error' => 'Dosya boyutu 5MB\'dan küçük olmalıdır'], 400);
    }
    
    if ($file['error'] !== UPLOAD_ERR_OK) {
        error_log("Upload error code: " . $file['error']);
        jsonResponse(['error' => 'Dosya yükleme hatası: ' . $file['error']], 500);
    }
    
    // Dizin oluştur
    $bannerDir = __DIR__ . '/../assets/uploads/banners/';
    if (!file_exists($bannerDir)) {
        mkdir($bannerDir, 0755, true);
    }
    
    // Dosya adı oluştur
    $extension = pathinfo($file['name'], PATHINFO_EXTENSION);
    $fileName = 'banner_' . $user['user_id'] . '_' . time() . '.' . $extension;
    $uploadPath = $bannerDir . $fileName;
    
    // Eski banner'ı sil
    try {
        $stmt = $pdo->prepare("SELECT banner FROM users WHERE id = ?");
        $stmt->execute([$user['user_id']]);
        $currentUser = $stmt->fetch();
        
        if ($currentUser && $currentUser['banner']) {
            $oldBannerPath = __DIR__ . '/../assets/' . $currentUser['banner'];
            if (file_exists($oldBannerPath)) {
                @unlink($oldBannerPath);
            }
        }
    } catch (Exception $e) {
        // Eski banner silinmese de devam et
    }
    
    // Yeni dosyayı kaydet
    if (move_uploaded_file($file['tmp_name'], $uploadPath)) {
        // Veritabanını güncelle
        try {
            $stmt = $pdo->prepare("UPDATE users SET banner = ? WHERE id = ?");
            $stmt->execute(['uploads/banners/' . $fileName, $user['user_id']]);
            
            jsonResponse([
                'success' => true,
                'message' => 'Banner güncellendi',
                'banner' => 'uploads/banners/' . $fileName
            ]);
        } catch (Exception $e) {
            jsonResponse(['error' => 'Veritabanı güncelleme hatası: ' . $e->getMessage()], 500);
        }
    } else {
        jsonResponse(['error' => 'Dosya kaydedilemedi. Yetki kontrolü yapın.'], 500);
    }
}

function uploadServerIcon($pdo, $user) {
    if (!isset($_FILES['icon'])) {
        jsonResponse(['error' => 'Dosya yüklenmedi'], 400);
    }
    
    $serverId = intval($_POST['server_id'] ?? 0);
    
    // Yetki kontrolü
    $stmt = $pdo->prepare("
        SELECT role FROM server_members 
        WHERE server_id = ? AND user_id = ? AND role IN ('owner', 'admin')
    ");
    $stmt->execute([$serverId, $user['user_id']]);
    if (!$stmt->fetch()) {
        jsonResponse(['error' => 'Bu işlem için yetkiniz yok'], 403);
    }
    
    $file = $_FILES['icon'];
    
    // Dosya kontrolü
    $allowed = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif'];
    $maxSize = 2 * 1024 * 1024; // 2MB
    
    if (!in_array($file['type'], $allowed)) {
        jsonResponse(['error' => 'Sadece JPG, PNG ve GIF formatları desteklenir'], 400);
    }
    
    if ($file['size'] > $maxSize) {
        jsonResponse(['error' => 'Dosya boyutu 2MB\'dan küçük olmalıdır'], 400);
    }
    
    if ($file['error'] !== UPLOAD_ERR_OK) {
        jsonResponse(['error' => 'Dosya yükleme hatası'], 500);
    }
    
    // Dizin oluştur
    $serverIconDir = __DIR__ . '/../assets/uploads/servers/';
    if (!file_exists($serverIconDir)) {
        mkdir($serverIconDir, 0755, true);
    }
    
    // Dosya adı oluştur
    $extension = pathinfo($file['name'], PATHINFO_EXTENSION);
    $fileName = 'server_' . $serverId . '_' . time() . '.' . $extension;
    $uploadPath = $serverIconDir . $fileName;
    
    // Eski ikonu sil
    try {
        $stmt = $pdo->prepare("SELECT icon FROM servers WHERE id = ?");
        $stmt->execute([$serverId]);
        $server = $stmt->fetch();
        
        if ($server && $server['icon'] && 
            $server['icon'] !== 'default-server.png') {
            $oldIconPath = __DIR__ . '/../assets/' . $server['icon'];
            if (file_exists($oldIconPath)) {
                @unlink($oldIconPath);
            }
        }
    } catch (Exception $e) {
        // Eski ikon silinmese de devam et
    }
    
    // Yeni dosyayı kaydet
    if (move_uploaded_file($file['tmp_name'], $uploadPath)) {
        // Veritabanını güncelle
        try {
            $stmt = $pdo->prepare("UPDATE servers SET icon = ? WHERE id = ?");
            $stmt->execute(['uploads/servers/' . $fileName, $serverId]);
            
            jsonResponse([
                'success' => true,
                'message' => 'Sunucu ikonu güncellendi',
                'icon' => 'uploads/servers/' . $fileName
            ]);
        } catch (Exception $e) {
            jsonResponse(['error' => 'Veritabanı hatası: ' . $e->getMessage()], 500);
        }
    } else {
        jsonResponse(['error' => 'Dosya kaydedilemedi. Dizin yetkilerini kontrol edin.'], 500);
    }
}

function uploadMessageAttachment($pdo, $user) {
    if (!isset($_FILES['file'])) {
        jsonResponse(['error' => 'Dosya yüklenmedi'], 400);
    }
    
    $file = $_FILES['file'];
    
    // Dosya kontrolü
    $maxSize = 2 * 1024 * 1024 * 1024; // 2GB
    
    // Dosya boyutu kontrolü
    if ($file['size'] > $maxSize) {
        jsonResponse(['error' => 'Dosya boyutu 2GB\'dan küçük olmalıdır'], 400);
    }
    
    if ($file['error'] !== UPLOAD_ERR_OK) {
        jsonResponse(['error' => 'Dosya yükleme hatası: ' . $file['error']], 500);
    }
    
    // Dizin oluştur
    $attachmentsDir = __DIR__ . '/../assets/uploads/attachments/';
    if (!file_exists($attachmentsDir)) {
        mkdir($attachmentsDir, 0755, true);
    }
    
    // Dosya adını güvenli hale getir
    $originalName = basename($file['name']);
    $extension = pathinfo($originalName, PATHINFO_EXTENSION);
    $safeName = preg_replace('/[^a-zA-Z0-9_-]/', '_', pathinfo($originalName, PATHINFO_FILENAME));
    
    // Benzersiz dosya adı oluştur
    $fileName = $safeName . '_' . $user['user_id'] . '_' . time() . '.' . $extension;
    $uploadPath = $attachmentsDir . $fileName;
    
    // Dosyayı kaydet
    if (move_uploaded_file($file['tmp_name'], $uploadPath)) {
        jsonResponse([
            'success' => true,
            'message' => 'Dosya yüklendi',
            'attachment' => [
                'url' => 'uploads/attachments/' . $fileName,
                'name' => $originalName,
                'size' => $file['size'],
                'type' => $file['type']
            ]
        ]);
    } else {
        jsonResponse(['error' => 'Dosya kaydedilemedi. Dizin yetkilerini kontrol edin.'], 500);
    }
}
?>
