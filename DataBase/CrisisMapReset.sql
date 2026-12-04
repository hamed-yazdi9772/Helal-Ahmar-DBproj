-- =====================================================================
-- Crisis Map page - reset script (for testing only)
-- Deletes ONLY the crisis map tables and all their data,
-- so CrisisMap.sql can be run again from the start.
-- The order matters: tables that point to other tables go first.
-- =====================================================================

USE HelalAhmarDB;


DROP TABLE IF EXISTS Activity;
DROP TABLE IF EXISTS Team;
DROP TABLE IF EXISTS Allocation;
DROP TABLE IF EXISTS Need;
DROP TABLE IF EXISTS IncidentRegion;
DROP TABLE IF EXISTS Incident;
DROP TABLE IF EXISTS Region;


SELECT 'Crisis map tables deleted' AS Result;
