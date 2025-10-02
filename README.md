# SecureChat - Uçtan Uca Şifreli Mesajlaşma Platformu

Discord benzeri, tam özellikli bir uçtan uca şifreli mesajlaşma platformu. HTML, PHP, JavaScript, CSS ve SQL kullanılarak geliştirilmiştir.

## 🔐 Özellikler

### Güvenlik
- **Uçtan Uca Şifreleme (E2EE)**: RSA-OAEP (2048-bit) + AES-GCM (256-bit)
- **Web Crypto API**: Tarayıcı tabanlı güvenli şifreleme
- **Güvenli Oturum Yönetimi**: Token tabanlı kimlik doğrulama
- **Şifreli Mesaj Depolama**: Tüm mesajlar şifreli olarak veritabanında saklanır

### Mesajlaşma
- **Direkt Mesajlaşma (DM)**: Arkadaşlarınızla özel şifreli sohbet
- **Sunucu Kanalları**: Grup sohbetleri için metin kanalları
- **Gerçek Zamanlı Güncelleme**: 5 saniyede bir otomatik mesaj yenileme
- **Mesaj Düzenleme ve Silme**: Gönderilen mesajları düzenleyebilme
- **Mesaj Geçmişi**: Sayfalanmış mesaj yükleme

### Sunucu Yönetimi
- **Sunucu Oluşturma**: Kendi topluluğunuzu oluşturun
- **Davet Sistemi**: Benzersiz davet kodları ile kullanıcı davet etme
- **Kanal Yönetimi**: Metin ve ses kanalları oluşturma
- **Rol Sistemi**: Owner, Admin ve Member rolleri
- **Üye Yönetimi**: Sunucu üyelerini görüntüleme

### Arkadaşlık Sistemi
- **Arkadaş Ekleme**: Kullanıcı adı ile arama ve arkadaş ekleme
- **Arkadaşlık İstekleri**: Gelen ve giden istekleri yönetme
- **Durum Göstergeleri**: Online, Away, Busy, Offline durumları
- **Arkadaş Listesi**: Online ve tüm arkadaşları görüntüleme

### Kullanıcı Profili
- **Profil Yönetimi**: Görünen isim, email güncelleme
- **Şifre Değiştirme**: Güvenli şifre güncelleme
- **Avatar Sistemi**: Kullanıcı profil resimleri
- **Durum Güncelleme**: Manuel durum değiştirme

### Gelişmiş Ayarlar
- **Kullanıcı Ayarları**: Kapsamlı profil ve hesap ayarları sayfası
- **Gizlilik Ayarları**: Profil görünürlüğü, online durum, okundu bilgisi
- **Görünüm Ayarları**: Tema seçimi (koyu/açık), yazı boyutu, kompakt mod
- **Bildirim Ayarları**: Masaüstü bildirimleri, bildirim tercihleri
- **Şifreleme Ayarları**: Anahtar yönetimi, güvenlik kodu doğrulama
- **Sunucu Ayarları**: Sunucu özelleştirme, rol yönetimi, üye yönetimi, davet sistemi

### Gelişmiş Özellikler
- **Gerçek Zamanlı Arama**: Kullanıcı arama sırasında otomatik sonuç güncelleme
- **Toast Bildirimleri**: Kullanıcı dostu bildirim sistemi
- **Sunucu Yönetim Paneli**: Detaylı sunucu ayarları modal'ı
- **Arkadaş Durum Kontrolü**: Arama sonuçlarında arkadaş durumu gösterimi
- **Responsive Tasarım**: Mobil ve tablet uyumlu arayüz

## 📋 Gereksinimler

- **Web Sunucusu**: Apache veya Nginx (XAMPP önerilir)
- **PHP**: 7.4 veya üzeri
- **MySQL**: 5.7 veya üzeri
- **Modern Tarayıcı**: Chrome, Firefox, Safari, Edge (Web Crypto API desteği gerekli)

