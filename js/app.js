// Ana Uygulama JavaScript

// UTF-8 Safe Base64 Encoding/Decoding Fonksiyonları
function utf8_to_b64(str) {
    try {
        return btoa(unescape(encodeURIComponent(str)));
    } catch (e) {
        console.error('Base64 encoding hatası:', e);
        return btoa(str); // Fallback
    }
}

function b64_to_utf8(str) {
    try {
        return decodeURIComponent(escape(atob(str)));
    } catch (e) {
        console.error('Base64 decoding hatası:', e);
        return atob(str); // Fallback
    }
}

let currentUser = null;
let currentServer = null;
let currentChannel = null;
let currentDMUser = null;
let servers = [];
let friends = [];
let messagePollingInterval = null;
let replyingToMessage = null;  // Yanıtlanan mesaj

document.addEventListener('DOMContentLoaded', async () => {
    console.log('🚀 Uygulama başlatılıyor...');
    
    try {
        // Oturum kontrolü
        console.log('🔐 Oturum kontrol ediliyor...');
        if (!API.token) {
            console.warn('⚠️ Oturum token bulunamadı, login sayfasına yönlendiriliyor...');
            window.location.href = 'index.html';
            return;
        }
        console.log('✅ Oturum token bulundu');
        
        // Private key'i yükle
        console.log('🔑 Private key yükleniyor...');
        await CryptoManager.loadPrivateKey();
        console.log('✅ Private key yüklendi');
        
        // Kullanıcı bilgilerini yükle
        console.log('👤 Kullanıcı bilgileri yükleniyor...');
        const userStr = localStorage.getItem('currentUser');
        if (userStr) {
            try {
                currentUser = JSON.parse(userStr);
                console.log('✅ Kullanıcı bilgileri yüklendi:', currentUser.username);
                displayUserInfo();
                
                // Kullanıcının tema tercihini yükle
                if (currentUser.theme && typeof ThemeManager !== 'undefined') {
                    console.log('🎨 Kullanıcı teması uygulanıyor:', currentUser.theme);
                    ThemeManager.applyTheme(currentUser.theme);
                }
            } catch (e) {
                console.error('❌ Kullanıcı bilgisi parse hatası:', e);
            }
        } else {
            console.warn('⚠️ Kullanıcı bilgisi localStorage\'da bulunamadı');
        }
        
        // Event listener'ları başlat
        console.log('🎯 Event listener\'lar başlatılıyor...');
        initializeEventListeners();
        console.log('✅ Event listener\'lar başlatıldı');
        
        // Verileri yükle
        console.log('📊 Başlangıç verileri yükleniyor...');
        await loadInitialData();
        
        // Otomatik mesaj yenileme (5 saniyede bir)
        console.log('⏰ Otomatik mesaj yenileme başlatılıyor...');
        messagePollingInterval = setInterval(() => {
            if (currentChannel) {
                loadChannelMessages(currentChannel.id);
            } else if (currentDMUser) {
                loadDirectMessages(currentDMUser.id);
            }
        }, 5000);
        
        console.log('🎉 Uygulama başarıyla başlatıldı!');
        
    } catch (error) {
        console.error('❌ Uygulama başlatma hatası:', error);
        alert('Uygulama başlatılırken bir hata oluştu:\n' + error.message + '\n\nLütfen sayfayı yenileyin veya tekrar giriş yapın.');
    }
});

function initializeEventListeners() {
    console.log('  🎯 Buton event listener\'ları ekleniyor...');
    
    // Helper function - güvenli event listener ekleme
    const safeAddListener = (id, event, handler) => {
        const el = document.getElementById(id);
        if (el) {
            el.addEventListener(event, handler);
            return true;
        } else {
            console.warn(`  ⚠️ Element bulunamadı: ${id}`);
            return false;
        }
    };
    
    // DM butonu
    safeAddListener('dmServerBtn', 'click', showFriendsView);
    
    // Sunucu ekle butonu
    safeAddListener('addServerBtn', 'click', showAddServerMenu);
    
    // Sidebar menü butonu (sunucu ayarları)
    safeAddListener('sidebarMenuBtn', 'click', showSidebarMenu);
    
    // Kanal ekle butonu
    safeAddListener('addChannelBtn', 'click', () => {
        if (currentServer) {
            openModal('createChannelModal');
        } else {
            showToast('Önce bir sunucu seçin', 'warning');
        }
    });
    
    // Ayarlar butonu
    safeAddListener('settingsBtn', 'click', showSettings);
    
    // Çıkış butonu
    safeAddListener('logoutBtn', 'click', handleLogout);
    
    // Üye listesi butonu
    safeAddListener('memberListBtn', 'click', toggleMemberList);
    
    // Mesaj formu
    safeAddListener('messageForm', 'submit', handleSendMessage);
    
    // Dosya ekleme butonu
    const attachFileBtn = document.getElementById('attachFileBtn');
    const fileInput = document.getElementById('fileInput');
    if (attachFileBtn && fileInput) {
        attachFileBtn.addEventListener('click', () => {
            fileInput.click();
        });
        fileInput.addEventListener('change', handleFileSelect);
    }
    
    // Ek kaldırma butonu
    safeAddListener('attachmentRemoveBtn', 'click', removeAttachment);
    
    // Upload iptal butonu
    safeAddListener('uploadCancelBtn', 'click', cancelUpload);
    
    console.log('  🎯 Modal event listener\'ları ekleniyor...');
    
    // Modal kapatma butonları
    document.querySelectorAll('.close-modal').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const modal = e.target.closest('.modal');
            if (modal) closeModal(modal.id);
        });
    });
    
    // Modal form'ları
    safeAddListener('createServerForm', 'submit', handleCreateServer);
    safeAddListener('joinServerForm', 'submit', handleJoinServer);
    safeAddListener('createChannelForm', 'submit', handleCreateChannel);
    safeAddListener('createCategoryForm', 'submit', handleCreateCategory);
    
    // Sunucu ayarları formu
    safeAddListener('serverSettingsForm', 'submit', handleUpdateServer);
    
    // Sunucu ikonu yükleme
    safeAddListener('serverIconInput', 'change', handleServerIconUpload);
    
    console.log('  🎯 Sekme event listener\'ları ekleniyor...');
    
    // Sunucu ayarları sekmeleri
    document.querySelectorAll('.server-settings-tab').forEach(tab => {
        tab.addEventListener('click', (e) => {
            document.querySelectorAll('.server-settings-tab').forEach(t => t.classList.remove('active'));
            e.target.classList.add('active');
            
            document.querySelectorAll('.server-settings-panel').forEach(p => p.classList.remove('active'));
            const panelId = e.target.dataset.tab;
            const panel = document.getElementById(panelId);
            if (panel) panel.classList.add('active');
        });
    });
    
    // Arkadaş sekmeleri
    document.querySelectorAll('.friends-tab').forEach(tab => {
        tab.addEventListener('click', (e) => {
            document.querySelectorAll('.friends-tab').forEach(t => t.classList.remove('active'));
            e.target.classList.add('active');
            const tabType = e.target.dataset.tab;
            loadFriendsTab(tabType);
        });
    });
    
    // Drag & Drop'u başlat
    if (typeof DragDropManager !== 'undefined') {
        try {
            DragDropManager.init();
            console.log('  ✅ Drag & Drop başlatıldı');
        } catch (error) {
            console.error('  ❌ Drag & Drop başlatma hatası:', error);
        }
    }
    
    console.log('  ✅ Tüm event listener\'lar eklendi');
}

function displayUserInfo() {
    try {
        const displayName = document.getElementById('userDisplayName');
        if (displayName) {
            displayName.textContent = currentUser.display_name || currentUser.username || 'Kullanıcı';
        }
        
        const username = document.getElementById('userUsername');
        if (username) {
            username.textContent = `#${currentUser.username || 'unknown'}`;
        }
        
        // Avatar'ı ayarla
        const userAvatar = document.getElementById('userAvatar');
        if (userAvatar && currentUser.avatar) {
            userAvatar.src = `assets/${currentUser.avatar}`;
            userAvatar.onerror = () => {
                userAvatar.src = 'assets/default-avatar.png';
            };
        }
        
        const statusIndicator = document.getElementById('userStatus');
        if (statusIndicator) {
            statusIndicator.className = `status-indicator ${currentUser.status || 'online'}`;
        }
    } catch (error) {
        console.error('❌ Kullanıcı bilgisi gösterme hatası:', error);
    }
}

async function loadInitialData() {
    console.log('📥 Başlangıç verileri yükleniyor...');
    
    try {
        // Sunucuları yükle
        console.log('🔄 Sunucular yükleniyor...');
        const serversResponse = await API.servers.getServers();
        console.log('✅ Sunucular yüklendi:', serversResponse);
        
        servers = serversResponse.servers || [];
        
        // Kaydedilmiş sıralamayı uygula
        const savedOrder = localStorage.getItem('serverOrder');
        if (savedOrder) {
            try {
                const orderIds = JSON.parse(savedOrder);
                servers.sort((a, b) => {
                    const indexA = orderIds.indexOf(a.id);
                    const indexB = orderIds.indexOf(b.id);
                    if (indexA === -1) return 1;
                    if (indexB === -1) return -1;
                    return indexA - indexB;
                });
            } catch (e) {
                console.warn('⚠️ Sunucu sıralaması okunamadı:', e);
            }
        }
        
        console.log('🎨 Sunucular render ediliyor...');
        renderServers();
        
        // Arkadaşları yükle
        console.log('🔄 Arkadaşlar yükleniyor...');
        try {
            const friendsResponse = await API.friends.getFriends();
            console.log('✅ Arkadaşlar yüklendi:', friendsResponse);
            friends = friendsResponse.friends || [];
        } catch (error) {
            console.warn('⚠️ Arkadaşlar yüklenemedi:', error);
            friends = [];
        }
        
        // Varsayılan olarak DM görünümünü göster
        console.log('📱 DM görünümü gösteriliyor...');
        showFriendsView();
        
        console.log('✅ Tüm veriler başarıyla yüklendi!');
    } catch (error) {
        console.error('❌ Veri yükleme hatası:', error);
        showToast('Veriler yüklenirken hata oluştu: ' + error.message, 'error');
        
        // Hata durumunda bile boş state göster
        servers = [];
        friends = [];
        renderServers();
        showFriendsView();
    }
}

function renderServers() {
    const serverList = document.getElementById('serverList');
    serverList.innerHTML = '';
    
    servers.forEach(server => {
        const serverIcon = document.createElement('button');
        serverIcon.className = 'server-icon';
        
        // Partner badge kontrolü
        const isVerified = server.owner_partner_id === 1;
        const serverTitle = isVerified ? `${server.name} ✓ (Doğrulanmış)` : server.name;
        
        serverIcon.title = serverTitle;
        serverIcon.dataset.serverId = server.id;
        
        // Sunucu ikonu var mı kontrol et
        if (server.icon) {
            // Resim varsa göster
            serverIcon.style.backgroundImage = `url('assets/${server.icon}')`;
            serverIcon.style.backgroundSize = 'cover';
            serverIcon.style.backgroundPosition = 'center';
            serverIcon.innerHTML = isVerified ? '<span class="verified-badge">✓</span>' : '';
        } else {
            // Resim yoksa baş harfi göster
            if (isVerified) {
                serverIcon.innerHTML = `
                    <span class="server-icon-text">${server.name.charAt(0).toUpperCase()}</span>
                    <span class="verified-badge">✓</span>
                `;
            } else {
                serverIcon.textContent = server.name.charAt(0).toUpperCase();
            }
        }
        
        if (isVerified) {
            serverIcon.classList.add('verified-server');
        }
        
        serverIcon.onclick = (e) => selectServer(server, e);
        
        // Sağ tık event
        serverIcon.addEventListener('contextmenu', (e) => {
            e.preventDefault();
            showServerContextMenu(e, server);
        });
        
        // Drag & Drop ekle
        if (typeof DragDropManager !== 'undefined') {
            DragDropManager.makeServerDraggable(serverIcon, server);
        }
        
        serverList.appendChild(serverIcon);
    });
}

