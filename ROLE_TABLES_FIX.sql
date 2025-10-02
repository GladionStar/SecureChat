-- ============================================
-- ROL SİSTEMİ TABLOLARI - HATA DÜZELTMESİ
-- ============================================
-- Bu dosyayı phpMyAdmin'de çalıştırın
-- Rol sisteminin çalışması için gerekli tablolar

USE secure_chat;

-- ============================================
-- SERVER_ROLES (Sunucu Rolleri) Tablosu
-- ============================================
CREATE TABLE IF NOT EXISTS server_roles (
    id INT AUTO_INCREMENT PRIMARY KEY,
    server_id INT NOT NULL,
    name VARCHAR(100) NOT NULL,
    color VARCHAR(7) DEFAULT '#99AAB5',
    position INT DEFAULT 0,
    permissions BIGINT DEFAULT 104324673,
    hoist TINYINT(1) DEFAULT 0,
    mentionable TINYINT(1) DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (server_id) REFERENCES servers(id) ON DELETE CASCADE,
    INDEX idx_server (server_id),
    INDEX idx_position (position),
    UNIQUE KEY unique_role_name (server_id, name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- USER_ROLES (Kullanıcı Rolleri) Tablosu
-- ============================================
CREATE TABLE IF NOT EXISTS user_roles (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    server_id INT NOT NULL,
    role_id INT NOT NULL,
    assigned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    assigned_by INT DEFAULT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (server_id) REFERENCES servers(id) ON DELETE CASCADE,
    FOREIGN KEY (role_id) REFERENCES server_roles(id) ON DELETE CASCADE,
    FOREIGN KEY (assigned_by) REFERENCES users(id) ON DELETE SET NULL,
    UNIQUE KEY unique_user_role (user_id, server_id, role_id),
    INDEX idx_user_server (user_id, server_id),
    INDEX idx_role (role_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- Mevcut sunucular için @everyone rolü oluştur
-- ============================================
INSERT INTO server_roles (server_id, name, color, position, permissions, hoist, mentionable)
SELECT 
    id,
    '@everyone',
    '#99AAB5',
    0,
    104324673,  -- Varsayılan yetkiler
    0,
    0
FROM servers
WHERE id NOT IN (SELECT server_id FROM server_roles WHERE name = '@everyone');

-- ============================================
-- Tüm sunucu üyelerine @everyone rolünü ata
-- ============================================
INSERT INTO user_roles (user_id, server_id, role_id, assigned_at)
SELECT 
    sm.user_id,
    sm.server_id,
    sr.id,
    NOW()
FROM server_members sm
JOIN server_roles sr ON sm.server_id = sr.server_id AND sr.name = '@everyone'
WHERE NOT EXISTS (
    SELECT 1 FROM user_roles ur 
    WHERE ur.user_id = sm.user_id 
    AND ur.server_id = sm.server_id 
    AND ur.role_id = sr.id
);

-- ============================================
-- İstatistikler
-- ============================================
SELECT 
    'Rol Tabloları Oluşturuldu!' AS Status,
    (SELECT COUNT(*) FROM server_roles) AS Toplam_Roller,
    (SELECT COUNT(*) FROM user_roles) AS Toplam_Atamalar;

