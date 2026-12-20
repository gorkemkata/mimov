# Mimov

Node 20+ ile bu klasörde çalışır. Bağımlılıklar eksikse npm ci --ignore-scripts çalıştır.

1. IMDb profil menüsündeki Your Ratings ve Watchlist sayfalarından Export ile CSV indir.
2. Dosyaları data/ratings.csv ve data/watchlist.csv olarak kaydet. Tek liste de yeterli. Excel ile yeniden kaydetme.
3. npm run check ile kayıt sayılarını kontrol et. npm test sentetik verilerle bağlantıyı sınar.
4. Yerel MCP istemcisinde stdio komutu olarak node, tek argüman olarak server.mjs dosyasının tam yolunu kullan. Sunucu port açmaz.
5. ChatGPT hesabında destekleniyorsa Secure MCP Tunnel kurulumunda bu stdio komutunu kullan. Kişisel çalışma alanına bağla ve tüneli çalışır tut. ChatGPT Plugins içinde Add custom MCP server üzerinden Tunnel seçip kişisel eklentiyi ekle. Paylaşılan çalışma alanına bağlama. Sunucu kendisine erişen her istemciye aynı listeleri açar.
   https://developers.openai.com/api/docs/guides/secure-mcp-tunnels
   https://developers.openai.com/plugins/deploy/connect-chatgpt

Örnek soru — Puanlarımdan sevdiğim türleri çıkar. Listemden henüz puanlamadığım 100 dakikadan kısa üç film seç.

Her çağrı dosyaları yeniden okur. Güncellemek için CSV dosyalarını yenile. ChatGPT çağırdığı araçların döndürdüğü verileri görür. Puan tarihi izleme tarihi değildir. Sunucu IMDb hesabına giriş yapmaz.

## Yorumlar, oyuncular ve listeler

TMDB için https://www.themoviedb.org/settings/api üzerinden API Read Access Token al. Sadece anahtarı data/tmdb.token içine düz metin olarak kaydet. Sohbete yapıştırma. Alternatif olarak TMDB_READ_TOKEN ortam değişkeni kullanılabilir.

npm run enrich ile puanların ve izleme listendeki film ve diziler için ilk 10 oyuncuyu ve seçili ekip üyelerini getir. Oyunlar atlanır. TMDB film kimliklerini görür, puanlar yerelde eşleşir. CSV yenilendiğinde komutu tekrar çalıştır. İşlenen film kimlikleri atlanır. Oyuncu ortalamaları en az iki ortak film gerektirir. Yönetmenler CSV'deki adla eşleşir.

find_movie ve movie_context arama metnini veya film kimliğini TMDB'ye iletir. Yorumlar varsayılan olarak İngilizce, isteğe göre Türkçe gelir. Sayfa başına ilk 10 yorumun en çok 1200 karakteri değerlendirilir. Yorum bulunmayabilir. Bu örnekler izleyicilerin tamamını temsil etmez.

IMDb veya Letterboxd yorum metnini sohbette paylaşarak anlık değerlendirme isteyebilirsin. Kalıcı olarak saklamak için film kimliğiyle birlikte kaydetmesini iste. save_review ve selected_reviews yerel data/reviews-tt*.json dosyalarını kullanır. Tek başına URL okunmaz. Kayıtlı metinler ChatGPT'ye geri gönderilebilir. Kaynak etiketleri kullanıcı beyanıdır.

add_to_list ve local_lists yerel data/lists.json ile çalışır. Aynı IMDb kimliği bir listeye iki defa eklenmez. CSV yenilemesi bu dosyaları değiştirmez. Tek sunucu örneği çalıştır.

This product uses the TMDB API but is not endorsed or certified by TMDB.

## Kişisel öneriler

- npm run refresh yeni IMDb dışa aktarımlarını Downloads klasöründe arar. Belirli bir klasör için npm run refresh -- "klasör" kullan. Dosya adları ratings.csv ve watchlist.csv olmalı. Aynı adın numaralı kopyaları da desteklenir. Mevcut kayıtların %80’inden azı yeni dosyadaysa içe aktarma durur. Önceki sürüm data altında saklanır. IMDb parolanı projeye ekleme.
- npm run enrich yeni başlıkların IMDb kimliklerini TMDB ile paylaşır. Kontrol noktaları data/credits.json içine kaydedilir. Eşleşmeyenler sonraki çalıştırmada yeniden denenir.
- npm run profile yerel data/profile.json dosyasını yeniler. Öneriler özellikle Movie türünü kullanır. Tür, yönetmen, senarist ve oyuncu puan ortalamaları az örnekte genel ortalamaya yaklaştırılır. Değerlendirme puan tarihine göre en son yaklaşık %20 üzerinde mutlak hatayı ölçer. Puanlanmamış başlıklar izlenmiş olabilir.
- npm run verify yerel MCP okuma testini çalıştırır. npm run verify -- --live TMDB oturumunu ve ilk üç önerinin yorumlarını da sınar. Hesapta değişiklik yapmaz.

