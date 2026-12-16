USE HelalAhmarDB;
GO




IF OBJECT_ID('Team', 'U') IS NULL
BEGIN
    CREATE TABLE Team (
        TeamID INT IDENTITY(1,1) PRIMARY KEY,
        Code VARCHAR(20) NOT NULL UNIQUE,
        Name NVARCHAR(100) NOT NULL,
        Status VARCHAR(20) NOT NULL
            CHECK (Status IN ('active', 'standby', 'inactive')),
        Description NVARCHAR(500) NOT NULL DEFAULT N'',
        CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
        UpdatedAt DATETIME2 NULL
    );
END
GO



IF OBJECT_ID('TeamMember', 'U') IS NULL
BEGIN
    CREATE TABLE TeamMember (
        TeamMemberID INT IDENTITY(1,1) PRIMARY KEY,
        TeamID INT NOT NULL,
        PersonID INT NOT NULL UNIQUE,
        MemberRole VARCHAR(10) NOT NULL
            CHECK (MemberRole IN ('leader', 'member')),
        JoinedAt DATE NOT NULL,

        FOREIGN KEY (TeamID)
            REFERENCES Team(TeamID)
            ON DELETE CASCADE,

        FOREIGN KEY (PersonID)
            REFERENCES Person(PersonID)
    );
END
GO




IF NOT EXISTS (SELECT * FROM Team)
BEGIN
    INSERT INTO Team (Code, Name, Status, Description)
    VALUES
        ('T-101', N'تیم امداد آلفا', 'active', N'تیم عملیاتی امداد و نجات'),
        ('T-102', N'تیم امداد بتا', 'active', N'تیم عملیاتی امداد و نجات'),
        ('T-103', N'تیم پزشکی', 'active', N'ارائه خدمات درمانی و کمک‌های اولیه'),
        ('T-104', N'تیم پشتیبان', 'standby', N'پشتیبانی و هماهنگی انتقال تجهیزات و منابع'),
        ('T-105', N'تیم قدیمی', 'inactive', N'تیم غیرفعال');
END
GO




SELECT TeamID, Code, Name, Status, Description
FROM Team
ORDER BY TeamID;

SELECT COUNT(*) AS TeamMemberCount
FROM TeamMember;
GO
