// Ayarlar Sayfası JavaScript

let currentUser = null;

document.addEventListener('DOMContentLoaded', async () => {
    // Oturum kontrolü
    if (!API.token) {
        window.location.href = 'index.html';
        return;
    }

    // Private key'i yükle
    await CryptoManager.loadPrivateKey();

    // Kullanıcı bilgilerini yükle
    await loadUserData();

    // Event listener'ları başlat
    initializeEventListeners();

    // Public key'i göster
    displayPublicKey();
    
    // Tema grid'ini render et
    if (typeof ThemeManager !== 'undefined' && typeof ThemeManager.renderThemeGrid === 'function') {
        console.log('✅ ThemeManager yüklendi, tema grid render ediliyor...');
        ThemeManager.renderThemeGrid('themeGrid');
    } else {
        console.error('❌ ThemeManager yüklenemedi!');
    }
});

// showToast fonksiyonu (eğer yoksa)
if (typeof showToast === 'undefined') {
    window.showToast = function(message, type = 'info') {
        showNotification(message, type);
    };
}

function initializeEventListeners() {
    // Navigasyon
    document.querySelectorAll('.settings-nav-item').forEach(item => {
        item.addEventListener('click', (e) => {
            const section = e.currentTarget.dataset.section;
            if (section) {
                switchSection(section);
            }
        });
    });

    // Profil formu
    document.getElementById('profileForm').addEventListener('submit', handleProfileUpdate);

    // Şifre formu
    document.getElementById('passwordForm').addEventListener('submit', handlePasswordChange);

    // Avatar yükleme
    document.getElementById('avatarInput').addEventListener('change', handleAvatarUpload);
    
    // Banner yükleme
    document.getElementById('bannerInput').addEventListener('change', handleBannerUpload);

    // Bio karakter sayacı
    document.getElementById('profileBio').addEventListener('input', updateBioCount);

    // Bildirim butonu
    document.getElementById('enableNotifications').addEventListener('click', enableNotifications);

    // Tema seçiciler
    document.querySelectorAll('.theme-option').forEach(option => {
        option.addEventListener('click', (e) => {
            const theme = e.currentTarget.dataset.theme;
            changeTheme(theme);
        });
    });

    // Yazı boyutu
    document.getElementById('fontSizeSlider').addEventListener('input', changeFontSize);

    // Toggle'lar
    document.querySelectorAll('input[type="checkbox"]').forEach(toggle => {
        toggle.addEventListener('change', savePreferences);
    });
}

function switchSection(sectionId) {
    // Aktif navigasyon
    document.querySelectorAll('.settings-nav-item').forEach(item => {
        item.classList.remove('active');
    });
    event.currentTarget.classList.add('active');

    // Aktif section
    document.querySelectorAll('.settings-section').forEach(section => {
        section.classList.remove('active');
    });
    document.getElementById(sectionId).classList.add('active');
}

async function loadUserData() {
    try {
        const response = await API.users.getProfile();
        currentUser = response.profile;

        // Profil bilgilerini doldur
        document.getElementById('profileUsername').value = currentUser.username;
        document.getElementById('profileDisplayName').value = currentUser.display_name || '';
        document.getElementById('profileEmail').value = currentUser.email || '';

        // Avatar
        if (currentUser.avatar && currentUser.avatar !== 'default-avatar.png') {
            document.getElementById('currentAvatar').src = `assets/${currentUser.avatar}?t=${Date.now()}`;
        } else {
            document.getElementById('currentAvatar').src = 'assets/default-avatar.png';
        }
        
        // Banner
        const bannerElement = document.getElementById('currentBanner');
        if (currentUser.banner) {
            bannerElement.style.backgroundImage = `url('assets/${currentUser.banner}?t=${Date.now()}')`;
            bannerElement.querySelector('.banner-overlay').style.display = 'none';
        } else {
            bannerElement.style.background = "linear-gradient(135deg, #5865f2 0%, #40444b 100%)";
            bannerElement.querySelector('.banner-overlay').style.display = 'block';
        }
        
        // Bio ve status message
        document.getElementById('profileBio').value = currentUser.bio || '';
        document.getElementById('profileStatusMessage').value = currentUser.status_message || '';
        updateBioCount();

        // Tercihler
        loadPreferences();
    } catch (error) {
        console.error('Kullanıcı verisi yükleme hatası:', error);
    }
}

