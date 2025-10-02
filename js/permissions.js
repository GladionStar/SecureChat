// 🎭 Yetki (Permission) Sabitleri ve Yönetimi

const PERMISSIONS = {
    // Temel Metin Yetkileri
    VIEW_CHANNELS: 1 << 0,           // 1
    SEND_MESSAGES: 1 << 1,           // 2
    MANAGE_MESSAGES: 1 << 2,         // 4
    EMBED_LINKS: 1 << 3,             // 8
    ATTACH_FILES: 1 << 4,            // 16
    READ_MESSAGE_HISTORY: 1 << 5,    // 32
    MENTION_EVERYONE: 1 << 6,        // 64
    USE_EXTERNAL_EMOJIS: 1 << 7,     // 128
    ADD_REACTIONS: 1 << 8,           // 256
    
    // Ses Yetkileri
    CONNECT: 1 << 10,                // 1024
    SPEAK: 1 << 11,                  // 2048
    MUTE_MEMBERS: 1 << 12,           // 4096
    DEAFEN_MEMBERS: 1 << 13,         // 8192
    MOVE_MEMBERS: 1 << 14,           // 16384
    
    // Kullanıcı Yönetimi
    CHANGE_NICKNAME: 1 << 16,        // 65536
    MANAGE_NICKNAMES: 1 << 17,       // 131072
    MANAGE_ROLES: 1 << 18,           // 262144
    MANAGE_WEBHOOKS: 1 << 19,        // 524288
    MANAGE_CHANNELS: 1 << 20,        // 1048576
    
    // Moderation
    KICK_MEMBERS: 1 << 22,           // 4194304
    BAN_MEMBERS: 1 << 23,            // 8388608
    ADMINISTRATOR: 1 << 24,          // 16777216
    MANAGE_SERVER: 1 << 25,          // 33554432
    
    // Görüntüleme
    VIEW_AUDIT_LOG: 1 << 27,         // 134217728
    VIEW_SERVER_INSIGHTS: 1 << 28    // 268435456
};

// Yetki grupları (UI için)
const PERMISSION_GROUPS = {
    general: {
        name: 'Genel Yetkiler',
        permissions: [
            { key: 'ADMINISTRATOR', name: 'Yönetici', desc: 'Tüm yetkilere sahip olur' },
            { key: 'MANAGE_SERVER', name: 'Sunucuyu Yönet', desc: 'Sunucu ayarlarını değiştirebilir' },
            { key: 'MANAGE_ROLES', name: 'Rolleri Yönet', desc: 'Rol oluşturabilir ve düzenleyebilir' },
            { key: 'MANAGE_CHANNELS', name: 'Kanalları Yönet', desc: 'Kanal oluşturabilir ve silebilir' },
            { key: 'MANAGE_WEBHOOKS', name: 'Webhook\'ları Yönet', desc: 'Webhook oluşturabilir' },
            { key: 'VIEW_AUDIT_LOG', name: 'Denetim Kaydını Görüntüle', desc: 'Sunucu loglarını görür' },
            { key: 'VIEW_SERVER_INSIGHTS', name: 'Sunucu İstatistikleri', desc: 'İstatistikleri görür' }
        ]
    },
    membership: {
        name: 'Üye Yönetimi',
        permissions: [
            { key: 'KICK_MEMBERS', name: 'Üyeleri At', desc: 'Üyeleri sunucudan atabilir' },
            { key: 'BAN_MEMBERS', name: 'Üyeleri Yasakla', desc: 'Üyeleri yasaklayabilir' },
            { key: 'CHANGE_NICKNAME', name: 'Takma Adı Değiştir', desc: 'Kendi takma adını değiştirebilir' },
            { key: 'MANAGE_NICKNAMES', name: 'Takma Adları Yönet', desc: 'Başkalarının takma adını değiştirebilir' }
        ]
    },
    text: {
        name: 'Metin Kanalları',
        permissions: [
            { key: 'VIEW_CHANNELS', name: 'Kanalları Görüntüle', desc: 'Metin ve ses kanallarını görebilir' },
            { key: 'SEND_MESSAGES', name: 'Mesaj Gönder', desc: 'Metin kanallarına mesaj gönderebilir' },
            { key: 'MANAGE_MESSAGES', name: 'Mesajları Yönet', desc: 'Başkalarının mesajlarını silebilir' },
            { key: 'EMBED_LINKS', name: 'Bağlantı Ekle', desc: 'Bağlantıları embed olarak gösterebilir' },
            { key: 'ATTACH_FILES', name: 'Dosya Ekle', desc: 'Dosya ve medya yükleyebilir' },
            { key: 'READ_MESSAGE_HISTORY', name: 'Mesaj Geçmişini Oku', desc: 'Eski mesajları görebilir' },
            { key: 'MENTION_EVERYONE', name: '@everyone Mention', desc: '@everyone ve @here kullanabilir' },
            { key: 'USE_EXTERNAL_EMOJIS', name: 'Dış Emojiler', desc: 'Diğer sunuculardan emoji kullanabilir' },
            { key: 'ADD_REACTIONS', name: 'Tepki Ekle', desc: 'Mesajlara tepki ekleyebilir' }
        ]
    },
    voice: {
        name: 'Ses Kanalları',
        permissions: [
            { key: 'CONNECT', name: 'Bağlan', desc: 'Ses kanallarına katılabilir' },
            { key: 'SPEAK', name: 'Konuş', desc: 'Ses kanallarında konuşabilir' },
            { key: 'MUTE_MEMBERS', name: 'Üyeleri Sustur', desc: 'Diğer üyeleri susturabilir' },
            { key: 'DEAFEN_MEMBERS', name: 'Üyeleri Sağırlaştır', desc: 'Diğer üyeleri sağırlaştırabilir' },
            { key: 'MOVE_MEMBERS', name: 'Üyeleri Taşı', desc: 'Üyeleri kanallar arası taşıyabilir' }
        ]
    }
};

