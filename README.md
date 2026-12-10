# FenoWAT v2.0 — Modern Çapraz Platform Web Yönetim Merkezi

**FenoWAT (Web Administration Tool)**, Windows, Linux ve macOS sistemlerini masaüstü veya mobil (Android/iOS PWA) tarayıcı üzerinden gerçek zamanlı izlemenizi ve güvenle yönetmenizi sağlayan modern, modüler bir uzaktan yönetim merkezidir.

Node.js (Express 5 + Socket.io 4) katmanlı backend mimarisi ve React 19 + Vite + Tailwind CSS v4 ile geliştirilmiş rafine **Obsidian & Crimson** arayüzü ile sıfır native derleme gerektirmeden tek komutla çalışır.

---

## Öne Çıkan Özellikler

### Tasarım ve Kullanıcı Deneyimi
- **Obsidian & Crimson Tasarım Sistemi**: Karanlık ve Aydınlık tema geçişi, yüksek kontrastlı tipografi (`Plus Jakarta Sans` + `JetBrains Mono`) ve sıfır görsel karmaşa.
- **4 Değiştirilebilir Çalışma Düzeni** (tercih tarayıcıda saklanır):
  1. **Uygulama Kabuğu (App Shell — Varsayılan)**: Masaüstünde daraltılabilir sol menü + canlı üst telemetri çubuğu, mobilde alt navigasyon (Bottom Nav) ve tüm modüller çekmecesi.
  2. **Bento Panel (Bento Grid)**: Tüm modülleri tek sayfada hızlı atlama çubuğu ve tek tık odaklanma (expand) desteğiyle görüntüler.
  3. **Üst Sekmeler (Top Tabs)**: Sol kenar çubuğu olmadan maksimum yatay çalışma alanı.
  4. **Bölünmüş Çalışma Alanı (Split Workspace)**: Solda canlı telemetri + akıllı terminal sabit kalırken sağda diğer araçlar arasında geçiş.
- **Çift Dil Desteği (TR / EN)**: Varsayılan Türkçe, üst çubuktan tek tıkla İngilizce geçişi.
- **Hızlı Komut Paleti (`Ctrl+K`)**: Modüller, temalar, düzenler ve güvenlik modu arasında klavyeden anında geçiş.
- **Tam PWA & Mobil Optimizasyon**: `manifest.json`, özel SVG uygulama ikonları, çevrimdışı durum ekranlı Service Worker, uygulama içi QR bağlantı paylaşım penceresi ve **Veri Tasarrufu (Low Bandwidth)** modu.

### Güvenlik ve Erişim Kontrolü
- **PIN / Parola + HMAC-SHA256 Oturumlar**: `.env` içinde sabit parola tanımlanabilir veya boş bırakıldığında her açılışta kriptografik 8 karakterli PIN otomatik üretilir.
- **Tek Kullanımlık QR Oturum Token'ı**: Sunucu konsolundaki veya uygulama içindeki QR kod 5-15 dakikalık tek kullanımlık token içerir; telefonunuzla taradığınızda şifre yazmadan güvenle giriş yapılır ve token anında geçersiz kılınır.
- **Salt Okunur (İzleme) vs Tam Yetki Modu**: Sunucu tarafında zorunlu kılınan güvenlik modu; Salt Okunur modda tüm komut çalıştırma, dosya yazma/silme, süreç sonlandırma ve güç işlemleri HTTP 403 / Socket engeliyle kilitlenir.
- **Denetim Kayıtları (Audit Log) & Oturum Yönetimi**: Giriş denemeleri, komutlar, dosya işlemleri ve güvenlik değişiklikleri `data/audit.json` dosyasında kalıcı olarak kaydedilir, filtrelenebilir ve JSON olarak dışa aktarılabilir.
- **Girdi Doğrulama & Korumalar**: Brute-force login hız sınırlaması, `Helmet` güvenlik başlıkları, `execFile` ile komut enjeksiyonu koruması, `FENOWAT_FILE_ROOT` ile dizin sınırı (path traversal koruması) ve yüksek riskli komutlar için çift onay.

### Yönetim Modülleri
1. **Genel Bakış (Overview)**: Canlı CPU/RAM/Ağ/Disk KPI kartları, mini sparkline grafikleri, disk doluluk durumu ve son denetim kayıtları.
2. **Canlı Sistem Telemetrisi**: Duraklatılabilir gerçek zamanlı SVG zaman serisi grafikleri (CPU toplam + çekirdek bazlı, RAM & Swap, Ağ Rx/Tx, Disk Okuma/Yazma, CPU sıcaklığı), yenileme aralığı seçimi ve yapılandırılabilir uyarı eşikleri.
3. **Sistem & Donanım Envanteri**: Genel, Donanım (Anakart, BIOS, GPU, Monitör, Batarya), Depolama, Ağ Arayüzleri ve Önbellek detayları.
4. **Akıllı Streaming Terminal**: Sıfır native C++ derlemesiyle (`child_process.spawn`) çoklu sekme, kalıcı `cd` dizin takibi, ANSI renk desteği, çalışan komutu durdurma (`Ctrl+C`), komut geçmişi (`↑`/`↓`), kalıcı özel hızlı makrolar ve tehlikeli komut uyarı onayı.
5. **Tam Özellikli Dosya Gezgini**: Tıklanabilir klasörler, breadcrumb yol çubuğu, arama/sıralama, sürükle-bırak çoklu dosya yükleme (Upload), tek tık indirme (Download), resim ve metin/kod önizleme, dahili metin düzenleyici, klasör oluşturma, yeniden adlandırma ve silme.
6. **Ekran Görüntüsü & Canlı Önizleme**: Çoklu monitör seçimi, PNG/JPEG formatı, otomatik yenileme (canlı önizleme) modu, tam ekran yakınlaştırma ve indirme (grafik oturumu olmayan headless Linux sunucularda güvenli bilgilendirme).
7. **Süreç Yöneticisi & Sistem Servisleri**: Aranabilir ve CPU/RAM/PID'e göre sıralanabilir süreç tablosu, onaylı tek tık süreç sonlandırma ve çapraz platform sistem servisleri listesi.
8. **Ağ İzleme & Tanılama**: Yapılandırılmış yerel ağ cihazları (ARP), aktif bağlantılar ve açık portlar, interaktif Ping testi ve dahili TCP Port Tarayıcı.
9. **Çapraz Platform Sistem Araçları**:
   - **Sistem Günlükleri**: Linux (`journalctl`/syslog), Windows (Event Log) ve macOS (Unified Log) log görüntüleyici.
   - **Ortam Değişkenleri**: Hassas anahtarları otomatik maskeleyen ve tek tıkla gösterebilen arama tablosu.
   - **Güç & Oturum Kontrolleri**: Ekranı kilitle, uyku, yeniden başlat, kapat (çift yazılı onay korumalı).
   - **Windows Registry Gezgini**: Windows sistemlerde yapılandırılmış kayıt defteri okuma ve hızlı kısayollar.
