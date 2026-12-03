# Flow infographic images for LinkedIn posts

Added 2026-12-03 at Cenk's request. Make infographic images for posts with Google Flow
(Claude in Chrome, Cenk's signed-in Google account).

Schedule (Cenk, 2026-12-03): from Tuesday 2026-12-08, every TUESDAY and THURSDAY post (10:00 and 16:00)
gets its image from Flow. `~/.hermes/scripts/linkedin_gunluk_post.py` (`flow_day`) adds `--chrome` and
`IMAGE=flow`; `prompts/gunluk-geo-post.md` step 6F does the work and falls back to the HTML card on any
problem. The two styles take turns by slot (Cenk, 2026-12-03): 10:00 = cinematic flat (3:4),
16:00 = photo desk (16:9); wrapper `FLOW_STYLE`. Flow-day posts never auto-publish: they wait for Cenk's Telegram press, so he sees the image.
Cenk gave a standing OK for the 1K download on those runs (this replaces item 3 of the "Yapma listesi"
below for scheduled runs only). Other days: on request only.

Status (Cenk, 2026-12-03): this is an ALTERNATIVE image method next to the approved card template
(`card.html`, see memory post-card-cinematic-flat-approved). Download size: always "1K Orijinal boyut"
(896x1200 for 3:4). Do not pick 2K (upscaled) or 4K. First accepted example:
`data/flow-infografik/2026-12-03-blueprint.jpg` (two text edits in Flow were needed).

Text fixes: use the image's "Neyi değiştirmek istiyorsunuz?" edit field with the exact Turkish
text per module ("Keep the same layout... change ONLY these texts"). One fix per round works best.
Read small words in a close zoom: a downscaled view can show false typos (e.g. "ChatGbt").

## Main style: cinematic flat (Cenk, 2026-12-03)
Use the "Cinematic flat template" below for every Flow image by default. First accepted example:
`data/flow-infografik/2026-12-03-sinematik.jpg` (right on the first try, no text edits).
Use the three styles below only when Cenk asks for a different look.

## Other styles (only on request, then take them in turn)
The allowed styles are the three FLAT 2D styles in `src/services/optimizer.ts` (`stylePool`).
3D / floating / glowing-perspective styles are banned for good (see memory infographic-style-flat2d-only).

1. blueprint: "Corporate Engineering Blueprint". Deep navy background, clinical white architectural lines, precise technical measurements.
2. minimalist: "Modern Enterprise Board". Clean white/grey background, structured grid layout, premium typography, gold accent connectors.
3. editorial: "Premium Dark Editorial Board". Deep charcoal #121212, modular zones with thin dividers, pastel salmon-orange, cream-white text, muted purple and sage green, line-art icons, sans-serif type.

The next style is in `data/flow-infografik-sira.json` (`{"next": "blueprint"}`). After a good image, move it to the next style in the list (editorial wraps to blueprint).

## Prompt template
Fill `<TITLE>` and 4-6 `<MODULES>` (label + one short fact each) from the post text only. Do not add numbers that are not in the post.

```
Flat 2D infographic board about "<TITLE>". All text in TURKISH, short and spelled correctly.
ABSOLUTELY NO 3D: no perspective, no depth, no floating or elevated modules, no 3D tubes, bevels or glow. Modules sit flat side by side, like a clean Figma/Notion board.
<STYLE LINE from the list above>
Modules: <MODULES>
Each module: a header, 2-3 short bullet points, a simple line icon. Small "botfusions" text bottom right.
```

Settings: ratio 3:4 (portrait, closest to our approved 4:5 card), x1. Check the credit figure on screen before sending.

## Cinematic flat template (main style)
Same look as the approved card: problem first, big headline with one amber accent, a vertical
connected flow of steps, each with a small "ÇIKTI" tag, a loop arrow back to the top. "Cinematic"
means letterbox bars, teal/amber grade, film grain, vignette. Still FLAT 2D.

```
Cinematic flat 2D infographic poster, portrait. Black letterbox bars top and bottom, teal and amber color grade, subtle film grain and soft vignette.
FLAT 2D ONLY: no 3D, no perspective, no depth, no floating or elevated modules, no glow volumes.
All text in TURKISH, short, spelled exactly as given. No other text.
Top (the problem): <PROBLEM ICON> with an amber stamp "<STAMP>" and the line "<PROBLEM>".
Big headline: "<HEADLINE>", one word "<ACCENT WORD>" in amber.
Vertical connected flow of <N> steps, thin lines between them, each a flat line icon, a title, one short line, and a small tag "ÇIKTI: <OUTPUT>":
<STEPS>
Bottom: a thin loop arrow back to the top with the text "<LOOP TEXT>". Small "botfusions" text bottom right.
```

## Photo desk template (second scheduled style)
Photoreal editorial thumbnail, landscape 16:9: warm office desk, big two-tone title on the left, a
hand-written checklist notebook, a glowing laptop, and a stack of pastel pill labels on the right.
Photographic with real depth, not flat 2D; Cenk brought it himself and chose it as the second scheduled
style. Ratio 16:9. Example: `data/flow-infografik/2026-12-03-foto-masa.jpg` (watch for brand logos on labels).

```
Photorealistic editorial thumbnail, 16:9. Cozy modern office desk by a window, warm golden-hour sunlight from the right, softly blurred background with green plants and shelves, shallow depth of field.
Left: big bold sans-serif title in two lines, first line white "<LINE1>", second line bright yellow "<LINE2>" with a hand-drawn yellow underline swoosh. Below it a short yellow vertical bar and a white two-line subtitle "<SUBTITLE>".
Lower left on the desk: an open spiral notebook, cream paper, a hand-written checklist of 3 ticked boxes: "<C1>", "<C2>", "<C3>".
Center: an open laptop, the screen glows soft blue with a simple line icon of <SCREEN ICON> and a blank text card.
Right: a vertical stack of <N> rounded pill labels in soft pastel colors (light blue, orange, green, purple, pink, sky blue, mint), each with a dark line icon on the left and bold dark text: <LABELS>.
Props: white ceramic coffee mug left, black-and-gold pen in front, small potted plant.
All text in TURKISH, spelled exactly as given. No other text, no brand logos. Small "botfusions" text bottom right.
```

## Before a post uses the image
- Cenk judges the image, not an image-analysis tool (those praise bad images).
- Check the Turkish text in the image letter by letter; image models misspell.
- Saving the full-resolution file needs Cenk's OK (step 3 of the "Yapma listesi" below). The zoom screenshot is too small for a post.
- The post itself still goes through turkce-insani-yazar, metin-bakis and Cenk's Telegram press.

---

# Google Flow ile Görsel Üretme Talimatı (Claude in Chrome)

## Amaç
Kullanıcının Chrome'unda açık olan Google hesabıyla Google Flow'a girip, verilen prompt'tan tek bir görsel üretmek.

## Ön koşullar
1. Kullanıcının Chrome'u açık olmalı ve Claude in Chrome extension'ı bağlı olmalı. Bağlı değilse dur ve kullanıcıya bildir, tekrar tekrar deneme.
2. Kullanıcının Google hesabı Chrome'da oturum açık olmalı. Şifre girme. Giriş ekranı veya 2FA çıkarsa dur ve kullanıcıdan giriş yapmasını iste.
3. Aynı anda en fazla 3 tab açık tut. Bu işte 1 tab yeterli.

## Adımlar
1. `tabs_context_mcp` ile mevcut tab'ları gör. Kullanıcı istemedikçe mevcut tab'ı kullanma, `tabs_create_mcp` ile yeni tab aç.
2. `https://labs.google/fx/tools/flow` adresine git. Otomatik olarak `https://flow.google.com/` adresine yönlenir.
3. Ekran görüntüsü al. Sağ üstte kullanıcının profil fotoğrafı görünüyorsa oturum açıktır.
4. Ana ekranda alttaki "Yeni proje" butonuna tıkla. Proje sayfası açılır (adres `.../project/<id>`).
5. Alttaki prompt çubuğunda sağdaki mod çipine tıkla. Çip varsayılan olarak "Video · 720p · 8 sn. · x1" gösterir.
6. Açılan küçük pencerede üstteki "Resim" sekmesine tıkla. Resim modunda şunlar görünür: en boy oranı (16:9, 4:3, 1:1, 3:4, 9:16), model seçimi, adet (x1 ile x4) ve harcanacak kredi bilgisi.
7. Kullanıcı özel bir şey istemediyse oranı 16:9, adedi x1 bırak. Test sırasında model "Nano Banana 2.1" idi ve ekranda "0 kredi" yazıyordu.
8. Prompt alanına tıkla ve prompt'u yaz. Örnek: `kırmızı bir Ferrari resmi, son model, stüdyo çekimi`
9. Sağdaki ok (gönder) butonuna tıkla.
10. Yaklaşık 10 ile 20 saniye bekle. Üretim sırasında kartta yüzde göstergesi görünür (örnek: %36).
11. Ekran görüntüsü alıp sonucu doğrula. Görsel kartı "Tüm medya" listesinin solunda belirir.
12. Kullanıcıya göstermek için görselin bulunduğu bölgeyi `zoom` ile `save_to_disk: true` kullanarak kaydet. Bu bir ekran görüntüsüdür, düşük çözünürlüklüdür. Tam çözünürlük Flow projesindedir.
13. İş bitince açtığın tab'ı `tabs_close_mcp` ile kapat.

## Yapma listesi
1. Şifre, kart veya benzeri bilgiyi hiçbir alana yazma.
2. Üstteki mavi banner'daki "Etkinleştir" butonuna tıklama. Bu, hesap ayarını değiştirir ("en eski içeriklerinizin süresi yakında dolacak" uyarısı). Karar kullanıcıya aittir, sadece haber ver.
3. Görseli indirme. İndirmek için kullanıcıdan açık onay al (dosya adı ve kaynağı söyleyerek).
4. CAPTCHA veya bot kontrolü çıkarsa geçmeye çalışma, dur ve kullanıcıya bildir.
5. Kullanılan krediyi kontrol etmeden toplu üretim (x2, x3, x4 veya çok sayıda prompt) başlatma. Ekranda kredi miktarı yazar, önce onu kullanıcıya bildir.
6. Terms, consent veya hesap ayarı ekranlarını kullanıcı adına onaylama.

## Dikkat edilecek noktalar
1. Arayüz Türkçe. Buton adları: "Yeni proje", "Resim", "Video", "Tüm medya", "Çöp kutusu".
2. Tıklama koordinatları ekran boyutuna göre değişir (test sırasında 1512x807 idi). Koordinat yerine `find` veya `read_page` ile eleman bulmak daha sağlamdır. Koordinat kullanacaksan her tıklamadan önce ekran görüntüsü al.
3. Flow arayüzü sık değişebilir. Bir adım beklenen gibi görünmüyorsa 2 ile 3 denemeden sonra dur ve kullanıcıya bildir.
4. Çok sayıda görsel gerekiyorsa tarayıcıyı sürmek yavaştır. Doğrudan bir görsel üretim API'si veya connector daha verimlidir.
5. Her işte Flow'da yeni bir proje oluşur. İş sonunda kullanıcıya proje adını (örnek: "Ara 03 - 12:22") söyle.

## Bitirirken kullanıcıya bildirilecekler
1. Hangi prompt, hangi model ve oranla ne üretildi.
2. Kredi kullanımı.
3. Önizleme dosyası ve görselin Flow'daki yeri (proje adı).
4. Dokunulmayan ayarlar veya uyarılar (örnek: içerik süresi banner'ı).
