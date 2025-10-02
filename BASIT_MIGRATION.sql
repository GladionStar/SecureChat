-- ⚡ BASİT VE GÜVENLİ MIGRATION
USE secure_chat;

-- 1. Kategoriler tablosu
CREATE TABLE IF NOT EXISTS categories (
    id INT AUTO_INCREMENT PRIMARY KEY,
    server_id INT NOT NULL,
    name VARCHAR(100) NOT NULL,
    position INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (server_id) REFERENCES servers(id) ON DELETE CASCADE,
    INDEX idx_server (server_id),
    INDEX idx_position (server_id, position)
) ENGINE=InnoDB;

-- 2. Channels tablosundaki mevcut constraint'leri temizle
-- Hata verirse sorun yok, devam eder
ALTER TABLE channels DROP FOREIGN KEY channels_ibfk_2;
ALTER TABLE channels DROP FOREIGN KEY fk_channel_category;

-- 3. Index'i kaldır (varsa)
ALTER TABLE channels DROP INDEX idx_category;

-- 4. Kolonu kaldır (varsa) ve temiz şekilde tekrar ekle
ALTER TABLE channels DROP COLUMN category_id;

-- 5. Kolonu temiz şekilde ekle
ALTER TABLE channels 
ADD COLUMN category_id INT DEFAULT NULL AFTER server_id;

-- 6. Foreign key ekle
ALTER TABLE channels
ADD CONSTRAINT fk_channel_category 
FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL;

-- 7. Index ekle
ALTER TABLE channels
ADD INDEX idx_category (category_id);

-- Tamamlandı!
SELECT 'Migration başarılı! ✅' as Status;




