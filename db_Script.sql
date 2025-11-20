-- ===================================================================
-- DATABASE SETUP
-- ===================================================================
CREATE DATABASE IF NOT EXISTS EventManagementDB_Core;
USE EventManagementDB_Core;
SET FOREIGN_KEY_CHECKS = 0;

-- ===================================================================
-- SECTION 1: DROP OLD OBJECTS (To make script re-runnable)
-- ===================================================================
DROP PROCEDURE IF EXISTS sp_CreateTeamWithLeader;
DROP TRIGGER IF EXISTS trg_CheckVenueCapacity;
DROP FUNCTION IF EXISTS fn_GetEventParticipantCount;
DROP TABLE IF EXISTS TeamMember;
DROP TABLE IF EXISTS Team;
DROP TABLE IF EXISTS EventVolunteer;
DROP TABLE IF EXISTS Registration;
DROP TABLE IF EXISTS Event;
DROP TABLE IF EXISTS Volunteer;
DROP TABLE IF EXISTS Participant;
DROP TABLE IF EXISTS Venue;
DROP TABLE IF EXISTS Organizer;
DROP USER IF EXISTS 'org_admin'@'localhost';
DROP USER IF EXISTS 'data_analyst'@'localhost';

-- ===================================================================
-- SECTION 2: TABLE CREATION (9 Tables, 3NF)
-- ===================================================================

CREATE TABLE IF NOT EXISTS Organizer (
    org_id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(100) NOT NULL UNIQUE,
    phone VARCHAR(20) UNIQUE,
    INDEX idx_org_email (email)
);

CREATE TABLE IF NOT EXISTS Venue (
    venue_id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    location VARCHAR(200),
    capacity INT NOT NULL CHECK (capacity > 0)
);

CREATE TABLE IF NOT EXISTS Participant (
    part_id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    DOB DATE,
    email VARCHAR(100) NOT NULL UNIQUE,
    phone VARCHAR(20) UNIQUE,
    INDEX idx_part_email (email)
);

CREATE TABLE IF NOT EXISTS Volunteer (
    volunteer_id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(100) NOT NULL UNIQUE,
    phone VARCHAR(20) UNIQUE
);

CREATE TABLE IF NOT EXISTS Event (
    event_id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    type VARCHAR(50) NOT NULL,
    budget DECIMAL(10,2) NOT NULL DEFAULT 0.00 CHECK (budget >= 0),
    start_datetime DATETIME NOT NULL,
    end_datetime DATETIME NOT NULL,
    org_id INT,
    venue_id INT,
    
    INDEX idx_event_name (name),
    INDEX idx_event_type (type),
    INDEX idx_event_start (start_datetime),

    FOREIGN KEY (org_id) REFERENCES Organizer(org_id)
        ON DELETE SET NULL
        ON UPDATE CASCADE,
    FOREIGN KEY (venue_id) REFERENCES Venue(venue_id)
        ON DELETE SET NULL
        ON UPDATE CASCADE,
        
    CHECK (type IN ('Hackathon', 'Ideathon', 'Workshop', 'Seminar', 'Contest', 'Expo')),
    CHECK (end_datetime > start_datetime)
);

CREATE TABLE IF NOT EXISTS Registration (
    reg_id INT AUTO_INCREMENT PRIMARY KEY,
    ticket_no VARCHAR(50) NOT NULL UNIQUE,
    payment_status VARCHAR(20) NOT NULL DEFAULT 'Pending',
    reg_datetime TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    part_id INT NOT NULL,
    event_id INT NOT NULL,

    UNIQUE KEY uk_part_event (part_id, event_id),

    FOREIGN KEY (part_id) REFERENCES Participant(part_id)
        ON DELETE CASCADE
        ON UPDATE CASCADE,
    FOREIGN KEY (event_id) REFERENCES Event(event_id)
        ON DELETE CASCADE
        ON UPDATE CASCADE,
        
    CHECK (payment_status IN ('Pending', 'Paid', 'Failed', 'Refunded'))
);