10. **Pano (Clipboard) Eşitleme**: Telefon ile hedef bilgisayar arasında tek dokunuşla metin kopyalama/aktarma.
11. **Zamanlanmış Görevler (Cron)**: Kalıcı Cron görevleri oluşturma, aktif/pasif yapma, anında çalıştırma ve çalıştırma geçmişini izleme.
12. **Güvenlik & Denetim Logu**: Güvenlik modu geçişi, canlı uyarı eşikleri, aktif oturum sonlandırma ve denetim kaydı dışa aktarma.

---

## Proje Mimarisi

```text
FenoWAT/
├── server.js                     # Başlangıç noktası (ilk açılışta dist yoksa otomatik derler, QR + PIN basar)
├── .env.example                  # Örnek ortam değişkenleri
├── package.json                  # Script'ler: start, dev, build, test
├── src/                          # Modüler Node.js Backend
│   ├── app.js                    # Express + HTTP/HTTPS + Socket.io uygulama fabrikası
│   ├── config/index.js           # .env yapılandırması ve otomatik PIN üretimi
│   ├── store/jsonStore.js        # Atomik yerel JSON kalıcı depolama (data/)
│   ├── security/                 # HMAC auth, tek kullanımlık QR, middleware, girdi doğrulayıcılar
│   ├── services/                 # system, process, file, terminal, screenshot, network, tools, clipboard, scheduler
│   ├── routes/api.js             # Tüm korumalı REST API uç noktaları
│   └── sockets/index.js          # Kimlik doğrulamalı canlı telemetri ve streaming terminal
├── client/                       # React 19 + Vite + Tailwind CSS v4 Frontend
│   ├── public/                   # PWA manifest.json, sw.js, SVG ikonlar
│   └── src/
│       ├── i18n/                 # TR / EN çeviri sözlüğü
│       ├── context/              # AppContext ve SocketContext
│       └── components/           # Login, 4 Layout, UI bileşenleri ve 12 Yönetim Modülü
└── tests/                        # Otomatik birim & entegrasyon testleri (node --test)
```

---

## Kurulum ve Çalıştırma

### Gereksinimler
- **Node.js v18+** (v20 / v22 önerilir)
- **npm**

### Hızlı Başlangıç
```bash
git clone https://github.com/fenokingtr/FenoWAT.git
cd FenoWAT
npm install
npm start
```

> `npm start` çalıştırıldığında `dist/` derlemesi yoksa otomatik olarak frontend'i derler, ardından sunucuyu başlatır ve konsolda **Erişim PIN'i**, **LAN adresleri** ve **Android tek tık giriş QR kodunu** görüntüler.

### Geliştirme Modu (Backend + Vite HMR)
```bash
npm run dev
```

### Üretim Derlemesi & Testler
```bash
npm run build   # Frontend üretim derlemesi (dist/)
npm test        # 14 güvenlik, kalıcı depolama ve API/Socket.io entegrasyon testi
```

---

## Yapılandırma (`.env`)

`.env.example` dosyasını `.env` olarak kopyalayıp özelleştirebilirsiniz:

| Değişken | Varsayılan | Açıklama |
| --- | --- | --- |
| `PORT` | `3000` | Sunucu portu |
| `HOST` | `0.0.0.0` | Dinlenecek ağ arayüzü |
| `FENOWAT_PASSWORD` | *(otomatik PIN)* | Sabit erişim parolası/PIN |
| `FENOWAT_SESSION_SECRET` | *(rastgele)* | HMAC-SHA256 oturum imzalama anahtarı |
| `FENOWAT_READONLY` | `false` | `true` ise sunucu Salt Okunur modda başlar |
| `FENOWAT_FILE_ROOT` | *(boş)* | Belirtilirse Dosya Gezgini ve Terminal bu dizinle sınırlandırılır |
| `FENOWAT_MAX_UPLOAD_MB` | `50` | Maksimum dosya yükleme boyutu (MB) |
| `HTTPS_CERT` / `HTTPS_KEY` | *(boş)* | İsteğe bağlı TLS/HTTPS sertifika dosya yolları |

---

## Sorumluluk Reddi

Bu yazılım yalnızca kendi sistemlerinizi veya açık yetkiniz bulunan sistemleri yönetmek ve eğitim amaçlı kullanım içindir. Yetkisiz sistemlere karşı kullanımı yasadışıdır.

## Lisans

[ISC / LICENSE](./LICENSE)
