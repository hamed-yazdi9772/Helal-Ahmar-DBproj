USE HelalAhmarDB;
GO


-- Removes the Team page tables and puts back the original Team table
-- from CrisisMap.sql, so the crisis map keeps working.
DROP TABLE IF EXISTS TeamMember;
DROP TABLE IF EXISTS Team;


CREATE TABLE Team (
    TeamID INT IDENTITY(1,1) PRIMARY KEY,
    Name NVARCHAR(100) NOT NULL,
    Status VARCHAR(20) NOT NULL
        CHECK (Status IN ('active', 'standby', 'inactive'))
);


INSERT INTO Team (Name, Status)
VALUES
    (N'تیم امداد آلفا', 'active'),
    (N'تیم امداد بتا', 'active'),
    (N'تیم پزشکی', 'active'),
    (N'تیم پشتیبان', 'standby'),
    (N'تیم قدیمی', 'inactive');


DELETE FROM Activity
WHERE [Type] = 'team' AND Title <> N'اعزام تیم';


SELECT 'Team page tables deleted' AS Result;
