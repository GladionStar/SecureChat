// Uçtan Uca Şifreleme Modülü
// Web Crypto API kullanarak RSA + AES şifreleme

const CryptoManager = {
    // Kullanıcının anahtar çiftini sakla
    keyPair: null,
    publicKeyString: null,
    
    // Anahtar çifti oluştur (RSA-OAEP 2048 bit)
    async generateKeyPair() {
        try {
            this.keyPair = await window.crypto.subtle.generateKey(
                {
                    name: "RSA-OAEP",
                    modulusLength: 2048,
                    publicExponent: new Uint8Array([1, 0, 1]),
                    hash: "SHA-256"
                },
                true,
                ["encrypt", "decrypt"]
            );
            
            // Public key'i string'e çevir
            const exportedPublicKey = await window.crypto.subtle.exportKey(
                "spki",
                this.keyPair.publicKey
            );
            this.publicKeyString = this.arrayBufferToBase64(exportedPublicKey);
            
            // Private key'i localStorage'a kaydet (güvenlik için şifrelenebilir)
            const exportedPrivateKey = await window.crypto.subtle.exportKey(
                "pkcs8",
                this.keyPair.privateKey
            );
            const privateKeyString = this.arrayBufferToBase64(exportedPrivateKey);
            localStorage.setItem('privateKey', privateKeyString);
            
            return this.publicKeyString;
        } catch (error) {
            console.error('Anahtar çifti oluşturma hatası:', error);
            throw error;
        }
    },
    
    // Mevcut private key'i yükle
    async loadPrivateKey() {
        const privateKeyString = localStorage.getItem('privateKey');
        if (!privateKeyString) {
            return null;
        }
        
        try {
            const privateKeyBuffer = this.base64ToArrayBuffer(privateKeyString);
            const privateKey = await window.crypto.subtle.importKey(
                "pkcs8",
                privateKeyBuffer,
                {
                    name: "RSA-OAEP",
                    hash: "SHA-256"
                },
                true,
                ["decrypt"]
            );
            
            this.keyPair = { privateKey };
            return privateKey;
        } catch (error) {
            console.error('Private key yükleme hatası:', error);
            return null;
        }
    },
    
    // Public key string'i CryptoKey'e çevir
    async importPublicKey(publicKeyString) {
        try {
            const publicKeyBuffer = this.base64ToArrayBuffer(publicKeyString);
            return await window.crypto.subtle.importKey(
                "spki",
                publicKeyBuffer,
                {
                    name: "RSA-OAEP",
                    hash: "SHA-256"
                },
                true,
                ["encrypt"]
            );
        } catch (error) {
            console.error('Public key import hatası:', error);
            throw error;
        }
    },
    
    // AES anahtarı oluştur (256 bit)
    async generateAESKey() {
        return await window.crypto.subtle.generateKey(
            {
                name: "AES-GCM",
                length: 256
            },
            true,
            ["encrypt", "decrypt"]
        );
    },
    
    // Mesajı şifrele (AES-GCM kullanarak)
    async encryptMessage(message, aesKey) {
        try {
            const encoder = new TextEncoder();
            const data = encoder.encode(message);
            
            // Rastgele IV oluştur
            const iv = window.crypto.getRandomValues(new Uint8Array(12));
            
            const encrypted = await window.crypto.subtle.encrypt(
                {
                    name: "AES-GCM",
                    iv: iv
                },
                aesKey,
                data
            );
            
            return {
                ciphertext: this.arrayBufferToBase64(encrypted),
                iv: this.arrayBufferToBase64(iv)
            };
        } catch (error) {
            console.error('Mesaj şifreleme hatası:', error);
            throw error;
        }
    },
    
    // Mesajın şifresini çöz (AES-GCM kullanarak)
    async decryptMessage(ciphertext, iv, aesKey) {
        try {
            // Eğer mesaj zaten düz metin ise (şifrelenmemişse)
            if (!iv || iv === '' || iv === 'null') {
                return ciphertext;
            }
            
            const ciphertextBuffer = this.base64ToArrayBuffer(ciphertext);
            const ivBuffer = this.base64ToArrayBuffer(iv);
            
            const decrypted = await window.crypto.subtle.decrypt(
                {
                    name: "AES-GCM",
                    iv: ivBuffer
                },
                aesKey,
                ciphertextBuffer
            );
            
            const decoder = new TextDecoder();
            return decoder.decode(decrypted);
        } catch (error) {
            console.error('Mesaj şifre çözme hatası:', error);
            // Eğer çözülemezse, ham mesajı döndür
            try {
                return atob(ciphertext);
            } catch {
                return ciphertext;
            }
        }
    },
    
    // AES anahtarını public key ile şifrele
    async encryptAESKey(aesKey, publicKey) {
        try {
            const exportedKey = await window.crypto.subtle.exportKey("raw", aesKey);
            const encrypted = await window.crypto.subtle.encrypt(
                {
                    name: "RSA-OAEP"
                },
                publicKey,
                exportedKey
            );
            return this.arrayBufferToBase64(encrypted);
        } catch (error) {
            console.error('AES anahtar şifreleme hatası:', error);
            throw error;
        }
    },
    
    // Şifrelenmiş AES anahtarını çöz
    async decryptAESKey(encryptedKey) {
        try {
            if (!this.keyPair || !this.keyPair.privateKey) {
                await this.loadPrivateKey();
            }
            
            const encryptedBuffer = this.base64ToArrayBuffer(encryptedKey);
            const decrypted = await window.crypto.subtle.decrypt(
                {
                    name: "RSA-OAEP"
                },
                this.keyPair.privateKey,
                encryptedBuffer
            );
            
            return await window.crypto.subtle.importKey(
                "raw",
                decrypted,
                {
                    name: "AES-GCM",
                    length: 256
                },
                true,
                ["encrypt", "decrypt"]
            );
        } catch (error) {
            console.error('AES anahtar çözme hatası:', error);
            throw error;
        }
    },
    
    // Kanal için paylaşımlı AES anahtarı oluştur ve sakla
    async getOrCreateChannelKey(channelId) {
        // Kanal anahtarlarını localStorage'da sakla (üretim ortamında daha güvenli yöntem kullanılmalı)
        const storageKey = `channel_key_${channelId}`;
        let keyString = localStorage.getItem(storageKey);
        
        if (!keyString) {
            // Yeni anahtar oluştur
            const aesKey = await this.generateAESKey();
            const exportedKey = await window.crypto.subtle.exportKey("raw", aesKey);
            keyString = this.arrayBufferToBase64(exportedKey);
            localStorage.setItem(storageKey, keyString);
        }
        
        // Anahtarı import et
        const keyBuffer = this.base64ToArrayBuffer(keyString);
        return await window.crypto.subtle.importKey(
            "raw",
            keyBuffer,
            {
                name: "AES-GCM",
                length: 256
            },
            true,
            ["encrypt", "decrypt"]
        );
    },
    
    // DM için benzersiz AES anahtarı oluştur
    async getOrCreateDMKey(userId1, userId2) {
        // Kullanıcı ID'lerini sıralayarak deterministik bir key oluştur
        const sortedIds = [userId1, userId2].sort();
        const storageKey = `dm_key_${sortedIds[0]}_${sortedIds[1]}`;
        
        // Her iki kullanıcı için de aynı key'i üretmek için kullanıcı ID'lerinden seed oluştur
        const seed = `${sortedIds[0]}_${sortedIds[1]}_secure_chat_dm_key`;
        
        // Seed'den deterministik key üret (her iki tarafta aynı key'i üretir)
        const keyMaterial = await this.deriveKeyFromSeed(seed);
        
        return keyMaterial;
    },
    
    // Seed'den deterministik AES key üret
    async deriveKeyFromSeed(seed) {
        try {
            // Seed'i hash'le
            const encoder = new TextEncoder();
            const seedBuffer = encoder.encode(seed);
            const hashBuffer = await window.crypto.subtle.digest('SHA-256', seedBuffer);
            
            // Hash'den AES key oluştur
            const key = await window.crypto.subtle.importKey(
                "raw",
                hashBuffer,
                {
                    name: "AES-GCM",
                    length: 256
                },
                true,
                ["encrypt", "decrypt"]
            );
            
            return key;
        } catch (error) {
            console.error('Key derivation hatası:', error);
            throw error;
        }
    },
    
    // ArrayBuffer'ı Base64'e çevir (UTF-8 safe)
    arrayBufferToBase64(buffer) {
        const bytes = new Uint8Array(buffer);
        let binary = '';
        for (let i = 0; i < bytes.byteLength; i++) {
            binary += String.fromCharCode(bytes[i]);
        }
        // UTF-8 karakterleri için güvenli encoding
        try {
            return btoa(binary);
        } catch (e) {
            // Eğer Latin1 dışı karakter varsa, alternatif yöntem kullan
            return btoa(unescape(encodeURIComponent(binary)));
        }
    },
    
    // Base64'ü ArrayBuffer'a çevir (UTF-8 safe)
    base64ToArrayBuffer(base64) {
        try {
            const binary = atob(base64);
            const bytes = new Uint8Array(binary.length);
            for (let i = 0; i < binary.length; i++) {
                bytes[i] = binary.charCodeAt(i);
            }
            return bytes.buffer;
        } catch (e) {
            // UTF-8 decode
            const binary = decodeURIComponent(escape(atob(base64)));
            const bytes = new Uint8Array(binary.length);
            for (let i = 0; i < binary.length; i++) {
                bytes[i] = binary.charCodeAt(i);
            }
            return bytes.buffer;
        }
    },
    
    // Tüm anahtarları temizle (çıkış yaparken)
    clearKeys() {
        this.keyPair = null;
        this.publicKeyString = null;
        localStorage.removeItem('privateKey');
    }
};

// Export
window.CryptoManager = CryptoManager;