## 🚀 Kurulum

### 1. Dosyaları Yerleştirin
```bash
# XAMPP kullanıyorsanız
C:\xampp\htdocs\
```

### 2. Veritabanını Oluşturun
```sql
-- MySQL'e bağlanın ve database.sql dosyasını çalıştırın
mysql -u root -p < database.sql
```

Veya phpMyAdmin kullanarak:
1. phpMyAdmin'i açın (http://localhost/phpmyadmin)
2. "Import" sekmesine gidin
3. `database.sql` dosyasını seçin ve import edin

### 3. Veritabanı Bağlantısını Yapılandırın
`config.php` dosyasını açın ve gerekirse ayarları düzenleyin:
```php
define('DB_HOST', 'localhost');
define('DB_USER', 'root');
define('DB_PASS', '');
define('DB_NAME', 'secure_chat');
```

### 4. Assets Klasörünü Oluşturun
```bash
mkdir assets
```
`assets` klasörüne `default-avatar.png` ve `default-server.png` dosyalarını ekleyin.

### 5. Web Sunucusunu Başlatın
XAMPP kullanıyorsanız:
1. XAMPP Control Panel'i açın
2. Apache ve MySQL'i başlatın

### 6. Uygulamayı Açın
Tarayıcınızda şu adresi açın:
```
http://localhost/
```

## 📖 Kullanım

### Kayıt Olma
1. Ana sayfada "Kayıt Olun" linkine tıklayın
2. Kullanıcı adı, email ve şifre girin
3. Kayıt butonuna tıklayın
4. Otomatik olarak RSA anahtar çifti oluşturulur

### Giriş Yapma
1. Kullanıcı adı/email ve şifrenizi girin
2. Giriş yapın
3. Private key otomatik olarak yüklenir

### Arkadaş Ekleme
1. Sol üstteki DM ikonuna tıklayın
2. "Arkadaş Ekle" sekmesine gidin
3. Kullanıcı adını arayın ve "Ekle" butonuna tıklayın
4. Karşı taraf isteği kabul ettiğinde arkadaş listesine eklenirsiniz

### Direkt Mesajlaşma
1. Arkadaş listesinden bir arkadaşınıza tıklayın
2. Mesaj kutusuna mesajınızı yazın
3. Enter veya "Gönder" butonuna basın
4. Mesajlar otomatik olarak şifrelenir

### Sunucu Oluşturma
1. Sol alttaki "+" butonuna tıklayın
2. "Tamam" seçerek yeni sunucu oluşturma penceresini açın
3. Sunucu adı ve açıklama girin
4. Sunucu oluşturulur ve davet kodu gösterilir

### Sunucuya Katılma
1. Sol alttaki "+" butonuna tıklayın
2. "İptal" seçerek sunucuya katılma penceresini açın
3. Davet kodunu girin
4. "Katıl" butonuna tıklayın

### Kanal Oluşturma
1. Bir sunucuya girin
2. "+ Kanal Ekle" butonuna tıklayın
3. Kanal adı ve tipi seçin
4. "Oluştur" butonuna tıklayın

## 🔒 Güvenlik Detayları

### Şifreleme Mimarisi
1. **Kayıt/Giriş**: Kullanıcı için RSA-2048 anahtar çifti oluşturulur
2. **Mesaj Şifreleme**: Her mesaj AES-256-GCM ile şifrelenir
3. **Anahtar Yönetimi**: 
   - Kanal mesajları için paylaşımlı AES anahtarı
   - DM'ler için kullanıcı çifti bazlı AES anahtarı
4. **Depolama**: Yalnızca şifreli mesajlar ve IV değerleri veritabanında saklanır

### Güvenlik Notları
- Private key'ler localStorage'da saklanır (üretim ortamında daha güvenli yöntem önerilir)
- HTTPS kullanımı şiddetle tavsiye edilir
- Düzenli olarak güvenlik güncellemeleri yapın
- Güçlü şifreler kullanın

