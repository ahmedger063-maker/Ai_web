# Sigma AI

واجهة شبه Claude.ai بتشغّل نماذج مفتوحة المصدر على جهازك أو على GitHub Actions.

## المكونات
- **الموقع** (`src/`) — Next.js. بيتنشر على GitHub Pages عن طريق `.github/workflows/pages.yml`.
- **البريدج** (`bridge/server.mjs`) — بيدير تنزيل/تشغيل/إيقاف النماذج (نموذج واحد شغّال بس) وبيعمل stream للمحادثة.
- **Workflow البريدج** (`.github/workflows/bridge.yml`) — بيشغّل Ollama + البريدج + نفق Cloudflare، وبينشر الرابط في فرع `bridge-state`، وبيحفظ النماذج والمحادثات في cache.

## التشغيل
1. ارفع المشروع على مستودع GitHub اسمه `sigma-ai` وفعّل Pages (Source: GitHub Actions).
2. افتح الموقع وحط توكن GitHub (صلاحيات `repo` و `workflow`).
3. اضغط **تشغيل على GitHub** من الشريط الجانبي — الموقع هيكتشف البريدج تلقائيًا.
4. أو محليًا: `BRIDGE_TOKEN=... node bridge/server.mjs` (محتاج Ollama).

## ملاحظات
- النسخة الحالية بتدعم المحادثة والبرمجة والرؤية عبر Ollama. نماذج الصوت/الصور/الفيديو/الموسيقى بتتنزّل لكن محتاجة adapters (المرحلة التالية).
- حد الـ cache في GitHub هو 10GB للمستودع، وأقصى مدة للـ job هي 6 ساعات (البريدج بيعيد تشغيل نفسه).
