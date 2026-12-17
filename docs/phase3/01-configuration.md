# ۱. شناسنامهٔ پیکربندی

## نسخهٔ مبنا و دامنهٔ تغییر

مخزن مشترک [IcyTick/wysp](https://github.com/IcyTick/wysp) با شاخهٔ پیش‌فرض main نگهداری می‌شود. حساب‌های [IcyTick](https://github.com/IcyTick/wysp/pull/2) و [Negar-Taherian](https://github.com/IcyTick/wysp/pull/4) در درخواست‌های ادغام و بازبینی مستقل مشارکت دارند. برچسب مبنا پیش از افزودن کنترل‌های اولویت در رابط کاربری قرار دارد.

| قلم | مسیر یا شناسه | کاربرد در کنترل تغییر |
| --- | --- | --- |
| نسخهٔ مبنا | [2d22e94](https://github.com/IcyTick/wysp/commit/2d22e94) | برچسب v0.2.1 برای بازسازی وضعیت پایان فاز دوم |
| نسخهٔ تحویلی | [dbcdded](https://github.com/IcyTick/wysp/commit/dbcdded) | برچسب v0.3.0 برای ارزیابی نسخهٔ منتشرشده |
| رابط کاربری | [ماژول وظایف](https://github.com/IcyTick/wysp/tree/v0.3.0/apps/web/src/features/tasks) | فرم، فهرست، جزئیات و عملیات تغییر اولویت |
| خدمات و قراردادها | [API](https://github.com/IcyTick/wysp/tree/v0.3.0/apps/api/src/modules/tasks) و [انواع مشترک](https://github.com/IcyTick/wysp/tree/v0.3.0/packages/shared) | اعتبارسنجی، نگاشت پاسخ و تعریف سطوح |
| ساختار داده | [طرح مبنا](https://github.com/IcyTick/wysp/blob/v0.2.1/apps/api/prisma/schema.prisma#L242) | ستون اولویت با مقدار پیش‌فرض MEDIUM |
| تنظیمات | [package.json](https://github.com/IcyTick/wysp/blob/v0.3.0/package.json) و [قفل وابستگی‌ها](https://github.com/IcyTick/wysp/blob/v0.3.0/pnpm-lock.yaml) | فرمان‌های اجرا و نسخه‌های وابستگی‌ها |
| آزمون و مستندات | [فاز دوم](https://github.com/IcyTick/wysp/tree/v0.3.0/docs/phase2) و [راهنمای وظایف](https://github.com/IcyTick/wysp/blob/v0.3.0/docs/07-task-management.md) | مرجع رگرسیون و رفتار کاربر |

## تصمیم دربارهٔ مهاجرت داده‌ها

[مقایسهٔ دو نسخه](https://github.com/IcyTick/wysp/compare/v0.2.1...v0.3.0) تغییرات را در ۱۱ فایل نشان می‌دهد. طرح Prisma و کد API ثابت مانده‌اند. ستون اولویت در مبنا وجود داشت و مقدار پیش‌فرض آن متوسط بود. بنابراین مهاجرت ساختاری تازه اجرا نشد. بازنویسی همهٔ رکوردها به متوسط می‌توانست مقدار معتبر قبلی را از بین ببرد. بررسی سازگاری به نمونه‌های آزموده‌شده محدود است.
