# WYSP

_A little light for what's next._

WYSP is a task-planning product designed to help people keep track of what needs attention today and what is coming next. The repository is a TypeScript monorepo containing a React/Vite web application, a NestJS API, a shared workspace package, Prisma, and PostgreSQL.

This README covers the current product scope, local development setup, startup commands, common maintenance tasks, and the supporting project documentation.

> **Implementation note:** This document describes the functionality currently available in the web interface. It does not imply that every capability planned for the product is already implemented.

## 1. Product overview

WYSP is organized around a simple planning workflow: review current and upcoming tasks, create a task with a due date, and update its completion status.

### Current web functionality

- **Today:** view tasks scheduled for the current day.
- **Upcoming:** view upcoming tasks in a list.
- **Task creation:** create tasks and assign due dates.
- **Task completion:** mark tasks as complete.
- **Task status:** change a task's status from its detail view.
- **Anonymous workspace:** visitors without a signed-in session receive a private anonymous workspace.

### Current limitations

The following features are **not currently available in the web interface**:

- Editing or deleting tasks
- Search
- Filtering and sorting
- Calendar view

The API contains additional task-management operations intended to support later interface work. Refer to [Implementation status](docs/IMPLEMENTATION_STATUS.md) for the most accurate feature-by-feature status.

## 2. Technology stack

| Area                     | Technology     |
| ------------------------ | -------------- |
| Language                 | TypeScript     |
| Web application          | React and Vite |
| API                      | NestJS         |
| ORM and database client  | Prisma         |
| Database                 | PostgreSQL     |
| Monorepo package manager | pnpm           |
| Local database runtime   | Docker Compose |

## 3. Requirements

Install the following before starting the project:

- **Node.js 22 or newer**
- **pnpm 10 or newer** — the repository pins its package-manager version in `package.json`; Corepack is recommended.
- **Docker with Docker Compose** — Docker must be running and accessible to your user.
- **Linux only:** Konsole and `xdg-open` are required by `dev.sh`, which opens terminal windows and the browser automatically.

> `dev.sh` is Linux-specific. On Windows, use the PowerShell startup procedure in Section 5. Docker Desktop should remain running while the application is in use.

## 4. First-time setup

Run the commands from the repository root.

### 4.1 Enable Corepack and install dependencies

```bash
corepack enable
pnpm install
```

`pnpm install` downloads the dependencies declared by the workspace manifests. The `node_modules` directories are generated locally and should not be included when sharing the source project.

### 4.2 Create environment files

For Linux and macOS shells:

```bash
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env
```

For Windows PowerShell:

```powershell
Copy-Item apps/api/.env.example apps/api/.env
Copy-Item apps/web/.env.example apps/web/.env
```

The API environment example is configured to match the PostgreSQL service in `docker-compose.yml`. If your local database configuration differs, update `apps/api/.env` accordingly.

**Security:** `.env` files may contain local credentials or secrets. Do not publish real credentials in a repository, report, screenshot, or submission archive. Share the `.env.example` templates instead.

### 4.3 Start the database and initialize Prisma

```bash
pnpm db:up
pnpm db:generate
pnpm db:migrate
```

These commands start the PostgreSQL container, generate the Prisma Client, and apply the project's database migrations.

### 4.4 Build the shared package

```bash
pnpm --filter @wysp/shared build
```

The shared workspace package must be built before starting the API and web application.

### 4.5 Optional: load development seed data

```bash
pnpm db:seed
```

The development seed includes this test account:

- Email: `jamie.lee@seed.wysp.test`
- Password: `wysp-dev-password`

This account is for local development only. Do not use these credentials in a production environment.

## 5. Start the application

### Option A: Linux launcher

After completing the first-time setup:

```bash
bash ./dev.sh
```

The launcher checks prerequisites and configuration, starts PostgreSQL, opens separate Konsole windows for the API and web application, and opens the web application in a browser.

### Option B: Windows PowerShell

`dev.sh` depends on Linux utilities and is not intended for Windows. Complete the first-time setup first, keep Docker Desktop running, and open two PowerShell windows at the repository root.

**PowerShell window 1 — API**

```powershell
pnpm dev:api
```

**PowerShell window 2 — web application**

```powershell
pnpm dev:web
```

### Local addresses

| Service                     | Address                          |
| --------------------------- | -------------------------------- |
| Web application             | <http://localhost:5173>          |
| API                         | <http://localhost:3000>          |
| API documentation (Swagger) | <http://localhost:3000/api/docs> |

