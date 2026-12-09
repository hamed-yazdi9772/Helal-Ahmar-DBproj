IF DB_ID(N'HelalAhmarDB') IS NULL
    THROW 50001, 'HelalAhmarDB does not exist. Run CrisisMap.sql first.', 1;
GO


USE HelalAhmarDB;
GO


IF OBJECT_ID(N'Team', N'U') IS NULL
    THROW 50002, 'Team table does not exist. Run CrisisMap.sql first.', 1;
GO


/* =========================================
   Team: extend the existing table
========================================= */

IF COL_LENGTH(N'Team', N'Code') IS NULL
    ALTER TABLE Team ADD Code VARCHAR(20) NULL;
GO

IF COL_LENGTH(N'Team', N'Description') IS NULL
    ALTER TABLE Team ADD Description NVARCHAR(500) NOT NULL
        CONSTRAINT DF_Team_Description DEFAULT N'';
GO

IF COL_LENGTH(N'Team', N'CreatedAt') IS NULL
    ALTER TABLE Team ADD CreatedAt DATETIME2 NOT NULL
        CONSTRAINT DF_Team_CreatedAt DEFAULT SYSUTCDATETIME();
GO

IF COL_LENGTH(N'Team', N'UpdatedAt') IS NULL
    ALTER TABLE Team ADD UpdatedAt DATETIME2 NULL;
GO


-- Existing teams get a code: T-101, T-102, ...
UPDATE Team
SET Code = CONCAT('T-', 100 + TeamID)
WHERE Code IS NULL;
GO

ALTER TABLE Team ALTER COLUMN Code VARCHAR(20) NOT NULL;
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.key_constraints
    WHERE name = N'UQ_Team_Code' AND parent_object_id = OBJECT_ID(N'Team')
)
    ALTER TABLE Team ADD CONSTRAINT UQ_Team_Code UNIQUE (Code);
GO


UPDATE Team SET Description = N'تیم عملیاتی امداد و نجات'
WHERE Name = N'تیم امداد آلفا' AND Description = N'';

UPDATE Team SET Description = N'تیم عملیاتی امداد و نجات'
WHERE Name = N'تیم امداد بتا' AND Description = N'';

UPDATE Team SET Description = N'ارائه خدمات درمانی و کمک‌های اولیه'
WHERE Name = N'تیم پزشکی' AND Description = N'';

UPDATE Team SET Description = N'پشتیبانی و هماهنگی انتقال تجهیزات و منابع'
WHERE Name = N'تیم پشتیبان' AND Description = N'';

UPDATE Team SET Description = N'تیم غیرفعال'
WHERE Name = N'تیم قدیمی' AND Description = N'';
GO


/* =========================================
   TeamMember: volunteers that belong to a team
========================================= */

IF OBJECT_ID(N'TeamMember', N'U') IS NULL
CREATE TABLE TeamMember (
    TeamMemberID INT IDENTITY(1,1) PRIMARY KEY,
    TeamID INT NOT NULL,
    PersonID INT NOT NULL,
    MemberRole VARCHAR(10) NOT NULL DEFAULT 'member'
        CHECK (MemberRole IN ('leader', 'member')),
    JoinedAt DATE NOT NULL DEFAULT CAST(SYSUTCDATETIME() AS DATE),

    -- Deleting a team removes its memberships only; the volunteer stays.
    CONSTRAINT FK_TeamMember_Team
        FOREIGN KEY (TeamID) REFERENCES Team(TeamID) ON DELETE CASCADE,

    CONSTRAINT FK_TeamMember_Person
        FOREIGN KEY (PersonID) REFERENCES Person(PersonID),

    -- A volunteer can belong to only one team.
    CONSTRAINT UQ_TeamMember_Person UNIQUE (PersonID)
);
GO


-- A team can have at most one leader.
IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE name = N'UX_TeamMember_OneLeader'
      AND object_id = OBJECT_ID(N'TeamMember')
)
    CREATE UNIQUE INDEX UX_TeamMember_OneLeader
        ON TeamMember (TeamID)
        WHERE MemberRole = 'leader';
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE name = N'IX_TeamMember_TeamID'
      AND object_id = OBJECT_ID(N'TeamMember')
)
    CREATE INDEX IX_TeamMember_TeamID ON TeamMember (TeamID);
GO


SELECT 'Team' AS TableName, COUNT(*) AS Total FROM Team
UNION ALL SELECT 'TeamMember', COUNT(*) FROM TeamMember;

SELECT TeamID, Code, Name, Status, Description FROM Team ORDER BY TeamID;
