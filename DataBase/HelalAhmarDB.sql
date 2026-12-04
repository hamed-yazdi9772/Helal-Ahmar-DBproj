CREATE DATABASE [HelalAhmarDB];


USE HelalAhmarDB;


CREATE TABLE Role (
    RoleID INT IDENTITY(1,1) PRIMARY KEY,
    RoleName VARCHAR(30) NOT NULL UNIQUE
);


CREATE TABLE Person (
    PersonID INT IDENTITY(1,1) PRIMARY KEY,
    FullName NVARCHAR(150) NOT NULL,
    Email NVARCHAR(254) NOT NULL UNIQUE,
    Phone CHAR(11) NOT NULL UNIQUE,
    PasswordHash NVARCHAR(255) NOT NULL,
    RoleID INT NOT NULL,
    IsActive BIT NOT NULL DEFAULT 1,
    CreatedAt DATETIME2 NOT NULL,

    FOREIGN KEY (RoleID) REFERENCES Role(RoleID)
);


CREATE TABLE InvitationCode (
    InvitationCodeID INT IDENTITY(1,1) PRIMARY KEY,
    CodeHash VARCHAR(64) NOT NULL UNIQUE,
    RoleID INT NOT NULL,
    CreatedAt DATETIME2 NOT NULL,
    ExpiresAt DATETIME2 NOT NULL,
    UsedAt DATETIME2 NULL,
    IsActive BIT NOT NULL DEFAULT 1,

    FOREIGN KEY (RoleID) REFERENCES Role(RoleID)
);


CREATE TABLE PasswordResetCode (
    PersonID INT PRIMARY KEY,
    CodeHash VARCHAR(64) NOT NULL,
    CreatedAt DATETIME2 NOT NULL,
    ExpiresAt DATETIME2 NOT NULL,
    Attempts INT NOT NULL DEFAULT 0,

    FOREIGN KEY (PersonID) REFERENCES Person(PersonID)
);


INSERT INTO Role (RoleName)
VALUES
    ('volunteer'),
    ('crisis_manager');

USE HelalAhmarDB;

DECLARE @Code VARCHAR(32) = 'TEST-MANAGER-2026';

DECLARE @RoleID INT = (
    SELECT RoleID
    FROM Role
    WHERE RoleName = 'crisis_manager'
);

IF @RoleID IS NULL
    THROW 50001, 'crisis_manager role not found', 1;

INSERT INTO InvitationCode (
    CodeHash,
    RoleID,
    CreatedAt,
    ExpiresAt,
    UsedAt,
    IsActive
)
VALUES (
    UPPER(CONVERT(
        VARCHAR(64),
        HASHBYTES(
            'SHA2_256',
            UPPER(LTRIM(RTRIM(@Code)))
        ),
        2
    )),
    @RoleID,
    SYSUTCDATETIME(),
    DATEADD(DAY, 1, SYSUTCDATETIME()),
    NULL,
    1
);

SELECT 'Invitation code created successfully' AS Result;

SELECT
    p.PersonID,
    p.FullName,
    p.Email,
    r.RoleName,
    p.IsActive
FROM Person p
INNER JOIN Role r ON p.RoleID = r.RoleID
WHERE p.Email = 'manager.test@example.com';


SELECT
    InvitationCodeID,
    UsedAt,
    IsActive,
    ExpiresAt
FROM InvitationCode;

SELECT
    FullName,
    Email,
    Phone
FROM Person
ORDER BY PersonID;