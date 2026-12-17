# WYSP

_A little light for what's next._

WYSP is a task-planning product designed to help people keep track of what needs attention today and what is coming next. The repository is a TypeScript monorepo containing a React/Vite web application, a NestJS API, a shared workspace package, Prisma, and PostgreSQL.

This README covers the current product scope, local development setup, startup commands, common maintenance tasks, and the supporting project documentation.

> **Implementation note:** This document describes the functionality currently available in the web interface. It does not imply that every capability planned for the product is already implemented.

## 1. Product overview

WYSP is organized around a simple planning workflow: review current and upcoming tasks, create a task with a due date and priority, and update its completion status.

### Evaluated v0.2 functionality

The university Phase 2 test scope is intentionally limited to the functionality presented for v0.2:

- **Today:** view tasks relevant to the current day.
- **Task list:** view the available task list and open task details.
- **Task CRUD:** create, view, edit, and delete tasks.
- **Task properties:** title, description, start date/time, end date/time, and status.
- **Task status:** change the task status.
- **Drag interaction:** drag a task and use the presented drop interaction.
- **Settings:** change the interface language between English and Persian.
- **Anonymous/local workspace:** the evaluated flow does not require signing in; task data is stored in browser local storage.

Other routes and capabilities present elsewhere in the repository are outside the v0.2 Phase 2 test scope. They are not treated as delivered features merely because related code or API endpoints exist.

### Task priority in the full product interface

Outside the limited v0.2 evaluation scope, task priority is available throughout the signed-in task workflow. Tasks use **High**, **Medium**, or **Low** priority; new tasks default to **Medium**. Priority can be set while creating or editing a task, changed from task details or a task-row action menu, filtered and sorted in task lists, and updated in bulk.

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

- **Node.js 22.6 or newer**
- **pnpm 10 or newer** — the repository pins its package-manager version in `package.json`; Corepack is recommended.
- **Docker with Docker Compose** — Docker must be running and accessible to your user.
- **Windows:** Windows PowerShell 5.1 or newer and Docker Desktop. Keep Docker Desktop running while the application is in use.
- **Linux only:** Konsole and `xdg-open` are required by `dev.sh`, which opens terminal windows and the browser automatically.

> Use `dev.sh` on Linux and `dev.ps1` on Windows. Both launchers prepare the local environment and start the API and web application.

## 4. First-time setup

Run the commands from the repository root. On Windows, you can use the `dev.ps1` launcher in Section 5; it creates missing environment files, installs dependencies when needed, starts PostgreSQL, generates Prisma Client, applies committed migrations, builds the shared package, and opens the API and web application in separate PowerShell windows.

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

### Option B: Windows PowerShell launcher

From the repository root, keep Docker Desktop running and execute:

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.\\dev.ps1
```

The script checks Node.js, pnpm, Docker and Docker Compose; creates missing `.env` files without overwriting existing ones; installs dependencies if `node_modules` is missing; starts PostgreSQL; generates Prisma Client; applies committed migrations; builds the shared package; and opens separate PowerShell windows for the API and web application. It then opens the web application in your browser.

Optional switches:

```powershell
.\\dev.ps1 -NoBrowser
.\\dev.ps1 -SkipInstall
```

`-NoBrowser` skips opening the browser. `-SkipInstall` skips `pnpm install` (use it only when dependencies are already installed).

To stop the API and web application, press `Ctrl+C` in their respective PowerShell windows or close those windows. Stop PostgreSQL separately with:

```powershell
pnpm db:down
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

| Command            | Purpose                                                         |
| ------------------ | --------------------------------------------------------------- |
| `pnpm check`       | Run formatting checks, linting, type-checking, and build checks |
| `pnpm test`        | Run the API test suite                                          |
| `pnpm test:phase2` | Run the v0.2 Phase 2 web tests                                  |
| `pnpm db:up`       | Start the PostgreSQL container                                  |
| `pnpm db:down`     | Stop the PostgreSQL container                                   |
| `pnpm db:generate` | Generate Prisma Client                                          |
| `pnpm db:migrate`  | Apply database migrations                                       |
| `pnpm db:status`   | Show database migration status                                  |
| `pnpm db:seed`     | Load development seed data                                      |
| `pnpm db:studio`   | Open Prisma Studio                                              |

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
9. [Phase 2 quality assessment and test report](docs/phase2/README.md)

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

### قابلیت‌های ارزیابی‌شده در نسخهٔ v0.2

دامنهٔ آزمون فاز دوم دانشگاه به قابلیت‌هایی محدود شده است که در نسخهٔ v0.2 به کاربر ارائه شده‌اند:

- **امروز و فهرست وظایف:** مشاهدهٔ وظایف امروز و فهرست وظایف
- **مدیریت وظیفه:** ایجاد، مشاهدهٔ جزئیات، ویرایش و حذف
- **مشخصات وظیفه:** عنوان، توضیحات، تاریخ و ساعت شروع، تاریخ و ساعت پایان و وضعیت
- **تغییر وضعیت:** به‌روزرسانی وضعیت وظیفه
- **تعامل کشیدن و رهاکردن:** Drag & Drop وظیفه
- **تنظیمات:** تغییر زبان رابط بین فارسی و انگلیسی
- **فضای کاری محلی و ناشناس:** جریان ارزیابی‌شده نیازمند ورود نیست و اطلاعات وظایف در localStorage مرورگر نگهداری می‌شوند.

