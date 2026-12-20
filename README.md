# Kişisel IMDb

Node 20+ ile bu klasörde çalışır. Bağımlılıklar eksikse npm ci --ignore-scripts çalıştır.

1. https://www.imdb.com/ratings/ ve https://www.imdb.com/watchlist/ sayfalarından Export ile CSV indir.
2. Dosyaları data/ratings.csv ve data/watchlist.csv olarak kaydet. Tek liste de yeterli. Excel ile yeniden kaydetme.
3. npm run check ile kayıt sayılarını kontrol et. npm test sentetik verilerle bağlantıyı sınar.
4. Yerel MCP istemcisinde stdio komutu olarak node, tek argüman olarak server.mjs dosyasının tam yolunu kullan. Sunucu port açmaz.
5. ChatGPT hesabında destekleniyorsa Secure MCP Tunnel kurulumunda bu stdio komutunu kullan. Kişisel çalışma alanına bağla ve tüneli çalışır tut. ChatGPT Plugins içinde Add custom MCP server üzerinden Tunnel seçip kişisel eklentiyi ekle. Paylaşılan çalışma alanına bağlama. Sunucu kendisine erişen her istemciye aynı listeleri açar.
   https://developers.openai.com/api/docs/guides/secure-mcp-tunnels
   https://developers.openai.com/plugins/deploy/connect-chatgpt

Örnek soru — Puanlarımdan sevdiğim türleri çıkar. Listemden henüz puanlamadığım 100 dakikadan kısa üç film seç.

Her çağrı dosyaları yeniden okur. Güncellemek için CSV dosyalarını yenile. ChatGPT çağırdığı araçların döndürdüğü verileri görür. Puan tarihi izleme tarihi değildir. IMDb ile otomatik eşitleme yoktur.

## Yorumlar, oyuncular ve listeler

TMDB için https://www.themoviedb.org/settings/api üzerinden API Read Access Token al. Sadece anahtarı data/tmdb.token içine düz metin olarak kaydet. Sohbete yapıştırma. Alternatif olarak TMDB_READ_TOKEN ortam değişkeni kullanılabilir.

npm run enrich ile Movie türündeki puanlanmış filmlerin ilk 10 oyuncusunu getir. TMDB film kimliklerini görür, puanlar yerelde eşleşir. CSV yenilendiğinde komutu tekrar çalıştır. İşlenen film kimlikleri atlanır. Oyuncu ortalamaları en az iki ortak film gerektirir. Yönetmenler CSV'deki adla eşleşir.

find_movie ve movie_context arama metnini veya film kimliğini TMDB'ye iletir. Yorumlar varsayılan olarak İngilizce, isteğe göre Türkçe gelir. Sayfa başına ilk 10 yorumun en çok 1200 karakteri değerlendirilir. Yorum bulunmayabilir. Bu örnekler izleyicilerin tamamını temsil etmez.

IMDb veya Letterboxd yorum metnini sohbette paylaşarak anlık değerlendirme isteyebilirsin. Kalıcı olarak saklamak için film kimliğiyle birlikte kaydetmesini iste. save_review ve selected_reviews yerel data/reviews-tt*.json dosyalarını kullanır. Tek başına URL okunmaz. Kayıtlı metinler ChatGPT'ye geri gönderilebilir. Kaynak etiketleri kullanıcı beyanıdır.

add_to_list ve local_lists yerel data/lists.json ile çalışır. Aynı IMDb kimliği bir listeye iki defa eklenmez. CSV yenilemesi bu dosyaları değiştirmez. Tek sunucu örneği çalıştır.

This product uses the TMDB API but is not endorsed or certified by TMDB.
