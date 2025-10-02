// Drag & Drop Yönetim Sistemi
// Discord tarzı sürükle-bırak işlemleri

const DragDropManager = {
    draggedElement: null,
    draggedType: null, // 'server', 'category', 'channel'
    draggedData: null,
    dropTarget: null,
    placeholder: null,

    // Sunucu Drag & Drop
    initServerDragDrop() {
        const serverList = document.getElementById('serverList');
        if (!serverList) return;

        // Delegation kullanarak tüm server icon'ları için
        serverList.addEventListener('dragover', (e) => this.handleServerDragOver(e));
        serverList.addEventListener('drop', (e) => this.handleServerDrop(e));
    },

    makeServerDraggable(serverIcon, server) {
        serverIcon.draggable = true;
        serverIcon.dataset.serverId = server.id;
        serverIcon.dataset.dragType = 'server';

        serverIcon.addEventListener('dragstart', (e) => {
            this.draggedElement = serverIcon;
            this.draggedType = 'server';
            this.draggedData = server;
            
            serverIcon.classList.add('dragging');
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData('text/plain', server.id);
        });

        serverIcon.addEventListener('dragend', (e) => {
            serverIcon.classList.remove('dragging');
            this.cleanup();
        });
    },

    handleServerDragOver(e) {
        if (this.draggedType !== 'server') return;
        
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';

        const afterElement = this.getDragAfterElement(e.currentTarget, e.clientY);
        const dragging = document.querySelector('.dragging');
        
        if (afterElement == null) {
            e.currentTarget.appendChild(dragging);
        } else {
            e.currentTarget.insertBefore(dragging, afterElement);
        }
    },

    handleServerDrop(e) {
        e.preventDefault();
        if (this.draggedType !== 'server') return;

        // Yeni sırayı kaydet
        this.saveServerOrder();
    },

    async saveServerOrder() {
        const serverList = document.getElementById('serverList');
        const serverIcons = Array.from(serverList.querySelectorAll('.server-icon'));
        
        const serverIds = serverIcons
            .filter(icon => icon.dataset.serverId)
            .map(icon => parseInt(icon.dataset.serverId));

        // LocalStorage'a kaydet
        localStorage.setItem('serverOrder', JSON.stringify(serverIds));

        try {
            const response = await API.servers.updateOrder(serverIds);
            if (response.success) {
                showToast('Sunucu sıralaması kaydedildi! 📌', 'success');
            }
        } catch (error) {
            console.error('Sıralama kaydetme hatası:', error);
            showToast('Sıralama kaydedilemedi', 'error');
        }
    },

    // Kategori Drag & Drop
    initCategoryDragDrop() {
        const channelList = document.getElementById('channelList');
        if (!channelList) return;

        channelList.addEventListener('dragover', (e) => this.handleCategoryDragOver(e));
        channelList.addEventListener('drop', (e) => this.handleCategoryDrop(e));
    },

    makeCategoryDraggable(categoryHeader, category) {
        categoryHeader.draggable = true;
        categoryHeader.dataset.categoryId = category.id;
        categoryHeader.dataset.dragType = 'category';

        categoryHeader.addEventListener('dragstart', (e) => {
            this.draggedElement = categoryHeader;
            this.draggedType = 'category';
            this.draggedData = category;
            
            categoryHeader.classList.add('dragging');
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData('text/plain', category.id);
            
            // Kategorinin kanallarını da gizle
            const channelsDiv = categoryHeader.nextElementSibling;
            if (channelsDiv) {
                channelsDiv.style.opacity = '0.5';
            }
        });

        categoryHeader.addEventListener('dragend', (e) => {
            categoryHeader.classList.remove('dragging');
            
            const channelsDiv = categoryHeader.nextElementSibling;
            if (channelsDiv) {
                channelsDiv.style.opacity = '1';
            }
            
            this.cleanup();
        });
    },

    handleCategoryDragOver(e) {
        if (this.draggedType !== 'category') return;
        
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';

        const afterElement = this.getDragAfterCategory(e.currentTarget, e.clientY);
        const dragging = document.querySelector('.category-header.dragging');
        const draggingChannels = dragging?.nextElementSibling;
        
        if (dragging && draggingChannels) {
            if (afterElement == null) {
                e.currentTarget.appendChild(dragging);
                e.currentTarget.appendChild(draggingChannels);
            } else {
                e.currentTarget.insertBefore(dragging, afterElement);
                e.currentTarget.insertBefore(draggingChannels, afterElement);
            }
        }
    },

    handleCategoryDrop(e) {
        e.preventDefault();
        if (this.draggedType !== 'category') return;

        this.saveCategoryOrder();
    },

    async saveCategoryOrder() {
        const channelList = document.getElementById('channelList');
        const categoryHeaders = Array.from(channelList.querySelectorAll('.category-header'));
        
        const categoryIds = categoryHeaders
            .filter(header => header.dataset.categoryId)
            .map(header => parseInt(header.dataset.categoryId));

        try {
            const response = await API.categories.updateOrder(currentServer.id, categoryIds);
            if (response.success) {
                showToast('Kategori sıralaması kaydedildi! 📁', 'success');
            }
        } catch (error) {
            console.error('Kategori sıralama hatası:', error);
            showToast('Kategori sıralaması kaydedilemedi', 'error');
        }
    },

    // Kanal Drag & Drop
    initChannelDragDrop() {
        // Her kategori için drop zone
        document.addEventListener('dragover', (e) => this.handleChannelDragOver(e));
        document.addEventListener('drop', (e) => this.handleChannelDrop(e));
    },

    makeChannelDraggable(channelItem, channel) {
        channelItem.draggable = true;
        channelItem.dataset.channelId = channel.id;
        channelItem.dataset.dragType = 'channel';
        channelItem.dataset.currentCategoryId = channel.category_id || '';

        channelItem.addEventListener('dragstart', (e) => {
            this.draggedElement = channelItem;
            this.draggedType = 'channel';
            this.draggedData = channel;
            
            channelItem.classList.add('dragging');
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData('text/plain', channel.id);
        });

        channelItem.addEventListener('dragend', (e) => {
            channelItem.classList.remove('dragging');
            this.removeDropZoneHighlights();
            this.cleanup();
        });
    },

    handleChannelDragOver(e) {
        if (this.draggedType !== 'channel') return;

        // Kategori başlıkları ve kanal listelerini hedefle
        const categoryHeader = e.target.closest('.category-header');
        const categoryChannels = e.target.closest('.category-channels');
        
        if (categoryHeader || categoryChannels) {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'move';

            // Hangi kategoriye drop ediliyor?
            const targetCategoryChannels = categoryChannels || categoryHeader?.nextElementSibling;
            
            if (targetCategoryChannels && targetCategoryChannels.classList.contains('category-channels')) {
                this.highlightDropZone(targetCategoryChannels);
                
                // Kanal içinde sıralama
                const afterElement = this.getDragAfterChannel(targetCategoryChannels, e.clientY);
                const dragging = document.querySelector('.channel-item.dragging');
                
                if (dragging) {
                    if (afterElement == null) {
                        targetCategoryChannels.appendChild(dragging);
                    } else {
                        targetCategoryChannels.insertBefore(dragging, afterElement);
                    }
                }
            }
        } else {
            this.removeDropZoneHighlights();
        }
    },

    handleChannelDrop(e) {
        if (this.draggedType !== 'channel') return;

        const categoryChannels = e.target.closest('.category-channels');
        const categoryHeader = e.target.closest('.category-header');
        
        if (categoryChannels || categoryHeader) {
            e.preventDefault();
            
            const targetCategoryChannels = categoryChannels || categoryHeader?.nextElementSibling;
            const targetCategoryId = targetCategoryChannels?.dataset.categoryId || null;
            
            this.saveChannelPosition(targetCategoryId);
        }
        
        this.removeDropZoneHighlights();
    },

    async saveChannelPosition(newCategoryId) {
        const draggingChannel = document.querySelector('.channel-item.dragging');
        if (!draggingChannel) return;

        const channelId = parseInt(draggingChannel.dataset.channelId);
        const oldCategoryId = draggingChannel.dataset.currentCategoryId;
        
        // Kategori değişti mi?
        const categoryChanged = (newCategoryId || '') !== (oldCategoryId || '');
        
        // Yeni kategori içindeki pozisyon
        const parentChannels = draggingChannel.parentElement;
        const channelItems = Array.from(parentChannels.querySelectorAll('.channel-item'));
        const channelIds = channelItems.map(item => parseInt(item.dataset.channelId));

        try {
            const response = await API.channels.updatePosition({
                channel_id: channelId,
                category_id: newCategoryId || null,
                position: channelIds.indexOf(channelId),
                channel_order: channelIds
            });

            if (response.success) {
                if (categoryChanged) {
                    showToast('Kanal taşındı! 📦', 'success');
                } else {
                    showToast('Kanal sıralaması güncellendi! 📌', 'success');
                }
                
                // Dataset'i güncelle
                draggingChannel.dataset.currentCategoryId = newCategoryId || '';
            }
        } catch (error) {
            console.error('Kanal pozisyon hatası:', error);
            showToast('Kanal taşınamadı', 'error');
            
            // Hata durumunda sunucuyu yeniden yükle
            if (currentServer) {
                await selectServer(currentServer, null);
            }
        }
    },

    // Yardımcı Fonksiyonlar
    getDragAfterElement(container, y) {
        const draggableElements = [...container.querySelectorAll('.server-icon:not(.dragging)')];

        return draggableElements.reduce((closest, child) => {
            const box = child.getBoundingClientRect();
            const offset = y - box.top - box.height / 2;

            if (offset < 0 && offset > closest.offset) {
                return { offset: offset, element: child };
            } else {
                return closest;
            }
        }, { offset: Number.NEGATIVE_INFINITY }).element;
    },

    getDragAfterCategory(container, y) {
        const draggableElements = [...container.querySelectorAll('.category-header:not(.dragging)')];

        return draggableElements.reduce((closest, child) => {
            const box = child.getBoundingClientRect();
            const offset = y - box.top - box.height / 2;

            if (offset < 0 && offset > closest.offset) {
                return { offset: offset, element: child };
            } else {
                return closest;
            }
        }, { offset: Number.NEGATIVE_INFINITY }).element;
    },

    getDragAfterChannel(container, y) {
        const draggableElements = [...container.querySelectorAll('.channel-item:not(.dragging)')];

        return draggableElements.reduce((closest, child) => {
            const box = child.getBoundingClientRect();
            const offset = y - box.top - box.height / 2;

            if (offset < 0 && offset > closest.offset) {
                return { offset: offset, element: child };
            } else {
                return closest;
            }
        }, { offset: Number.NEGATIVE_INFINITY }).element;
    },

    highlightDropZone(element) {
        this.removeDropZoneHighlights();
        element.classList.add('drop-zone-active');
    },

    removeDropZoneHighlights() {
        document.querySelectorAll('.drop-zone-active').forEach(el => {
            el.classList.remove('drop-zone-active');
        });
    },

    cleanup() {
        this.draggedElement = null;
        this.draggedType = null;
        this.draggedData = null;
        this.dropTarget = null;
        this.removeDropZoneHighlights();
    },

    // Tümünü başlat
    init() {
        this.initServerDragDrop();
        this.initCategoryDragDrop();
        this.initChannelDragDrop();
        console.log('✅ Drag & Drop sistemi başlatıldı');
    }
};

// Global olarak erişilebilir yap
window.DragDropManager = DragDropManager;

