import { describe, it } from 'node:test';
import assert from 'node:assert';
import { LANGUAGES, translations } from '../shared/lib/i18n.ts';

describe('i18n internationalization', () => {
  it('defines English and Persian languages with correct directions', () => {
    assert.strictEqual(LANGUAGES.length, 2);
    const en = LANGUAGES.find((l) => l.code === 'en');
    const fa = LANGUAGES.find((l) => l.code === 'fa');

    assert.ok(en, 'English should be defined');
    assert.strictEqual(en.dir, 'ltr');
    assert.strictEqual(en.nativeName, 'English');

    assert.ok(fa, 'Persian should be defined');
    assert.strictEqual(fa.dir, 'rtl');
    assert.strictEqual(fa.nativeName, 'فارسی');
  });

  it('provides translations for all common keys in both en and fa', () => {
    const enKeys = Object.keys(translations.en) as (keyof typeof translations.en)[];
    const faKeys = Object.keys(translations.fa);

    assert.ok(enKeys.length > 30, 'English dictionary should contain ample keys');
    assert.strictEqual(
      faKeys.length,
      enKeys.length,
      'Persian dictionary should contain matching key count',
    );

    for (const key of enKeys) {
      const enVal = translations.en[key];
      const faVal = translations.fa[key as keyof typeof translations.fa];
      assert.ok(enVal && enVal.length > 0, `English key ${key} should not be empty`);
      assert.ok(faVal && faVal.length > 0, `Persian key ${key} should not be empty`);
    }
  });

  it('translates core navigation items into Persian accurately', () => {
    assert.strictEqual(translations.fa.inbox, 'صندوق ورودی');
    assert.strictEqual(translations.fa.today, 'امروز');
    assert.strictEqual(translations.fa.upcoming, 'آینده');
    assert.strictEqual(translations.fa.projects, 'پروژه‌ها');
    assert.strictEqual(translations.fa.groups, 'گروه‌ها');
    assert.strictEqual(translations.fa.completed, 'تکمیل‌شده');
    assert.strictEqual(translations.fa.search, 'جستجو');
    assert.strictEqual(translations.fa.settings, 'تنظیمات');
    assert.strictEqual(translations.fa.more, 'بیشتر');
    assert.strictEqual(translations.fa.newTask, 'وظیفه جدید');
    assert.strictEqual(translations.fa.addTask, 'افزودن وظیفه');
    assert.strictEqual(translations.fa.addProject, 'افزودن پروژه');
  });

  it('translates auth, settings, and notifications accurately in Persian', () => {
    assert.strictEqual(translations.fa.signIn, 'ورود');
    assert.strictEqual(translations.fa.signUp, 'ایجاد حساب کاربری');
    assert.strictEqual(translations.fa.forgotPassword, 'رمز عبور را فراموش کرده‌اید؟');
    assert.strictEqual(translations.fa.resetPassword, 'بازیابی رمز عبور');
    assert.strictEqual(translations.fa.dueReminders, 'یادآوری موعد');
    assert.strictEqual(translations.fa.groupAssignments, 'وظایف محول شده گروهی');
    assert.strictEqual(translations.fa.reduceMotion, 'کاهش انیمیشن‌ها');
    assert.strictEqual(translations.fa.light, 'روشن');
    assert.strictEqual(translations.fa.dark, 'تاریک');
    assert.strictEqual(translations.fa.system, 'سیستم');
  });
});