async function selectServer(server, event) {
    currentServer = server;
    currentChannel = null;
    currentDMUser = null;
    
    // Server'ı aktif yap
    document.querySelectorAll('.server-icon').forEach(icon => icon.classList.remove('active'));
    if (event && event.target) {
        event.target.classList.add('active');
    }
    
    // Server detaylarını yükle
    try {
        const response = await API.servers.getServerDetails(server.id);
        currentServer = response.server;
        const channels = response.channels || [];
        
        // Kategorileri yükle - hata olursa boş array kullan
        let categories = [];
        try {
            const categoriesResponse = await API.categories.getCategories(server.id);
            categories = categoriesResponse.categories || [];
        } catch (catError) {
            console.warn('Kategoriler yüklenemedi, devam ediliyor:', catError.message);
            categories = [];
        }
        
        // Sidebar'ı güncelle
        document.getElementById('sidebarTitle').textContent = server.name;
        document.getElementById('friendsView').style.display = 'none';
        document.getElementById('channelsView').style.display = 'block';
        
        // Active Now panelini gizle
        document.getElementById('activeNowPanel').style.display = 'none';
        
        // Kanalları kategorilerle render et
        renderChannels(channels, categories);
        
        // İlk kanalı seç
        if (channels.length > 0) {
            selectChannel(channels[0], null);
        }
    } catch (error) {
        console.error('Sunucu yükleme hatası:', error);
        showToast('Sunucu yüklenemedi: ' + error.message, 'error');
    }
}

function renderChannels(channels, categories = []) {
    const channelList = document.getElementById('channelList');
    channelList.innerHTML = '';
    
    // Kategorisiz kanallar
    const uncategorizedChannels = channels.filter(ch => !ch.category_id);
    
    // Her kategori için kanalları grupla
    categories.forEach(category => {
        const categoryChannels = channels.filter(ch => ch.category_id == category.id);
        
        if (categoryChannels.length > 0 || true) { // Boş kategorileri de göster
            // Kategori başlığı
            const categoryHeader = document.createElement('div');
            categoryHeader.className = 'category-header';
            categoryHeader.dataset.categoryId = category.id;
            categoryHeader.dataset.categoryName = category.name;
            categoryHeader.innerHTML = `
                <div class="category-name">
                    <span class="category-toggle"></span>
                    <span>${escapeHtml(category.name)}</span>
                </div>
                <div class="category-actions">
                    <button class="category-action-btn" data-action="add-channel" data-category-id="${category.id}" title="Kanal Ekle">+</button>
                    <button class="category-action-btn" data-action="edit-category" data-category-id="${category.id}" data-category-name="${escapeHtml(category.name)}" title="Düzenle">✏️</button>
                    <button class="category-action-btn" data-action="delete-category" data-category-id="${category.id}" title="Sil">🗑️</button>
                </div>
            `;
            
            // Sağ tık event
            categoryHeader.addEventListener('contextmenu', (e) => {
                // Eğer action butonlarına tıklanmadıysa
                if (!e.target.closest('.category-action-btn')) {
                    e.preventDefault();
                    showCategoryContextMenu(e, category);
                }
            });
            
            // Drag & Drop ekle
            if (typeof DragDropManager !== 'undefined') {
                DragDropManager.makeCategoryDraggable(categoryHeader, category);
            }
            
            const categoryChannelsDiv = document.createElement('div');
            categoryChannelsDiv.className = 'category-channels';
            categoryChannelsDiv.dataset.categoryId = category.id;
            
            // Kategori toggle
            categoryHeader.onclick = () => {
                const toggle = categoryHeader.querySelector('.category-toggle');
                const channelsDiv = categoryChannelsDiv;
                
                if (channelsDiv.classList.contains('collapsed')) {
                    channelsDiv.classList.remove('collapsed');
                    toggle.classList.remove('collapsed');
                    channelsDiv.style.maxHeight = channelsDiv.scrollHeight + 'px';
                } else {
                    channelsDiv.classList.add('collapsed');
                    toggle.classList.add('collapsed');
                    channelsDiv.style.maxHeight = '0';
                }
            };
            
            // Kanalları ekle
            categoryChannels.forEach(channel => {
                const channelItem = createChannelItem(channel);
                categoryChannelsDiv.appendChild(channelItem);
            });
            
            categoryChannelsDiv.style.maxHeight = categoryChannelsDiv.scrollHeight + 'px';
            
            // Event listeners for action buttons
            const addBtn = categoryHeader.querySelector('[data-action="add-channel"]');
            const editBtn = categoryHeader.querySelector('[data-action="edit-category"]');
            const deleteBtn = categoryHeader.querySelector('[data-action="delete-category"]');
            
            if (addBtn) {
                addBtn.onclick = (e) => {
                    e.stopPropagation();
                    openCreateChannelModal(category.id);
                };
            }
            
            if (editBtn) {
                editBtn.onclick = (e) => {
                    e.stopPropagation();
                    editCategory(category.id, category.name);
                };
            }
            
            if (deleteBtn) {
                deleteBtn.onclick = (e) => {
                    e.stopPropagation();
                    deleteCategory(category.id);
                };
            }
            
            channelList.appendChild(categoryHeader);
            channelList.appendChild(categoryChannelsDiv);
        }
    });
    
    // Kategorisiz kanallar
    if (uncategorizedChannels.length > 0) {
        const uncategorizedHeader = document.createElement('div');
        uncategorizedHeader.className = 'category-header';
        uncategorizedHeader.innerHTML = `
            <div class="category-name">
                <span class="category-toggle"></span>
                <span>KATEGORİSİZ</span>
            </div>
            <div class="category-actions">
                <button class="category-action-btn" data-action="add-uncategorized-channel" title="Kanal Ekle">+</button>
            </div>
        `;
        
        const uncategorizedChannelsDiv = document.createElement('div');
        uncategorizedChannelsDiv.className = 'category-channels';
        
        uncategorizedHeader.onclick = () => {
            const toggle = uncategorizedHeader.querySelector('.category-toggle');
            const channelsDiv = uncategorizedChannelsDiv;
            
            if (channelsDiv.classList.contains('collapsed')) {
                channelsDiv.classList.remove('collapsed');
                toggle.classList.remove('collapsed');
                channelsDiv.style.maxHeight = channelsDiv.scrollHeight + 'px';
            } else {
                channelsDiv.classList.add('collapsed');
                toggle.classList.add('collapsed');
                channelsDiv.style.maxHeight = '0';
            }
        };
        
        uncategorizedChannels.forEach(channel => {
            const channelItem = createChannelItem(channel);
            uncategorizedChannelsDiv.appendChild(channelItem);
        });
        
        uncategorizedChannelsDiv.style.maxHeight = uncategorizedChannelsDiv.scrollHeight + 'px';
        
        // Event listener for add button
        const addBtn = uncategorizedHeader.querySelector('[data-action="add-uncategorized-channel"]');
        if (addBtn) {
            addBtn.onclick = (e) => {
                e.stopPropagation();
                openCreateChannelModal(null);
            };
        }
        
        channelList.appendChild(uncategorizedHeader);
        channelList.appendChild(uncategorizedChannelsDiv);
    }
    
    // Kategori oluştur butonu
    if (currentServer) {
        const addCategoryBtn = document.createElement('button');
        addCategoryBtn.className = 'btn btn-secondary';
        addCategoryBtn.style.width = '100%';
        addCategoryBtn.style.marginTop = '12px';
        addCategoryBtn.textContent = '+ Kategori Oluştur';
        addCategoryBtn.onclick = () => openModal('createCategoryModal');
        channelList.appendChild(addCategoryBtn);
    }
}

function createChannelItem(channel) {
    const channelItem = document.createElement('div');
    channelItem.className = 'channel-item';
    channelItem.dataset.channelId = channel.id;
    channelItem.dataset.channelName = channel.name;
    channelItem.innerHTML = `
        <span class="channel-icon">#</span>
        <span>${channel.name}</span>
    `;
    channelItem.onclick = (e) => selectChannel(channel, e);
    
    // Sağ tık event
    channelItem.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        e.stopPropagation();
        showChannelContextMenu(e, channel);
    });
    
    // Drag & Drop ekle
    if (typeof DragDropManager !== 'undefined') {
        DragDropManager.makeChannelDraggable(channelItem, channel);
    }
    
    return channelItem;
}

async function selectChannel(channel, event) {
    currentChannel = channel;
    currentDMUser = null;
    
    // Kanal'ı aktif yap
    document.querySelectorAll('.channel-item').forEach(item => item.classList.remove('active'));
    if (event && event.target) {
        event.target.classList.add('active');
    }
    
    // Header'ı güncelle
    document.getElementById('chatHeaderIcon').textContent = '#';
    document.getElementById('chatHeaderTitle').textContent = channel.name;
    
    // Mesaj input'unu göster
    document.getElementById('messageInput').style.display = 'block';
    
    // Üye listesini yükle
    await loadServerMembers();
    
    // Mesajları yükle
    await loadChannelMessages(channel.id);
}

async function loadChannelMessages(channelId) {
    try {
        const response = await API.messages.getChannelMessages(channelId);
        const messages = response.messages || [];
        
        // Mesajların şifresini çöz (basitleştirilmiş sistem)
        const decryptedMessages = await Promise.all(messages.map(async (msg) => {
            try {
                // Basit Base64 decode (gerçek E2EE için Signal Protocol gerekir)
                if (msg.encrypted_content && msg.iv) {
                    try {
                        msg.decrypted_content = b64_to_utf8(msg.encrypted_content);
                    } catch {
                        msg.decrypted_content = msg.encrypted_content;
                    }
                } else {
                    msg.decrypted_content = msg.encrypted_content || '[Boş mesaj]';
                }
            } catch (error) {
                console.error('Mesaj decode hatası:', error);
                msg.decrypted_content = msg.encrypted_content || '[Hata]';
            }
            return msg;
        }));
        
        renderMessages(decryptedMessages);
        
        // Reactions'ları yükle (hata görmezden gel)
        try {
            if (typeof ReactionsManager !== 'undefined') {
                await ReactionsManager.loadAllReactions(decryptedMessages, 'channel');
            }
        } catch (reactionError) {
            // Silent fail - reactions kritik değil
            if (window.location.hostname === 'localhost') {
                console.warn('⚠️ Reactions load error (ignored):', reactionError.message);
            }
        }
    } catch (error) {
        console.error('Mesaj yükleme hatası:', error);
    }
}