قابلیت‌های دیگر موجود در بخش‌هایی از مخزن، صرفاً به دلیل وجود کد یا endpoint وارد دامنهٔ آزمون v0.2 نشده‌اند.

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
- **در ویندوز:** Windows PowerShell 5.1 یا جدیدتر و Docker Desktop.
- **در لینوکس:** ابزارهای Konsole و `xdg-open` برای اسکریپت `dev.sh` لازم هستند؛ این اسکریپت پنجره‌های ترمینال و مرورگر را به‌صورت خودکار باز می‌کند.

> در لینوکس از `dev.sh` و در ویندوز از `dev.ps1` استفاده کنید. هر دو اسکریپت محیط محلی را آماده کرده و API و برنامهٔ وب را اجرا می‌کنند. هنگام استفاده از برنامه، Docker Desktop باید روشن بماند.

## ۴. راه‌اندازی اولیه

تمام دستورها را از ریشهٔ مخزن پروژه اجرا کنید. در ویندوز می‌توانید به‌جای اجرای دستی مراحل زیر از اسکریپت `dev.ps1` در بخش ۵ استفاده کنید؛ این اسکریپت فایل‌های محیطیِ موجودنباشد را می‌سازد، در صورت نیاز وابستگی‌ها را نصب می‌کند، PostgreSQL را اجرا می‌کند، Prisma Client و مهاجرت‌ها را آماده می‌کند، بستهٔ مشترک را می‌سازد و API و برنامهٔ وب را در دو پنجرهٔ PowerShell باز می‌کند.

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

### روش دوم: اجرای خودکار در Windows PowerShell

Docker Desktop را روشن نگه دارید و از ریشهٔ مخزن، دستورهای زیر را اجرا کنید:

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.\\dev.ps1
```

اسکریپت نسخهٔ Node.js، pnpm و Docker را بررسی می‌کند؛ فایل‌های محیطیِ موجودنباشد را بدون بازنویسی فایل‌های فعلی می‌سازد؛ در صورت نبودن `node_modules` وابستگی‌ها را نصب می‌کند؛ PostgreSQL را اجرا می‌کند؛ Prisma Client را می‌سازد و مهاجرت‌های ثبت‌شده را اعمال می‌کند؛ سپس بستهٔ مشترک را ساخته و API و برنامهٔ وب را در دو پنجرهٔ جداگانهٔ PowerShell اجرا می‌کند. در پایان، برنامهٔ وب را در مرورگر باز می‌کند.

گزینه‌های اختیاری:

```powershell
.\\dev.ps1 -NoBrowser
.\\dev.ps1 -SkipInstall
```

گزینهٔ `-NoBrowser` از بازشدن خودکار مرورگر جلوگیری می‌کند. گزینهٔ `-SkipInstall` نصب وابستگی‌ها را رد می‌کند و فقط زمانی استفاده شود که وابستگی‌ها از قبل نصب شده باشند.

برای توقف API و برنامهٔ وب، در پنجرهٔ مربوط به هرکدام `Ctrl+C` را فشار دهید یا پنجره را ببندید. برای توقف PostgreSQL جداگانه اجرا کنید:

```powershell
pnpm db:down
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

| دستور              | کاربرد                                    |
| ------------------ | ----------------------------------------- |
| `pnpm check`       | بررسی قالب‌بندی، lint، صحت نوع‌ها و build |
| `pnpm test`        | اجرای مجموعهٔ آزمون‌های API               |
| `pnpm test:phase2` | اجرای آزمون‌های فاز دوم نسخهٔ v0.2        |
| `pnpm db:up`       | اجرای کانتینر PostgreSQL                  |
| `pnpm db:down`     | متوقف‌کردن کانتینر PostgreSQL             |
| `pnpm db:generate` | ساخت Prisma Client                        |
| `pnpm db:migrate`  | اعمال مهاجرت‌های پایگاه داده              |
| `pnpm db:status`   | نمایش وضعیت مهاجرت‌های پایگاه داده        |
| `pnpm db:seed`     | افزودن داده‌های نمونهٔ توسعه              |
| `pnpm db:studio`   | اجرای Prisma Studio                       |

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

## Windows setup and launch

On Windows, install Node.js 22.6+, pnpm 10+, and Docker Desktop, then open Docker Desktop and wait for its engine to start. From the repository root, run PowerShell and execute:

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.\dev.ps1
```

The script creates missing `.env` files from the provided examples (it never overwrites existing ones), installs dependencies when `node_modules` is absent, starts PostgreSQL, generates Prisma Client, applies the committed migrations, builds the shared package, and opens separate PowerShell windows for the API and web app. It then opens `http://localhost:5173` in your browser. API documentation is available at `http://localhost:3000/api/docs`.

Optional switches:

```powershell
.\dev.ps1 -SkipInstall   # Skip automatic pnpm install
.\dev.ps1 -NoBrowser    # Do not open the browser automatically
```

To stop the API and web apps, press `Ctrl+C` in their respective PowerShell windows. PostgreSQL remains running; stop it with `pnpm db:down`. The script uses `pnpm db:deploy`, which applies committed migrations without resetting the database.
