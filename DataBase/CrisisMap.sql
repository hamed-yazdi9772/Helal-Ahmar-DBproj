IF DB_ID(N'HelalAhmarDB') IS NULL
    CREATE DATABASE [HelalAhmarDB];
GO


USE HelalAhmarDB;
GO


CREATE TABLE Region (
    RegionID INT IDENTITY(1,1) PRIMARY KEY,
    Code VARCHAR(20) NOT NULL UNIQUE,
    Name NVARCHAR(100) NOT NULL,
    Population INT NOT NULL DEFAULT 0 CHECK (Population >= 0),
    Latitude DECIMAL(9,6) NOT NULL CHECK (Latitude BETWEEN -90 AND 90),
    Longitude DECIMAL(9,6) NOT NULL CHECK (Longitude BETWEEN -180 AND 180),
    Severity VARCHAR(10) NOT NULL
        CHECK (Severity IN ('critical', 'high', 'medium', 'low')),
    Description NVARCHAR(1000) NOT NULL DEFAULT N'',
    Geometry NVARCHAR(MAX) NULL,
    CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    UpdatedAt DATETIME2 NULL
);


CREATE TABLE RegionIncident (
    IncidentID INT IDENTITY(1,1) PRIMARY KEY,
    RegionID INT NOT NULL,
    [Type] NVARCHAR(100) NOT NULL,
    Severity NVARCHAR(10) NOT NULL
        CHECK (Severity IN (N'کم', N'متوسط', N'زیاد', N'بحرانی')),
    OccurrenceTime NVARCHAR(100) NOT NULL,

    FOREIGN KEY (RegionID) REFERENCES Region(RegionID)
);


CREATE TABLE Need (
    NeedID INT IDENTITY(1,1) PRIMARY KEY,
    RegionID INT NOT NULL,
    [Type] NVARCHAR(100) NOT NULL,
    Quantity INT NOT NULL CHECK (Quantity >= 0),
    Priority VARCHAR(10) NOT NULL
        CHECK (Priority IN ('critical', 'high', 'medium', 'low')),

    FOREIGN KEY (RegionID) REFERENCES Region(RegionID)
);


CREATE TABLE Allocation (
    AllocationID INT IDENTITY(1,1) PRIMARY KEY,
    NeedID INT NOT NULL,
    Quantity INT NOT NULL CHECK (Quantity >= 0),
    Status VARCHAR(20) NOT NULL
        CHECK (Status IN ('pending', 'approved', 'active', 'completed', 'cancelled')),
    CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),

    FOREIGN KEY (NeedID) REFERENCES Need(NeedID)
);


CREATE TABLE Team (
    TeamID INT IDENTITY(1,1) PRIMARY KEY,
    Name NVARCHAR(100) NOT NULL,
    Status VARCHAR(20) NOT NULL
        CHECK (Status IN ('active', 'standby', 'inactive'))
);


CREATE TABLE Activity (
    ActivityID INT IDENTITY(1,1) PRIMARY KEY,
    [Type] VARCHAR(30) NOT NULL,
    Title NVARCHAR(200) NOT NULL,
    Description NVARCHAR(500) NOT NULL,
    CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
);


INSERT INTO Region (Code, Name, Population, Latitude, Longitude, Severity, Description)
VALUES
    ('R-001', N'منطقه شمالی', 125000, 35.804000, 51.420000, 'critical', N''),
    ('R-002', N'منطقه مرکزی', 210000, 35.699000, 51.405000, 'high', N''),
    ('R-003', N'منطقه جنوبی', 180000, 35.625000, 51.410000, 'medium', N''),
    ('R-004', N'منطقه غربی', 95000, 35.720000, 51.300000, 'low', N''),
    ('R-005', N'منطقه شرقی', 140000, 35.730000, 51.520000, 'high', N'');


INSERT INTO RegionIncident (RegionID, [Type], Severity, OccurrenceTime)
VALUES
    (1, N'زلزله', N'زیاد', N'امروز'),
    (2, N'آتش‌سوزی', N'متوسط', N'امروز'),
    (3, N'سیل', N'متوسط', N'دیروز'),
    (4, N'حادثه شهری', N'کم', N'دیروز'),
    (5, N'زلزله', N'زیاد', N'امروز');


INSERT INTO Need (RegionID, [Type], Quantity, Priority)
VALUES
    (1, N'آب آشامیدنی', 500, 'critical'),
    (1, N'مواد غذایی', 300, 'high'),
    (2, N'دارو', 200, 'high'),
    (2, N'پتو', 150, 'medium'),
    (3, N'آب آشامیدنی', 250, 'medium'),
    (3, N'مواد غذایی', 100, 'low'),
    (4, N'پتو', 100, 'low'),
    (5, N'دارو', 180, 'critical'),
    (5, N'مواد غذایی', 220, 'high');


INSERT INTO Allocation (NeedID, Quantity, Status)
VALUES
    (1, 200, 'completed'),
    (2, 300, 'completed'),
    (3, 200, 'completed'),
    (4, 150, 'completed'),
    (5, 250, 'completed'),
    (6, 50, 'approved'),
    (7, 100, 'completed'),
    (8, 0, 'pending'),
    (8, 500, 'cancelled'),
    (9, 100, 'approved');


INSERT INTO Team (Name, Status)
VALUES
    (N'تیم امداد آلفا', 'active'),
    (N'تیم امداد بتا', 'active'),
    (N'تیم پزشکی', 'active'),
    (N'تیم پشتیبان', 'standby'),
    (N'تیم قدیمی', 'inactive');


INSERT INTO Activity ([Type], Title, Description, CreatedAt)
VALUES
    ('incident', N'ثبت حادثه جدید', N'زلزله در منطقه شمالی ثبت شد', DATEADD(HOUR, -1, SYSUTCDATETIME())),
    ('need', N'ثبت نیاز جدید', N'نیاز به آب در منطقه شمالی ثبت شد', DATEADD(HOUR, -2, SYSUTCDATETIME())),
    ('allocation', N'تخصیص منابع', N'دارو برای منطقه مرکزی تخصیص یافت', DATEADD(HOUR, -3, SYSUTCDATETIME())),
    ('team', N'اعزام تیم', N'تیم امداد آلفا به منطقه شرقی اعزام شد', DATEADD(HOUR, -5, SYSUTCDATETIME())),
    ('allocation', N'لغو تخصیص', N'تخصیص ۵۰۰ واحد دارو به منطقه شرقی لغو شد', DATEADD(HOUR, -8, SYSUTCDATETIME()));


SELECT 'Region' AS TableName, COUNT(*) AS Total FROM Region
UNION ALL SELECT 'RegionIncident', COUNT(*) FROM RegionIncident
UNION ALL SELECT 'Need', COUNT(*) FROM Need
UNION ALL SELECT 'Allocation', COUNT(*) FROM Allocation
UNION ALL SELECT 'Team', COUNT(*) FROM Team
UNION ALL SELECT 'Activity', COUNT(*) FROM Activity;


SELECT
    r.Code AS Region,
    n.NeedID,
    n.Quantity AS Needed,
    ISNULL(SUM(a.Quantity), 0) AS Allocated
FROM Need n
INNER JOIN Region r ON r.RegionID = n.RegionID
LEFT JOIN Allocation a
    ON a.NeedID = n.NeedID AND a.Status <> 'cancelled'
GROUP BY r.Code, n.NeedID, n.Quantity
ORDER BY n.NeedID;