Stop each running process with `Ctrl+C` in its terminal window. To stop the PostgreSQL container, use `pnpm db:down` after stopping the application services.

## 6. Common commands

Run these from the repository root.

| Command                                 | Purpose                                                         |
| --------------------------------------- | --------------------------------------------------------------- |
| `pnpm check`                            | Run formatting checks, linting, type-checking, and build checks |
| `pnpm test`                             | Run the API test suite                                          |
| `pnpm test:web`                         | Run web unit and utility tests                                  |
| `pnpm test:browser`                     | Build the web app and run Chromium guest/sidebar/logo checks    |
| `pnpm test:all`                         | Run API, web, and browser suites                                |
| `pnpm --filter @wysp/web verify:tasks`  | Run seeded task UI checks against the live stack                |
| `pnpm --filter @wysp/web verify:groups` | Run seeded group/project UI checks against the live stack       |
| `pnpm db:up`                            | Start the PostgreSQL container                                  |
| `pnpm db:down`                          | Stop the PostgreSQL container                                   |
| `pnpm db:generate`                      | Generate Prisma Client                                          |
| `pnpm db:migrate`                       | Apply database migrations                                       |
| `pnpm db:status`                        | Show database migration status                                  |
| `pnpm db:seed`                          | Load development seed data                                      |
| `pnpm db:studio`                        | Open Prisma Studio                                              |

## 7. Troubleshooting

### Docker or PostgreSQL is unavailable

1. Start Docker Desktop or the Docker service.
2. Confirm that Docker Compose is available to your user.
3. Run `pnpm db:up` again.
4. Check that the database settings in `apps/api/.env` match the PostgreSQL service in `docker-compose.yml`.

### Environment-file errors

Confirm that both files exist:

- `apps/api/.env`
- `apps/web/.env`

If they do not, recreate them from their corresponding `.env.example` templates and then review any machine-specific settings.

### Prisma Client or migration errors

After installing dependencies, run:

```bash
pnpm db:generate
pnpm db:migrate
```

If the database container is not running, start it first with `pnpm db:up`. Do not delete the database volume or reset migrations as a first troubleshooting step; doing so may destroy local data.

### Shared package cannot be resolved

Build the shared package from the repository root:

```bash
pnpm --filter @wysp/shared build
```

### Port is already in use

Check whether another local process is already using port `5173` (web) or `3000` (API), then stop or reconfigure the conflicting process before restarting WYSP.

## 8. Repository documentation

The `docs/` directory contains the project design and implementation notes:

1. [Screenshot analysis and screen inventory](docs/01-screenshot-analysis.md)
2. [Routes and navigation](docs/02-routes-and-navigation.md)
3. [Design system](docs/03-design-system.md)
4. [Architecture and folder structure](docs/04-architecture.md)
5. [Phase 2: design system and shell](docs/05-phase2-design-system-and-shell.md)
6. [Backend foundation](docs/06-backend-foundation.md)
7. [Task management](docs/07-task-management.md)
8. [Implementation status](docs/IMPLEMENTATION_STATUS.md)

## 9. Preparing a source-code submission

For a university submission or code review, submit the source code and project documentation—not locally installed dependencies.

Usually exclude:

- `node_modules/` at every level
- `.git/`
- build output such as `dist/`, `build/`, and coverage reports
- local caches and temporary files
- local `.env` files and credentials
- generated logs

Keep the files required to reproduce the environment, including `package.json`, `pnpm-lock.yaml`, workspace configuration, source files, Prisma schema and migrations, Docker Compose configuration, documentation, and `.env.example` templates.

A ZIP archive made from the repository root should preserve the project folder structure. The recipient can then install dependencies with `pnpm install` by following this README.

---

# ویسپ (WYSP)

_چراغ کوچکی برای قدم بعدی._

ویسپ محصولی برای برنامه‌ریزی و پیگیری کارهاست که با هدف کمک به کاربران برای تشخیص کارهای امروز و برنامه‌ریزی فعالیت‌های پیشِ‌رو طراحی شده است. مخزن پروژه به‌صورت یکپارچه و مبتنی بر TypeScript سازمان‌دهی شده و شامل برنامهٔ وب React/Vite، API مبتنی بر NestJS، بستهٔ مشترک، Prisma و PostgreSQL است.