async function handleProfileUpdate(e) {
    e.preventDefault();

    const displayName = document.getElementById('profileDisplayName').value.trim();
    const email = document.getElementById('profileEmail').value.trim();
    const bio = document.getElementById('profileBio').value.trim();
    const statusMessage = document.getElementById('profileStatusMessage').value.trim();

    try {
        await API.users.updateProfile({
            display_name: displayName,
            email: email,
            bio: bio,
            status_message: statusMessage
        });

        // LocalStorage'ı güncelle
        currentUser.display_name = displayName;
        currentUser.email = email;
        currentUser.bio = bio;
        currentUser.status_message = statusMessage;
        localStorage.setItem('currentUser', JSON.stringify(currentUser));

        showNotification('Profil güncellendi! ✨', 'success');
    } catch (error) {
        showNotification('Profil güncellenemedi: ' + error.message, 'error');
    }
}

async function handlePasswordChange(e) {
    e.preventDefault();

    const currentPassword = document.getElementById('currentPassword').value;
    const newPassword = document.getElementById('newPassword').value;
    const confirmPassword = document.getElementById('confirmPassword').value;

    if (newPassword !== confirmPassword) {
        showNotification('Yeni şifreler eşleşmiyor!', 'error');
        return;
    }

    try {
        await API.users.updateProfile({
            current_password: currentPassword,
            new_password: newPassword
        });

        // Formu temizle
        document.getElementById('passwordForm').reset();
        showNotification('Şifre başarıyla güncellendi!', 'success');
    } catch (error) {
        showNotification('Şifre güncellenemedi: ' + error.message, 'error');
    }
}

async function handleAvatarUpload(e) {
    const file = e.target.files[0];
    if (!file) return;
    
    // Dosya kontrolü
    const maxSize = 2 * 1024 * 1024; // 2MB
    if (file.size > maxSize) {
        showNotification('Dosya boyutu 2MB\'dan küçük olmalıdır!', 'error');
        e.target.value = '';
        return;
    }
    
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif'];
    if (!allowedTypes.includes(file.type)) {
        showNotification('Sadece JPG, PNG ve GIF formatları desteklenir!', 'error');
        e.target.value = '';
        return;
    }
    
    // Crop modal'ı aç
    openCropModal(file, 'avatar');
    
    // Input'u temizle
    e.target.value = '';
}

async function handleBannerUpload(e) {
    const file = e.target.files[0];
    if (!file) return;
    
    // Dosya kontrolü
    const maxSize = 5 * 1024 * 1024; // 5MB
    if (file.size > maxSize) {
        showNotification('Dosya boyutu 5MB\'dan küçük olmalıdır!', 'error');
        e.target.value = '';
        return;
    }
    
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif'];
    if (!allowedTypes.includes(file.type)) {
        showNotification('Sadece JPG, PNG ve GIF formatları desteklenir!', 'error');
        e.target.value = '';
        return;
    }
    
    // Crop modal'ı aç
    openCropModal(file, 'banner');
    
    // Input'u temizle
    e.target.value = '';
}

async function removeBanner() {
    if (!confirm('Banner\'ı kaldırmak istediğinizden emin misiniz?')) {
        return;
    }
    
    // Banner'ı kaldır (API'de özel endpoint gerek yok, profil güncelleme ile yapılabilir)
    const bannerElement = document.getElementById('currentBanner');
    bannerElement.style.background = "linear-gradient(135deg, #5865f2 0%, #40444b 100%)";
    bannerElement.querySelector('.banner-overlay').style.display = 'block';
    
    currentUser.banner = null;
    localStorage.setItem('currentUser', JSON.stringify(currentUser));
    
    showNotification('Banner kaldırıldı!', 'success');
}

function updateBioCount() {
    const bio = document.getElementById('profileBio').value;
    document.getElementById('bioCount').textContent = bio.length;
}

// Global fonksiyonlar
window.removeBanner = removeBanner;

function displayPublicKey() {
    const publicKey = localStorage.getItem('publicKey') || CryptoManager.publicKeyString;
    if (publicKey) {
        document.getElementById('publicKeyDisplay').value = publicKey;
    }
}

function copyPublicKey() {
    const publicKeyField = document.getElementById('publicKeyDisplay');
    publicKeyField.select();
    document.execCommand('copy');
    showNotification('Public key kopyalandı!', 'success');
}