## 📁 Dosya Yapısı

```
.
├── index.html              # Giriş sayfası
├── register.html           # Kayıt sayfası
├── app.html               # Ana uygulama sayfası
├── settings.html          # Ayarlar sayfası
├── config.php             # Veritabanı ve genel yapılandırma
├── database.sql           # Veritabanı şeması
├── .htaccess              # Apache yapılandırması
├── README.md              # Proje dokümantasyonu
├── INSTALL.md             # Detaylı kurulum rehberi
├── CHANGELOG.md           # Değişiklik günlüğü
├── api/
│   ├── auth.php          # Kimlik doğrulama API
│   ├── users.php         # Kullanıcı API
│   ├── friends.php       # Arkadaşlık API
│   ├── servers.php       # Sunucu yönetimi API
│   └── messages.php      # Mesajlaşma API
├── js/
│   ├── crypto.js         # Uçtan uca şifreleme modülü
│   ├── api.js            # API iletişim modülü
│   ├── auth.js           # Kimlik doğrulama JavaScript
│   ├── app.js            # Ana uygulama JavaScript
│   └── settings.js       # Ayarlar sayfası JavaScript
├── css/
│   └── style.css         # Kapsamlı stil dosyası (Discord benzeri)
└── assets/               # Avatar ve icon'lar
    ├── default-avatar.png
    ├── default-server.png
    └── README.md
```

## 🎨 Özelleştirme

### Renk Teması
`css/style.css` dosyasındaki CSS değişkenlerini düzenleyerek renk temasını özelleştirebilirsiniz:
```css
:root {
    --bg-primary: #36393f;
    --bg-secondary: #2f3136;
    --accent-color: #5865f2;
    /* ... */
}
```

### Polling Süresi
`js/app.js` dosyasında mesaj yenileme süresini değiştirebilirsiniz:
```javascript
messagePollingInterval = setInterval(() => {
    // ...
}, 5000); // 5000 ms = 5 saniye
```

## 🐛 Bilinen Sorunlar ve Sınırlamalar

- Real-time WebSocket desteği yok (polling kullanılıyor)
- Dosya paylaşımı özelliği yok
- Ses/görüntülü arama özelliği yok
- Mobil uygulama yok (responsive web tasarım mevcut)
- Grup şifreleme anahtarı dağıtımı basitleştirilmiş (üretim ortamı için Signal Protocol önerilir)

## 🔮 Gelecek Özellikler

- [ ] WebSocket ile gerçek zamanlı mesajlaşma
- [ ] Dosya ve medya paylaşımı
- [ ] Emoji ve reaksiyon sistemi
- [ ] Mesaj araması
- [ ] Bildirim sistemi
- [ ] 2FA (İki faktörlü kimlik doğrulama)
- [ ] Ses kanalları için WebRTC desteği
- [ ] Mobil uygulama (React Native)

## 📝 Lisans

Bu proje eğitim amaçlı oluşturulmuştur. Kendi sorumluluğunuzda kullanın.

## 🤝 Katkıda Bulunma

Bu proje açık kaynak değildir, ancak önerilerinizi paylaşabilirsiniz.

## ⚠️ Uyarı

Bu uygulama eğitim amaçlıdır. Üretim ortamında kullanmadan önce:
- Kapsamlı güvenlik denetimi yapın
- HTTPS kullanın
- Güvenli anahtar yönetimi sistemi entegre edin
- Rate limiting ekleyin
- Input validasyonu ve XSS koruması güçlendirin
- CSRF token'ları ekleyin
- Profesyonel bir güvenlik uzmanına danışın

## 📞 Destek

Sorularınız için sistem loglarını kontrol edin:
- Tarayıcı Console (F12)
- PHP Error Log
- MySQL Error Log

---

**Güvenli sohbetler! 🔐**