این راهنما دامنهٔ فعلی محصول، پیش‌نیازها، مراحل راه‌اندازی محیط توسعه، دستورهای کاربردی و مستندات تکمیلی را توضیح می‌دهد.

> **توجه به وضعیت پیاده‌سازی:** قابلیت‌های معرفی‌شده در این راهنما بر اساس امکانات فعلی رابط وب نوشته شده‌اند. ذکر قابلیت‌های برنامه‌ریزی‌شده به معنی پیاده‌سازی کامل آن‌ها نیست.

## ۱. معرفی محصول

ویسپ بر یک جریان سادهٔ برنامه‌ریزی متمرکز است: مشاهدهٔ کارهای امروز و آینده، ایجاد کار همراه با تاریخ سررسید و به‌روزرسانی وضعیت انجام آن.

### قابلیت‌های فعلی رابط وب

- **امروز:** مشاهدهٔ کارهای مربوط به روز جاری
- **آینده:** مشاهدهٔ کارهای پیشِ‌رو در قالب فهرست
- **ایجاد کار:** ثبت کار و تعیین تاریخ سررسید
- **تکمیل کار:** علامت‌گذاری کار به‌عنوان انجام‌شده
- **تغییر وضعیت:** تغییر وضعیت کار از صفحهٔ جزئیات
- **فضای کاری ناشناس:** بازدیدکنندگانی که نشست ورود ندارند، یک فضای کاری ناشناس و خصوصی دریافت می‌کنند.

### محدودیت‌های فعلی

موارد زیر در حال حاضر در رابط وب در دسترس نیستند:

- ویرایش یا حذف کار
- جست‌وجو
- فیلتر و مرتب‌سازی
- نمایش تقویمی

API از عملیات مدیریتی بیشتری برای پشتیبانی از مراحل بعدی توسعهٔ رابط کاربری برخوردار است. برای مشاهدهٔ وضعیت دقیق هر قابلیت، به فایل [وضعیت پیاده‌سازی](docs/IMPLEMENTATION_STATUS.md) مراجعه کنید.

## ۲. فناوری‌های مورد استفاده

| بخش                               | فناوری         |
| --------------------------------- | -------------- |
| زبان برنامه‌نویسی                 | TypeScript     |
| برنامهٔ وب                        | React و Vite   |
| API                               | NestJS         |
| ORM و ابزار ارتباط با پایگاه داده | Prisma         |
| پایگاه داده                       | PostgreSQL     |
| مدیریت بسته‌های مخزن              | pnpm           |
| اجرای محلی پایگاه داده            | Docker Compose |

## ۳. پیش‌نیازها

پیش از اجرای پروژه، موارد زیر را نصب و آماده کنید:

- **Node.js نسخهٔ ۲۲ یا جدیدتر**
- **pnpm نسخهٔ ۱۰ یا جدیدتر**؛ نسخهٔ مورد استفادهٔ پروژه در `package.json` مشخص شده است. استفاده از Corepack پیشنهاد می‌شود.
- **Docker به‌همراه Docker Compose**؛ سرویس Docker باید در حال اجرا باشد و کاربر به آن دسترسی داشته باشد.
- **در لینوکس:** ابزارهای Konsole و `xdg-open` برای اسکریپت `dev.sh` لازم هستند؛ این اسکریپت پنجره‌های ترمینال و مرورگر را به‌صورت خودکار باز می‌کند.

> اسکریپت `dev.sh` مخصوص لینوکس است. در ویندوز باید از روش اجرای PowerShell در بخش ۵ استفاده کنید. هنگام استفاده از برنامه، Docker Desktop باید روشن بماند.

## ۴. راه‌اندازی اولیه

تمام دستورها را از ریشهٔ مخزن پروژه اجرا کنید.

### ۴.۱. فعال‌سازی Corepack و نصب وابستگی‌ها

```bash
corepack enable
pnpm install
```

دستور `pnpm install` وابستگی‌های تعریف‌شده در فایل‌های پیکربندی workspace را نصب می‌کند. پوشه‌های `node_modules` در محیط محلی ساخته می‌شوند و نباید در آرشیو ارسالیِ کد منبع قرار بگیرند.

### ۴.۲. ایجاد فایل‌های محیطی

در محیط Linux و macOS:

```bash
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env
```

در Windows PowerShell:

```powershell
Copy-Item apps/api/.env.example apps/api/.env
Copy-Item apps/web/.env.example apps/web/.env
```

