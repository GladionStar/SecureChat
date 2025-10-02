// API İletişim Modülü
const API = {
    baseURL: window.location.origin + '/api',
    token: localStorage.getItem('authToken') || null,
    
    // HTTP İstek yap
    async request(endpoint, options = {}) {
        const url = `${this.baseURL}/${endpoint}`;
        const headers = {
            'Content-Type': 'application/json',
            ...options.headers
        };
        
        if (this.token) {
            headers['Authorization'] = `Bearer ${this.token}`;
        }
        
        const config = {
            ...options,
            headers
        };
        
        if (options.body && typeof options.body === 'object') {
            config.body = JSON.stringify(options.body);
        }
        
        try {
            const response = await fetch(url, config);
            
            // Önce content-type kontrolü
            const contentType = response.headers.get('content-type');
            
            // Eğer HTML geliyorsa (PHP error), detaylı log
            if (contentType && contentType.includes('text/html')) {
                const htmlText = await response.text();
                console.error('❌ API HTML Yanıt Hatası:', {
                    url: url,
                    status: response.status,
                    contentType: contentType,
                    preview: htmlText.substring(0, 500)
                });
                
                // PHP error'ı parse et
                if (htmlText.includes('Fatal error') || htmlText.includes('Parse error')) {
                    throw new Error('Server-side error: PHP hatası oluştu. Lütfen konsolu kontrol edin.');
                }
                
                throw new Error('Sunucu HTML yanıtı döndü (JSON bekleniyor)');
            }
            
            // Text olarak al
            const text = await response.text();
            
            // Boş yanıt kontrolü
            if (!text || text.trim() === '') {
                console.warn('⚠️ API Boş Yanıt:', url);
                // Boş yanıt bazı endpoint'lerde normal olabilir
                return { success: true };
            }
            
            // JSON parse et
            let data;
            try {
                data = JSON.parse(text);
            } catch (e) {
                console.error('❌ JSON Parse Hatası:', {
                    url: url,
                    contentType: contentType,
                    textPreview: text.substring(0, 300),
                    error: e.message
                });
                
                // Daha detaylı hata mesajı
                if (text.startsWith('<')) {
                    throw new Error('Sunucu HTML döndürdü. API endpoint\'i mevcut değil veya PHP hatası var.');
                }
                
                throw new Error(`JSON parse hatası: ${e.message}`);
            }
            
            // HTTP status kontrolü
            if (!response.ok) {
                const errorMsg = data.error || data.message || 'Bir hata oluştu';
                console.error('⚠️ API HTTP Hatası:', {
                    url: url,
                    status: response.status,
                    error: errorMsg
                });
                throw new Error(errorMsg);
            }
            
            return data;
        } catch (error) {
            // Sadece development'ta detaylı log
            if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
                console.error('🔴 API İstek Hatası:', {
                    url: url,
                    message: error.message,
                    stack: error.stack
                });
            }
            
            // Sadece gerçek 401 hatası (Unauthorized) için logout yap
            if (error.message.includes('Geçersiz veya süresi dolmuş oturum') || error.message.includes('Token gerekli')) {
                console.warn('⚠️ Session süresi doldu, yönlendiriliyor...');
                API.clearToken();
                localStorage.clear();
                setTimeout(() => {
                    if (window.location.pathname !== '/index.html' && window.location.pathname !== '/') {
                        window.location.href = 'index.html';
                    }
                }, 500);
            }
            
            throw error;
        }
    },
    
    // Token'ı kaydet
    setToken(token) {
        this.token = token;
        localStorage.setItem('authToken', token);
    },
    
    // Token'ı temizle
    clearToken() {
        this.token = null;
        localStorage.removeItem('authToken');
    },
    
    // Auth API'leri
    auth: {
        async register(userData) {
            return await API.request('auth.php?action=register', {
                method: 'POST',
                body: userData
            });
        },
        
        async login(credentials) {
            return await API.request('auth.php?action=login', {
                method: 'POST',
                body: credentials
            });
        },
        
        async logout() {
            return await API.request('auth.php?action=logout', {
                method: 'POST'
            });
        }
    },
    
    // User API'leri
    users: {
        async getProfile(userId = null) {
            const query = userId ? `&user_id=${userId}` : '';
            return await API.request(`users.php?action=profile${query}`);
        },
        
        async updateProfile(profileData) {
            return await API.request('users.php?action=profile', {
                method: 'PUT',
                body: profileData
            });
        },
        
        async updateStatus(status) {
            return await API.request('users.php?action=status', {
                method: 'PUT',
                body: { status }
            });
        },
        
        async updateTheme(theme) {
            return await API.request('users.php?action=theme', {
                method: 'PUT',
                body: { theme }
            });
        },
        
        async getNotifications() {
            return await API.request('users.php?action=notifications');
        },
        
        async getPublicKey(userId) {
            return await API.request(`users.php?action=publickey&user_id=${userId}`);
        }
    },
    
    // Friends API'leri
    friends: {
        async getFriends() {
            return await API.request('friends.php?action=list');
        },
        
        async getFriendRequests() {
            return await API.request('friends.php?action=requests');
        },
        
        async searchUsers(query) {
            return await API.request(`friends.php?action=search&q=${encodeURIComponent(query)}`);
        },
        
        async sendRequest(friendId) {
            return await API.request('friends.php?action=send', {
                method: 'POST',
                body: { friend_id: friendId }
            });
        },
        
        async acceptRequest(friendId) {
            return await API.request('friends.php?action=accept', {
                method: 'POST',
                body: { friend_id: friendId }
            });
        },
        
        async rejectRequest(friendId) {
            return await API.request('friends.php?action=reject', {
                method: 'POST',
                body: { friend_id: friendId }
            });
        },
        
        async removeFriend(friendId) {
            return await API.request(`friends.php?action=remove&friend_id=${friendId}`, {
                method: 'DELETE'
            });
        }
    },
    
    // Server API'leri
    servers: {
        async getServers() {
            return await API.request('servers.php?action=list');
        },
        
        async getServerDetails(serverId) {
            return await API.request(`servers.php?action=details&server_id=${serverId}`);
        },
        
        async getInviteInfo(inviteCode) {
            return await API.request(`servers.php?action=invite_info&code=${inviteCode}`);
        },
        
        async joinByInvite(inviteCode) {
            return await API.request('servers.php?action=join_invite', {
                method: 'POST',
                body: { invite_code: inviteCode }
            });
        },
        
        async generateInvite(serverId) {
            return await API.request('servers.php?action=generate_invite', {
                method: 'POST',
                body: { server_id: serverId }
            });
        },
        
        async getServerMembers(serverId) {
            return await API.request(`servers.php?action=members&server_id=${serverId}`);
        },
        
        async createServer(serverData) {
            return await API.request('servers.php?action=create', {
                method: 'POST',
                body: serverData
            });
        },
        
        async joinServer(inviteCode) {
            return await API.request('servers.php?action=join', {
                method: 'POST',
                body: { invite_code: inviteCode }
            });
        },
        
        async updateServer(serverId, serverData) {
            return await API.request('servers.php?action=update', {
                method: 'PUT',
                body: { server_id: serverId, ...serverData }
            });
        },
        
        async deleteServer(serverId) {
            return await API.request(`servers.php?action=delete&server_id=${serverId}`, {
                method: 'DELETE'
            });
        },
        
        async leaveServer(serverId) {
            return await API.request(`servers.php?action=leave&server_id=${serverId}`, {
                method: 'DELETE'
            });
        },
        
        async createChannel(serverId, channelData) {
            return await API.request('servers.php?action=channel', {
                method: 'POST',
                body: { server_id: serverId, ...channelData }
            });
        },
        
        async deleteChannel(channelId) {
            return await API.request(`servers.php?action=channel&channel_id=${channelId}`, {
                method: 'DELETE'
            });
        },
        
        async updateOrder(serverIds) {
            return await API.request('servers.php?action=update_order', {
                method: 'PUT',
                body: { server_ids: serverIds }
            });
        }
    },
    
    // Category API'leri
    categories: {
        async getCategories(serverId) {
            return await API.request(`categories.php?action=list&server_id=${serverId}`);
        },
        
        async createCategory(serverId, name) {
            return await API.request('categories.php', {
                method: 'POST',
                body: { server_id: serverId, name: name }
            });
        },
        
        async updateCategory(categoryId, name) {
            return await API.request('categories.php', {
                method: 'PUT',
                body: { category_id: categoryId, name: name }
            });
        },
        
        async deleteCategory(categoryId) {
            return await API.request('categories.php', {
                method: 'DELETE',
                body: { category_id: categoryId }
            });
        },
        
        async updateOrder(serverId, categoryIds) {
            return await API.request('categories.php?action=update_order', {
                method: 'PUT',
                body: { server_id: serverId, category_ids: categoryIds }
            });
        }
    },
    
    // Channel API'leri
    channels: {
        async updatePosition(data) {
            return await API.request('channels.php?action=update_position', {
                method: 'PUT',
                body: data
            });
        },
        
        async updateChannel(channelId, name) {
            return await API.request('channels.php?action=update', {
                method: 'PUT',
                body: { channel_id: channelId, name: name }
            });
        }
    },
    
    // Roles API'leri
    roles: {
        async listRoles(serverId) {
            return await API.request(`roles.php?action=list&server_id=${serverId}`);
        },
        
        async getRoles(serverId) {
            return await API.request(`roles.php?action=list&server_id=${serverId}`);
        },
        
        async createRole(serverId, roleData) {
            return await API.request('roles.php?action=create', {
                method: 'POST',
                body: { server_id: serverId, ...roleData }
            });
        },
        
        async updateRole(roleId, roleData) {
            return await API.request('roles.php', {
                method: 'PUT',
                body: { role_id: roleId, ...roleData }
            });
        },
        
        async deleteRole(roleId) {
            return await API.request('roles.php?action=delete', {
                method: 'DELETE',
                body: { role_id: roleId }
            });
        },
        
        async assignRole(serverId, userId, roleId) {
            return await API.request('roles.php?action=assign', {
                method: 'POST',
                body: { server_id: serverId, user_id: userId, role_id: roleId }
            });
        },
        
        async removeRole(serverId, userId, roleId) {
            return await API.request('roles.php?action=remove', {
                method: 'DELETE',
                body: { server_id: serverId, user_id: userId, role_id: roleId }
            });
        },
        
        async getUserRoles(serverId, userId) {
            return await API.request(`roles.php?action=user_roles&server_id=${serverId}&user_id=${userId}`);
        },
        
        async getPermissions(serverId, userId = null) {
            const query = userId ? `&user_id=${userId}` : '';
            return await API.request(`roles.php?action=permissions&server_id=${serverId}${query}`);
        }
    },
    
    // Reactions API'leri
    reactions: {
        async get(messageId, type = 'channel') {
            return await API.request(`reactions.php?message_id=${messageId}&type=${type}`);
        },
        
        async add(messageId, emoji, type = 'channel') {
            return await API.request('reactions.php', {
                method: 'POST',
                body: { message_id: messageId, emoji: emoji, type: type }
            });
        },
        
        async remove(messageId, emoji, type = 'channel') {
            return await API.request('reactions.php', {
                method: 'DELETE',
                body: { message_id: messageId, emoji: emoji, type: type }
            });
        }
    },
    
    // Message API'leri
    messages: {
        async getChannelMessages(channelId, limit = 50, before = null) {
            let url = `messages.php?action=channel&channel_id=${channelId}&limit=${limit}`;
            if (before) {
                url += `&before=${before}`;
            }
            return await API.request(url);
        },
        
        async sendChannelMessage(channelId, encryptedContent, iv, replyToId = null, attachmentUrl = null, attachmentName = null, attachmentSize = null, attachmentType = null) {
            return await API.request('messages.php?action=channel', {
                method: 'POST',
                body: {
                    channel_id: channelId,
                    encrypted_content: encryptedContent,
                    iv: iv,
                    reply_to_id: replyToId,
                    attachment_url: attachmentUrl,
                    attachment_name: attachmentName,
                    attachment_size: attachmentSize,
                    attachment_type: attachmentType
                }
            });
        },
        
        async getDirectMessages(userId, limit = 50, before = null) {
            let url = `messages.php?action=dm&user_id=${userId}&limit=${limit}`;
            if (before) {
                url += `&before=${before}`;
            }
            return await API.request(url);
        },
        
        async sendDirectMessage(receiverId, encryptedContent, iv, replyToId = null, attachmentUrl = null, attachmentName = null, attachmentSize = null, attachmentType = null) {
            return await API.request('messages.php?action=dm', {
                method: 'POST',
                body: {
                    receiver_id: receiverId,
                    encrypted_content: encryptedContent,
                    iv: iv,
                    reply_to_id: replyToId,
                    attachment_url: attachmentUrl,
                    attachment_name: attachmentName,
                    attachment_size: attachmentSize,
                    attachment_type: attachmentType
                }
            });
        },
        
        async getConversations() {
            return await API.request('messages.php?action=conversations');
        },
        
        async markAsRead(userId) {
            return await API.request('messages.php?action=read', {
                method: 'PUT',
                body: { user_id: userId }
            });
        },
        
        async editMessage(messageId, encryptedContent, type = 'channel') {
            return await API.request('messages.php?action=edit', {
                method: 'PUT',
                body: {
                    message_id: messageId,
                    encrypted_content: encryptedContent,
                    type: type
                }
            });
        },
        
        async deleteMessage(messageId, type = 'channel') {
            return await API.request(`messages.php?action=delete&message_id=${messageId}&type=${type}`, {
                method: 'DELETE'
            });
        }
    },
    
    // Typing Indicator API'leri
    typing: {
        async sendTyping(channelId, type = 'channel') {
            return await API.request('typing.php?action=start', {
                method: 'POST',
                body: { channel_id: channelId, type: type }
            });
        },
        
        async stopTyping(channelId, type = 'channel') {
            return await API.request('typing.php?action=stop', {
                method: 'POST',
                body: { channel_id: channelId, type: type }
            });
        },
        
        async getTypingUsers(channelId, type = 'channel') {
            return await API.request(`typing.php?action=list&channel_id=${channelId}&type=${type}`);
        }
    },
    
    // Message Pins API'leri
    pins: {
        async getPinnedMessages(channelId) {
            return await API.request(`pins.php?action=list&channel_id=${channelId}`);
        },
        
        async pinMessage(messageId, channelId) {
            return await API.request('pins.php?action=pin', {
                method: 'POST',
                body: { message_id: messageId, channel_id: channelId }
            });
        },
        
        async unpinMessage(messageId) {
            return await API.request('pins.php?action=unpin', {
                method: 'DELETE',
                body: { message_id: messageId }
            });
        }
    }
};

// Export
window.API = API;

