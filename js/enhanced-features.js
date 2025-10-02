// Enhanced Features - Typing Indicator, Message Pins, Notifications
const EnhancedFeatures = {
    typingUsers: new Map(), // channelId -> Set of usernames
    typingTimeouts: new Map(), // userId -> timeout
    pinnedMessages: new Map(), // channelId -> Array of messages
    notificationQueue: [],
    
    init() {
        console.log('✨ Enhanced Features initializing...');
        
        // Typing indicator setup
        this.setupTypingIndicator();
        
        // Message pins setup
        this.setupMessagePins();
        
        // Enhanced notifications
        this.setupEnhancedNotifications();
        
        // Request notification permission
        this.requestNotificationPermission();
        
        console.log('✅ Enhanced Features initialized');
    },
    
    // ============================================
    // TYPING INDICATOR
    // ============================================
    
    setupTypingIndicator() {
        const messageInput = document.getElementById('messageText');
        if (!messageInput) return;
        
        let typingTimeout;
        
        messageInput.addEventListener('input', () => {
            this.sendTypingIndicator();
            
            // 3 saniye sonra typing'i durdur
            clearTimeout(typingTimeout);
            typingTimeout = setTimeout(() => {
                this.stopTypingIndicator();
            }, 3000);
        });
        
        messageInput.addEventListener('blur', () => {
            this.stopTypingIndicator();
        });
    },
    
    async sendTypingIndicator() {
        try {
            const channelId = window.currentChannel?.id;
            const dmUserId = window.currentDMUser?.id;
            
            if (channelId) {
                await API.typing.sendTyping(channelId, 'channel');
            } else if (dmUserId) {
                await API.typing.sendTyping(dmUserId, 'dm');
            }
        } catch (error) {
            // Silent fail - typing indicator kritik değil
            if (window.location.hostname === 'localhost') {
                console.warn('⚠️ Typing indicator error (ignored):', error.message);
            }
        }
    },
    
    async stopTypingIndicator() {
        try {
            const channelId = window.currentChannel?.id;
            const dmUserId = window.currentDMUser?.id;
            
            if (channelId) {
                await API.typing.stopTyping(channelId, 'channel');
            } else if (dmUserId) {
                await API.typing.stopTyping(dmUserId, 'dm');
            }
        } catch (error) {
            // Silent fail - typing indicator kritik değil
            if (window.location.hostname === 'localhost') {
                console.warn('⚠️ Stop typing error (ignored):', error.message);
            }
        }
    },
    
    showTypingIndicator(users) {
        const messageList = document.querySelector('.message-list');
        if (!messageList) return;
        
        // Mevcut typing indicator'ı kaldır
        const existingIndicator = document.getElementById('typingIndicator');
        if (existingIndicator) {
            existingIndicator.remove();
        }
        
        if (users.length === 0) return;
        
        // Yeni indicator oluştur
        const indicator = document.createElement('div');
        indicator.id = 'typingIndicator';
        indicator.className = 'typing-indicator-wrapper fade-in';
        
        let text = '';
        if (users.length === 1) {
            text = `${users[0]} yazıyor`;
        } else if (users.length === 2) {
            text = `${users[0]} ve ${users[1]} yazıyor`;
        } else {
            text = `${users.length} kişi yazıyor`;
        }
        
        indicator.innerHTML = `
            <div class="typing-indicator-container">
                <div class="typing-indicator">
                    <span></span>
                    <span></span>
                    <span></span>
                </div>
                <span class="typing-text">${text}</span>
            </div>
        `;
        
        messageList.appendChild(indicator);
        
        // Auto scroll
        messageList.scrollTop = messageList.scrollHeight;
    },
    
    addTypingUser(channelId, username) {
        if (!this.typingUsers.has(channelId)) {
            this.typingUsers.set(channelId, new Set());
        }
        
        this.typingUsers.get(channelId).add(username);
        this.updateTypingDisplay(channelId);
    },
    
    removeTypingUser(channelId, username) {
        if (this.typingUsers.has(channelId)) {
            this.typingUsers.get(channelId).delete(username);
            this.updateTypingDisplay(channelId);
        }
    },
    
    updateTypingDisplay(channelId) {
        const currentChannelId = window.currentChannel?.id;
        const currentDmId = window.currentDMUser?.id;
        
        if (channelId !== currentChannelId && channelId !== currentDmId) {
            return;
        }
        
        const users = this.typingUsers.get(channelId);
        if (users && users.size > 0) {
            this.showTypingIndicator(Array.from(users));
        } else {
            const indicator = document.getElementById('typingIndicator');
            if (indicator) indicator.remove();
        }
    },
    
    // ============================================
    // MESSAGE PINS
    // ============================================
    
    setupMessagePins() {
        // Pin button'u context menu'ye zaten var
        // Burada pin panel'i oluşturalım
        this.createPinPanel();
    },
    
    createPinPanel() {
        const chatHeader = document.querySelector('.chat-header');
        if (!chatHeader) return;
        
        // Pin button ekle
        const pinButton = document.createElement('button');
        pinButton.id = 'pinnedMessagesBtn';
        pinButton.className = 'icon-btn';
        pinButton.title = 'Sabitlenmiş Mesajlar';
        pinButton.style.display = 'none'; // Başlangıçta gizli
        pinButton.innerHTML = '📌';
        pinButton.onclick = () => this.togglePinPanel();
        
        const chatActions = chatHeader.querySelector('.chat-actions');
        if (chatActions) {
            chatActions.insertBefore(pinButton, chatActions.firstChild);
        }
    },
    
    async loadPinnedMessages(channelId) {
        try {
            const response = await API.pins.getPinnedMessages(channelId);
            const pins = response.pins || [];
            
            this.pinnedMessages.set(channelId, pins);
            
            // Pin button'u göster/gizle
            const pinButton = document.getElementById('pinnedMessagesBtn');
            if (pinButton) {
                pinButton.style.display = pins.length > 0 ? 'block' : 'none';
                
                // Badge ekle
                if (pins.length > 0) {
                    pinButton.innerHTML = `📌 <span style="font-size: 10px; margin-left: 2px;">${pins.length}</span>`;
                }
            }
            
            return pins;
        } catch (error) {
            console.error('Load pins error:', error);
            return [];
        }
    },
    
    togglePinPanel() {
        let panel = document.getElementById('pinPanel');
        
        if (panel) {
            panel.remove();
            return;
        }
        
        // Panel oluştur
        panel = document.createElement('div');
        panel.id = 'pinPanel';
        panel.className = 'pin-panel slide-in-right';
        
        const channelId = window.currentChannel?.id;
        const pins = this.pinnedMessages.get(channelId) || [];
        
        let pinsHTML = '';
        if (pins.length === 0) {
            pinsHTML = `
                <div class="empty-state">
                    <div class="empty-state-icon">📌</div>
                    <div class="empty-state-title">Sabitlenmiş mesaj yok</div>
                    <div class="empty-state-subtitle">Önemli mesajları sabitleyerek buradan kolayca erişebilirsiniz</div>
                </div>
            `;
        } else {
            pinsHTML = pins.map(pin => `
                <div class="pin-item" data-message-id="${pin.message_id}">
                    <div class="pin-header">
                        <img class="pin-avatar" src="assets/${pin.avatar || 'default-avatar.png'}" alt="${pin.username}">
                        <div class="pin-author">${pin.display_name || pin.username}</div>
                        <span class="pin-time">${this.formatTimestamp(pin.created_at)}</span>
                        <button class="pin-unpin-btn" onclick="EnhancedFeatures.unpinMessage(${pin.message_id})" title="Sabitlemeyi Kaldır">✖</button>
                    </div>
                    <div class="pin-content">${this.escapeHtml(pin.content)}</div>
                    <button class="pin-jump-btn" onclick="EnhancedFeatures.jumpToMessage(${pin.message_id})">Mesaja Git →</button>
                </div>
            `).join('');
        }
        
        panel.innerHTML = `
            <div class="pin-panel-header">
                <h3>📌 Sabitlenmiş Mesajlar</h3>
                <button class="close-pin-panel" onclick="document.getElementById('pinPanel').remove()">✖</button>
            </div>
            <div class="pin-panel-content">
                ${pinsHTML}
            </div>
        `;
        
        const chatMain = document.querySelector('.chat-main');
        if (chatMain) {
            chatMain.appendChild(panel);
        }
    },
    
    async pinMessage(messageId) {
        try {
            const channelId = window.currentChannel?.id;
            if (!channelId) return;
            
            await API.pins.pinMessage(messageId, channelId);
            
            // Reload pins
            await this.loadPinnedMessages(channelId);
            
            // Show notification
            this.showToast('Mesaj sabitlendi! 📌', 'success');
            
            // Refresh pin panel if open
            const panel = document.getElementById('pinPanel');
            if (panel) {
                this.togglePinPanel(); // Close
                this.togglePinPanel(); // Reopen with new data
            }
        } catch (error) {
            this.showToast('Mesaj sabitlenemedi: ' + error.message, 'error');
        }
    },
    
    async unpinMessage(messageId) {
        try {
            await API.pins.unpinMessage(messageId);
            
            const channelId = window.currentChannel?.id;
            if (channelId) {
                await this.loadPinnedMessages(channelId);
            }
            
            this.showToast('Sabitleme kaldırıldı', 'success');
            
            // Refresh panel
            const panel = document.getElementById('pinPanel');
            if (panel) {
                this.togglePinPanel();
                this.togglePinPanel();
            }
        } catch (error) {
            this.showToast('İşlem başarısız: ' + error.message, 'error');
        }
    },
    
    jumpToMessage(messageId) {
        const messageElement = document.querySelector(`[data-message-id="${messageId}"]`);
        if (messageElement) {
            messageElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
            
            // Highlight effect
            messageElement.classList.add('message-highlight');
            setTimeout(() => {
                messageElement.classList.remove('message-highlight');
            }, 2000);
        }
    },
    
    // ============================================
    // ENHANCED NOTIFICATIONS
    // ============================================
    
    setupEnhancedNotifications() {
        // Desktop notification support kontrolü
        if (!('Notification' in window)) {
            console.warn('Bu tarayıcı bildirimleri desteklemiyor');
            return;
        }
        
        // Online/Offline events
        window.addEventListener('online', () => {
            this.showToast('İnternet bağlantısı geri geldi! 🌐', 'success');
        });
        
        window.addEventListener('offline', () => {
            this.showToast('İnternet bağlantısı kesildi! 📡', 'error');
        });
    },
    
    async requestNotificationPermission() {
        if (!('Notification' in window)) return;
        
        if (Notification.permission === 'default') {
            const permission = await Notification.requestPermission();
            console.log('Notification permission:', permission);
        }
    },
    
    showDesktopNotification(title, options = {}) {
        if (!('Notification' in window) || Notification.permission !== 'granted') {
            return;
        }
        
        // Sayfa zaten açıksa bildirim gösterme
        if (!document.hidden) return;
        
        const notification = new Notification(title, {
            icon: 'assets/favicon.ico',
            badge: 'assets/favicon.ico',
            ...options
        });
        
        notification.onclick = () => {
            window.focus();
            notification.close();
        };
        
        // 5 saniye sonra otomatik kapat
        setTimeout(() => notification.close(), 5000);
    },
    
    showToast(message, type = 'info', duration = 3000) {
        // Mevcut toast'ları say
        const existingToasts = document.querySelectorAll('.enhanced-toast');
        const offset = existingToasts.length * 70;
        
        const toast = document.createElement('div');
        toast.className = `enhanced-toast ${type} slide-in-right`;
        toast.style.top = `${80 + offset}px`;
        
        const icons = {
            success: '✅',
            error: '❌',
            warning: '⚠️',
            info: 'ℹ️'
        };
        
        toast.innerHTML = `
            <div class="toast-icon">${icons[type] || icons.info}</div>
            <div class="toast-content">${message}</div>
            <button class="toast-close" onclick="this.parentElement.remove()">✖</button>
        `;
        
        document.body.appendChild(toast);
        
        // Auto remove
        setTimeout(() => {
            toast.classList.add('fade-out');
            setTimeout(() => toast.remove(), 300);
        }, duration);
    },
    
    // ============================================
    // UTILITY FUNCTIONS
    // ============================================
    
    formatTimestamp(timestamp) {
        const date = new Date(timestamp);
        const now = new Date();
        const diff = now - date;
        
        if (diff < 60000) return 'Az önce';
        if (diff < 3600000) return Math.floor(diff / 60000) + ' dk önce';
        if (diff < 86400000) return date.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
        
        return date.toLocaleDateString('tr-TR', { day: '2-digit', month: 'short' });
    },
    
    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
};

// Sayfa yüklendiğinde başlat
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => EnhancedFeatures.init());
} else {
    setTimeout(() => EnhancedFeatures.init(), 100); // app.js'den sonra
}

// Global erişim
window.EnhancedFeatures = EnhancedFeatures;

