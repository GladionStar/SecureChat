// Theme Manager - SecureChat v2.0
class ThemeManager {
    constructor() {
        this.themes = [
            { id: 'dark', name: 'Discord Dark', description: 'Klasik koyu tema', icon: '🌑' },
            { id: 'amoled', name: 'AMOLED', description: 'Saf siyah, OLED ekranlar için', icon: '⚫' },
            { id: 'light', name: 'Light', description: 'Aydınlık tema', icon: '☀️' },
            { id: 'nord', name: 'Nord', description: 'Soğuk mavi-gri tonlar', icon: '❄️' },
            { id: 'dracula', name: 'Dracula', description: 'Mor tonlarda karanlık tema', icon: '🦇' },
            { id: 'monokai', name: 'Monokai', description: 'Sarı-turuncu vurgular', icon: '🔥' },
            { id: 'gruvbox', name: 'Gruvbox', description: 'Vintage renk paleti', icon: '🎨' },
            { id: 'ocean', name: 'Ocean', description: 'Mavi-yeşil tonlar', icon: '🌊' },
            { id: 'sunset', name: 'Sunset', description: 'Turuncu-pembe tonlar', icon: '🌅' },
            { id: 'forest', name: 'Forest', description: 'Yeşil doğa teması', icon: '🌲' }
        ];
        
        this.currentTheme = this.loadTheme();
        this.applyTheme(this.currentTheme);
    }
    
    loadTheme() {
        return localStorage.getItem('theme') || 'dark';
    }
    
    saveTheme(themeId) {
        localStorage.setItem('theme', themeId);
    }
    
    async applyTheme(themeId) {
        console.log('🎨 Tema uygulanıyor:', themeId);
        document.documentElement.setAttribute('data-theme', themeId);
        this.currentTheme = themeId;
        this.saveTheme(themeId);
        
        // Veritabanına kaydet (eğer API varsa)
        if (typeof API !== 'undefined' && API.token && typeof API.users !== 'undefined' && typeof API.users.updateTheme === 'function') {
            try {
                await API.users.updateTheme(themeId);
                console.log('✅ Tema veritabanına kaydedildi:', themeId);
            } catch (error) {
                console.warn('⚠️ Tema veritabanına kaydedilemedi:', error.message);
            }
        } else {
            console.log('ℹ️ API mevcut değil, tema sadece localStorage\'a kaydedildi');
        }
        
        // Tema değişim event'i
        window.dispatchEvent(new CustomEvent('themeChanged', { detail: { theme: themeId } }));
        
        // Smooth transition effect
        if (document.body) {
            document.body.classList.add('theme-transitioning');
            setTimeout(() => {
                document.body.classList.remove('theme-transitioning');
            }, 300);
        }
    }
    
    getThemes() {
        return this.themes;
    }
    
    getCurrentTheme() {
        return this.currentTheme;
    }
    
    getThemeInfo(themeId) {
        return this.themes.find(t => t.id === themeId);
    }
    
    // Tema kartı oluştur
    createThemeCard(theme) {
        const isActive = theme.id === this.currentTheme;
        const card = document.createElement('div');
        card.className = `theme-card ${isActive ? 'active' : ''}`;
        card.dataset.themeId = theme.id;
        
        card.innerHTML = `
            <div class="theme-card-preview" data-theme="${theme.id}">
                <div class="theme-preview-colors">
                    <div class="theme-color-primary"></div>
                    <div class="theme-color-secondary"></div>
                    <div class="theme-color-accent"></div>
                </div>
            </div>
            <div class="theme-card-info">
                <div class="theme-card-header">
                    <span class="theme-icon">${theme.icon}</span>
                    <h4>${theme.name}</h4>
                </div>
                <p>${theme.description}</p>
                ${isActive ? '<span class="theme-active-badge">✓ Aktif</span>' : ''}
            </div>
        `;
        
        card.addEventListener('click', () => {
            this.applyTheme(theme.id);
            this.updateThemeCards();
            
            // Show toast notification
            if (typeof showToast === 'function') {
                showToast(`${theme.icon} ${theme.name} teması uygulandı!`, 'success');
            }
        });
        
        return card;
    }
    
    // Tema kartlarını güncelle
    updateThemeCards() {
        const themeCards = document.querySelectorAll('.theme-card');
        themeCards.forEach(card => {
            const themeId = card.dataset.themeId;
            if (themeId === this.currentTheme) {
                card.classList.add('active');
                const badge = card.querySelector('.theme-active-badge');
                if (!badge) {
                    const info = card.querySelector('.theme-card-info');
                    info.innerHTML += '<span class="theme-active-badge">✓ Aktif</span>';
                }
            } else {
                card.classList.remove('active');
                const badge = card.querySelector('.theme-active-badge');
                if (badge) badge.remove();
            }
        });
    }
    
    // Tema grid'i oluştur
    renderThemeGrid(containerId) {
        const container = document.getElementById(containerId);
        if (!container) return;
        
        container.innerHTML = '';
        container.className = 'theme-grid';
        
        this.themes.forEach(theme => {
            container.appendChild(this.createThemeCard(theme));
        });
    }
}

// Global instance
const themeManager = new ThemeManager();
window.ThemeManager = themeManager;

// Export
if (typeof module !== 'undefined' && module.exports) {
    module.exports = ThemeManager;
}

