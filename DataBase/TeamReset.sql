USE HelalAhmarDB;
GO


-- Removes only what Team.sql added. The original Team rows are kept.
DROP TABLE IF EXISTS TeamMember;
GO

IF EXISTS (
    SELECT 1 FROM sys.key_constraints
    WHERE name = N'UQ_Team_Code' AND parent_object_id = OBJECT_ID(N'Team')
)
    ALTER TABLE Team DROP CONSTRAINT UQ_Team_Code;
GO

IF OBJECT_ID(N'DF_Team_Description', N'D') IS NOT NULL
    ALTER TABLE Team DROP CONSTRAINT DF_Team_Description;
GO

IF OBJECT_ID(N'DF_Team_CreatedAt', N'D') IS NOT NULL
    ALTER TABLE Team DROP CONSTRAINT DF_Team_CreatedAt;
GO

IF COL_LENGTH(N'Team', N'Code') IS NOT NULL
    ALTER TABLE Team DROP COLUMN Code;
IF COL_LENGTH(N'Team', N'Description') IS NOT NULL
    ALTER TABLE Team DROP COLUMN Description;
IF COL_LENGTH(N'Team', N'CreatedAt') IS NOT NULL
    ALTER TABLE Team DROP COLUMN CreatedAt;
IF COL_LENGTH(N'Team', N'UpdatedAt') IS NOT NULL
    ALTER TABLE Team DROP COLUMN UpdatedAt;
GO


DELETE FROM Activity WHERE [Type] = 'team' AND Title <> N'اعزام تیم';
GO

SELECT 'Team page tables reverted' AS Result;
