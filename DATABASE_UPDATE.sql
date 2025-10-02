-- ============================================
-- DATABASE UPDATE - Typing & Pins Support
-- ============================================
-- Bu script mevcut veritabanına yeni tablolar ekler

USE securechat;

-- ============================================
-- 1. TYPING STATUS Tablosu
-- ============================================
CREATE TABLE IF NOT EXISTS typing_status (
    user_id INT NOT NULL,
    channel_id INT NOT NULL,
    type ENUM('channel', 'dm') DEFAULT 'channel',
    started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, channel_id, type),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_channel (channel_id, type),
    INDEX idx_started (started_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- 2. PINNED MESSAGES Tablosu
-- ============================================
CREATE TABLE IF NOT EXISTS pinned_messages (
    id INT AUTO_INCREMENT PRIMARY KEY,
    channel_id INT NOT NULL,
    message_id INT NOT NULL,
    pinned_by INT NOT NULL,
    pinned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY unique_pin (channel_id, message_id),
    FOREIGN KEY (channel_id) REFERENCES channels(id) ON DELETE CASCADE,
    FOREIGN KEY (message_id) REFERENCES channel_messages(id) ON DELETE CASCADE,
    FOREIGN KEY (pinned_by) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_channel (channel_id),
    INDEX idx_pinned_at (pinned_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- 3. Cleanup Job (Opsiyonel)
-- ============================================
-- Eski typing durumlarını otomatik temizle
-- Bu event her 1 dakikada bir çalışır
CREATE EVENT IF NOT EXISTS cleanup_typing_status
ON SCHEDULE EVERY 1 MINUTE
DO
DELETE FROM typing_status 
WHERE started_at < DATE_SUB(NOW(), INTERVAL 5 SECOND);

-- ============================================
-- BAŞARIYLA TAMAMLANDI!
-- ============================================
SELECT 
    'Typing Status ve Pinned Messages tabloları eklendi!' as Status,
    (SELECT COUNT(*) FROM typing_status) as typing_count,
    (SELECT COUNT(*) FROM pinned_messages) as pins_count;