تنظیمات نمونهٔ API با سرویس PostgreSQL تعریف‌شده در `docker-compose.yml` هماهنگ است. اگر تنظیمات پایگاه دادهٔ محلی شما متفاوت است، فایل `apps/api/.env` را متناسب با آن ویرایش کنید.

**نکتهٔ امنیتی:** فایل‌های `.env` ممکن است شامل گذرواژه، کلید یا اطلاعات محرمانه باشند. این فایل‌ها را در مخزن عمومی، گزارش، تصویر صفحه یا فایل ZIP ارسالی قرار ندهید. برای تحویل پروژه، فایل‌های نمونهٔ `.env.example` را نگه دارید.

### ۴.۳. اجرای پایگاه داده و آماده‌سازی Prisma

```bash
pnpm db:up
pnpm db:generate
pnpm db:migrate
```

این دستورها به‌ترتیب کانتینر PostgreSQL را اجرا می‌کنند، Prisma Client را می‌سازند و مهاجرت‌های پایگاه داده را اعمال می‌کنند.

### ۴.۴. ساخت بستهٔ مشترک

```bash
pnpm --filter @wysp/shared build
```

پیش از اجرای API و برنامهٔ وب، بستهٔ مشترک workspace باید ساخته شود.

### ۴.۵. افزودن داده‌های نمونه (اختیاری)

```bash
pnpm db:seed
```

داده‌های اولیهٔ توسعه شامل حساب آزمایشی زیر است:

- ایمیل: `jamie.lee@seed.wysp.test`
- گذرواژه: `wysp-dev-password`

این حساب صرفاً برای محیط توسعه است و نباید در محیط عملیاتی استفاده شود.

## ۵. اجرای برنامه

### روش اول: اجرای خودکار در لینوکس

پس از انجام مراحل راه‌اندازی اولیه، دستور زیر را از ریشهٔ مخزن اجرا کنید:

```bash
bash ./dev.sh
```

این اسکریپت پیش‌نیازها و تنظیمات را بررسی می‌کند، PostgreSQL را اجرا می‌کند، پنجره‌های جداگانهٔ Konsole را برای API و برنامهٔ وب باز می‌کند و برنامهٔ وب را در مرورگر نمایش می‌دهد.

### روش دوم: اجرای دستی در Windows PowerShell

اسکریپت `dev.sh` به ابزارهای لینوکس وابسته است و برای ویندوز طراحی نشده است. ابتدا مراحل راه‌اندازی اولیه را کامل کنید و Docker Desktop را روشن نگه دارید. سپس دو پنجرهٔ PowerShell را در ریشهٔ پروژه باز کنید.

**پنجرهٔ اول PowerShell — اجرای API**

```powershell
pnpm dev:api
```

**پنجرهٔ دوم PowerShell — اجرای برنامهٔ وب**

```powershell
pnpm dev:web
```

### نشانی سرویس‌ها

| سرویس                 | نشانی                            |
| --------------------- | -------------------------------- |
| برنامهٔ وب            | <http://localhost:5173>          |
| API                   | <http://localhost:3000>          |
| مستندات API (Swagger) | <http://localhost:3000/api/docs> |

برای متوقف‌کردن هر فرایند، در پنجرهٔ ترمینال مربوطه `Ctrl+C` را فشار دهید. پس از توقف سرویس‌های برنامه، برای متوقف‌کردن کانتینر PostgreSQL می‌توانید از `pnpm db:down` استفاده کنید.

## ۶. دستورهای پرکاربرد

دستورهای زیر از ریشهٔ مخزن اجرا می‌شوند.

| دستور               | کاربرد                                    |
| ------------------- | ----------------------------------------- |
| `pnpm check`        | بررسی قالب‌بندی، lint، صحت نوع‌ها و build |
| `pnpm test`         | اجرای مجموعهٔ آزمون‌های API               |
| `pnpm test:web`     | اجرای آزمون‌های واحد و ابزارهای وب        |
| `pnpm test:browser` | ساخت برنامه و اجرای بررسی‌های Chromium    |
| `pnpm test:all`     | اجرای مجموعه‌های API، وب و مرورگر         |
| `pnpm db:up`        | اجرای کانتینر PostgreSQL                  |
| `pnpm db:down`      | متوقف‌کردن کانتینر PostgreSQL             |
| `pnpm db:generate`  | ساخت Prisma Client                        |
| `pnpm db:migrate`   | اعمال مهاجرت‌های پایگاه داده              |
| `pnpm db:status`    | نمایش وضعیت مهاجرت‌های پایگاه داده        |
| `pnpm db:seed`      | افزودن داده‌های نمونهٔ توسعه              |
| `pnpm db:studio`    | اجرای Prisma Studio                       |