// Varsayılan yetki seti
const DEFAULT_PERMISSIONS = 
    PERMISSIONS.VIEW_CHANNELS |
    PERMISSIONS.SEND_MESSAGES |
    PERMISSIONS.EMBED_LINKS |
    PERMISSIONS.ATTACH_FILES |
    PERMISSIONS.READ_MESSAGE_HISTORY |
    PERMISSIONS.ADD_REACTIONS |
    PERMISSIONS.CONNECT |
    PERMISSIONS.SPEAK |
    PERMISSIONS.CHANGE_NICKNAME;  // = 104324673

// Yetki Utility Fonksiyonları
const PermissionUtils = {
    // Yetki var mı kontrol et
    has(permissions, permission) {
        // ADMINISTRATOR her şeyi yapabilir
        if ((permissions & PERMISSIONS.ADMINISTRATOR) > 0) {
            return true;
        }
        return (permissions & permission) > 0;
    },
    
    // Yetki ekle
    add(permissions, permission) {
        return permissions | permission;
    },
    
    // Yetki kaldır
    remove(permissions, permission) {
        return permissions & ~permission;
    },
    
    // Yetki toggle
    toggle(permissions, permission) {
        return permissions ^ permission;
    },
    
    // Tüm yetkileri al
    getAll() {
        let all = 0;
        Object.values(PERMISSIONS).forEach(p => {
            all |= p;
        });
        return all;
    },
    
    // Yetkileri array'e çevir
    toArray(permissions) {
        const result = [];
        for (const [key, value] of Object.entries(PERMISSIONS)) {
            if (this.has(permissions, value)) {
                result.push(key);
            }
        }
        return result;
    },
    
    // Array'den yetkilere çevir
    fromArray(permissionKeys) {
        let result = 0;
        permissionKeys.forEach(key => {
            if (PERMISSIONS[key]) {
                result |= PERMISSIONS[key];
            }
        });
        return result;
    },
    
    // Kullanıcı dostu açıklama
    describe(permissions) {
        if ((permissions & PERMISSIONS.ADMINISTRATOR) > 0) {
            return 'Tüm Yetkiler (Yönetici)';
        }
        
        const perms = this.toArray(permissions);
        return perms.length === 0 ? 'Yetki Yok' : `${perms.length} Yetki`;
    }
};

// Global olarak erişilebilir yap
window.PERMISSIONS = PERMISSIONS;
window.PERMISSION_GROUPS = PERMISSION_GROUPS;
window.DEFAULT_PERMISSIONS = DEFAULT_PERMISSIONS;
window.PermissionUtils = PermissionUtils;




