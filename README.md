# ملصقات وشّك · Face Sticker Packs

ارفع صورة واحدة لوشّك ← التطبيق يطلعلك **٣٠ ملصق للواتساب** بتعبيرات مختلفة (ضحك، زعل، غمزة، مفاجأة...)، منهم **٦ ملصقات متحركة**.

Upload one face photo → get **30 WhatsApp stickers** with different expressions, including **6 animated ones**.

---

## 🇪🇬 بالعربي

### التطبيق بيعمل إيه؟
1. بترفع صورة لوشّك من الموبايل.
2. التطبيق بيبعت الصورة لخدمة ذكاء اصطناعي اسمها **Replicate**، وهي بتغيّر تعبير وشّك مع الحفاظ على شكلك (بتضحّكك، تزعّلك، تغمّزك...).
3. بيشيل الخلفية، ويضيف إطار أبيض وكلمة مصري تحت كل ملصق ("هههههه"، "ايه ده!"، "تمام"...).
4. بيظبط كل ملصق على مقاسات الواتساب (512×512، WebP، أقل من 100KB للثابت و500KB للمتحرك).
5. تنزّل الملصقات كلها في ملف واحد.

### فيه وضعين
| الوضع | محتاج إيه | النتيجة |
|---|---|---|
| 🧪 **وضع التجربة** | ولا حاجة، ببلاش | نفس صورتك بتأثيرات (ميلان، ألوان، إيموجي، حركة) |
| 🤖 **وضع الذكاء الاصطناعي** | مفتاح Replicate | تعبيرات حقيقية على وشّك |

### التكلفة التقريبية (وضع الذكاء الاصطناعي)
كل صورة = طلب للذكاء الاصطناعي يغيّر التعبير + طلب يشيل الخلفية. الملصق الثابت صورة واحدة، والمتحرك ٤ صور.
يعني الحزمة الكاملة (٢٤ ثابت + ٦ متحرك) حوالي **٩٦ طلب**. Replicate بتحاسب بالثانية، فالسعر بيتغير؛ جرّب حزمة واحدة وشوف الفاتورة في حسابك قبل ما تحدد سعر للناس. ممكن تقلل العدد من ملف `src/expressions.js`.

### أشغّله إزاي؟
**على الكمبيوتر:**
```bash
npm install
npm start
```
وافتح `http://localhost:3000`

**لتشغيل الذكاء الاصطناعي:** اعمل حساب على [replicate.com](https://replicate.com)، خد المفتاح من [هنا](https://replicate.com/account/api-tokens)، وانسخ ملف `.env.example` باسم `.env` وحط المفتاح جواه:
```
REPLICATE_API_TOKEN=r8_xxxxxxxx
```
⚠️ متحطش المفتاح أبدًا في GitHub أو تبعته لحد.

**على النت من غير كمبيوتر (Render):** المشروع فيه ملف `render.yaml`. اعمل حساب على [render.com](https://render.com)، اختار New ← Blueprint، واختار المستودع ده، وحط المفتاح في خانة `REPLICATE_API_TOKEN` (أو سيبها فاضية لوضع التجربة).

### أحط الملصقات في الواتساب إزاي؟
دلوقتي: نزّل الملصقات، وبعدين استخدم أي تطبيق من المتجر بيضيف ملصقات للواتساب (زي "Sticker Maker").
الملف المضغوط فيه كمان `contents.json` بنفس الشكل اللي بيستخدمه كود واتساب الرسمي، عشان الخطوة الجاية.

### الخطوات الجاية
- [ ] تطبيق موبايل (أندرويد الأول) بزرار "ضيف للواتساب" مباشرة، باستخدام [كود واتساب الرسمي](https://github.com/WhatsApp/stickers).
- [ ] تسجيل دخول ودفع (مثلًا أول ١٠ ملصقات ببلاش والباقي بفلوس).
- [ ] تعبيرات أكتر (٥٠) وأشكال كرتون.

---

## 🇬🇧 English

### How it works
```
photo ─▶ fofr/expression-editor (Replicate, LivePortrait-based: keeps identity, changes expression)
      ─▶ 851-labs/background-remover (Replicate)
      ─▶ sharp: white outline + Arabic caption + 512×512 WebP (static <100 KB, animated <500 KB)
      ─▶ zip with 2 WhatsApp packs (static / animated) + tray icons + contents.json
```
Animated stickers are made by generating 4 expression keyframes and looping them (forward + back) as an animated WebP, so no video model is needed.

Without `REPLICATE_API_TOKEN` the app runs in **demo mode**: no AI calls, the original photo is cropped into a circle and given tilt/tint/emoji/motion effects. Useful for trying the flow for free.

### Files
| File | What it does |
|---|---|
| `server.js` | Express server: upload, job progress, static files |
| `src/expressions.js` | The 30 stickers: AI face settings, Egyptian captions, emojis. **Edit this to change the pack.** |
| `src/ai.js` | Replicate API calls (latest model version resolved automatically) |
| `src/stickers.js` | Image processing with `sharp`, WhatsApp size rules |
| `src/generator.js` | Runs a job, builds the packs zip |
| `public/index.html` | Mobile-first Arabic (RTL) web page |
| `scripts/smoke-test.js` | `npm test`: builds packs in demo mode and with a fake AI, checks WhatsApp rules |
| `fonts/` | Cairo Arabic font (SIL OFL) so captions render on any server |

### Run
```bash
npm install
cp .env.example .env   # add REPLICATE_API_TOKEN, or leave empty for demo mode
npm start              # http://localhost:3000
npm test
```
Requires Node.js 20+.

### Notes / limits of this prototype
- Jobs are kept in memory and output files are deleted after 6 hours. Fine for a prototype, not for many users.
- No login, payment or rate limiting yet: don't put a public server with a paid API key online without adding limits.
- Users should only upload their own photo (or one they have permission to use). Add terms of use before launching.
- The colour emoji badge in demo mode needs a colour emoji font on the server; it is skipped if missing.
