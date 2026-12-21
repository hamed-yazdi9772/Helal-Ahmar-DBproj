USE HelalAhmarDB;
GO


-- ⚠ این فایل «همه» جدول‌هایی را که CrisisMap.sql ساخته حذف می‌کند
-- (هم ساختار و هم اطلاعات داخلشان):
--     Allocation, RegionIncident, Need, Region, Activity
--
-- به این جدول‌ها دست نمی‌زند:
--     Role, Person, InvitationCode, PasswordResetCode   (اصلی هلال احمر)
--     Team, TeamMember                                  (برای آن‌ها TeamReset.sql)
--
-- بعد از اجرا، CrisisMap.sql را دوباره اجرا کنید تا همه از نو ساخته شوند.
-- اول جدول‌های فرزند حذف می‌شوند.

IF DB_NAME() = N'HelalAhmarDB'
BEGIN
    DROP TABLE IF EXISTS Allocation;
    DROP TABLE IF EXISTS RegionIncident;
    DROP TABLE IF EXISTS Need;
    DROP TABLE IF EXISTS Region;
    DROP TABLE IF EXISTS Activity;

    SELECT 'Crisis map tables deleted. Now run CrisisMap.sql' AS Result;
END
ELSE
    SELECT 'Database HelalAhmarDB was not selected. Nothing was deleted.' AS Result;
GO
