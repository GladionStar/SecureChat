<?php
require_once __DIR__ . '/../config.php';

header('Content-Type: application/json; charset=utf-8');

$pdo = getDBConnection();
$user = validateSession($pdo);
$method = $_SERVER['REQUEST_METHOD'];

switch ($method) {
    case 'GET':
        getUserNote($pdo, $user);
        break;
        
    case 'POST':
    case 'PUT':
        saveUserNote($pdo, $user);
        break;
        
    case 'DELETE':
        deleteUserNote($pdo, $user);
        break;
        
    default:
        jsonResponse(['error' => 'Desteklenmeyen method'], 405);
}

function getUserNote($pdo, $user) {
    $targetUserId = intval($_GET['target_user_id'] ?? 0);
    
    if (!$targetUserId) {
        jsonResponse(['error' => 'Hedef kullanıcı ID gerekli'], 400);
    }
    
    $stmt = $pdo->prepare("
        SELECT note, updated_at 
        FROM user_notes 
        WHERE user_id = ? AND target_user_id = ?
    ");
    $stmt->execute([$user['user_id'], $targetUserId]);
    $note = $stmt->fetch();
    
    jsonResponse([
        'success' => true,
        'note' => $note ? $note['note'] : '',
        'updated_at' => $note ? $note['updated_at'] : null
    ]);
}

function saveUserNote($pdo, $user) {
    $data = getInput();
    $targetUserId = intval($data['target_user_id'] ?? 0);
    $note = sanitizeInput($data['note'] ?? '');
    
    if (!$targetUserId) {
        jsonResponse(['error' => 'Hedef kullanıcı ID gerekli'], 400);
    }
    
    if (strlen($note) > 500) {
        jsonResponse(['error' => 'Not maksimum 500 karakter olabilir'], 400);
    }
    
    try {
        $stmt = $pdo->prepare("
            INSERT INTO user_notes (user_id, target_user_id, note) 
            VALUES (?, ?, ?)
            ON DUPLICATE KEY UPDATE note = ?, updated_at = NOW()
        ");
        $stmt->execute([$user['user_id'], $targetUserId, $note, $note]);
        
        jsonResponse(['success' => true, 'message' => 'Not kaydedildi']);
    } catch (Exception $e) {
        jsonResponse(['error' => 'Not kaydedilemedi: ' . $e->getMessage()], 500);
    }
}

function deleteUserNote($pdo, $user) {
    $data = getInput();
    $targetUserId = intval($data['target_user_id'] ?? 0);
    
    if (!$targetUserId) {
        jsonResponse(['error' => 'Hedef kullanıcı ID gerekli'], 400);
    }
    
    $stmt = $pdo->prepare("
        DELETE FROM user_notes 
        WHERE user_id = ? AND target_user_id = ?
    ");
    $stmt->execute([$user['user_id'], $targetUserId]);
    
    jsonResponse(['success' => true, 'message' => 'Not silindi']);
}
?>

