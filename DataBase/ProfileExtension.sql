USE HelalAhmarDB;
GO


IF COL_LENGTH('dbo.Person', 'Username') IS NULL
    ALTER TABLE dbo.Person
    ADD Username NVARCHAR(30) NULL;

IF COL_LENGTH('dbo.Person', 'City') IS NULL
    ALTER TABLE dbo.Person
    ADD City NVARCHAR(100) NULL;

IF COL_LENGTH('dbo.Person', 'BirthDate') IS NULL
    ALTER TABLE dbo.Person
    ADD BirthDate DATE NULL;




IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = 'IX_Person_Username'
      AND object_id = OBJECT_ID('dbo.Person')
)
    CREATE UNIQUE INDEX IX_Person_Username
    ON dbo.Person(Username)
    WHERE Username IS NOT NULL;


IF OBJECT_ID('dbo.PersonSkill', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.PersonSkill (
        PersonID INT NOT NULL,
        SkillName NVARCHAR(100) NOT NULL,
        SkillLevel NVARCHAR(20) NOT NULL,

        PRIMARY KEY (PersonID, SkillName),

        FOREIGN KEY (PersonID)
            REFERENCES dbo.Person(PersonID)
    );
END;


SELECT
    PersonID,
    FullName,
    Email,
    Phone,
    Username,
    City,
    BirthDate,
    CreatedAt
FROM dbo.Person;

SELECT *
FROM dbo.PersonSkill;