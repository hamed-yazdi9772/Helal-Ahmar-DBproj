-- =====================================================================
-- Crisis Map page - database script
-- Tables used by the crisis map (regions, needs, incidents, ...).
-- Run it ONCE. To run it again, run CrisisMapReset.sql first.
-- =====================================================================

IF DB_ID(N'HelalAhmarDB') IS NULL
    CREATE DATABASE [HelalAhmarDB];


USE HelalAhmarDB;


-- =====================================================================
-- Part 1: Tables
-- =====================================================================

-- A place on the map
CREATE TABLE Region (
    RegionID INT IDENTITY(1,1) PRIMARY KEY,
    Code VARCHAR(20) NOT NULL UNIQUE,
    Name NVARCHAR(150) NOT NULL,
    Population INT NOT NULL,
    Latitude DECIMAL(9,6) NOT NULL,
    Longitude DECIMAL(9,6) NOT NULL
);


-- A crisis event (earthquake, flood, ...)
-- EndedAt is NULL while the incident is still active
CREATE TABLE Incident (
    IncidentID INT IDENTITY(1,1) PRIMARY KEY,
    Name NVARCHAR(200) NOT NULL,
    [Type] NVARCHAR(50) NOT NULL,
    Severity VARCHAR(10) NOT NULL
        CHECK (Severity IN ('critical', 'high', 'medium', 'low')),
    StartedAt DATE NOT NULL,
    EndedAt DATE NULL
);


-- Which regions were damaged by which incident
CREATE TABLE IncidentRegion (
    IncidentID INT NOT NULL,
    RegionID INT NOT NULL,

    PRIMARY KEY (IncidentID, RegionID),
    FOREIGN KEY (IncidentID) REFERENCES Incident(IncidentID),
    FOREIGN KEY (RegionID) REFERENCES Region(RegionID)
);


-- Something a region needs (water, food, medicine, ...)
CREATE TABLE Need (
    NeedID INT IDENTITY(1,1) PRIMARY KEY,
    Code VARCHAR(30) NOT NULL UNIQUE,
    RegionID INT NOT NULL,
    [Type] NVARCHAR(50) NOT NULL,
    Quantity INT NOT NULL,
    Priority VARCHAR(10) NOT NULL
        CHECK (Priority IN ('critical', 'high', 'medium', 'low')),

    FOREIGN KEY (RegionID) REFERENCES Region(RegionID)
);


-- Resources sent to cover a need
-- A 'cancelled' allocation does not count as covering the need
CREATE TABLE Allocation (
    AllocationID INT IDENTITY(1,1) PRIMARY KEY,
    NeedID INT NOT NULL,
    Quantity INT NOT NULL,
    Status VARCHAR(20) NOT NULL
        CHECK (Status IN ('pending', 'approved', 'active', 'completed', 'cancelled')),
    CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),

    FOREIGN KEY (NeedID) REFERENCES Need(NeedID)
);


-- Rescue / relief teams (the map counts the 'active' ones)
CREATE TABLE Team (
    TeamID INT IDENTITY(1,1) PRIMARY KEY,
    Name NVARCHAR(100) NOT NULL,
    Status VARCHAR(20) NOT NULL
        CHECK (Status IN ('active', 'standby', 'inactive'))
);


-- "Latest activity" list on the map page
CREATE TABLE Activity (
    ActivityID INT IDENTITY(1,1) PRIMARY KEY,
    [Type] VARCHAR(30) NOT NULL,
    Title NVARCHAR(200) NOT NULL,
    Description NVARCHAR(500) NOT NULL,
    CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
);


-- =====================================================================
-- Part 2: Sample data (for testing only)
-- The ids below (1, 2, 3, ...) follow the order of the rows above.
-- =====================================================================

-- Regions: 1 = north, 2 = center, 3 = south, 4 = west, 5 = east
INSERT INTO Region (Code, Name, Population, Latitude, Longitude)
VALUES
    ('R-001', N'منطقه شمالی', 125000, 35.804000, 51.420000),
    ('R-002', N'منطقه مرکزی', 210000, 35.699000, 51.405000),
    ('R-003', N'منطقه جنوبی', 180000, 35.625000, 51.410000),
    ('R-004', N'منطقه غربی',   95000, 35.720000, 51.300000),
    ('R-005', N'منطقه شرقی',  140000, 35.730000, 51.520000);