## ۷. رفع اشکال‌های متداول

### Docker یا PostgreSQL در دسترس نیست

۱. Docker Desktop یا سرویس Docker را اجرا کنید.  
۲. مطمئن شوید Docker Compose برای کاربر در دسترس است.  
۳. دوباره دستور `pnpm db:up` را اجرا کنید.  
۴. بررسی کنید تنظیمات پایگاه داده در `apps/api/.env` با سرویس PostgreSQL در `docker-compose.yml` مطابقت داشته باشد.

### خطای فایل محیطی

وجود هر دو فایل زیر را بررسی کنید:

- `apps/api/.env`
- `apps/web/.env`

در صورت نبودن فایل‌ها، آن‌ها را از الگوهای متناظر `.env.example` بسازید و تنظیمات وابسته به سیستم خود را بررسی کنید.

### خطای Prisma Client یا مهاجرت‌ها

پس از نصب وابستگی‌ها، دستورهای زیر را اجرا کنید:

```bash
pnpm db:generate
pnpm db:migrate
```

اگر کانتینر پایگاه داده فعال نیست، ابتدا `pnpm db:up` را اجرا کنید. حذف volume پایگاه داده یا بازنشانی مهاجرت‌ها را به‌عنوان اولین راه‌حل انجام ندهید؛ این کار ممکن است داده‌های محلی را از بین ببرد.

### بستهٔ مشترک پیدا نمی‌شود

از ریشهٔ مخزن دستور زیر را اجرا کنید:

```bash
pnpm --filter @wysp/shared build
```

### پورت مورد استفاده آزاد نیست

بررسی کنید فرایند دیگری از پورت `5173` (برنامهٔ وب) یا `3000` (API) استفاده نکند. در صورت وجود تداخل، فرایند متعارض را متوقف یا تنظیمات آن را تغییر دهید و سپس WYSP را دوباره اجرا کنید.

## ۸. مستندات تکمیلی مخزن

پوشهٔ `docs/` شامل مستندات طراحی و پیاده‌سازی پروژه است:

۱. [تحلیل تصاویر و فهرست صفحه‌ها](docs/01-screenshot-analysis.md)  
۲. [مسیرها و ناوبری](docs/02-routes-and-navigation.md)  
۳. [سیستم طراحی](docs/03-design-system.md)  
۴. [معماری و ساختار پوشه‌ها](docs/04-architecture.md)  
۵. [مرحلهٔ دوم: سیستم طراحی و پوستهٔ برنامه](docs/05-phase2-design-system-and-shell.md)  
۶. [زیرساخت بک‌اند](docs/06-backend-foundation.md)  
۷. [مدیریت کارها](docs/07-task-management.md)  
۸. [وضعیت پیاده‌سازی](docs/IMPLEMENTATION_STATUS.md)

## ۹. آماده‌سازی نسخهٔ قابل تحویل از کد منبع

برای تحویل دانشگاهی یا بررسی کد، بهتر است کد منبع و مستندات پروژه را ارسال کنید، نه وابستگی‌هایی که روی سیستم خود نصب کرده‌اید.

مواردی که معمولاً باید از فایل ZIP حذف شوند:

- تمام پوشه‌های `node_modules/`
- پوشهٔ `.git/`
- خروجی build مانند `dist/` و `build/` و گزارش‌های coverage
- فایل‌های cache و موقت
- فایل‌های محلی `.env` و اطلاعات محرمانه
- فایل‌های log تولیدشده

در مقابل، فایل‌های لازم برای بازسازی محیط باید حفظ شوند؛ از جمله `package.json`، فایل `pnpm-lock.yaml`، تنظیمات workspace، کدهای منبع، schema و migrationهای Prisma، تنظیمات Docker Compose، مستندات و فایل‌های نمونهٔ `.env.example`.

ساختار پوشه‌ها را در ZIP حفظ کنید تا استاد بتواند فایل را استخراج کند و با مطالعهٔ این راهنما، وابستگی‌ها را با `pnpm install` نصب و پروژه را اجرا کند.
