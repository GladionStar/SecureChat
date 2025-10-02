    -- ============================================
    -- SecureChat - Tam Veritabanı Kurulumu
    -- ============================================
    -- Bu dosyayı phpMyAdmin'de çalıştırın
    -- Tüm tabloları sıfırdan oluşturur

    -- Veritabanını oluştur
    CREATE DATABASE IF NOT EXISTS secure_chat CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
    USE secure_chat;

    -- ============================================
    -- 1. USERS (Kullanıcılar) Tablosu
    -- ============================================
    DROP TABLE IF EXISTS sessions;
    DROP TABLE IF EXISTS notifications;
    DROP TABLE IF EXISTS direct_messages;
    DROP TABLE IF EXISTS messages;
    DROP TABLE IF EXISTS channels;
    DROP TABLE IF EXISTS categories;
    DROP TABLE IF EXISTS server_members;
    DROP TABLE IF EXISTS servers;
    DROP TABLE IF EXISTS friends;
    DROP TABLE IF EXISTS users;

    CREATE TABLE users (
        id INT AUTO_INCREMENT PRIMARY KEY,
        username VARCHAR(50) UNIQUE NOT NULL,
        email VARCHAR(100) UNIQUE NOT NULL,
        password_hash VARCHAR(255) NOT NULL,    
        display_name VARCHAR(100),
        avatar VARCHAR(255) DEFAULT 'default-avatar.png',
        banner VARCHAR(255) DEFAULT NULL,
        bio TEXT,
        status ENUM('online', 'away', 'busy', 'offline') DEFAULT 'offline',
        status_message VARCHAR(100),
        public_key TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        last_seen TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        theme VARCHAR(20) DEFAULT 'dark',
        partner_id INT DEFAULT NULL,
        INDEX idx_username (username),
        INDEX idx_email (email),
        INDEX idx_partner_id (partner_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

    -- ============================================
    -- 2. FRIENDS (Arkadaşlık Sistemi) Tablosu
    -- ============================================
    CREATE TABLE friends (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        friend_id INT NOT NULL,
        status ENUM('pending', 'accepted', 'rejected', 'blocked') DEFAULT 'pending',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY unique_friendship (user_id, friend_id),
        INDEX idx_user_id (user_id),
        INDEX idx_friend_id (friend_id),
        INDEX idx_status (status),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (friend_id) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

    -- ============================================
    -- 3. SERVERS (Sunucular) Tablosu
    -- ============================================
    CREATE TABLE servers (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        description TEXT,
        owner_id INT NOT NULL,
        icon VARCHAR(255) DEFAULT NULL,
        invite_code VARCHAR(20) UNIQUE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE,
        INDEX idx_owner (owner_id),
        INDEX idx_invite (invite_code)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

    -- ============================================
    -- 4. SERVER_MEMBERS (Sunucu Üyeleri) Tablosu
    -- ============================================
    CREATE TABLE server_members (
        id INT AUTO_INCREMENT PRIMARY KEY,
        server_id INT NOT NULL,
        user_id INT NOT NULL,
        role ENUM('owner', 'admin', 'member') DEFAULT 'member',
        joined_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (server_id) REFERENCES servers(id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        UNIQUE KEY unique_membership (server_id, user_id),
        INDEX idx_server_user (server_id, user_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

    -- ============================================
    -- 5. CATEGORIES (Kategoriler) Tablosu
    -- ============================================
    CREATE TABLE categories (
        id INT AUTO_INCREMENT PRIMARY KEY,
        server_id INT NOT NULL,
        name VARCHAR(100) NOT NULL,
        position INT DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (server_id) REFERENCES servers(id) ON DELETE CASCADE,
        INDEX idx_server (server_id),
        INDEX idx_position (server_id, position)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

    -- ============================================
    -- 6. CHANNELS (Kanallar) Tablosu
    -- ============================================
    CREATE TABLE channels (
        id INT AUTO_INCREMENT PRIMARY KEY,
        server_id INT NOT NULL,
        category_id INT DEFAULT NULL,
        name VARCHAR(100) NOT NULL,
        type ENUM('text', 'voice') DEFAULT 'text',
        position INT DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (server_id) REFERENCES servers(id) ON DELETE CASCADE,
        FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL,
        INDEX idx_server (server_id),
        INDEX idx_category (category_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

    -- ============================================
    -- 7. MESSAGES (Sunucu Mesajları) Tablosu
    -- ============================================
    CREATE TABLE messages (
        id INT AUTO_INCREMENT PRIMARY KEY,
        channel_id INT NOT NULL,
        user_id INT NOT NULL,
        encrypted_content TEXT NOT NULL,
        iv VARCHAR(255),
        attachment_url VARCHAR(500) DEFAULT NULL,
        attachment_name VARCHAR(255) DEFAULT NULL,
        attachment_size BIGINT DEFAULT NULL,
        attachment_type VARCHAR(100) DEFAULT NULL,
        reply_to_id INT DEFAULT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        edited_at TIMESTAMP NULL,
        is_pinned TINYINT(1) DEFAULT 0,
        FOREIGN KEY (channel_id) REFERENCES channels(id) ON DELETE CASCADE,
        FOREIGN KEY (reply_to_id) REFERENCES messages(id) ON DELETE SET NULL,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        INDEX idx_channel (channel_id),
        INDEX idx_created (created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

    -- ============================================
    -- 8. DIRECT_MESSAGES (Direkt Mesajlar) Tablosu
    -- ============================================
    CREATE TABLE direct_messages (
        id INT AUTO_INCREMENT PRIMARY KEY,
        sender_id INT NOT NULL,
        receiver_id INT NOT NULL,
        encrypted_content TEXT NOT NULL,
        iv VARCHAR(255),
        attachment_url VARCHAR(500) DEFAULT NULL,
        attachment_name VARCHAR(255) DEFAULT NULL,
        attachment_size BIGINT DEFAULT NULL,
        attachment_type VARCHAR(100) DEFAULT NULL,
        reply_to_id INT DEFAULT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        is_read BOOLEAN DEFAULT FALSE,
        FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (receiver_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (reply_to_id) REFERENCES direct_messages(id) ON DELETE SET NULL,
        INDEX idx_conversation (sender_id, receiver_id),
        INDEX idx_created (created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

    -- ============================================
    -- 9. SESSIONS (Oturumlar) Tablosu
    -- ============================================
    CREATE TABLE sessions (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        session_token VARCHAR(255) UNIQUE NOT NULL,
        expires_at TIMESTAMP NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        INDEX idx_token (session_token),
        INDEX idx_user (user_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

    -- ============================================
    -- 10. NOTIFICATIONS (Bildirimler) Tablosu
    -- ============================================
    CREATE TABLE notifications (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        type ENUM('friend_request', 'message', 'server_invite') NOT NULL,
        content TEXT,
        is_read BOOLEAN DEFAULT FALSE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        INDEX idx_user (user_id),
        INDEX idx_unread (user_id, is_read)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

    -- ============================================
    -- 11. TYPING STATUS (Yazıyor Göstergesi) Tablosu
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
    -- 12. PINNED MESSAGES (Sabitlenmiş Mesajlar) Tablosu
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
    -- KURULUM TAMAMLANDI! ✅
    -- ============================================
    SELECT 'Veritabanı başarıyla oluşturuldu! Tüm tablolar hazır.' as Status;