-- Incidents: the 6th one has an end date, so it is not active
INSERT INTO Incident (Name, [Type], Severity, StartedAt, EndedAt)
VALUES
    (N'زلزله شمال',           N'زلزله',    'critical', '2026-11-01', NULL),
    (N'سیل مرکز',             N'سیل',      'high',     '2026-11-05', NULL),
    (N'آتش‌سوزی جنوب',        N'آتش‌سوزی', 'medium',   '2026-11-10', NULL),
    (N'رانش زمین غرب',        N'رانش',     'low',      '2026-11-12', NULL),
    (N'سیل شرق',              N'سیل',      'high',     '2026-11-15', NULL),
    (N'زلزله شرق (تمام‌شده)', N'زلزله',    'critical', '2026-10-01', '2026-10-20');


-- IncidentID, RegionID
INSERT INTO IncidentRegion (IncidentID, RegionID)
VALUES
    (1, 1),
    (2, 2),
    (3, 3),
    (4, 4),
    (5, 5),
    (6, 5);


-- Needs: NeedID 1 = N-101, 2 = N-102, 3 = N-201, 4 = N-202, 5 = N-301,
--        6 = N-302, 7 = N-401, 8 = N-501, 9 = N-502
INSERT INTO Need (Code, RegionID, [Type], Quantity, Priority)
VALUES
    ('N-101', 1, N'آب',   500, 'critical'),
    ('N-102', 1, N'غذا',  300, 'high'),
    ('N-201', 2, N'دارو', 200, 'high'),
    ('N-202', 2, N'پتو',  150, 'medium'),
    ('N-301', 3, N'آب',   250, 'medium'),
    ('N-302', 3, N'غذا',  100, 'low'),
    ('N-401', 4, N'پتو',  100, 'low'),
    ('N-501', 5, N'دارو', 180, 'critical'),
    ('N-502', 5, N'غذا',  220, 'high');


-- Allocations: NeedID, Quantity, Status
-- Need 8 (N-501) has a pending 0 and a CANCELLED 500, so it stays uncovered
INSERT INTO Allocation (NeedID, Quantity, Status)
VALUES
    (1, 200, 'completed'),
    (2, 300, 'completed'),
    (3, 200, 'completed'),
    (4, 150, 'completed'),
    (5, 250, 'completed'),
    (6,  50, 'approved'),
    (7, 100, 'completed'),
    (8,   0, 'pending'),
    (8, 500, 'cancelled'),
    (9, 100, 'approved');


-- Teams: 3 active, 1 standby, 1 inactive
INSERT INTO Team (Name, Status)
VALUES
    (N'تیم امداد آلفا', 'active'),
    (N'تیم امداد بتا',  'active'),
    (N'تیم پزشکی',      'active'),
    (N'تیم پشتیبان',    'standby'),
    (N'تیم قدیمی',      'inactive');


INSERT INTO Activity ([Type], Title, Description, CreatedAt)
VALUES
    ('incident',   N'ثبت حادثه جدید', N'زلزله در منطقه شمالی ثبت شد',            DATEADD(HOUR, -1, SYSUTCDATETIME())),
    ('need',       N'ثبت نیاز جدید',  N'نیاز به آب در منطقه شمالی ثبت شد',       DATEADD(HOUR, -2, SYSUTCDATETIME())),
    ('allocation', N'تخصیص منابع',    N'دارو برای منطقه مرکزی تخصیص یافت',       DATEADD(HOUR, -3, SYSUTCDATETIME())),
    ('team',       N'اعزام تیم',      N'تیم امداد آلفا به منطقه شرقی اعزام شد',   DATEADD(HOUR, -5, SYSUTCDATETIME())),
    ('allocation', N'لغو تخصیص',      N'تخصیص ۵۰۰ واحد دارو به منطقه شرقی لغو شد', DATEADD(HOUR, -8, SYSUTCDATETIME()));


-- =====================================================================
-- Part 3: Check that everything was created
-- Expected: Region 5, Incident 6, IncidentRegion 6, Need 9,
--           Allocation 10, Team 5, Activity 5
-- =====================================================================

SELECT 'Region' AS TableName, COUNT(*) AS Total FROM Region
UNION ALL SELECT 'Incident', COUNT(*) FROM Incident
UNION ALL SELECT 'IncidentRegion', COUNT(*) FROM IncidentRegion
UNION ALL SELECT 'Need', COUNT(*) FROM Need
UNION ALL SELECT 'Allocation', COUNT(*) FROM Allocation
UNION ALL SELECT 'Team', COUNT(*) FROM Team
UNION ALL SELECT 'Activity', COUNT(*) FROM Activity;


-- Each need with the quantity allocated to it (cancelled ones are ignored)
SELECT
    n.Code,
    n.Quantity AS Needed,
    ISNULL(SUM(a.Quantity), 0) AS Allocated
FROM Need n
LEFT JOIN Allocation a
    ON a.NeedID = n.NeedID AND a.Status <> 'cancelled'
GROUP BY n.Code, n.Quantity
ORDER BY n.Code;
