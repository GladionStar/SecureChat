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
        case 'list':
            // Sabitlenmiş mesajları listele
            $channel_id = $_GET['channel_id'] ?? null;
            
            if (!$channel_id) {
                throw new Exception('Channel ID gerekli');
            }
            
            $stmt = $pdo->prepare("
                SELECT 
                    p.id,
                    p.message_id,
                    p.pinned_at,
                    m.encrypted_content as content,
                    m.created_at,
                    u.id as user_id,
                    u.username,
                    u.display_name,
                    u.avatar
                FROM pinned_messages p
                JOIN channel_messages m ON p.message_id = m.id
                JOIN users u ON m.user_id = u.id
                WHERE p.channel_id = ?
                ORDER BY p.pinned_at DESC
            ");
            $stmt->execute([$channel_id]);
            $pins = $stmt->fetchAll(PDO::FETCH_ASSOC);
            
            // İçeriği decode et
            foreach ($pins as &$pin) {
                try {
                    $pin['content'] = base64_decode($pin['content']);
                } catch (Exception $e) {
                    // Decode başarısız
                }
            }
            
            echo json_encode([
                'success' => true,
                'pins' => $pins
            ]);
            break;
            
        case 'pin':
            // Mesaj sabitle
            $data = json_decode(file_get_contents('php://input'), true);
            $message_id = $data['message_id'] ?? null;
            $channel_id = $data['channel_id'] ?? null;
            
            if (!$message_id || !$channel_id) {
                throw new Exception('Message ID ve Channel ID gerekli');
            }
            
            // Kullanıcının yetkisi var mı kontrol et
            $stmt = $pdo->prepare("
                SELECT c.server_id 
                FROM channels c
                WHERE c.id = ?
            ");
            $stmt->execute([$channel_id]);
            $channel = $stmt->fetch(PDO::FETCH_ASSOC);
            
            if (!$channel) {
                throw new Exception('Kanal bulunamadı');
            }
            
            // Yetki kontrolü (basitleştirilmiş - gerçekte rol tabanlı olmalı)
            $stmt = $pdo->prepare("
                SELECT role FROM server_members 
                WHERE server_id = ? AND user_id = ?
            ");
            $stmt->execute([$channel['server_id'], $user_id]);
            $member = $stmt->fetch(PDO::FETCH_ASSOC);
            
            if (!$member || ($member['role'] !== 'owner' && $member['role'] !== 'admin')) {
                throw new Exception('Bu işlem için yetkiniz yok');
            }
            
            // Pin ekle
            $stmt = $pdo->prepare("
                INSERT INTO pinned_messages (channel_id, message_id, pinned_by, pinned_at)
                VALUES (?, ?, ?, NOW())
                ON DUPLICATE KEY UPDATE pinned_at = NOW()
            ");
            $stmt->execute([$channel_id, $message_id, $user_id]);
            
            echo json_encode(['success' => true]);
            break;
            
        case 'unpin':
            // Mesaj sabitlemeyi kaldır
            $data = json_decode(file_get_contents('php://input'), true);
            $message_id = $data['message_id'] ?? null;
            
            if (!$message_id) {
                throw new Exception('Message ID gerekli');
            }
            
            // Yetki kontrolü
            $stmt = $pdo->prepare("
                SELECT p.channel_id, c.server_id
                FROM pinned_messages p
                JOIN channels c ON p.channel_id = c.id
                WHERE p.message_id = ?
            ");
            $stmt->execute([$message_id]);
            $pin = $stmt->fetch(PDO::FETCH_ASSOC);
            
            if (!$pin) {
                throw new Exception('Pin bulunamadı');
            }
            
            $stmt = $pdo->prepare("
                SELECT role FROM server_members 
                WHERE server_id = ? AND user_id = ?
            ");
            $stmt->execute([$pin['server_id'], $user_id]);
            $member = $stmt->fetch(PDO::FETCH_ASSOC);
            
            if (!$member || ($member['role'] !== 'owner' && $member['role'] !== 'admin')) {
                throw new Exception('Bu işlem için yetkiniz yok');
            }
            
            // Pin kaldır
            $stmt = $pdo->prepare("
                DELETE FROM pinned_messages WHERE message_id = ?
            ");
            $stmt->execute([$message_id]);
            
            echo json_encode(['success' => true]);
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
