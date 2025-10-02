// Authentication JavaScript

document.addEventListener('DOMContentLoaded', async () => {
    // Giriş formu
    const loginForm = document.getElementById('loginForm');
    if (loginForm) {
        loginForm.addEventListener('submit', handleLogin);
    }
    
    // Kayıt formu
    const registerForm = document.getElementById('registerForm');
    if (registerForm) {
        registerForm.addEventListener('submit', handleRegister);
    }
});

async function handleLogin(e) {
    e.preventDefault();
    
    const username = document.getElementById('username').value.trim();
    const password = document.getElementById('password').value;
    const errorDiv = document.getElementById('loginError');
    
    // Hata mesajını temizle
    errorDiv.style.display = 'none';
    
    try {
        // Private key'i yükle veya yeni oluştur
        let publicKey;
        const existingPrivateKey = await CryptoManager.loadPrivateKey();
        
        if (!existingPrivateKey) {
            // Yeni anahtar çifti oluştur
            publicKey = await CryptoManager.generateKeyPair();
        } else {
            // Mevcut public key'i al
            publicKey = localStorage.getItem('publicKey') || '';
            if (!publicKey) {
                // Public key yoksa yeniden oluştur
                publicKey = await CryptoManager.generateKeyPair();
            }
        }
        
        // Public key'i sakla
        localStorage.setItem('publicKey', publicKey);
        
        // Giriş yap
        const response = await API.auth.login({
            username,
            password,
            public_key: publicKey
        });
        
        if (response.success) {
            // Token'ı kaydet
            API.setToken(response.token);
            
            // Kullanıcı bilgilerini sakla
            localStorage.setItem('currentUser', JSON.stringify(response.user));
            
            // Ana sayfaya yönlendir
            window.location.href = 'app.html';
        }
    } catch (error) {
        errorDiv.textContent = error.message;
        errorDiv.style.display = 'block';
    }
}

async function handleRegister(e) {
    e.preventDefault();
    
    const username = document.getElementById('username').value.trim();
    const email = document.getElementById('email').value.trim();
    const displayName = document.getElementById('display_name').value.trim() || username;
    const password = document.getElementById('password').value;
    const confirmPassword = document.getElementById('confirm_password').value;
    const errorDiv = document.getElementById('registerError');
    
    // Hata mesajını temizle
    errorDiv.style.display = 'none';
    
    // Şifre kontrolü
    if (password !== confirmPassword) {
        errorDiv.textContent = 'Şifreler eşleşmiyor';
        errorDiv.style.display = 'block';
        return;
    }
    
    try {
        // Yeni anahtar çifti oluştur
        const publicKey = await CryptoManager.generateKeyPair();
        localStorage.setItem('publicKey', publicKey);
        
        // Kayıt ol
        const response = await API.auth.register({
            username,
            email,
            display_name: displayName,
            password,
            public_key: publicKey
        });
        
        if (response.success) {
            // Token'ı kaydet
            API.setToken(response.token);
            
            // Kullanıcı bilgilerini sakla
            localStorage.setItem('currentUser', JSON.stringify(response.user));
            
            // Ana sayfaya yönlendir
            window.location.href = 'app.html';
        }
    } catch (error) {
        errorDiv.textContent = error.message;
        errorDiv.style.display = 'block';
    }
}