CREATE TABLE IF NOT EXISTS Team (
    team_id INT AUTO_INCREMENT PRIMARY KEY,
    team_name VARCHAR(100) NOT NULL,
    event_id INT NOT NULL,

    UNIQUE KEY uk_team_name_event (event_id, team_name),

    FOREIGN KEY (event_id) REFERENCES Event(event_id)
        ON DELETE CASCADE
        ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS TeamMember (
    team_member_id INT AUTO_INCREMENT PRIMARY KEY,
    team_id INT NOT NULL,
    reg_id INT NOT NULL,
    is_leader BOOLEAN DEFAULT FALSE,

    UNIQUE KEY uk_reg_only (reg_id),
    UNIQUE KEY uk_team_reg (team_id, reg_id),

    FOREIGN KEY (team_id) REFERENCES Team(team_id)
        ON DELETE CASCADE
        ON UPDATE CASCADE,
    FOREIGN KEY (reg_id) REFERENCES Registration(reg_id)
        ON DELETE CASCADE
        ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS EventVolunteer (
    event_volunteer_id INT AUTO_INCREMENT PRIMARY KEY,
    event_id INT NOT NULL,
    volunteer_id INT NOT NULL,
    task VARCHAR(100) DEFAULT 'General Help',

    UNIQUE KEY uk_event_volunteer (event_id, volunteer_id),

    FOREIGN KEY (event_id) REFERENCES Event(event_id)
        ON DELETE CASCADE
        ON UPDATE CASCADE,
    FOREIGN KEY (volunteer_id) REFERENCES Volunteer(volunteer_id)
        ON DELETE CASCADE
        ON UPDATE CASCADE
);

SET FOREIGN_KEY_CHECKS = 1;

-- ===================================================================
-- SECTION 3: DATA INSERTION (Create operations)
-- ===================================================================

-- 1. ORGANIZER TABLE
INSERT INTO Organizer (name, email, phone) VALUES
('Priya Sharma', 'priya.sharma@college.edu', '9880011223'),
('Rohan Gupta', 'rohan.gupta@college.edu', '9880011224'),
('Ananya Reddy', 'ananya.reddy@college.edu', '9880011225'),
('Vikram Singh', 'vikram.singh@college.edu', '9880011226'),
('Meera Krishnan', 'meera.k@college.edu', '9880011227'),
('Arjun Desai', 'arjun.desai@college.edu', '9880011228'),
('Kavya Patel', 'kavya.patel@college.edu', '9880011229'),
('Sameer Ali', 'sameer.ali@college.edu', '9880011230');

-- 2. VENUE TABLE
INSERT INTO Venue (name, location, capacity) VALUES
('MRD Auditorium', 'MRD Block', 1500),
('1A Auditorium', 'GJB', 800),
('1B Auditorium', 'GJB', 800),
('13th Floor Lab', 'BE Block', 3), -- Set low capacity for testing trigger
('3rd Floor Seminar Hall', 'BE Block', 120),
('5th Floor Seminar Hall', 'BE Block', 120),
('7th Floor Seminar Hall', 'BE Block', 120),
('9th Floor Seminar Hall', 'BE Block', 120);

-- 3. PARTICIPANT TABLE
INSERT INTO Participant (name, DOB, email, phone) VALUES
('Aditya Verma', '2003-05-15', 'aditya.v@gmail.com', '9112233445'),
('Sneha Rao', '2004-01-20', 'sneha.rao@gmail.com', '9112233446'),
('Rahul Kumar', '2003-11-30', 'rahul.k@gmail.com', '9112233447'),
('Pooja Shah', '2004-07-10', 'pooja.shah@gmail.com', '9112233448'),
('Karan Mehta', '2003-02-05', 'karan.mehta@gmail.com', '9112233449'),
('Divya Iyer', '2004-09-18', 'divya.iyer@gmail.com', '9112233450'),
('Mohan Nair', '2003-12-01', 'mohan.nair@gmail.com', '9112233451'),
('Aisha Khan', '2004-04-25', 'aisha.khan@gmail.com', '9112233452'),
('Ravi Bajaj', '2003-08-14', 'ravi.bajaj@gmail.com', '9112233453'),
('Sunita Pillai', '2004-06-03', 'sunita.p@gmail.com', '9112233454'),
('Farhan Qureshi', '2003-03-22', 'farhan.q@gmail.com', '9112233455'),
('Geeta Anand', '2004-10-12', 'geeta.anand@gmail.com', '9112233456'),
('Vijay Bhat', '2003-01-30', 'vijay.bhat@gmail.com', '9112233457'),
('Nandini Das', '2004-02-14', 'nandini.das@gmail.com', '9112233458'),
('Omar Abdullah', '2003-07-07', 'omar.a@gmail.com', '9112233459'),
('Ishan Wagle', '2004-05-28', 'ishan.wagle@gmail.com', '9112233460');

-- 4. VOLUNTEER TABLE
INSERT INTO Volunteer (name, email, phone) VALUES
('Rajesh Singh', 'rajesh.s@volunteer.com', '9223344556'),
('Anita Bose', 'anita.bose@volunteer.com', '9223344557'),
('Vijay Kumar', 'vijay.k@volunteer.com', '9223344558'),
('Lakshmi Murthy', 'lakshmi.m@volunteer.com', '9223344559'),
('Imran Khan', 'imran.k@volunteer.com', '9223344560'),
('Preeti Chopra', 'preeti.c@volunteer.com', '9223344561'),
('Harish Reddy', 'harish.r@volunteer.com', '9223344562'),
('Shalini Jha', 'shalini.jha@volunteer.com', '9223344563');

-- 5. EVENT TABLE
INSERT INTO Event (name, type, budget, start_datetime, end_datetime, org_id, venue_id) VALUES
('Inferentia', 'Hackathon', 50000.00, '2024-03-10 09:00:00', '2024-03-11 17:00:00', 1, 1),
('Kodikon', 'Hackathon', 25000.00, '2024-04-22 10:00:00', '2024-04-23 18:00:00', 2, 2),
('Develop for Her', 'Ideathon', 30000.00, '2024-06-05 09:30:00', '2024-06-05 17:30:00', 3, 3),
('Terrathon', 'Hackathon', 40000.00, '2024-08-15 08:00:00', '2024-08-16 16:00:00', 4, 4),
('Algomania', 'Contest', 15000.00, '2024-09-01 14:00:00', '2024-09-01 18:00:00', 5, 5),
('Hackoween', 'Hackathon', 35000.00, '2024-10-31 18:00:00', '2024-11-01 18:00:00', 6, 6),
('Horcrux', 'Hackathon', 20000.00, '2024-11-12 10:00:00', '2024-11-13 10:00:00', 7, 7),
('Engenium', 'Hackathon', 75000.00, '2024-12-20 11:00:00', '2024-12-21 15:00:00', 8, 8);

-- 6. REGISTRATION TABLE
INSERT INTO Registration (ticket_no, payment_status, part_id, event_id) VALUES
('INF-001', 'Paid', 1, 1),
('INF-002', 'Paid', 2, 1),
('KDK-001', 'Paid', 4, 2),
('KDK-002', 'Paid', 5, 2),
('DFH-001', 'Paid', 6, 3),
('DFH-002', 'Paid', 7, 3),
('TER-001', 'Paid', 8, 4), -- Registering for event 4 (Venue 4, capacity 3)
('TER-002', 'Paid', 9, 4), -- Registering for event 4 (Venue 4, capacity 3)
('TER-003', 'Paid', 3, 4), -- Registering for event 4 (Venue 4, capacity 3)
('ALG-001', 'Paid', 10, 5),
('ALG-002', 'Paid', 11, 5),
('HCK-001', 'Paid', 12, 6),
('HCK-002', 'Paid', 13, 6),
('HOR-001', 'Paid', 14, 7),
('HOR-002', 'Paid', 15, 7),
('ENG-001', 'Paid', 16, 8);

-- 7. TEAM TABLE
INSERT INTO Team (team_name, event_id) VALUES
('Byte Busters', 1),
('Code Wizards', 2),
('Idea Igniters', 3),
('Terraformers', 4),
('Algo Kings', 5),
('Hack-o-Lanterns', 6),
('Horcrux Hunters', 7),
('Engenius', 8);

-- 8. EVENTVOLUNTEER TABLE
INSERT INTO EventVolunteer (event_id, volunteer_id, task) VALUES
(1, 1, 'Registration Desk'),
(1, 2, 'Mentoring'),
(2, 3, 'Food & Beverage'),
(3, 4, 'Sponsorship Desk'),
(4, 5, 'Ground Management'),
(5, 6, 'Scoring'),
(6, 7, 'Mentoring'),
(7, 8, 'Cybersecurity Desk');

-- 9. TEAMMEMBER TABLE
INSERT INTO TeamMember (team_id, reg_id, is_leader) VALUES
(1, 1, TRUE),
(1, 2, FALSE),
(2, 3, TRUE),
(2, 4, FALSE),
(3, 5, TRUE),
(3, 6, FALSE),
(4, 7, TRUE),
(4, 8, FALSE),
(4, 9, FALSE),
(5, 10, TRUE),
(5, 11, FALSE),
(6, 12, TRUE),
(6, 13, FALSE),
(7, 14, TRUE),
(7, 15, FALSE),
(8, 16, TRUE);

-- ===================================================================
-- SECTION 4: FUNCTION
-- ===================================================================
DELIMITER $$
CREATE FUNCTION fn_GetEventParticipantCount(
    p_event_id INT
)
RETURNS INT
DETERMINISTIC
READS SQL DATA
BEGIN
    DECLARE participant_count INT;
    
    SELECT COUNT(*) INTO participant_count
    FROM Registration
    WHERE event_id = p_event_id;
    
    RETURN participant_count;
END$$
DELIMITER ;

DELIMITER $$
CREATE FUNCTION fn_IsParticipantRegistered(
    p_part_id INT,
    p_event_id INT
)
RETURNS BOOLEAN
DETERMINISTIC
READS SQL DATA
BEGIN
    DECLARE is_registered BOOLEAN DEFAULT FALSE;
    
    SELECT EXISTS (
        SELECT 1 
        FROM Registration
        WHERE part_id = p_part_id AND event_id = p_event_id
    ) INTO is_registered;
    
    RETURN is_registered;
END$$
DELIMITER ;

-- ===================================================================
-- SECTION 5: TRIGGER
-- ===================================================================
DELIMITER $$
CREATE TRIGGER trg_CheckVenueCapacity
BEFORE INSERT ON Registration
FOR EACH ROW
BEGIN
    DECLARE current_count INT;
    DECLARE max_capacity INT;

    -- Get the current number of registered participants
    SET current_count = fn_GetEventParticipantCount(NEW.event_id);
    
    -- Get the max capacity of the event's venue
    SELECT V.capacity INTO max_capacity
    FROM Event E
    JOIN Venue V ON E.venue_id = V.venue_id
    WHERE E.event_id = NEW.event_id;

    -- Check if the venue is full
    IF current_count >= max_capacity THEN
        -- Throw an error and stop the INSERT
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Error: Event registration failed. The venue is at full capacity.';
    END IF;
END$$
DELIMITER ;

DELIMITER $$
CREATE TRIGGER trg_PromoteNewLeader
AFTER DELETE ON TeamMember
FOR EACH ROW
BEGIN
    DECLARE team_size INT;

    -- 1. Check if the deleted member was a leader (and the team still exists)
    IF OLD.is_leader = TRUE THEN
        
        -- 2. Check how many members are left in the team
        SELECT COUNT(*) INTO team_size
        FROM TeamMember
        WHERE team_id = OLD.team_id;

        -- 3. If members remain, promote the member with the lowest reg_id (oldest member)
        IF team_size > 0 THEN
            UPDATE TeamMember
            SET is_leader = TRUE
            WHERE team_id = OLD.team_id
            ORDER BY reg_id ASC -- Choose the oldest remaining member by registration ID
            LIMIT 1;
        END IF;
    END IF;
END$$
DELIMITER ;

DELIMITER $$
CREATE TRIGGER trg_PreventOverlappingEvents
BEFORE INSERT ON Event
FOR EACH ROW
BEGIN
    DECLARE overlap_count INT;

    SELECT COUNT(*) INTO overlap_count
    FROM Event
    WHERE venue_id = NEW.venue_id
      AND (
            -- New event starts during an existing event OR
            (NEW.start_datetime < end_datetime AND NEW.end_datetime > start_datetime)
          );

    IF overlap_count > 0 THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Error: The selected venue is already booked for another event during this time slot.';
    END IF;
END$$
DELIMITER ;


-- ===================================================================
-- SECTION 6: PROCEDURE
-- ===================================================================
DELIMITER $$
CREATE PROCEDURE sp_GetEventContactList(
    IN p_event_id INT
)
BEGIN
    -- 1. Organizer Contact
    SELECT 
        'Organizer' AS Role, 
        O.name, 
        O.email, 
        O.phone
    FROM Organizer O
    JOIN Event E ON O.org_id = E.org_id
    WHERE E.event_id = p_event_id
    UNION
    
    -- 2. Volunteer Contacts
    SELECT 
        'Volunteer' AS Role, 
        V.name, 
        V.email, 
        V.phone
    FROM Volunteer V
    JOIN EventVolunteer EV ON V.volunteer_id = EV.volunteer_id
    WHERE EV.event_id = p_event_id
    UNION
    
    -- 3. Participant Contacts
    SELECT 
        'Participant' AS Role, 
        P.name, 
        P.email, 
        P.phone
    FROM Participant P
    JOIN Registration R ON P.part_id = R.part_id
    WHERE R.event_id = p_event_id
    ORDER BY Role DESC, name ASC;
END$$
DELIMITER ;


DELIMITER $$
CREATE PROCEDURE sp_DemoteLeaderAndPromote(
    IN p_team_id INT,
    IN p_new_leader_reg_id INT
)
BEGIN
    DECLARE v_old_leader_reg_id INT;
    
    -- 1. Check if the registration ID belongs to the specified team
    IF NOT EXISTS (SELECT 1 FROM TeamMember WHERE team_id = p_team_id AND reg_id = p_new_leader_reg_id) THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Error: New leader is not a member of this team.';
    END IF;

    -- 2. Demote ALL existing leaders (or the specific old leader) in the team
    UPDATE TeamMember
    SET is_leader = FALSE
    WHERE team_id = p_team_id AND is_leader = TRUE;

    -- 3. Promote the new member
    UPDATE TeamMember
    SET is_leader = TRUE
    WHERE team_id = p_team_id AND reg_id = p_new_leader_reg_id;
    
    SELECT * FROM TeamMember WHERE team_id = p_team_id;
END$$
DELIMITER ;

DELIMITER $$
-- SECTION 1: Clean Drop and Create (Must be run as one block with delimiter)
DROP PROCEDURE IF EXISTS sp_CreateTeamWithLeader$$
 
CREATE PROCEDURE sp_CreateTeamWithLeader(
    IN p_leader_reg_id INT,    -- The registration ID of the team leader
    IN p_team_name VARCHAR(100)
)
BEGIN
    DECLARE v_event_id INT;
    DECLARE v_team_id INT;
    
    -- Error handling for duplicate team name (MySQL error code 1062)
    DECLARE CONTINUE HANDLER FOR 1062
    BEGIN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Error: A team with this name already exists for this event.';
    END;

    -- 1. Find the event_id from the leader's registration
    SELECT event_id INTO v_event_id
    FROM Registration
    WHERE reg_id = p_leader_reg_id;
    
    IF v_event_id IS NULL THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Error: Invalid registration ID.';
    ELSE
        -- 2. Create the new team
        INSERT INTO Team (team_name, event_id)
        VALUES (p_team_name, v_event_id);
        
        -- 3. Get the new team_id that was just created
        SET v_team_id = LAST_INSERT_ID();
        
        -- 4. Add the leader to the TeamMember table as leader
        INSERT INTO TeamMember (team_id, reg_id, is_leader)
        VALUES (v_team_id, p_leader_reg_id, TRUE);
        
        -- 5. Return the new team's info
        SELECT * FROM Team WHERE team_id = v_team_id;
    END IF;
END$$

-- Revert delimiter back to semicolon
DELIMITER ;


-- ===================================================================
-- SECTION 7: USERS CREATION & PRIVILEGES
-- ===================================================================


-- 1. Create the 'Organizer Admin' user
CREATE USER 'org_admin'@'localhost' IDENTIFIED BY 'admin123';
GRANT SELECT, INSERT, UPDATE, DELETE ON EventManagementDB_Core.Event TO 'org_admin'@'localhost';
GRANT SELECT, INSERT, UPDATE, DELETE ON EventManagementDB_Core.Team TO 'org_admin'@'localhost';
GRANT SELECT, INSERT, UPDATE, DELETE ON EventManagementDB_Core.TeamMember TO 'org_admin'@'localhost';
GRANT SELECT, INSERT, UPDATE, DELETE ON EventManagementDB_Core.EventVolunteer TO 'org_admin'@'localhost';
GRANT SELECT, INSERT, UPDATE ON EventManagementDB_Core.Registration TO 'org_admin'@'localhost';
GRANT INSERT, UPDATE, DELETE ON EventManagementDB_Core.Participant TO 'org_admin'@'localhost';
GRANT SELECT ON EventManagementDB_Core.Volunteer TO 'org_admin'@'localhost';
GRANT EXECUTE ON PROCEDURE EventManagementDB_Core.sp_CreateTeamWithLeader TO 'org_admin'@'localhost';
GRANT SELECT ON EventManagementDB_Core.Organizer TO 'org_admin'@'localhost';
GRANT SELECT ON EventManagementDB_Core.Venue TO 'org_admin'@'localhost';

-- 2. Create the 'Analyst' user
CREATE USER 'data_analyst'@'localhost' IDENTIFIED BY 'analyst123';
GRANT SELECT ON EventManagementDB_Core.* TO 'data_analyst'@'localhost';

-- 3. Create the 'Application' user for the website
CREATE USER 'app_user'@'localhost' IDENTIFIED BY 'user123';
-- Grant SELECT on everything (read access is broad)
GRANT SELECT ON EventManagementDB_Core.* TO 'app_user'@'localhost';

-- Grant DML only on tables users interact with directly
GRANT INSERT, UPDATE ON EventManagementDB_Core.Participant TO 'app_user'@'localhost';
GRANT INSERT, UPDATE ON EventManagementDB_Core.Registration TO 'app_user'@'localhost';
GRANT INSERT, UPDATE, DELETE ON EventManagementDB_Core.Team TO 'app_user'@'localhost';
GRANT INSERT, UPDATE, DELETE ON EventManagementDB_Core.TeamMember TO 'app_user'@'localhost';

-- Grant EXECUTE on necessary procedures (e.g., team creation)
GRANT EXECUTE ON PROCEDURE EventManagementDB_Core.sp_CreateTeamWithLeader TO 'app_user'@'localhost';

FLUSH PRIVILEGES;

-- ===================================================================
-- SECTION 8: DEMONSTRATION QUERIES (For Marking)
-- ===================================================================

/*
-- Run these one by one to demonstrate your project.

-- 1. READ Operation
SELECT * FROM Participant;

-- 2. UPDATE Operation
UPDATE Participant
SET phone = '9999988888'
WHERE part_id = 8; -- Aisha Khan's ID

-- 3. DELETE Operation
DELETE FROM Participant
WHERE part_id = 16; -- Ishan Wagle's ID (this will cascade delete his registration)

-- 4. JOIN Query
-- "Get a list of all participants for 'Inferentia' (event_id 1)"
SELECT P.name, P.email, R.ticket_no
FROM Participant P
JOIN Registration R ON P.part_id = R.part_id
WHERE R.event_id = 1;

-- 5. AGGREGATE Query
-- "Show a count of how many participants are registered for each event."
SELECT 
    E.name AS event_name, 
    COUNT(R.reg_id) AS total_registrations
FROM Event E
LEFT JOIN Registration R ON E.event_id = R.event_id
GROUP BY E.name
ORDER BY total_registrations DESC;

-- 6. NESTED Query
-- "Find the names of all participants who are on a team."
SELECT name, email
FROM Participant
WHERE part_id IN (
    SELECT R.part_id
    FROM Registration R
    WHERE R.reg_id IN (
        SELECT reg_id FROM TeamMember
    )
);

-- 7. DEMONSTRATE THE TRIGGER (This query should FAIL)
-- The venue for Terrathon (event_id 4) has a capacity of 3.
-- We already inserted 3 participants (part_id 8, 9, 3).
-- This 4th insert should be blocked by 'trg_CheckVenueCapacity'.
INSERT INTO Registration (ticket_no, payment_status, part_id, event_id)
VALUES ('TER-004', 'Paid', 1, 4);

-- 8. DEMONSTRATE THE PROCEDURE
-- Creates a new team for 'Kodikon' (event_id 2)
-- with 'Pooja Shah' (reg_id 3) as the leader.
CALL sp_CreateTeamWithLeader(3, 'Code Ninjas');

*/

SELECT * FROM Organizer;
SELECT * FROM Venue;
SELECT * FROM Participant;
SELECT * FROM Volunteer;
SELECT * FROM Event;
SELECT * FROM Registration;
SELECT * FROM Team;
SELECT * FROM EventVolunteer;
SELECT * FROM TeamMember;

-- Complete Organizer Permissions Fix
-- Run this in MySQL to grant full CRUD permissions to org_admin

USE EventManagementDB_Core;

-- Grant full CRUD on Organizer table
GRANT SELECT, INSERT, UPDATE, DELETE ON EventManagementDB_Core.Organizer TO 'org_admin'@'localhost';

-- Grant full CRUD on Participant table
GRANT SELECT, INSERT, UPDATE, DELETE ON EventManagementDB_Core.Participant TO 'org_admin'@'localhost';

-- Grant full CRUD on Volunteer table
GRANT SELECT, INSERT, UPDATE, DELETE ON EventManagementDB_Core.Volunteer TO 'org_admin'@'localhost';

-- Grant SELECT on Venue (needed for event management)
GRANT SELECT ON EventManagementDB_Core.Venue TO 'org_admin'@'localhost';

-- Grant EXECUTE on stored procedure
GRANT EXECUTE ON PROCEDURE EventManagementDB_Core.sp_GetEventContactList TO 'org_admin'@'localhost';

FLUSH PRIVILEGES;

-- Verify permissions
SHOW GRANTS FOR 'org_admin'@'localhost';


GRANT EXECUTE ON PROCEDURE EventManagementDB_Core.sp_GetEventContactList TO 'data_analyst'@'localhost';
FLUSH PRIVILEGES;

-- Complete Organizer Permissions Fix
-- Run this in MySQL to grant full CRUD permissions to org_admin

USE EventManagementDB_Core;

-- Grant full CRUD on Organizer table
GRANT SELECT, INSERT, UPDATE, DELETE ON EventManagementDB_Core.Organizer TO 'org_admin'@'localhost';

-- Grant full CRUD on Participant table
GRANT SELECT, INSERT, UPDATE, DELETE ON EventManagementDB_Core.Participant TO 'org_admin'@'localhost';

-- Grant full CRUD on Volunteer table
GRANT SELECT, INSERT, UPDATE, DELETE ON EventManagementDB_Core.Volunteer TO 'org_admin'@'localhost';

-- Grant SELECT on Venue (needed for event management)
GRANT SELECT ON EventManagementDB_Core.Venue TO 'org_admin'@'localhost';

-- Grant EXECUTE on stored procedure
GRANT EXECUTE ON PROCEDURE EventManagementDB_Core.sp_GetEventContactList TO 'org_admin'@'localhost';

FLUSH PRIVILEGES;

-- Verify permissions
SHOW GRANTS FOR 'org_admin'@'localhost';


