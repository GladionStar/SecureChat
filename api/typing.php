<?php
require_once '../config.php';
header('Content-Type: application/json; charset=utf-8');

// CORS Headers
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

// Session ve Auth kontrolü
session_start();

// Token kontrolü
$headers = getallheaders();
$token = null;

if (isset($headers['Authorization'])) {
    $token = str_replace('Bearer ', '', $headers['Authorization']);
} elseif (isset($_SESSION['token'])) {
    $token = $_SESSION['token'];
}

if (!$token) {
    http_response_code(401);
    echo json_encode(['success' => false, 'error' => 'Token gerekli']);
    exit();
}

// Token'dan user_id al
$stmt = $pdo->prepare("SELECT user_id FROM sessions WHERE token = ? AND expires_at > NOW()");
$stmt->execute([$token]);
$session = $stmt->fetch(PDO::FETCH_ASSOC);

if (!$session) {
    http_response_code(401);
    echo json_encode(['success' => false, 'error' => 'Geçersiz veya süresi dolmuş oturum']);
    exit();
}

$user_id = $session['user_id'];

// Action belirleme
$action = $_GET['action'] ?? '';

try {
    switch ($action) {
        case 'start':
            // Typing başlat
            $data = json_decode(file_get_contents('php://input'), true);
            $channel_id = $data['channel_id'] ?? null;
            $type = $data['type'] ?? 'channel';
            
            if (!$channel_id) {
                throw new Exception('Channel ID gerekli');
            }
            
            // Typing durumunu cache'e kaydet (Redis veya memcache yoksa database)
            // Basit implementasyon: 5 saniye timeout
            $stmt = $pdo->prepare("
                INSERT INTO typing_status (user_id, channel_id, type, started_at)
                VALUES (?, ?, ?, NOW())
                ON DUPLICATE KEY UPDATE started_at = NOW()
            ");
            $stmt->execute([$user_id, $channel_id, $type]);
            
            echo json_encode(['success' => true]);
            break;
            
        case 'stop':
            // Typing durdur
            $data = json_decode(file_get_contents('php://input'), true);
            $channel_id = $data['channel_id'] ?? null;
            $type = $data['type'] ?? 'channel';
            
            if (!$channel_id) {
                throw new Exception('Channel ID gerekli');
            }
            
            $stmt = $pdo->prepare("
                DELETE FROM typing_status 
                WHERE user_id = ? AND channel_id = ? AND type = ?
            ");
            $stmt->execute([$user_id, $channel_id, $type]);
            
            echo json_encode(['success' => true]);
            break;
            
        case 'list':
            // Typing kullanıcıları listele
            $channel_id = $_GET['channel_id'] ?? null;
            $type = $_GET['type'] ?? 'channel';
            
            if (!$channel_id) {
                throw new Exception('Channel ID gerekli');
            }
            
            // 5 saniyeden eski typing durumlarını temizle
            $stmt = $pdo->prepare("
                DELETE FROM typing_status 
                WHERE started_at < DATE_SUB(NOW(), INTERVAL 5 SECOND)
            ");
            $stmt->execute();
            
            // Aktif typing kullanıcıları
            $stmt = $pdo->prepare("
                SELECT u.id, u.username, u.display_name
                FROM typing_status t
                JOIN users u ON t.user_id = u.id
                WHERE t.channel_id = ? AND t.type = ? AND t.user_id != ?
                AND t.started_at >= DATE_SUB(NOW(), INTERVAL 5 SECOND)
            ");
            $stmt->execute([$channel_id, $type, $user_id]);
            $users = $stmt->fetchAll(PDO::FETCH_ASSOC);
            
            echo json_encode([
                'success' => true,
                'users' => $users
            ]);
            break;
            
        default:
            throw new Exception('Geçersiz action');
    }
} catch (Exception $e) {
    http_response_code(400);
    echo json_encode([
        'success' => false,
        'error' => $e->getMessage()
    ]);
}