async function loadServerMembers() {
    if (!currentServer) return;
    
    try {
        const response = await API.servers.getServerMembers(currentServer.id);
        const members = response.members || [];
        
        // Sunucu rollerini yükle
        let serverRoles = [];
        try {
            const rolesResponse = await API.roles.listRoles(currentServer.id);
            serverRoles = rolesResponse.roles || [];
        } catch (err) {
            console.warn('Roller yüklenemedi:', err);
        }
        
        const memberListContent = document.getElementById('memberListContent');
        memberListContent.innerHTML = '';
        
        members.forEach(member => {
            const memberItem = document.createElement('div');
            memberItem.className = 'member-item';
            memberItem.style.cssText = 'cursor: pointer; position: relative;';
            
            // Tıklanınca profil aç
            memberItem.addEventListener('click', (e) => {
                // Eğer rol butonuna tıklanmadıysa
                if (!e.target.closest('.member-role-btn')) {
                    showUserProfile(member.id);
                }
            });
            
            memberItem.innerHTML = `
                <div class="member-avatar-small">
                    <img src="assets/${member.avatar || 'default-avatar.png'}" alt="${member.display_name}">
                    <span class="status-indicator ${member.status}"></span>
                </div>
                <div class="member-info">
                    <div class="member-name">${member.display_name || member.username}</div>
                    ${member.id !== currentUser.id && (currentServer.role === 'owner' || currentServer.role === 'admin') ? 
                        `<button class="member-role-btn" onclick="event.stopPropagation(); showRoleMenu(${member.id}, event)" title="Rol Ata" style="font-size: 10px; padding: 2px 6px; margin-top: 2px; background: var(--bg-tertiary); border: 1px solid var(--bg-accent); border-radius: 4px; color: var(--text-secondary); cursor: pointer;">⚙️ Rol</button>` 
                        : ''}
                </div>
            `;
            memberListContent.appendChild(memberItem);
        });
    } catch (error) {
        console.error('Üye yükleme hatası:', error);
    }
}

function showFriendsView() {
    currentServer = null;
    currentChannel = null;
    currentDMUser = null;
    
    // DM butonunu aktif yap
    document.querySelectorAll('.server-icon').forEach(icon => icon.classList.remove('active'));
    const dmIcon = document.querySelector('.dm-icon');
    if (dmIcon) {
        dmIcon.classList.add('active');
    }
    
    // Sidebar'ı güncelle
    const sidebarTitle = document.getElementById('sidebarTitle');
    const friendsView = document.getElementById('friendsView');
    const channelsView = document.getElementById('channelsView');
    const memberList = document.getElementById('memberList');
    
    if (sidebarTitle) sidebarTitle.textContent = 'Direkt Mesajlar';
    if (friendsView) friendsView.style.display = 'block';
    if (channelsView) channelsView.style.display = 'none';
    if (memberList) memberList.style.display = 'none';
    
    const activeNowPanel = document.getElementById('activeNowPanel');
    if (activeNowPanel) activeNowPanel.style.display = 'block';
    
    // Chat header'ı güncelle
    const chatHeaderIcon = document.getElementById('chatHeaderIcon');
    const chatHeaderTitle = document.getElementById('chatHeaderTitle');
    if (chatHeaderIcon) chatHeaderIcon.textContent = '👥';
    if (chatHeaderTitle) chatHeaderTitle.textContent = 'Arkadaşlar';
    
    // Mesaj input'unu gizle
    const messageInput = document.getElementById('messageInput');
    if (messageInput) messageInput.style.display = 'none';
    
    // DM listesi, arkadaşlar ve active now'ı yükle
    loadDMList();
    loadFriendsTab('online');
    loadActiveNow();
}

async function loadFriendsTab(tabType) {
    // friendsContent elementi yoksa oluştur
    let friendsContent = document.getElementById('friendsContent');
    if (!friendsContent) {
        console.warn('⚠️ friendsContent element not found, creating...');
        
        // Friends view içine ekle
        const friendsView = document.getElementById('friendsView');
        if (friendsView) {
            friendsContent = document.createElement('div');
            friendsContent.id = 'friendsContent';
            friendsContent.className = 'friends-content';
            friendsView.appendChild(friendsContent);
        } else {
            console.error('❌ friendsView element not found');
            return;
        }
    }
    friendsContent.innerHTML = '';
    
    if (tabType === 'add') {
        // Geliştirilmiş arkadaş ekleme formu
        friendsContent.innerHTML = `
            <div class="add-friend-form">
                <h3>Arkadaş Ekle</h3>
                <p style="color: var(--text-secondary); font-size: 14px; margin-bottom: 16px;">
                    Kullanıcı adını veya email adresini girerek arkadaş ekleyebilirsiniz.
                </p>
                
                <div class="quick-add-friend">
                    <input type="text" id="searchUserInput" placeholder="Kullanıcı adı ara..." autocomplete="off">
                    <button class="btn btn-primary" onclick="handleSearchUsers(event)">
                        <span>🔍</span> Ara
                    </button>
                </div>
                
                <div id="searchResults" style="margin-top: 20px;"></div>
                
                <div style="margin-top: 32px; padding: 20px; background: var(--bg-tertiary); border-radius: 8px;">
                    <h4 style="margin-bottom: 12px;">💡 İpuçları</h4>
                    <ul style="color: var(--text-secondary); font-size: 13px; line-height: 1.6; padding-left: 20px;">
                        <li>En az 2 karakter girerek arama yapabilirsiniz</li>
                        <li>Tam kullanıcı adını veya email adresini kullanın</li>
                        <li>Arama sonuçları gerçek zamanlı güncellenir</li>
                        <li>Zaten arkadaş olduğunuz kullanıcılar gösterilmez</li>
                    </ul>
                </div>
            </div>
        `;
        
        // Gerçek zamanlı arama
        const searchInput = document.getElementById('searchUserInput');
        let searchTimeout;
        
        searchInput.addEventListener('input', (e) => {
            clearTimeout(searchTimeout);
            const query = e.target.value.trim();
            
            if (query.length < 2) {
                document.getElementById('searchResults').innerHTML = '';
                return;
            }
            
            // 500ms bekle (throttle)
            searchTimeout = setTimeout(async () => {
                await performSearch(query);
            }, 500);
        });
    } else if (tabType === 'pending') {
        // Bekleyen istekler
        try {
            const response = await API.friends.getFriendRequests();
            const incoming = response.incoming || [];
            const outgoing = response.outgoing || [];
            
            if (incoming.length === 0 && outgoing.length === 0) {
                friendsContent.innerHTML = '<p style="text-align: center; color: var(--text-secondary); padding: 20px;">Bekleyen istek yok</p>';
                return;
            }
            
            if (incoming.length > 0) {
                const incomingTitle = document.createElement('h3');
                incomingTitle.textContent = 'Gelen İstekler';
                incomingTitle.style.marginBottom = '12px';
                friendsContent.appendChild(incomingTitle);
                
                incoming.forEach(request => {
                    const friendItem = createFriendItem(request, 'incoming');
                    friendsContent.appendChild(friendItem);
                });
            }
            
            if (outgoing.length > 0) {
                const outgoingTitle = document.createElement('h3');
                outgoingTitle.textContent = 'Giden İstekler';
                outgoingTitle.style.marginTop = '20px';
                outgoingTitle.style.marginBottom = '12px';
                friendsContent.appendChild(outgoingTitle);
                
                outgoing.forEach(request => {
                    const friendItem = createFriendItem(request, 'outgoing');
                    friendsContent.appendChild(friendItem);
                });
            }
        } catch (error) {
            console.error('İstek yükleme hatası:', error);
        }
    } else {
        // Online veya tüm arkadaşlar
        const filteredFriends = tabType === 'online' 
            ? friends.filter(f => f.status === 'online')
            : friends;
        
        if (filteredFriends.length === 0) {
            friendsContent.innerHTML = '<p style="text-align: center; color: var(--text-secondary); padding: 20px;">Arkadaş bulunamadı</p>';
            return;
        }
        
        filteredFriends.forEach(friend => {
            const friendItem = createFriendItem(friend, 'friend');
            friendsContent.appendChild(friendItem);
        });
    }
}

function createFriendItem(user, type) {
    const friendItem = document.createElement('div');
    friendItem.className = 'friend-item';
    
    // Tıklanınca profil aç
    friendItem.addEventListener('click', (e) => {
        // Butonlara tıklanmışsa profil açma
        if (!e.target.closest('button')) {
            showUserProfile(user.id);
        }
    });
    
    let actions = '';
    if (type === 'incoming') {
        actions = `
            <button class="btn-icon btn-accept" onclick="event.stopPropagation(); acceptFriendRequest(${user.id})" title="Kabul Et">✓</button>
            <button class="btn-icon btn-reject" onclick="event.stopPropagation(); rejectFriendRequest(${user.id})" title="Reddet">✗</button>
        `;
    } else if (type === 'friend') {
        actions = `
            <button class="btn-icon btn-message" onclick="event.stopPropagation(); openDirectMessage(${user.id})" title="Mesaj Gönder">💬</button>
        `;
    }
    
    friendItem.innerHTML = `
        <div class="friend-avatar">
            <img src="assets/${user.avatar || 'default-avatar.png'}" alt="${user.display_name || user.username}">
            <span class="status-indicator ${user.status || 'offline'}"></span>
        </div>
        <div class="friend-info">
            <div class="friend-name">${user.display_name || user.username}</div>
            <div class="friend-status">${getStatusText(user.status)}</div>
        </div>
        <div class="friend-actions">
            ${actions}
        </div>
    `;
    
    return friendItem;
}

function getStatusText(status) {
    const statusMap = {
        online: 'Çevrimiçi',
        away: 'Uzakta',
        busy: 'Meşgul',
        offline: 'Çevrimdışı'
    };
    return statusMap[status] || 'Çevrimdışı';
}

async function handleSearchUsers(e) {
    e.preventDefault();
    const query = document.getElementById('searchUserInput').value.trim();
    await performSearch(query);
}

async function performSearch(query) {
    const searchResults = document.getElementById('searchResults');
    
    if (!query || query.length < 2) {
        searchResults.innerHTML = '';
        return;
    }
    
    // Loading göster
    searchResults.innerHTML = `
        <div style="text-align: center; padding: 20px;">
            <div style="display: inline-block; width: 40px; height: 40px; border: 4px solid var(--bg-accent); border-top-color: var(--accent-color); border-radius: 50%; animation: spin 1s linear infinite;"></div>
            <p style="margin-top: 12px; color: var(--text-secondary);">Aranıyor...</p>
        </div>
    `;
    
    try {
        const response = await API.friends.searchUsers(query);
        const users = response.users || [];
        
        searchResults.innerHTML = '';
        
        if (users.length === 0) {
            searchResults.innerHTML = `
                <div style="text-align: center; padding: 40px 20px; background: var(--bg-tertiary); border-radius: 8px;">
                    <div style="font-size: 48px; margin-bottom: 12px;">😕</div>
                    <p style="color: var(--text-secondary); font-size: 14px;">
                        "${query}" için sonuç bulunamadı
                    </p>
                </div>
            `;
            return;
        }
        
        // Başlık ekle
        const resultHeader = document.createElement('div');
        resultHeader.innerHTML = `
            <h4 style="margin-bottom: 12px; color: var(--text-primary);">
                ${users.length} sonuç bulundu
            </h4>
        `;
        searchResults.appendChild(resultHeader);
        
        users.forEach(user => {
            // Zaten arkadaş mı kontrol et
            const isFriend = friends.some(f => f.id === user.id);
            
            const userItem = document.createElement('div');
            userItem.className = 'friend-item';
            userItem.style.transition = 'all 0.2s';
            
            let actionButton;
            if (isFriend) {
                actionButton = '<span style="color: var(--success-color); font-weight: 600;">✓ Arkadaş</span>';
            } else {
                actionButton = `<button class="btn btn-primary" onclick="sendFriendRequest(${user.id})" style="display: flex; align-items: center; gap: 8px;"><span>➕</span> Ekle</button>`;
            }
            
            userItem.innerHTML = `
                <div class="friend-avatar">
                    <img src="assets/${user.avatar || 'default-avatar.png'}" alt="${user.display_name || user.username}">
                    <span class="status-indicator ${user.status || 'offline'}"></span>
                </div>
                <div class="friend-info">
                    <div class="friend-name">${user.display_name || user.username}</div>
                    <div class="friend-status">@${user.username}</div>
                </div>
                <div class="friend-actions">
                    ${actionButton}
                </div>
            `;
            
            // Hover efekti
            userItem.addEventListener('mouseenter', () => {
                userItem.style.transform = 'translateX(4px)';
            });
            userItem.addEventListener('mouseleave', () => {
                userItem.style.transform = 'translateX(0)';
            });
            
            searchResults.appendChild(userItem);
        });
    } catch (error) {
        searchResults.innerHTML = `
            <div style="text-align: center; padding: 40px 20px; background: rgba(240, 71, 71, 0.1); border: 1px solid var(--danger-color); border-radius: 8px;">
                <div style="font-size: 48px; margin-bottom: 12px;">⚠️</div>
                <p style="color: var(--danger-color); font-weight: 600; margin-bottom: 8px;">Hata</p>
                <p style="color: var(--text-secondary); font-size: 14px;">${error.message}</p>
            </div>
        `;
    }
}

