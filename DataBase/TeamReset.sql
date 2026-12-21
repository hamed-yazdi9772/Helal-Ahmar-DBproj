USE HelalAhmarDB;
GO


-- ⚠ این فایل «همه» جدول‌های صفحه تیم‌ها را حذف می‌کند
-- (هم ساختار و هم اطلاعات داخلشان):
--     TeamMember, Team
--
-- به این جدول‌ها دست نمی‌زند:
--     Role, Person, InvitationCode, PasswordResetCode   (اصلی هلال احمر)
--     Region, Need, Allocation, RegionIncident          (نقشه بحران)
--     Activity                                          (فقط ردیف‌های نوع team پاک می‌شوند)
--
-- حذف TeamMember داوطلب را از Person پاک نمی‌کند، فقط عضویتش را.
-- بعد از اجرا، Team.sql را دوباره اجرا کنید.

IF DB_NAME() = N'HelalAhmarDB'
BEGIN
    DROP TABLE IF EXISTS TeamMember;
    DROP TABLE IF EXISTS Team;

    -- اگر CrisisMapReset.sql قبلاً Activity را حذف کرده باشد، این خط خطا نمی‌دهد
    IF OBJECT_ID('Activity', 'U') IS NOT NULL
        DELETE FROM Activity
        WHERE [Type] = 'team';

    SELECT 'Team tables deleted. Now run Team.sql' AS Result;
END
ELSE
    SELECT 'Database HelalAhmarDB was not selected. Nothing was deleted.' AS Result;
GO