async function exportKeys() {
    const privateKey = localStorage.getItem('privateKey');
    const publicKey = localStorage.getItem('publicKey');

    if (!privateKey || !publicKey) {
        showNotification('Anahtar bulunamadı!', 'error');
        return;
    }

    const keys = {
        public_key: publicKey,
        private_key: privateKey,
        exported_at: new Date().toISOString(),
        username: currentUser.username
    };

    const dataStr = JSON.stringify(keys, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(dataBlob);

    const link = document.createElement('a');
    link.href = url;
    link.download = `securechat_keys_${currentUser.username}.json`;
    link.click();

    showNotification('Anahtarlar dışa aktarıldı!', 'success');
}

async function regenerateKeys() {
    if (!confirm('Yeni anahtar çifti oluşturmak istediğinizden emin misiniz?\n\nBu işlem sonrasında eski mesajların şifresini çözemeyebilirsiniz!')) {
        return;
    }

    try {
        // Yeni anahtar çifti oluştur
        const publicKey = await CryptoManager.generateKeyPair();
        localStorage.setItem('publicKey', publicKey);

        // Sunucuya güncelle
        await API.users.updateProfile({
            public_key: publicKey
        });

        displayPublicKey();
        showNotification('Yeni anahtar çifti oluşturuldu!', 'success');
    } catch (error) {
        showNotification('Anahtar oluşturulamadı: ' + error.message, 'error');
    }
}

async function enableNotifications() {
    if (!('Notification' in window)) {
        showNotification('Tarayıcınız bildirimleri desteklemiyor!', 'error');
        return;
    }

    try {
        const permission = await Notification.requestPermission();
        if (permission === 'granted') {
            showNotification('Bildirimler etkinleştirildi!', 'success');
            document.getElementById('enableNotifications').textContent = 'Bildirimler Aktif ✓';
            document.getElementById('enableNotifications').disabled = true;
        } else {
            showNotification('Bildirim izni reddedildi!', 'error');
        }
    } catch (error) {
        showNotification('Bildirimler etkinleştirilemedi!', 'error');
    }
}

function changeTheme(theme) {
    // Aktif tema
    document.querySelectorAll('.theme-option').forEach(option => {
        option.classList.remove('active');
    });
    event.currentTarget.classList.add('active');

    // Tema uygula
    localStorage.setItem('theme', theme);
    
    if (theme === 'light') {
        document.documentElement.style.setProperty('--bg-primary', '#ffffff');
        document.documentElement.style.setProperty('--bg-secondary', '#f2f3f5');
        document.documentElement.style.setProperty('--bg-tertiary', '#e3e5e8');
        document.documentElement.style.setProperty('--text-primary', '#060607');
        document.documentElement.style.setProperty('--text-secondary', '#4f5660');
    } else if (theme === 'dark') {
        document.documentElement.style.setProperty('--bg-primary', '#36393f');
        document.documentElement.style.setProperty('--bg-secondary', '#2f3136');
        document.documentElement.style.setProperty('--bg-tertiary', '#202225');
        document.documentElement.style.setProperty('--text-primary', '#dcddde');
        document.documentElement.style.setProperty('--text-secondary', '#72767d');
    }

    showNotification('Tema değiştirildi!', 'success');
}

function changeFontSize() {
    const fontSize = document.getElementById('fontSizeSlider').value;
    document.documentElement.style.fontSize = fontSize + 'px';
    localStorage.setItem('fontSize', fontSize);
}

function loadPreferences() {
    // Tema
    const theme = localStorage.getItem('theme') || 'dark';
    document.querySelector(`[data-theme="${theme}"]`)?.classList.add('active');

    // Yazı boyutu
    const fontSize = localStorage.getItem('fontSize') || '14';
    document.getElementById('fontSizeSlider').value = fontSize;
    document.documentElement.style.fontSize = fontSize + 'px';

    // Toggle'lar
    const profileVisibility = localStorage.getItem('profileVisibility') !== 'false';
    document.getElementById('profileVisibility').checked = profileVisibility;

    const showOnlineStatus = localStorage.getItem('showOnlineStatus') !== 'false';
    document.getElementById('showOnlineStatus').checked = showOnlineStatus;

    const readReceipts = localStorage.getItem('readReceipts') !== 'false';
    document.getElementById('readReceipts').checked = readReceipts;

    const notifyAllMessages = localStorage.getItem('notifyAllMessages') !== 'false';
    document.getElementById('notifyAllMessages').checked = notifyAllMessages;

    const notifyMentions = localStorage.getItem('notifyMentions') === 'true';
    document.getElementById('notifyMentions').checked = notifyMentions;

    const notifyDMs = localStorage.getItem('notifyDMs') !== 'false';
    document.getElementById('notifyDMs').checked = notifyDMs;

    const notificationSound = localStorage.getItem('notificationSound') !== 'false';
    document.getElementById('notificationSound').checked = notificationSound;

    const compactMode = localStorage.getItem('compactMode') === 'true';
    document.getElementById('compactMode').checked = compactMode;

    const emojiAnimations = localStorage.getItem('emojiAnimations') !== 'false';
    document.getElementById('emojiAnimations').checked = emojiAnimations;
}

function savePreferences() {
    const id = event.target.id;
    const value = event.target.checked;
    localStorage.setItem(id, value);

    if (id === 'compactMode') {
        showNotification('Değişiklik ana sayfada görünecek', 'success');
    }
}

async function deleteAccount() {
    const confirmation = prompt('Hesabınızı silmek istediğinizden emin misiniz?\nOnaylamak için "SİL" yazın:');
    
    if (confirmation !== 'SİL') {
        return;
    }

    try {
        // API endpoint'i (eklenmeli)
        showNotification('Hesap silme işlemi şu anda kullanılamıyor', 'error');
    } catch (error) {
        showNotification('Hesap silinemedi: ' + error.message, 'error');
    }
}

function backToApp() {
    window.location.href = 'app.html';
}

function showNotification(message, type = 'info') {
    // Basit bir bildirim sistemi
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.textContent = message;
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 16px 24px;
        background: ${type === 'success' ? 'var(--success-color)' : type === 'error' ? 'var(--danger-color)' : 'var(--accent-color)'};
        color: white;
        border-radius: 8px;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
        z-index: 10000;
        animation: slideIn 0.3s ease-out;
    `;

    document.body.appendChild(notification);

    setTimeout(() => {
        notification.style.animation = 'slideOut 0.3s ease-out';
        setTimeout(() => notification.remove(), 300);
    }, 3000);
}

/* ========================================
   IMAGE CROP FUNCTIONALITY
   ======================================== */

let currentCropper = null;
let currentCropType = null;
let currentCropFile = null;

function openCropModal(file, type) {
    currentCropType = type;
    currentCropFile = file;
    
    // Modal'ı göster
    const modal = document.getElementById('imageCropModal');
    modal.style.display = 'flex';
    
    // Başlığı ayarla
    const titles = {
        'avatar': 'Avatar Düzenle',
        'banner': 'Banner Düzenle',
        'server': 'Sunucu İkonu Düzenle'
    };
    document.getElementById('cropModalTitle').textContent = titles[type] || 'Resmi Düzenle';
    
    // Resmi yükle
    const reader = new FileReader();
    reader.onload = function(e) {
        const image = document.getElementById('cropImage');
        image.src = e.target.result;
        
        // Crop container'a class ekle
        const container = document.querySelector('.crop-container');
        container.className = 'crop-container';
        if (type === 'avatar' || type === 'server') {
            container.classList.add('avatar-crop');
        }
        
        // Cropper'ı başlat
        initializeCropper(type);
    };
    reader.readAsDataURL(file);
}

function initializeCropper(type) {
    // Eski cropper varsa yok et
    if (currentCropper) {
        currentCropper.destroy();
    }
    
    const image = document.getElementById('cropImage');
    
    // Aspect ratio'yu belirle
    const aspectRatios = {
        'avatar': 1, // 1:1 (kare)
        'banner': 3, // 3:1 (geniş dikdörtgen)
        'server': 1  // 1:1 (kare)
    };
    
    // Cropper.js yapılandırması
    currentCropper = new Cropper(image, {
        aspectRatio: aspectRatios[type],
        viewMode: 1,
        dragMode: 'move',
        autoCropArea: 0.8,
        restore: false,
        guides: true,
        center: true,
        highlight: false,
        cropBoxMovable: true,
        cropBoxResizable: true,
        toggleDragModeOnDblclick: false,
        ready: function() {
            // Zoom slider'ı bağla
            const zoomSlider = document.getElementById('cropZoom');
            zoomSlider.value = 1;
            zoomSlider.oninput = function() {
                currentCropper.zoomTo(parseFloat(this.value));
            };
        },
        zoom: function(event) {
            // Zoom slider'ı senkronize et
            const zoomSlider = document.getElementById('cropZoom');
            if (event.detail.ratio > 0 && event.detail.ratio <= 2) {
                zoomSlider.value = event.detail.ratio;
            }
        }
    });
}

function closeCropModal() {
    const modal = document.getElementById('imageCropModal');
    modal.style.display = 'none';
    
    // Cropper'ı temizle
    if (currentCropper) {
        currentCropper.destroy();
        currentCropper = null;
    }
    
    currentCropType = null;
    currentCropFile = null;
}

async function applyCrop() {
    if (!currentCropper || !currentCropType) {
        showNotification('Crop işlemi başlatılamadı!', 'error');
        return;
    }
    
    // Değerleri local değişkenlere kaydet (modal kapanınca null olmasın)
    const cropType = currentCropType;
    const cropFile = currentCropFile;
    
    try {
        // Kırpılmış resmi al
        const canvas = currentCropper.getCroppedCanvas({
            maxWidth: cropType === 'banner' ? 1200 : 512,
            maxHeight: cropType === 'banner' ? 400 : 512,
            fillColor: '#000',
            imageSmoothingEnabled: true,
            imageSmoothingQuality: 'high'
        });
        
        if (!canvas) {
            throw new Error('Canvas oluşturulamadı');
        }
        
        // Modal'ı kapat (canvas aldıktan sonra)
        closeCropModal();
        
        // Yükleme başladı
        showNotification('Yükleniyor...', 'info');
        
        // Canvas'ı blob'a çevir
        canvas.toBlob(async (blob) => {
            if (!blob) {
                showNotification('Resim işlenemedi!', 'error');
                return;
            }
            
            // FormData oluştur
            const formData = new FormData();
            const fileName = `cropped_${cropFile.name}`;
            const file = new File([blob], fileName, { type: 'image/png' });
            
            if (cropType === 'avatar') {
                formData.append('avatar', file);
            } else if (cropType === 'banner') {
                formData.append('banner', file);
            } else if (cropType === 'server') {
                formData.append('icon', file);
            }
            
            // Upload et
            const action = cropType;
            const response = await fetch(`api/upload.php?action=${action}`, {
                method: 'POST',
                headers: {
                    'Authorization': 'Bearer ' + API.token
                },
                body: formData
            });
            
            const text = await response.text();
            console.log(`${action} upload response (${response.status}):`, text);
            
            // Response boş kontrolü
            if (!text || text.trim() === '') {
                console.error('Boş response alındı!');
                throw new Error('Sunucu boş yanıt döndü. PHP hatası olabilir.');
            }
            
            if (!response.ok) {
                // Hata detayını göster
                let errorMsg = `HTTP ${response.status}`;
                try {
                    const errorData = JSON.parse(text);
                    errorMsg = errorData.error || errorMsg;
                } catch (e) {
                    errorMsg += ': ' + text.substring(0, 100);
                }
                throw new Error(errorMsg);
            }
            
            let data;
            try {
                data = JSON.parse(text);
            } catch (e) {
                console.error('JSON parse error:', e);
                console.error('Response text:', text);
                throw new Error('Sunucudan geçersiz yanıt: ' + text.substring(0, 50));
            }
            
            if (data.success) {
                // Önizlemeyi güncelle
                if (currentCropType === 'avatar') {
                    document.getElementById('currentAvatar').src = 'assets/' + data.avatar + '?t=' + Date.now();
                    currentUser.avatar = data.avatar;
                    showNotification('Avatar başarıyla güncellendi! ✨', 'success');
                } else if (currentCropType === 'banner') {
                    const bannerElement = document.getElementById('currentBanner');
                    bannerElement.style.backgroundImage = `url('assets/${data.banner}?t=${Date.now()}')`;
                    bannerElement.querySelector('.banner-overlay').style.display = 'none';
                    currentUser.banner = data.banner;
                    showNotification('Banner başarıyla güncellendi! 🎨', 'success');
                } else if (currentCropType === 'server') {
                    // Server icon için app.js tarafından handle edilecek
                    showNotification('Sunucu ikonu güncellendi! 🎉', 'success');
                }
                
                localStorage.setItem('currentUser', JSON.stringify(currentUser));
            } else {
                showNotification(data.error || 'Yükleme başarısız!', 'error');
            }
            
        }, 'image/png', 0.95);
        
    } catch (error) {
        console.error('Crop/Upload hatası:', error);
        showNotification('Bir hata oluştu: ' + error.message, 'error');
    }
}

// Global fonksiyonlar
window.openCropModal = openCropModal;
window.closeCropModal = closeCropModal;
window.applyCrop = applyCrop;

