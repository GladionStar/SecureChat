// Mesaj Tepkileri (Reactions) Yönetimi

const ReactionsManager = {
    currentMessageId: null,
    currentMessageType: null,
    emojiList: ['👍', '❤️', '😂', '😮', '😢', '😡', '🎉', '🔥', '👏', '✅'],

    // Reaction picker'ı göster
    showReactionPicker(messageId, messageType, event) {
        this.currentMessageId = messageId;
        this.currentMessageType = messageType;

        // Mevcut picker'ı kaldır
        this.hideReactionPicker();

        const picker = document.createElement('div');
        picker.className = 'reaction-picker';
        picker.id = 'reactionPicker';

        this.emojiList.forEach(emoji => {
            const emojiBtn = document.createElement('button');
            emojiBtn.className = 'reaction-emoji-btn';
            emojiBtn.textContent = emoji;
            emojiBtn.onclick = (e) => {
                e.stopPropagation();
                this.addReaction(messageId, emoji, messageType);
                this.hideReactionPicker();
            };
            picker.appendChild(emojiBtn);
        });

        document.body.appendChild(picker);

        // Pozisyonu ayarla
        const rect = event.target.getBoundingClientRect();
        picker.style.top = (rect.top - picker.offsetHeight - 5) + 'px';
        picker.style.left = rect.left + 'px';

        // Dışarı tıklayınca kapat
        setTimeout(() => {
            document.addEventListener('click', this.hideReactionPicker.bind(this), { once: true });
        }, 100);
    },

    hideReactionPicker() {
        const picker = document.getElementById('reactionPicker');
        if (picker) {
            picker.remove();
        }
    },

    async addReaction(messageId, emoji, messageType = 'channel') {
        try {
            const response = await API.reactions.add(messageId, emoji, messageType);
            if (response.success) {
                await this.loadMessageReactions(messageId, messageType);
            }
        } catch (error) {
            console.error('Reaction ekle hatası:', error);
            showToast('Tepki eklenemedi', 'error');
        }
    },

    async removeReaction(messageId, emoji, messageType = 'channel') {
        try {
            const response = await API.reactions.remove(messageId, emoji, messageType);
            if (response.success) {
                await this.loadMessageReactions(messageId, messageType);
            }
        } catch (error) {
            console.error('Reaction kaldırma hatası:', error);
            showToast('Tepki kaldırılamadı', 'error');
        }
    },

    async loadMessageReactions(messageId, messageType = 'channel') {
        try {
            const response = await API.reactions.get(messageId, messageType);
            const reactions = response.reactions || [];
            
            this.renderReactions(messageId, reactions, messageType);
        } catch (error) {
            // Reactions yükleme hatası - silent fail (non-critical)
            if (window.location.hostname === 'localhost') {
                console.warn('⚠️ Reactions yükleme hatası (ignored):', error.message);
            }
        }
    },

    renderReactions(messageId, reactions, messageType) {
        try {
            const messageElement = document.querySelector(`[data-message-id="${messageId}"]`);
            if (!messageElement) return;

            // Mevcut reactions container'ı bul veya oluştur
            let reactionsContainer = messageElement.querySelector('.message-reactions');
            const messageContent = messageElement.querySelector('.message-content');
            
            if (!messageContent) return; // message-content yoksa skip et
            
            if (!reactionsContainer) {
                reactionsContainer = document.createElement('div');
                reactionsContainer.className = 'message-reactions';
                messageContent.appendChild(reactionsContainer);
            }

            reactionsContainer.innerHTML = '';

            // Reactions yoksa container'ı kaldır
            if (!reactions || reactions.length === 0) {
                reactionsContainer.remove();
                return;
            }

            // API'den gelen reactions zaten gruplu - direkt kullan
            reactions.forEach(reaction => {
                const reactionBtn = document.createElement('button');
                reactionBtn.className = 'reaction-button';
                if (reaction.user_reacted) {
                    reactionBtn.classList.add('user-reacted');
                }
                reactionBtn.innerHTML = `
                    <span class="reaction-emoji">${reaction.emoji}</span>
                    <span class="reaction-count">${reaction.count}</span>
                `;
                reactionBtn.title = reaction.display_name || reaction.username || '';
                reactionBtn.onclick = (e) => {
                    e.stopPropagation();
                    if (reaction.user_reacted) {
                        this.removeReaction(messageId, reaction.emoji, messageType);
                    } else {
                        this.addReaction(messageId, reaction.emoji, messageType);
                    }
                };
                reactionsContainer.appendChild(reactionBtn);
            });

            // '+' butonu ekle
            const addBtn = document.createElement('button');
            addBtn.className = 'reaction-add-btn';
            addBtn.textContent = '+';
            addBtn.title = 'Tepki ekle';
            addBtn.onclick = (e) => {
                e.stopPropagation();
                this.showReactionPicker(messageId, messageType, e);
            };
            reactionsContainer.appendChild(addBtn);
            
        } catch (error) {
            // Render hatası - silent fail
            if (window.location.hostname === 'localhost') {
                console.warn('⚠️ Reactions render hatası (ignored):', error.message);
            }
        }
    },

    // Tüm mesajlar için reactions yükle
    async loadAllReactions(messages, messageType = 'channel') {
        try {
            if (!messages || !Array.isArray(messages)) {
                return;
            }
            
            // Promise.all ile parallel yükle, ama hataları catch et
            await Promise.allSettled(
                messages.map(message => 
                    this.loadMessageReactions(message.id, messageType)
                )
            );
            
        } catch (error) {
            // Critical olmayan hata - silent fail
            if (window.location.hostname === 'localhost') {
                console.warn('⚠️ loadAllReactions hatası (ignored):', error.message);
            }
        }
    }
};

// Global olarak erişilebilir yap
window.ReactionsManager = ReactionsManager;