## TMDB hesabı ve özel bağlantı

npm run tmdb:login ile tarayıcıda izin sayfasını aç. Onaydan sonra npm run tmdb:finish çalıştır. data/session.json özel bir erişim bilgisi içerir. Erişimi TMDB hesap ayarlarından iptal edebilirsin. TMDB araçları puan, favori, izleme listesi ve film listelerinde değişiklik yapabilir. Yeni TMDB listeleri herkese açık olabilir. IMDb kayıtları otomatik olarak TMDB hesabına aktarılmaz.

Windows için resmi OpenAI tunnel-client paketini data/tunnel klasörüne aç. Kişisel ChatGPT çalışma alanına bağlı bir tünel oluştur. PowerShell ile proje klasöründe ./connect.ps1 çalıştır ve istendiğinde tünel kimliğini ve Tunnels Read + Use izinli çalışma anahtarını gir. Yönetici anahtarı kullanma. Anahtarı sohbete veya dosyaya yapıştırma. Pencere açıkken ChatGPT Plugins içinden özel MCP sunucusu ekle ve Tunnel seç. Bu tek kullanıcılı sunucu kendi erişim denetimini yapmaz. Yalnızca kişisel çalışma alanında kullan ve yazma araçları için onayları açık bırak.

https://platform.openai.com/settings/organization/tunnels
https://github.com/openai/tunnel-client/releases/latest

## Windows arka plan görevi

PowerShell 7 ile ./setup-key.ps1 çalıştır. Yalnızca Tunnels Read + Use yetkili anahtar, Windows kullanıcı hesabına bağlı DPAPI ile %LOCALAPPDATA%\Mimov\runtime.dpapi dosyasına şifreli kaydedilir. Aynı Windows kullanıcısı olarak çalışan yazılımlar bu anahtarı çözebilir. Tünel kimliğini data/tunnel.id dosyasına kaydet.

./install-startup.ps1 aynı adlı zamanlanmış görevi kurar veya günceller. Oturum açıldığında görünmeden başlar. Windows dakikada bir görevi kontrol eder. Görev ve dosya kilidi aynı anda ikinci bir yönetici sürecinin çalışmasını önler. Tünel kapanırsa yönetici yeniden açar. Node sunucusu kapanırsa tunnel-client yeniden başlatır. Otomatik başlatma etkinken ./connect.ps1 mevcut görevi kullanır. npm start ayrı bir geliştirme sunucusudur.

Görevin adı Mimov - tunnel and app. Çalışma durumu %LOCALAPPDATA%\Mimov\status.txt altında tutulur. Bilgisayar kapalıyken, uyurken veya kullanıcı oturumu kapalıyken bağlantı kullanılamaz. PowerShell 7 ya da proje yolu değişirse kurulum komutunu yeniden çalıştır.

## Film ve dizi sohbet hafızası

ChatGPT içinde eklentinin araçlarını yenile ve skills/mimov/SKILL.md dosyasındaki beceriyi kişisel hesabına kur. Araç seçimi ChatGPT’ye bağlıdır. Sunucu sohbetleri kendi başına tarayamaz. Sunucuya aktarılan notlar data/screen-memory.json içinde düz metin olarak saklanır. Git bu dosyayı yok sayar. Yerel not silme ChatGPT sohbetini silmez. IMDb dışa aktarımları yenilenince notlar korunur.

- recall_screen_history bir konuyu ya da yakın geçmişi okur.
- remember_screen_discussion kısa notları kaydeder ve önceki bağlamı da döndürür. İzleme durumu ve görüş birbirinden bağımsızdır.
- forget_screen_notes yalnızca belirtilen not kimliklerini siler.
- Öneri puanları IMDb verilerine dayanır. Sohbetteki açık tercihleri sıralamada değerlendirmesi için ChatGPT’ye ayrıca gönderir. Eşleşmesi kesin olan izlenmiş, izlenmekte olan, ara verilmiş, bırakılmış ve beğenilmemiş filmleri öneri havuzundan çıkarır.