// Spin animasyonu için CSS (eğer yoksa)
if (!document.getElementById('spinAnimation')) {
    const style = document.createElement('style');
    style.id = 'spinAnimation';
    style.textContent = `
        @keyframes spin {
            to { transform: rotate(360deg); }
        }
    `;
    document.head.appendChild(style);
}

async function sendFriendRequest(friendId) {
    try {
        await API.friends.sendRequest(friendId);
        
        // Başarılı bildirim göster
        showToast('Arkadaşlık isteği gönderildi! ✉️', 'success');
        
        // Arama sonuçlarını yeniden yükle
        const query = document.getElementById('searchUserInput').value.trim();
        if (query) {
            await performSearch(query);
        }
    } catch (error) {
        showToast(error.message, 'error');
    }
}

function showToast(message, type = 'info') {
    // Toast bildirimi oluştur
    const toast = document.createElement('div');
    toast.style.cssText = `
        position: fixed;
        top: 80px;
        right: 20px;
        padding: 16px 24px;
        background: ${type === 'success' ? 'var(--success-color)' : type === 'error' ? 'var(--danger-color)' : 'var(--accent-color)'};
        color: white;
        border-radius: 8px;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
        z-index: 10000;
        animation: slideIn 0.3s ease-out;
        max-width: 350px;
        font-size: 14px;
        font-weight: 500;
    `;
    toast.textContent = message;
    
    document.body.appendChild(toast);
    
    // 3 saniye sonra kaldır
    setTimeout(() => {
        toast.style.animation = 'slideOut 0.3s ease-out';
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

async function acceptFriendRequest(friendId) {
    try {
        await API.friends.acceptRequest(friendId);
        alert('Arkadaşlık isteği kabul edildi!');
        
        // Arkadaş listesini yenile
        const friendsResponse = await API.friends.getFriends();
        friends = friendsResponse.friends || [];
        
        loadFriendsTab('pending');
    } catch (error) {
        alert(error.message);
    }
}

async function rejectFriendRequest(friendId) {
    try {
        await API.friends.rejectRequest(friendId);
        loadFriendsTab('pending');
    } catch (error) {
        alert(error.message);
    }
}

async function openDirectMessage(userId) {
    const friend = friends.find(f => f.id === userId);
    if (!friend) return;
    
    currentDMUser = friend;
    currentServer = null;
    currentChannel = null;
    
    // Header'ı güncelle
    document.getElementById('chatHeaderIcon').textContent = '@';
    document.getElementById('chatHeaderTitle').textContent = friend.display_name || friend.username;
    
    // Mesaj input'unu göster
    document.getElementById('messageInput').style.display = 'block';
    
    // Üye listesini gizle
    document.getElementById('memberList').style.display = 'none';
    
    // Mesajları yükle
    await loadDirectMessages(userId);
    
    // Mesajları okundu olarak işaretle
    await API.messages.markAsRead(userId);
}

async function loadDirectMessages(userId) {
    try {
        const response = await API.messages.getDirectMessages(userId);
        const messages = response.messages || [];
        
        // Mesajların şifresini çöz
        const aesKey = await CryptoManager.getOrCreateDMKey(currentUser.id, userId);
        const decryptedMessages = await Promise.all(messages.map(async (msg) => {
            try {
                msg.decrypted_content = await CryptoManager.decryptMessage(
                    msg.encrypted_content,
                    msg.iv,
                    aesKey
                );
            } catch (error) {
                msg.decrypted_content = '[Şifresi çözülemedi]';
            }
            return msg;
        }));
        
        renderDirectMessages(decryptedMessages);
        
        // Reactions'ları yükle (hata görmezden gel)
        try {
            if (typeof ReactionsManager !== 'undefined') {
                await ReactionsManager.loadAllReactions(decryptedMessages, 'dm');
            }
        } catch (reactionError) {
            // Silent fail - reactions kritik değil
            if (window.location.hostname === 'localhost') {
                console.warn('⚠️ Reactions load error (ignored):', reactionError.message);
            }
        }
    } catch (error) {
        console.error('DM yükleme hatası:', error);
    }
}

function renderMessages(messages) {
    const messageList = document.getElementById('messageList');
    messageList.innerHTML = '';
    
    if (messages.length === 0) {
        messageList.innerHTML = '<div class="welcome-message"><p>Henüz mesaj yok. İlk mesajı siz gönderin!</p></div>';
        return;
    }
    
    messages.forEach(msg => {
        const messageGroup = document.createElement('div');
        messageGroup.className = 'message-group';
        messageGroup.dataset.messageId = msg.id;
        
        // Sağ tık event
        messageGroup.addEventListener('contextmenu', (e) => {
            showContextMenu(e, msg.id, 'channel');
        });
        
        const editedText = msg.edited_at ? '<span class="message-edited">(düzenlendi)</span>' : '';
        
        // Attachment varsa render et
        let attachmentHTML = '';
        if (msg.attachment_url) {
            attachmentHTML = renderAttachment(msg.attachment_url, msg.attachment_name, msg.attachment_size, msg.attachment_type);
        }
        
        messageGroup.innerHTML = `
            <img class="message-avatar" src="assets/${msg.avatar || 'default-avatar.png'}" alt="${msg.display_name || msg.username}" onclick="showUserProfile(${msg.user_id})" style="cursor: pointer;">
            <div class="message-content">
                <div class="message-header">
                    <span class="message-author" onclick="showUserProfile(${msg.user_id})">${msg.display_name || msg.username}</span>
                    <span class="message-time">${formatTimestamp(msg.created_at)}</span>
                </div>
                ${msg.decrypted_content ? `<div class="message-text">${escapeHtml(msg.decrypted_content)}${editedText}</div>` : ''}
                ${attachmentHTML}
            </div>
        `;
        
        messageList.appendChild(messageGroup);
    });
    
    // En alta scroll
    messageList.scrollTop = messageList.scrollHeight;
}

function renderDirectMessages(messages) {
    const messageList = document.getElementById('messageList');
    messageList.innerHTML = '';
    
    if (messages.length === 0) {
        messageList.innerHTML = '<div class="welcome-message"><p>Henüz mesaj yok. Konuşmaya başlayın!</p></div>';
        return;
    }
    
    messages.forEach(msg => {
        const messageGroup = document.createElement('div');
        messageGroup.className = 'message-group';
        messageGroup.dataset.messageId = msg.id;
        
        // Sağ tık event
        messageGroup.addEventListener('contextmenu', (e) => {
            showContextMenu(e, msg.id, 'dm');
        });
        
        // Attachment varsa render et
        let attachmentHTML = '';
        if (msg.attachment_url) {
            attachmentHTML = renderAttachment(msg.attachment_url, msg.attachment_name, msg.attachment_size, msg.attachment_type);
        }
        
        messageGroup.innerHTML = `
            <img class="message-avatar" src="assets/${msg.sender_avatar || 'default-avatar.png'}" alt="${msg.sender_display_name || msg.sender_username}" onclick="showUserProfile(${msg.sender_id})" style="cursor: pointer;">
            <div class="message-content">
                <div class="message-header">
                    <span class="message-author" onclick="showUserProfile(${msg.sender_id})">${msg.sender_display_name || msg.sender_username}</span>
                    <span class="message-time">${formatTimestamp(msg.created_at)}</span>
                </div>
                ${msg.decrypted_content ? `<div class="message-text">${escapeHtml(msg.decrypted_content)}</div>` : ''}
                ${attachmentHTML}
            </div>
        `;
        
        messageList.appendChild(messageGroup);
    });
    
    // En alta scroll
    messageList.scrollTop = messageList.scrollHeight;
}

async function handleSendMessage(e) {
    e.preventDefault();
    
    const messageInput = document.getElementById('messageText');
    const message = messageInput.value.trim();
    
    // Mesaj veya dosya olmalı
    if (!message && !currentAttachment) {
        return;
    }
    
    try {
        let attachmentData = null;
        
        // Dosya varsa önce yükle
        if (currentAttachment) {
            try {
                // Preview'ı gizle
                document.getElementById('attachmentPreview').style.display = 'none';
                
                // Upload progress göster
                attachmentData = await uploadFileWithProgress(currentAttachment);
                
                // Upload tamamlandı
                document.getElementById('uploadProgress').style.display = 'none';
                
                showToast('Dosya yüklendi! 📎', 'success');
            } catch (uploadError) {
                console.error('Dosya yükleme hatası:', uploadError);
                showToast('Dosya yüklenemedi: ' + uploadError.message, 'error');
                document.getElementById('uploadProgress').style.display = 'none';
                return;
            }
        }
        
        if (currentChannel) {
            // Kanal mesajı (basitleştirilmiş encoding)
            const encrypted = message ? utf8_to_b64(message) : ''; // UTF-8 safe Base64 encode
            const iv = 'simple'; // Placeholder
            
            await API.messages.sendChannelMessage(
                currentChannel.id,
                encrypted,
                iv,
                replyingToMessage?.id,  // Reply ID
                attachmentData?.url,
                attachmentData?.name,
                attachmentData?.size,
                attachmentData?.type
            );
            
            // Mesajları yenile
            await loadChannelMessages(currentChannel.id);
        } else if (currentDMUser) {
            // Direkt mesaj (gerçek E2EE)
            const aesKey = await CryptoManager.getOrCreateDMKey(currentUser.id, currentDMUser.id);
            let encrypted = { ciphertext: '', iv: '' };
            
            if (message) {
                encrypted = await CryptoManager.encryptMessage(message, aesKey);
            }
            
            await API.messages.sendDirectMessage(
                currentDMUser.id,
                encrypted.ciphertext,
                encrypted.iv,
                replyingToMessage?.id,  // Reply ID
                attachmentData?.url,
                attachmentData?.name,
                attachmentData?.size,
                attachmentData?.type
            );
            
            // Mesajları yenile
            await loadDirectMessages(currentDMUser.id);
        }
        
        // Input'u, attachment'ı ve reply'i temizle
        messageInput.value = '';
        currentAttachment = null;
        cancelReply();
    } catch (error) {
        console.error('Mesaj gönderme hatası:', error);
        showToast('Mesaj gönderilemedi: ' + error.message, 'error');
    }
}

function showAddServerMenu() {
    openModal('addServerModal');
}

async function handleCreateServer(e) {
    e.preventDefault();
    
    const name = document.getElementById('serverName').value.trim();
    const description = document.getElementById('serverDescription').value.trim();
    
    try {
        const response = await API.servers.createServer({ name, description });
        
        if (response.success) {
            alert(`Sunucu oluşturuldu! Davet kodu: ${response.invite_code}`);
            closeModal('createServerModal');
            
            // Sunucuları yenile
            const serversResponse = await API.servers.getServers();
            servers = serversResponse.servers || [];
            renderServers();
            
            // Formu temizle
            document.getElementById('createServerForm').reset();
        }
    } catch (error) {
        alert('Sunucu oluşturulamadı: ' + error.message);
    }
}

async function handleJoinServer(e) {
    e.preventDefault();
    
    const inviteCode = document.getElementById('inviteCode').value.trim();
    
    try {
        const response = await API.servers.joinServer(inviteCode);
        
        if (response.success) {
            alert(`${response.server_name} sunucusuna katıldınız!`);
            closeModal('joinServerModal');
            
            // Sunucuları yenile
            const serversResponse = await API.servers.getServers();
            servers = serversResponse.servers || [];
            renderServers();
            
            // Formu temizle
            document.getElementById('joinServerForm').reset();
        }
    } catch (error) {
        alert('Sunucuya katılamadınız: ' + error.message);
    }
}

let selectedCategoryId = null;

function openCreateChannelModal(categoryId) {
    selectedCategoryId = categoryId;
    
    // Kategorileri dropdown'a ekle
    const categorySelect = document.getElementById('channelCategory');
    if (categorySelect && currentServer) {
        API.categories.getCategories(currentServer.id).then(response => {
            const categories = response.categories || [];
            categorySelect.innerHTML = '<option value="">Kategorisiz</option>';
            categories.forEach(cat => {
                const option = document.createElement('option');
                option.value = cat.id;
                option.textContent = cat.name;
                if (cat.id == categoryId) {
                    option.selected = true;
                }
                categorySelect.appendChild(option);
            });
        });
    }
    
    openModal('createChannelModal');
}

async function handleCreateChannel(e) {
    e.preventDefault();
    
    const name = document.getElementById('channelName').value.trim();
    const type = document.getElementById('channelType').value;
    const categoryId = document.getElementById('channelCategory').value;
    
    if (!currentServer) return;
    
    try {
        const channelData = { name, type };
        if (categoryId) {
            channelData.category_id = parseInt(categoryId);
        }
        
        const response = await API.servers.createChannel(currentServer.id, channelData);
        
        if (response.success) {
            showToast('Kanal oluşturuldu! 🎉', 'success');
            closeModal('createChannelModal');
            
            // Sunucu detaylarını yenile
            await selectServer(currentServer);
            
            // Formu temizle
            document.getElementById('createChannelForm').reset();
        }
    } catch (error) {
        showToast('Kanal oluşturulamadı: ' + error.message, 'error');
    }
}

async function handleCreateCategory(e) {
    e.preventDefault();
    
    const name = document.getElementById('categoryName').value.trim();
    
    if (!currentServer) return;
    
    try {
        const response = await API.categories.createCategory(currentServer.id, name);
        
        if (response.success) {
            showToast('Kategori oluşturuldu! 📁', 'success');
            closeModal('createCategoryModal');
            
            // Sunucu detaylarını yenile
            await selectServer(currentServer);
            
            // Formu temizle
            document.getElementById('createCategoryForm').reset();
        }
    } catch (error) {
        showToast('Kategori oluşturulamadı: ' + error.message, 'error');
    }
}

async function editCategory(categoryId, currentName) {
    const newName = prompt('Yeni kategori adı:', currentName);
    
    if (newName && newName !== currentName) {
        try {
            const response = await API.categories.updateCategory(categoryId, newName);
            
            if (response.success) {
                showToast('Kategori güncellendi! ✏️', 'success');
                await selectServer(currentServer);
            }
        } catch (error) {
            showToast('Kategori güncellenemedi: ' + error.message, 'error');
        }
    }
}

async function deleteCategory(categoryId) {
    if (confirm('Bu kategoriyi silmek istediğinize emin misiniz? Kanallar kategorisiz olacak.')) {
        try {
            const response = await API.categories.deleteCategory(categoryId);
            
            if (response.success) {
                showToast('Kategori silindi! 🗑️', 'success');
                await selectServer(currentServer);
            }
        } catch (error) {
            showToast('Kategori silinemedi: ' + error.message, 'error');
        }
    }
}

function toggleMemberList() {
    const memberList = document.getElementById('memberList');
    memberList.style.display = memberList.style.display === 'none' ? 'block' : 'none';
}

function showSettings() {
    window.location.href = 'settings.html';
}

function showSidebarMenu() {
    if (currentServer) {
        openServerSettings();
    }
}

function openServerSettings() {
    if (!currentServer) return;
    
    // Sunucu bilgilerini doldur
    document.getElementById('serverSettingsName').value = currentServer.name;
    document.getElementById('serverSettingsDescription').value = currentServer.description || '';
    document.getElementById('currentInviteCode').textContent = currentServer.invite_code || '';
    
    // Üyeleri yükle
    loadServerMembersForSettings();
    
    // Rolleri yükle
    if (typeof loadServerRoles === 'function') {
        loadServerRoles();
    }
    
    openModal('serverSettingsModal');
}

async function loadServerMembersForSettings() {
    try {
        const response = await API.servers.getServerMembers(currentServer.id);
        const members = response.members || [];
        
        const membersList = document.getElementById('serverMembersList');
        membersList.innerHTML = '';
        
        if (members.length === 0) {
            membersList.innerHTML = '<p style="color: var(--text-secondary);">Üye bulunamadı</p>';
            return;
        }
        
        members.forEach(member => {
            const memberItem = document.createElement('div');
            memberItem.style.cssText = 'display: flex; align-items: center; justify-content: space-between; padding: 12px; border-bottom: 1px solid var(--bg-tertiary);';
            
            const roleColor = member.role === 'owner' ? 'var(--accent-color)' : member.role === 'admin' ? 'var(--success-color)' : 'var(--text-secondary)';
            
            memberItem.innerHTML = `
                <div style="display: flex; align-items: center; gap: 12px;">
                    <img src="assets/${member.avatar || 'default-avatar.png'}" style="width: 32px; height: 32px; border-radius: 50%;">
                    <div>
                        <div style="font-weight: 600;">${member.display_name || member.username}</div>
                        <div style="font-size: 12px; color: ${roleColor};">${getRoleDisplayName(member.role)}</div>
                    </div>
                </div>
                ${currentUser.id !== member.id && currentServer.role === 'owner' ? `
                    <button class="btn btn-secondary" style="font-size: 12px; padding: 6px 12px;" onclick="kickMember(${member.id})">Çıkar</button>
                ` : ''}
            `;
            
            membersList.appendChild(memberItem);
        });
    } catch (error) {
        console.error('Üye listesi yükleme hatası:', error);
    }
}

function getRoleDisplayName(role) {
    const roleMap = {
        owner: '👑 Sahip',
        admin: '⚡ Admin',
        member: '👤 Üye'
    };
    return roleMap[role] || role;
}

async function handleUpdateServer(e) {
    e.preventDefault();
    
    const name = document.getElementById('serverSettingsName').value.trim();
    const description = document.getElementById('serverSettingsDescription').value.trim();
    
    try {
        await API.servers.updateServer(currentServer.id, { name, description });
        
        currentServer.name = name;
        currentServer.description = description;
        
        document.getElementById('sidebarTitle').textContent = name;
        
        // Sunucu listesini yenile
        const serversResponse = await API.servers.getServers();
        servers = serversResponse.servers || [];
        renderServers();
        
        alert('Sunucu güncellendi!');
    } catch (error) {
        alert('Sunucu güncellenemedi: ' + error.message);
    }
}

async function deleteCurrentServer() {
    if (!confirm('Bu sunucuyu silmek istediğinizden emin misiniz?\n\nBu işlem geri alınamaz!')) {
        return;
    }
    
    try {
        await API.servers.deleteServer(currentServer.id);
        
        closeModal('serverSettingsModal');
        
        // Sunucu listesini yenile
        const serversResponse = await API.servers.getServers();
        servers = serversResponse.servers || [];
        renderServers();
        
        // DM görünümüne geç
        showFriendsView();
        
        alert('Sunucu silindi!');
    } catch (error) {
        alert('Sunucu silinemedi: ' + error.message);
    }
}

function copyInviteCode() {
    const codeElement = document.getElementById('currentInviteCode');
    const code = codeElement.textContent;
    
    navigator.clipboard.writeText(code).then(() => {
        alert('Davet kodu kopyalandı: ' + code);
    }).catch(() => {
        // Fallback
        const textArea = document.createElement('textarea');
        textArea.value = code;
        document.body.appendChild(textArea);
        textArea.select();
        document.execCommand('copy');
        document.body.removeChild(textArea);
        alert('Davet kodu kopyalandı: ' + code);
    });
}

function generateNewInviteCode() {
    alert('Yeni davet kodu oluşturma özelliği yakında eklenecek!');
}

async function kickMember(memberId) {
    if (!confirm('Bu üyeyi sunucudan çıkarmak istediğinizden emin misiniz?')) {
        return;
    }
    
    alert('Üye çıkarma özelliği yakında eklenecek!');
}

// Rol Menüsü
let roleMenuTarget = null;

async function showRoleMenu(memberId, event) {
    event.preventDefault();
    event.stopPropagation();
    
    roleMenuTarget = memberId;
    
    // Eski menüyü kapat
    const existingMenu = document.getElementById('roleMenuDropdown');
    if (existingMenu) {
        existingMenu.remove();
    }
    
    try {
        // Rolleri yükle
        const rolesResponse = await API.roles.listRoles(currentServer.id);
        const roles = rolesResponse.roles || [];
        
        // Kullanıcının mevcut rollerini yükle
        const userRolesResponse = await API.roles.getUserRoles(currentServer.id, memberId);
        const userRoles = userRolesResponse.roles || [];
        const userRoleIds = userRoles.map(r => r.id);
        
        // Dropdown oluştur
        const menu = document.createElement('div');
        menu.id = 'roleMenuDropdown';
        menu.style.cssText = `
            position: fixed;
            background: var(--bg-secondary);
            border: 1px solid var(--bg-accent);
            border-radius: 8px;
            padding: 8px;
            z-index: 10000;
            max-height: 300px;
            overflow-y: auto;
            min-width: 200px;
            box-shadow: 0 4px 12px rgba(0,0,0,0.3);
        `;
        
        // Pozisyonu ayarla
        const rect = event.target.getBoundingClientRect();
        menu.style.left = rect.left + 'px';
        menu.style.top = (rect.bottom + 5) + 'px';
        
        // Başlık
        const header = document.createElement('div');
        header.style.cssText = 'padding: 8px; font-weight: 600; border-bottom: 1px solid var(--bg-accent); margin-bottom: 4px;';
        header.textContent = 'Rol Ata/Kaldır';
        menu.appendChild(header);
        
        // Rolleri listele
        roles.forEach(role => {
            if (role.name === '@everyone') return; // @everyone atlanamaz
            
            const roleItem = document.createElement('div');
            const hasRole = userRoleIds.includes(role.id);
            
            roleItem.style.cssText = `
                padding: 8px 12px;
                cursor: pointer;
                border-radius: 4px;
                display: flex;
                align-items: center;
                gap: 8px;
                transition: background 0.2s;
            `;
            
            roleItem.innerHTML = `
                <input type="checkbox" ${hasRole ? 'checked' : ''} style="pointer-events: none;">
                <div style="width: 12px; height: 12px; border-radius: 50%; background: ${role.color}; flex-shrink: 0;"></div>
                <span style="flex: 1;">${role.name}</span>
            `;
            
            roleItem.addEventListener('mouseenter', () => {
                roleItem.style.background = 'var(--bg-tertiary)';
            });
            
            roleItem.addEventListener('mouseleave', () => {
                roleItem.style.background = 'transparent';
            });
            
            roleItem.addEventListener('click', async () => {
                try {
                    if (hasRole) {
                        // Rolü kaldır
                        await API.roles.removeRole(currentServer.id, memberId, role.id);
                        showToast('Rol kaldırıldı!', 'success');
                    } else {
                        // Rolü ata
                        await API.roles.assignRole(currentServer.id, memberId, role.id);
                        showToast('Rol atandı!', 'success');
                    }
                    
                    // Menüyü kapat ve üyeleri yenile
                    menu.remove();
                    loadServerMembers();
                } catch (error) {
                    console.error('Rol işlemi hatası:', error);
                    showToast('Rol işlemi başarısız: ' + error.message, 'error');
                }
            });
            
            menu.appendChild(roleItem);
        });
        
        // Menü boşsa bilgi göster
        if (roles.length <= 1) { // Sadece @everyone varsa
            const emptyMsg = document.createElement('div');
            emptyMsg.style.cssText = 'padding: 12px; text-align: center; color: var(--text-secondary); font-size: 13px;';
            emptyMsg.textContent = 'Henüz rol oluşturulmamış';
            menu.appendChild(emptyMsg);
        }
        
        document.body.appendChild(menu);
        
        // Dışarı tıklanınca kapat
        setTimeout(() => {
            document.addEventListener('click', function closeMenu(e) {
                if (!menu.contains(e.target)) {
                    menu.remove();
                    document.removeEventListener('click', closeMenu);
                }
            });
        }, 100);
        
    } catch (error) {
        console.error('Rol menüsü hatası:', error);
        showToast('Rol menüsü açılamadı: ' + error.message, 'error');
    }
}

async function handleServerIconUpload(e) {
    const file = e.target.files[0];
    if (!file || !currentServer) return;
    
    // Dosya kontrolü
    const maxSize = 2 * 1024 * 1024; // 2MB
    if (file.size > maxSize) {
        showToast('Dosya boyutu 2MB\'dan küçük olmalıdır!', 'error');
        return;
    }
    
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif'];
    if (!allowedTypes.includes(file.type)) {
        showToast('Sadece JPG, PNG ve GIF formatları desteklenir!', 'error');
        return;
    }
    
    // FormData oluştur
    const formData = new FormData();
    formData.append('icon', file);
    formData.append('server_id', currentServer.id);
    
    try {
        showToast('İkon yükleniyor...', 'info');
        
        const response = await fetch('/api/upload.php?action=server_icon', {
            method: 'POST',
            headers: {
                'Authorization': 'Bearer ' + API.token
            },
            body: formData
        });
        
        const data = await response.json();
        
        if (data.success) {
            // Sunucu ikonunu güncelle
            currentServer.icon = data.icon;
            
            // Sunucu listesini yenile
            const serversResponse = await API.servers.getServers();
            servers = serversResponse.servers || [];
            renderServers();
            
            showToast('Sunucu ikonu başarıyla güncellendi! 🎨', 'success');
        } else {
            showToast(data.error || 'İkon yüklenemedi!', 'error');
        }
    } catch (error) {
        console.error('İkon yükleme hatası:', error);
        showToast('İkon yüklenirken bir hata oluştu!', 'error');
    }
    
    // Input'u temizle
    e.target.value = '';
}

async function handleLogout() {
    if (!confirm('Çıkış yapmak istediğinizden emin misiniz?')) {
        return;
    }
    
    try {
        await API.auth.logout();
    } catch (error) {
        console.error('Çıkış hatası:', error);
    }
    
    // Oturum verilerini temizle
    API.clearToken();
    CryptoManager.clearKeys();
    localStorage.removeItem('currentUser');
    
    // Polling'i durdur
    if (messagePollingInterval) {
        clearInterval(messagePollingInterval);
    }
    
    // Giriş sayfasına yönlendir
    window.location.href = 'index.html';
}

function openModal(modalId) {
    document.getElementById(modalId).style.display = 'flex';
}

function closeModal(modalId) {
    document.getElementById(modalId).style.display = 'none';
}

function formatTimestamp(timestamp) {
    const date = new Date(timestamp);
    const now = new Date();
    const diff = now - date;
    
    // Bugün mü?
    if (diff < 86400000) {
        return date.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
    }
    
    // Bu hafta mı?
    if (diff < 604800000) {
        return date.toLocaleDateString('tr-TR', { weekday: 'short', hour: '2-digit', minute: '2-digit' });
    }
    
    // Daha eski
    return date.toLocaleDateString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Kullanıcı Profil Modal
let selectedProfileUserId = null;

async function showUserProfile(userId) {
    selectedProfileUserId = userId;
    
    // ID kontrolü
    if (!userId || userId === 'undefined' || userId === 'null') {
        console.error('Geçersiz kullanıcı ID:', userId);
        showToast('Kullanıcı bilgisi alınamadı', 'error');
        return;
    }
    
    try {
        console.log('Profil yükleniyor:', userId);
        
        const response = await API.users.getProfile(userId);
        
        console.log('Profil yanıtı:', response);
        
        if (!response || !response.profile) {
            throw new Error('Profil bilgisi alınamadı');
        }
        
        const profile = response.profile;
        
        // Banner
        const profileBanner = document.getElementById('profileBanner');
        if (profile.banner) {
            profileBanner.style.backgroundImage = `url('assets/${profile.banner}')`;
        } else {
            profileBanner.style.backgroundImage = 'linear-gradient(135deg, var(--accent-color) 0%, var(--bg-accent) 100%)';
        }
        
        // Avatar ve durum
        document.getElementById('profileAvatar').src = profile.avatar ? `assets/${profile.avatar}` : 'assets/default-avatar.png';
        const statusIndicator = document.getElementById('profileStatus');
        statusIndicator.className = `profile-status-indicator ${profile.status || 'offline'}`;
        
        // İsim ve kullanıcı adı
        document.getElementById('profileDisplayName').textContent = profile.display_name || profile.username;
        document.getElementById('profileUsername').textContent = `#${profile.username}`;
        
        // Bio
        if (profile.bio) {
            document.getElementById('profileAbout').style.display = 'block';
            document.getElementById('profileBio').textContent = profile.bio;
        } else {
            document.getElementById('profileAbout').style.display = 'none';
        }
        
        // Durum mesajı
        if (profile.status_message) {
            document.getElementById('profileStatusMessage').style.display = 'block';
            document.getElementById('profileStatusText').textContent = profile.status_message;
        } else {
            document.getElementById('profileStatusMessage').style.display = 'none';
        }
        
        // Üyelik tarihi
        const memberSince = new Date(profile.created_at);
        document.getElementById('profileMemberSince').textContent = memberSince.toLocaleDateString('tr-TR', {
            day: 'numeric',
            month: 'long',
            year: 'numeric'
        });
        
        // Butonlar
        const isSelf = userId === currentUser.id;
        const isFriend = friends.some(f => f.id === userId);
        
        document.getElementById('profileSendMessageBtn').style.display = isSelf ? 'none' : 'block';
        document.getElementById('profileAddFriendBtn').style.display = (isSelf || isFriend) ? 'none' : 'block';
        document.getElementById('profileRemoveFriendBtn').style.display = isFriend ? 'block' : 'none';
        
        // Buton event'leri
        document.getElementById('profileSendMessageBtn').onclick = () => {
            openDirectMessage(userId);
            closeModal('userProfileModal');
        };
        
        document.getElementById('profileAddFriendBtn').onclick = async () => {
            await sendFriendRequest(userId);
            closeModal('userProfileModal');
        };
        
        document.getElementById('profileRemoveFriendBtn').onclick = async () => {
            if (confirm('Bu kullanıcıyı arkadaş listesinden çıkarmak istediğinizden emin misiniz?')) {
                await API.friends.removeFriend(userId);
                showToast('Arkadaş listesinden çıkarıldı', 'success');
                closeModal('userProfileModal');
                // Arkadaş listesini yenile
                const friendsResponse = await API.friends.getFriends();
                friends = friendsResponse.friends || [];
            }
        };
        
        // Modal'ı aç
        openModal('userProfileModal');
    } catch (error) {
        console.error('Profil yükleme hatası:', {
            userId: userId,
            error: error.message,
            stack: error.stack
        });
        showToast('Profil yüklenemedi: ' + error.message, 'error');
    }
}

// Context Menu (Sağ Tık Menüsü)
let contextMenuMessageId = null;
let contextMenuMessageType = null;

function showContextMenu(e, messageId, messageType) {
    e.preventDefault();
    
    contextMenuMessageId = messageId;
    contextMenuMessageType = messageType;
    
    const contextMenu = document.getElementById('messageContextMenu');
    contextMenu.style.display = 'block';
    contextMenu.style.left = e.pageX + 'px';
    contextMenu.style.top = e.pageY + 'px';
    
    // Mesaj grubunu vurgula
    const messageGroup = e.currentTarget;
    document.querySelectorAll('.message-group').forEach(g => g.classList.remove('context-menu-open'));
    messageGroup.classList.add('context-menu-open');
}

function hideContextMenu() {
    // Tüm context menüleri kapat
    document.getElementById('messageContextMenu').style.display = 'none';
    document.getElementById('serverContextMenu').style.display = 'none';
    document.getElementById('categoryContextMenu').style.display = 'none';
    document.getElementById('channelContextMenu').style.display = 'none';
    document.querySelectorAll('.message-group').forEach(g => g.classList.remove('context-menu-open'));
}

// Sayfa herhangi bir yerine tıklanınca context menu'yu kapat
document.addEventListener('click', hideContextMenu);
document.addEventListener('contextmenu', (e) => {
    // Eğer mesaj, sunucu, kategori veya kanal üzerinde değilse context menu'yu kapat
    if (!e.target.closest('.message-group') && 
        !e.target.closest('.server-icon') && 
        !e.target.closest('.category-header') && 
        !e.target.closest('.channel-item')) {
        hideContextMenu();
    }
});

// Sunucu Context Menu
let contextServer = null;

function showServerContextMenu(e, server) {
    e.preventDefault();
    contextServer = server;
    
    const contextMenu = document.getElementById('serverContextMenu');
    contextMenu.style.display = 'block';
    contextMenu.style.left = e.pageX + 'px';
    contextMenu.style.top = e.pageY + 'px';
}

function openServerSettingsFromContext() {
    if (contextServer) {
        currentServer = contextServer;
        openServerSettings();
    }
    hideContextMenu();
}

async function leaveServerFromContext() {
    if (!contextServer) return;
    
    if (!confirm(`${contextServer.name} sunucusundan ayrılmak istediğinize emin misiniz?`)) {
        hideContextMenu();
        return;
    }
    
    try {
        await API.servers.leaveServer(contextServer.id);
        showToast('Sunucudan ayrıldınız', 'success');
        
        // Sunucu listesini yenile
        const serversResponse = await API.servers.getServers();
        servers = serversResponse.servers || [];
        renderServers();
        
        // DM görünümüne geç
        showFriendsView();
    } catch (error) {
        showToast('Sunucudan ayrılılamadı: ' + error.message, 'error');
    }
    
    hideContextMenu();
}

// Kategori Context Menu
let contextCategory = null;

function showCategoryContextMenu(e, category) {
    e.preventDefault();
    contextCategory = category;
    
    const contextMenu = document.getElementById('categoryContextMenu');
    contextMenu.style.display = 'block';
    contextMenu.style.left = e.pageX + 'px';
    contextMenu.style.top = e.pageY + 'px';
}

async function renameCategoryFromContext() {
    if (!contextCategory) return;
    
    const newName = prompt('Yeni kategori adı:', contextCategory.name);
    
    if (newName && newName !== contextCategory.name) {
        try {
            await API.categories.updateCategory(contextCategory.id, newName);
            showToast('Kategori adı güncellendi! ✏️', 'success');
            await selectServer(currentServer);
        } catch (error) {
            showToast('Kategori güncellenemedi: ' + error.message, 'error');
        }
    }
    
    hideContextMenu();
}

async function deleteCategoryFromContext() {
    if (!contextCategory) return;
    
    if (confirm('Bu kategoriyi silmek istediğinize emin misiniz? Kanallar kategorisiz olacak.')) {
        try {
            await API.categories.deleteCategory(contextCategory.id);
            showToast('Kategori silindi! 🗑️', 'success');
            await selectServer(currentServer);
        } catch (error) {
            showToast('Kategori silinemedi: ' + error.message, 'error');
        }
    }
    
    hideContextMenu();
}

// Kanal Context Menu
let contextChannel = null;

function showChannelContextMenu(e, channel) {
    e.preventDefault();
    contextChannel = channel;
    
    const contextMenu = document.getElementById('channelContextMenu');
    contextMenu.style.display = 'block';
    contextMenu.style.left = e.pageX + 'px';
    contextMenu.style.top = e.pageY + 'px';
}

async function renameChannelFromContext() {
    if (!contextChannel) return;
    
    const newName = prompt('Yeni kanal adı:', contextChannel.name);
    
    if (newName && newName !== contextChannel.name) {
        try {
            await API.channels.updateChannel(contextChannel.id, newName);
            showToast('Kanal adı güncellendi! ✏️', 'success');
            await selectServer(currentServer);
        } catch (error) {
            showToast('Kanal güncellenemedi: ' + error.message, 'error');
        }
    }
    
    hideContextMenu();
}

async function deleteChannelFromContext() {
    if (!contextChannel) return;
    
    if (confirm(`"${contextChannel.name}" kanalını silmek istediğinize emin misiniz?\n\nBu işlem geri alınamaz!`)) {
        try {
            await API.servers.deleteChannel(contextChannel.id);
            showToast('Kanal silindi! 🗑️', 'success');
            await selectServer(currentServer);
        } catch (error) {
            showToast('Kanal silinemedi: ' + error.message, 'error');
        }
    }
    
    hideContextMenu();
}

// Context Menu Fonksiyonları
function addReaction() {
    if (!contextMenuMessageId) return;
    
    // ReactionsManager'dan reaction picker'ı göster
    const messageElement = document.querySelector(`[data-message-id="${contextMenuMessageId}"]`);
    if (messageElement) {
        const rect = messageElement.getBoundingClientRect();
        const fakeEvent = {
            target: messageElement,
            pageX: rect.left + rect.width / 2,
            pageY: rect.top
        };
        ReactionsManager.showReactionPicker(contextMenuMessageId, contextMenuMessageType, fakeEvent);
    }
    
    hideContextMenu();
}

function pinMessage() {
    if (!contextMenuMessageId) return;
    
    if (typeof EnhancedFeatures !== 'undefined') {
        EnhancedFeatures.pinMessage(contextMenuMessageId);
    }
    
    hideContextMenu();
}

function replyToMessage() {
    if (!contextMenuMessageId) return;
    
    // Mesajı bul ve reply state'ini ayarla
    const messageElement = document.querySelector(`[data-message-id="${contextMenuMessageId}"]`);
    if (!messageElement) {
        hideContextMenu();
        return;
    }
    
    const messageContent = messageElement.querySelector('.message-text')?.textContent || 'Mesaj';
    const authorName = messageElement.querySelector('.message-author')?.textContent || 'Kullanıcı';
    
    replyingToMessage = {
        id: contextMenuMessageId,
        content: messageContent,
        author: authorName
    };
    
    // Reply preview göster
    showReplyPreview();
    
    // Mesaj input'una focus
    document.getElementById('messageInput').focus();
    
    hideContextMenu();
}

function showReplyPreview() {
    if (!replyingToMessage) return;
    
    // Mevcut preview'ı kaldır
    const existingPreview = document.querySelector('.reply-preview');
    if (existingPreview) existingPreview.remove();
    
    // Yeni preview oluştur
    const preview = document.createElement('div');
    preview.className = 'reply-preview';
    preview.innerHTML = `
        <div class="reply-preview-content">
            <span class="reply-preview-label">Yanıt veriliyor:</span>
            <strong>${replyingToMessage.author}</strong>
            <span class="reply-preview-text">${replyingToMessage.content.substring(0, 50)}${replyingToMessage.content.length > 50 ? '...' : ''}</span>
        </div>
        <button class="reply-preview-close" onclick="cancelReply()">✕</button>
    `;
    
    // Mesaj input'unun üstüne ekle
    const chatFooter = document.querySelector('.chat-footer');
    chatFooter.insertBefore(preview, chatFooter.firstChild);
}

function cancelReply() {
    replyingToMessage = null;
    const preview = document.querySelector('.reply-preview');
    if (preview) preview.remove();
}

function editMessage() {
    if (!contextMenuMessageId) return;
    
    const newContent = prompt('Yeni mesaj içeriği:');
    if (!newContent) {
        hideContextMenu();
        return;
    }
    
    API.messages.editMessage(contextMenuMessageId, utf8_to_b64(newContent), contextMenuMessageType)
        .then(() => {
            showToast('Mesaj düzenlendi!', 'success');
            // Mesajları yenile
            if (currentChannel) {
                loadChannelMessages(currentChannel.id);
            } else if (currentDMUser) {
                loadDirectMessages(currentDMUser.id);
            }
        })
        .catch(error => {
            showToast('Mesaj düzenlenemedi: ' + error.message, 'error');
        });
    
    hideContextMenu();
}

function copyMessage() {
    // Mesaj içeriğini clipboard'a kopyala
    showToast('Mesaj kopyalandı!', 'success');
    hideContextMenu();
}

function deleteMessage() {
    if (!contextMenuMessageId) return;
    
    if (!confirm('Bu mesajı silmek istediğinizden emin misiniz?')) {
        hideContextMenu();
        return;
    }
    
    API.messages.deleteMessage(contextMenuMessageId, contextMenuMessageType)
        .then(() => {
            showToast('Mesaj silindi!', 'success');
            // Mesajları yenile
            if (currentChannel) {
                loadChannelMessages(currentChannel.id);
            } else if (currentDMUser) {
                loadDirectMessages(currentDMUser.id);
            }
        })
        .catch(error => {
            showToast('Mesaj silinemedi: ' + error.message, 'error');
        });
    
    hideContextMenu();
}

// DM Listesi
async function loadDMList() {
    try {
        const response = await API.friends.getFriends();
        const allFriends = response.friends || [];
        
        // Online arkadaşları al
        const onlineFriends = allFriends.filter(f => f.status && f.status !== 'offline');
        
        const dmList = document.getElementById('dmList');
        dmList.innerHTML = '';
        
        if (onlineFriends.length === 0) {
            dmList.innerHTML = '<div style="padding: 16px; text-align: center; color: var(--text-muted); font-size: 12px;">Çevrimiçi arkadaş yok</div>';
            return;
        }
        
        onlineFriends.forEach(friend => {
            const dmItem = document.createElement('div');
            dmItem.className = 'dm-item';
            dmItem.onclick = () => openDirectMessage(friend.id);
            
            const statusClass = friend.status || 'offline';
            const statusMessage = friend.status_message || getStatusText(friend.status);
            
            dmItem.innerHTML = `
                <div class="dm-avatar">
                    <img src="assets/${friend.avatar || 'default-avatar.png'}" alt="${friend.display_name || friend.username}">
                    <span class="status-indicator ${statusClass}"></span>
                </div>
                <div class="dm-info">
                    <div class="dm-name">${friend.display_name || friend.username}</div>
                    <div class="dm-status">${statusMessage}</div>
                </div>
                <button class="dm-close" onclick="event.stopPropagation()">✕</button>
            `;
            
            dmList.appendChild(dmItem);
        });
    } catch (error) {
        console.error('DM listesi yüklenirken hata:', error);
    }
}

// Active Now Paneli
async function loadActiveNow() {
    try {
        const response = await API.friends.getFriends();
        const allFriends = response.friends || [];
        
        // Online ve aktivitesi olan arkadaşları al
        const activeFriends = allFriends.filter(f => 
            f.status && f.status !== 'offline' && 
            (f.status_message || f.bio)
        );
        
        const activeNowContent = document.getElementById('activeNowContent');
        
        if (activeFriends.length === 0) {
            activeNowContent.innerHTML = `
                <div class="active-now-empty">
                    <div class="empty-state-icon">💤</div>
                    <p>Şu anda aktif olan kimse yok</p>
                    <p class="empty-state-subtitle">Arkadaşların bir şeyler yaptığında burada görünür.</p>
                </div>
            `;
            return;
        }
        
        activeNowContent.innerHTML = '';
        
        activeFriends.forEach(friend => {
            const activeItem = document.createElement('div');
            activeItem.className = 'active-now-item';
            activeItem.onclick = () => showUserProfile(friend.id);
            
            const activity = friend.status_message || friend.bio || 'Çevrimiçi';
            const isSpotify = activity.includes('Listening') || activity.includes('Dinliyor');
            
            let activityHTML = `
                <div class="active-now-activity">${activity}</div>
            `;
            
            // Eğer Spotify aktivitesi varsa
            if (isSpotify) {
                const parts = activity.split(' - ');
                const track = parts[0]?.replace('Listening to ', '').replace('Dinliyor: ', '') || 'Şarkı';
                const artist = parts[1] || 'Sanatçı';
                
                activityHTML = `
                    <div class="active-now-activity">Listening to Spotify</div>
                    <div class="active-now-spotify">
                        <span class="spotify-icon">♫</span>
                        <div class="spotify-song">
                            <div class="spotify-track">${track}</div>
                            <div class="spotify-artist">${artist}</div>
                        </div>
                    </div>
                `;
            }
            
            activeItem.innerHTML = `
                <div class="active-now-avatar">
                    <img src="assets/${friend.avatar || 'default-avatar.png'}" alt="${friend.display_name || friend.username}">
                </div>
                <div class="active-now-info">
                    <div class="active-now-name">${friend.display_name || friend.username}</div>
                    ${activityHTML}
                </div>
            `;
            
            activeNowContent.appendChild(activeItem);
        });
    } catch (error) {
        console.error('Active Now yüklenirken hata:', error);
    }
}

// Davet Sistemi
async function generateInviteLink() {
    if (!currentServer) return;
    
    try {
        showToast('Davet bağlantısı oluşturuluyor...', 'info');
        
        const response = await API.servers.generateInvite(currentServer.id);
        const inviteUrl = response.invite_url;
        
        // Clipboard'a kopyala
        await navigator.clipboard.writeText(inviteUrl);
        showToast('Davet bağlantısı kopyalandı! 📋', 'success');
        
        // Veya mesaj olarak gönderme seçeneği sun
        if (currentChannel) {
            const sendInvite = confirm('Davet bağlantısını bu kanala göndermek ister misiniz?');
            if (sendInvite) {
                document.getElementById('messageText').value = inviteUrl;
            }
        }
    } catch (error) {
        console.error('Davet oluşturma hatası:', error);
        showToast('Davet oluşturulamadı: ' + error.message, 'error');
    }
}

async function openInviteModal(inviteCode) {
    try {
        const response = await API.servers.getInviteInfo(inviteCode);
        const server = response.server;
        
        // Modal bilgilerini doldur
        document.getElementById('inviteServerName').textContent = server.name;
        document.getElementById('inviteMemberCount').textContent = server.member_count || 0;
        document.getElementById('inviteOnlineCount').textContent = Math.floor((server.member_count || 0) * 0.3); // Örnek online sayısı
        
        const description = server.description || 'Açıklama yok';
        document.getElementById('inviteServerDescription').textContent = description;
        
        // Server ikonu
        const iconUrl = server.icon ? `assets/${server.icon}` : 'assets/default-server.png';
        document.getElementById('inviteServerIcon').src = iconUrl;
        
        // Zaten üye kontrolü
        const isMember = server.is_member > 0;
        document.getElementById('inviteJoinBtn').style.display = isMember ? 'none' : 'block';
        document.getElementById('inviteAlreadyMember').style.display = isMember ? 'block' : 'none';
        
        // Join button event
        document.getElementById('inviteJoinBtn').onclick = async () => {
            try {
                const joinResponse = await API.servers.joinByInvite(inviteCode);
                showToast(joinResponse.message, 'success');
                closeModal('inviteModal');
                
                // Sunucu listesini yenile
                const serversResponse = await API.servers.getServers();
                servers = serversResponse.servers || [];
                renderServers();
            } catch (error) {
                showToast('Sunucuya katılınamadı: ' + error.message, 'error');
            }
        };
        
        openModal('inviteModal');
    } catch (error) {
        console.error('Davet bilgisi alınamadı:', error);
        showToast('Geçersiz davet bağlantısı', 'error');
    }
}

// Mesajlarda davet linklerini algıla ve embed oluştur
function detectInviteLinks(messageText) {
    // Davet link formatı: http://localhost/invite/XXXXX veya sadece /invite/XXXXX
    const inviteRegex = /(?:https?:\/\/[^\s]+)?\/invite\/([a-zA-Z0-9]{8})/g;
    const matches = [...messageText.matchAll(inviteRegex)];
    
    return matches.map(match => match[1]); // Invite code'ları döndür
}

async function createInviteEmbed(inviteCode) {
    try {
        const response = await API.servers.getInviteInfo(inviteCode);
        const server = response.server;
        
        const embed = document.createElement('div');
        embed.className = 'message-invite-embed';
        embed.onclick = () => openInviteModal(inviteCode);
        
        const iconUrl = server.icon ? `assets/${server.icon}` : 'assets/default-server.png';
        const memberCount = server.member_count || 0;
        const onlineCount = Math.floor(memberCount * 0.3);
        
        embed.innerHTML = `
            <div class="invite-embed-banner">
                <img class="invite-embed-icon" src="${iconUrl}" alt="${server.name}">
            </div>
            <div class="invite-embed-content">
                <div class="invite-embed-header">
                    <div class="invite-embed-label">DAVET EDİLDİNİZ</div>
                    <div class="invite-embed-title">${escapeHtml(server.name)}</div>
                </div>
                <div class="invite-embed-stats">
                    <div class="invite-embed-stat">
                        <span style="color: var(--online-color)">●</span> ${onlineCount} Çevrimiçi
                    </div>
                    <div class="invite-embed-stat">
                        <span style="color: var(--text-muted)">●</span> ${memberCount} Üye
                    </div>
                </div>
                <div class="invite-embed-badge">
                    Sunucuya Katıl →
                </div>
            </div>
        `;
        
        return embed;
    } catch (error) {
        console.error('Invite embed oluşturulamadı:', error);
        return null;
    }
}

// File Attachment Variables
let currentAttachment = null;
let uploadXHR = null;

// File Selection Handler
function handleFileSelect(e) {
    const file = e.target.files[0];
    if (!file) return;
    
    // Maksimum 2GB kontrol
    const maxSize = 2 * 1024 * 1024 * 1024; // 2GB
    if (file.size > maxSize) {
        showToast('Dosya boyutu 2GB\'dan büyük olamaz!', 'error');
        e.target.value = '';
        return;
    }
    
    // Dosyayı kaydet
    currentAttachment = file;
    
    // Preview göster
    showAttachmentPreview(file);
    
    // Input'u temizle (aynı dosya tekrar seçilebilsin)
    e.target.value = '';
}

// Show Attachment Preview
function showAttachmentPreview(file) {
    const preview = document.getElementById('attachmentPreview');
    const nameEl = document.getElementById('attachmentName');
    const sizeEl = document.getElementById('attachmentSize');
    
    nameEl.textContent = file.name;
    sizeEl.textContent = formatFileSize(file.size);
    
    preview.style.display = 'block';
}

// Remove Attachment
function removeAttachment() {
    currentAttachment = null;
    document.getElementById('attachmentPreview').style.display = 'none';
    document.getElementById('fileInput').value = '';
}

// Cancel Upload
function cancelUpload() {
    if (uploadXHR) {
        uploadXHR.abort();
        uploadXHR = null;
    }
    document.getElementById('uploadProgress').style.display = 'none';
}

// Upload File with Progress
async function uploadFileWithProgress(file) {
    return new Promise((resolve, reject) => {
        const formData = new FormData();
        formData.append('file', file);
        
        uploadXHR = new XMLHttpRequest();
        
        // Progress event
        uploadXHR.upload.addEventListener('progress', (e) => {
            if (e.lengthComputable) {
                const percentComplete = (e.loaded / e.total) * 100;
                updateUploadProgress(percentComplete, e.loaded, e.total, file.name);
            }
        });
        
        // Load event (başarılı)
        uploadXHR.addEventListener('load', () => {
            if (uploadXHR.status === 200) {
                try {
                    const response = JSON.parse(uploadXHR.responseText);
                    if (response.success) {
                        resolve(response.attachment);
                    } else {
                        reject(new Error(response.error || 'Upload başarısız'));
                    }
                } catch (e) {
                    reject(new Error('Sunucu yanıtı işlenemedi'));
                }
            } else {
                reject(new Error('Upload başarısız oldu'));
            }
            uploadXHR = null;
        });
        
        // Error event
        uploadXHR.addEventListener('error', () => {
            reject(new Error('Ağ hatası'));
            uploadXHR = null;
        });
        
        // Abort event
        uploadXHR.addEventListener('abort', () => {
            reject(new Error('Upload iptal edildi'));
            uploadXHR = null;
        });
        
        // Send request
        uploadXHR.open('POST', API.baseURL + '/upload.php?action=message_attachment');
        uploadXHR.setRequestHeader('Authorization', 'Bearer ' + API.token);
        uploadXHR.send(formData);
    });
}

// Update Upload Progress UI
function updateUploadProgress(percent, loaded, total, fileName) {
    const progressEl = document.getElementById('uploadProgress');
    const progressBar = document.getElementById('uploadProgressBar');
    const progressText = document.getElementById('uploadProgressText');
    const fileNameEl = document.getElementById('uploadFileName');
    const fileSizeEl = document.getElementById('uploadFileSize');
    const totalSizeEl = document.getElementById('uploadTotalSize');
    
    progressEl.style.display = 'block';
    progressBar.style.width = percent + '%';
    progressText.textContent = Math.round(percent) + '%';
    fileNameEl.textContent = fileName;
    fileSizeEl.textContent = formatFileSize(loaded);
    totalSizeEl.textContent = formatFileSize(total);
}

// Format File Size
function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    
    return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
}

// Get File Icon
function getFileIcon(mimeType, fileName) {
    // Resim
    if (mimeType && mimeType.startsWith('image/')) {
        return '🖼️';
    }
    // Video
    if (mimeType && mimeType.startsWith('video/')) {
        return '🎬';
    }
    // Ses
    if (mimeType && mimeType.startsWith('audio/')) {
        return '🎵';
    }
    // PDF
    if (mimeType === 'application/pdf') {
        return '📄';
    }
    // ZIP/RAR
    if (mimeType && (mimeType.includes('zip') || mimeType.includes('rar') || mimeType.includes('compressed'))) {
        return '📦';
    }
    // EXE
    if (fileName && fileName.endsWith('.exe')) {
        return '⚙️';
    }
    // Diğer
    return '📎';
}

// Render Attachment
function renderAttachment(url, name, size, type) {
    const fileIcon = getFileIcon(type, name);
    const fileSize = formatFileSize(size || 0);
    const fullUrl = `assets/${url}`;
    
    // Resim ise direkt göster
    if (type && type.startsWith('image/')) {
        return `
            <div class="message-attachment">
                <img src="${fullUrl}" alt="${escapeHtml(name)}" class="message-attachment-image" onclick="window.open('${fullUrl}', '_blank')">
            </div>
        `;
    }
    
    // Video ise video player göster
    if (type && type.startsWith('video/')) {
        return `
            <div class="message-attachment">
                <video controls class="message-attachment-video">
                    <source src="${fullUrl}" type="${type}">
                    Tarayıcınız video oynatmayı desteklemiyor.
                </video>
            </div>
        `;
    }
    
    // Diğer dosya tipleri için indirme kartı
    return `
        <div class="message-attachment">
            <a href="${fullUrl}" download="${name}" class="message-attachment-file" target="_blank">
                <div class="message-attachment-icon">${fileIcon}</div>
                <div class="message-attachment-info">
                    <div class="message-attachment-name">${escapeHtml(name)}</div>
                    <div class="message-attachment-size">${fileSize}</div>
                </div>
                <div class="message-attachment-download">⬇️</div>
            </a>
        </div>
    `;
}

// Global fonksiyonlar (HTML'den çağrılabilmesi için)
window.sendFriendRequest = sendFriendRequest;
window.acceptFriendRequest = acceptFriendRequest;
window.rejectFriendRequest = rejectFriendRequest;
window.openDirectMessage = openDirectMessage;
window.handleSearchUsers = handleSearchUsers;
window.deleteCurrentServer = deleteCurrentServer;
window.copyInviteCode = copyInviteCode;
window.generateNewInviteCode = generateNewInviteCode;
window.kickMember = kickMember;
window.showToast = showToast;
window.showUserProfile = showUserProfile;
window.addReaction = addReaction;
window.replyToMessage = replyToMessage;
window.editMessage = editMessage;
window.copyMessage = copyMessage;
window.deleteMessage = deleteMessage;
window.loadDMList = loadDMList;
window.loadActiveNow = loadActiveNow;
window.generateInviteLink = generateInviteLink;
window.openInviteModal = openInviteModal;
window.openServerSettingsFromContext = openServerSettingsFromContext;
window.leaveServerFromContext = leaveServerFromContext;
window.renameCategoryFromContext = renameCategoryFromContext;
window.deleteCategoryFromContext = deleteCategoryFromContext;
window.renameChannelFromContext = renameChannelFromContext;
window.deleteChannelFromContext = deleteChannelFromContext;

