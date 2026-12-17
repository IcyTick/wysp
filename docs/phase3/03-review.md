# ۴، ۵ و ۷. توسعه و بازبینی

## ردیابی مشارکت و تصمیم‌های ادغام

شاخهٔ 1-cr-add-task-priority-feature از وضعیت مبنا آغاز شد. درخواست نخست از این شاخه به main ارسال شد و پس از بررسی و رفع اشکال ادغام نادرستی انجام شد که نیازمند بازگردانی بود. بعد از بازگردانی ادغام، شاخهٔ cr-1-priority-validation از نسخهٔ بازگردانی‌شده ایجاد شد تا شواهد آزمون و تأیید مستقل همراه تغییر اصلی بررسی شوند.

| رویداد | مسئول | نتیجه |
| --- | --- | --- |
| [1e5df87](https://github.com/IcyTick/wysp/commit/1e5df87) | IcyTick | افزودن اولویت به فرم، جزئیات و عملیات وظیفه |
| [0f9a7d8](https://github.com/IcyTick/wysp/commit/0f9a7d8) | Negar-Taherian | تکمیل آزمون‌ها و مستندات |
| [بازبینی ۲](https://github.com/IcyTick/wysp/pull/2#pullrequestreview-6394306813) | Negar-Taherian | گزارش واردسازی بدون استفادهٔ PRIORITY_COLOR در پنل جزئیات |
| [4dd4622](https://github.com/IcyTick/wysp/commit/4dd4622) | IcyTick | حذف واردسازی اضافی و موفقیت بررسی مجدد ESLint |
| [8bc16a9](https://github.com/IcyTick/wysp/commit/8bc16a9) | Negar-Taherian | ادغام نخست پس از بازبینی از نوع نظر، پیش از تکمیل شواهد آزمون و تأیید رسمی |
| [8d9497b](https://github.com/IcyTick/wysp/commit/8d9497b) | IcyTick | ثبت بازگردانی و حفظ تاریخچهٔ قبلی |
| [d53374f](https://github.com/IcyTick/wysp/commit/d53374f) و [e3d4d77](https://github.com/IcyTick/wysp/commit/e3d4d77) | Negar-Taherian | اعمال مجدد تغییر، ثبت اسکریپت و نتایج آزمون |
| [درخواست ۴](https://github.com/IcyTick/wysp/pull/4) | IcyTick | تأیید نسخهٔ e3d4d77 و ادغام در [dbcdded](https://github.com/IcyTick/wysp/commit/dbcdded) |

## کنترل پس از ادغام

در توضیح درخواست نهایی عبارت‌های Closes #1 و Closes #3 درج شدند. هر دو مورد بسته شدند. دو شاخهٔ راه دور مربوط به قابلیت پس از کنترل شناسهٔ آخرین کامیت حذف شدند. شاخهٔ محلی main با دستور git pull --ff-only origin main به‌روز شد.