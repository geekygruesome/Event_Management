const express = require('express');
const router = express.Router();
const { getPool } = require('../config/db');

// Middleware to check organizer role
const requireOrganizer = (req, res, next) => {
    if (!req.session.user || req.session.role !== 'organizer') {
        return res.redirect('/login');
    }
    next();
};

// Apply middleware to all routes
router.use(requireOrganizer);

// Dashboard
router.get('/dashboard', async (req, res) => {
    try {
        let pool;
        try {
            pool = getPool('organizer');
        } catch (poolError) {
            const { defaultPool } = require('../config/db');
            pool = defaultPool;
        }
        
        const orgId = req.session.user.id;
        
        // Get events organized by this user
        const [events] = await pool.execute(`
            SELECT e.*, v.name as venue_name, v.capacity,
                   (SELECT COUNT(*) FROM Registration WHERE event_id = e.event_id) as participant_count
            FROM Event e
            LEFT JOIN Venue v ON e.venue_id = v.venue_id
            WHERE e.org_id = ?
            ORDER BY e.start_datetime DESC
        `, [orgId]);
        
        // Get statistics
        const [stats] = await pool.execute(`
            SELECT 
                COUNT(DISTINCT e.event_id) as total_events,
                SUM((SELECT COUNT(*) FROM Registration WHERE event_id = e.event_id)) as total_participants,
                SUM(e.budget) as total_budget
            FROM Event e
            WHERE e.org_id = ?
        `, [orgId]);
        
        res.render('organizer/dashboard', { 
            events, 
            stats: stats[0] || { total_events: 0, total_participants: 0, total_budget: 0 }
        });
    } catch (error) {
        console.error('Error loading organizer dashboard:', error);
        res.render('organizer/dashboard', { events: [], stats: {} });
    }
});

// Manage Events
router.get('/events', async (req, res) => {
    try {
        let pool;
        try {
            pool = getPool('organizer');
        } catch (poolError) {
            const { defaultPool } = require('../config/db');
            pool = defaultPool;
        }
        
        const orgId = req.session.user.id;
        
        const [events] = await pool.execute(`
            SELECT e.*, v.name as venue_name, v.capacity,
                   (SELECT COUNT(*) FROM Registration WHERE event_id = e.event_id) as participant_count
            FROM Event e
            LEFT JOIN Venue v ON e.venue_id = v.venue_id
            WHERE e.org_id = ?
            ORDER BY e.start_datetime DESC
        `, [orgId]);
        
        // Get venues and organizers for dropdowns
        const [venues] = await pool.execute('SELECT * FROM Venue ORDER BY name');
        const [organizers] = await pool.execute('SELECT * FROM Organizer ORDER BY name');
        
        res.render('organizer/events', { events, venues, organizers });
    } catch (error) {
        console.error('Error loading events:', error);
        res.render('organizer/events', { events: [], venues: [], organizers: [], error: error.message });
    }
});

// Manage Teams
router.get('/teams', async (req, res) => {
    try {
        let pool;
        try {
            pool = getPool('organizer');
        } catch (poolError) {
            const { defaultPool } = require('../config/db');
            pool = defaultPool;
        }
        
        const orgId = req.session.user.id;
        
        // Get teams for events organized by this user
        const [teams] = await pool.execute(`
            SELECT t.*, e.name as event_name, e.event_id,
                   (SELECT COUNT(*) FROM TeamMember WHERE team_id = t.team_id) as member_count
            FROM Team t
            JOIN Event e ON t.event_id = e.event_id
            WHERE e.org_id = ?
            ORDER BY e.start_datetime DESC, t.team_name ASC
        `, [orgId]);
        
        res.render('organizer/teams', { teams });
    } catch (error) {
        console.error('Error loading teams:', error);
        res.render('organizer/teams', { teams: [], error: error.message });
    }
});

// Delete team
router.delete('/teams/:id', async (req, res) => {
    try {
        let pool;
        try {
            pool = getPool('organizer');
        } catch (poolError) {
            const { defaultPool } = require('../config/db');
            pool = defaultPool;
        }
        
        await pool.execute('DELETE FROM Team WHERE team_id = ?', [req.params.id]);
        res.json({ success: true, message: 'Team deleted successfully' });
    } catch (error) {
        console.error('Error deleting team:', error);
        res.status(500).json({ error: error.message || 'Failed to delete team', details: error.sqlMessage });
    }
});

// Remove a team member (organizer action) - promotes next member if leader removed
router.delete('/teams/:teamId/members/:memberId', async (req, res) => {
    try {
        let pool;
        try {
            pool = getPool('organizer');
        } catch (poolError) {
            const { defaultPool } = require('../config/db');
            pool = defaultPool;
        }

        const orgId = req.session.user.id;
        const { teamId, memberId } = req.params;

        // Verify team belongs to this organizer
        const [teamRows] = await pool.execute(`
            SELECT t.team_id, e.org_id
            FROM Team t
            JOIN Event e ON t.event_id = e.event_id
            WHERE t.team_id = ?
        `, [teamId]);

        if (teamRows.length === 0) return res.status(404).json({ error: 'Team not found' });
        if (teamRows[0].org_id !== orgId) return res.status(403).json({ error: 'Not authorized to modify this team' });

        // Get member info before deletion
        const [memberRows] = await pool.execute(`
            SELECT tm.team_member_id, tm.team_id, tm.reg_id, tm.is_leader
            FROM TeamMember tm
            WHERE tm.team_member_id = ? AND tm.team_id = ?
        `, [memberId, teamId]);

        if (memberRows.length === 0) return res.status(404).json({ error: 'Team member not found' });

        const wasLeader = !!memberRows[0].is_leader;

        // Delete the member (this will also invoke DB trigger if present)
        await pool.execute('DELETE FROM TeamMember WHERE team_member_id = ?', [memberId]);

        // Fallback: if the deleted member was leader, ensure another member is promoted
        if (wasLeader) {
            // Check if there is any leader remaining
            const [leaders] = await pool.execute('SELECT COUNT(*) as cnt FROM TeamMember WHERE team_id = ? AND is_leader = 1', [teamId]);
            const leaderCount = leaders[0]?.cnt || 0;

            if (leaderCount === 0) {
                // Promote the oldest remaining member by reg_id if any
                const [nextRows] = await pool.execute(`
                    SELECT team_member_id FROM TeamMember WHERE team_id = ? ORDER BY reg_id ASC LIMIT 1
                `, [teamId]);
                if (nextRows.length > 0) {
                    await pool.execute('UPDATE TeamMember SET is_leader = 1 WHERE team_member_id = ?', [nextRows[0].team_member_id]);
                }
            }
        }

        res.json({ success: true, message: 'Team member removed' });
    } catch (error) {
        console.error('Error removing team member:', error);
        res.status(500).json({ error: error.message || 'Failed to remove team member', details: error.sqlMessage });
    }
});

// Manage Volunteers (Event Assignments)
router.get('/volunteers', async (req, res) => {
    try {
        let pool;
        try {
            pool = getPool('organizer');
        } catch (poolError) {
            const { defaultPool } = require('../config/db');
            pool = defaultPool;
        }
        
        const orgId = req.session.user.id;
        
        // Get events with their volunteers
        const [eventVolunteers] = await pool.execute(`
            SELECT e.event_id, e.name as event_name, ev.event_volunteer_id, ev.task,
                   v.volunteer_id, v.name as volunteer_name, v.email as volunteer_email, v.phone as volunteer_phone
            FROM Event e
            LEFT JOIN EventVolunteer ev ON e.event_id = ev.event_id
            LEFT JOIN Volunteer v ON ev.volunteer_id = v.volunteer_id
            WHERE e.org_id = ?
            ORDER BY e.start_datetime DESC, v.name ASC
        `, [orgId]);
        
        // Get all available volunteers
        const [volunteers] = await pool.execute('SELECT * FROM Volunteer ORDER BY name');
        
        // Get events for assignment
        const [events] = await pool.execute(`
            SELECT * FROM Event WHERE org_id = ? ORDER BY start_datetime DESC
        `, [orgId]);
        
        res.render('organizer/volunteers', { eventVolunteers, volunteers, events });
    } catch (error) {
        console.error('Error loading volunteers:', error);
        res.render('organizer/volunteers', { eventVolunteers: [], volunteers: [], events: [], error: error.message });
    }
});

// Assign volunteer to event
router.post('/volunteers/assign', async (req, res) => {
    try {
        let pool;
        try {
            pool = getPool('organizer');
        } catch (poolError) {
            const { defaultPool } = require('../config/db');
            pool = defaultPool;
        }
        
        const { event_id, volunteer_id, task } = req.body;
        
        await pool.execute(`
            INSERT INTO EventVolunteer (event_id, volunteer_id, task)
            VALUES (?, ?, ?)
        `, [event_id, volunteer_id, task || 'General Help']);
        
        res.json({ success: true, message: 'Volunteer assigned successfully' });
    } catch (error) {
        console.error('Error assigning volunteer:', error);
        res.status(500).json({ 
            error: error.message || 'Failed to assign volunteer',
            details: error.sqlMessage 
        });
    }
});

// Remove volunteer from event
router.delete('/volunteers/assignment/:id', async (req, res) => {
    try {
        let pool;
        try {
            pool = getPool('organizer');
        } catch (poolError) {
            const { defaultPool } = require('../config/db');
            pool = defaultPool;
        }
        
        await pool.execute('DELETE FROM EventVolunteer WHERE event_volunteer_id = ?', [req.params.id]);
        res.json({ success: true, message: 'Volunteer removed successfully' });
    } catch (error) {
        console.error('Error removing volunteer:', error);
        res.status(500).json({ error: error.message || 'Failed to remove volunteer', details: error.sqlMessage });
    }
});

// Reports
router.get('/reports', async (req, res) => {
    try {
        let pool;
        try {
            pool = getPool('organizer');
        } catch (poolError) {
            // Fallback to defaultPool if org_admin fails
            const { defaultPool } = require('../config/db');
            pool = defaultPool;
        }
        
        const orgId = req.session.user.id;
        
        // Get event statistics - use COUNT instead of function if permission issues
        const [events] = await pool.execute(`
            SELECT e.*, 
                   (SELECT COUNT(*) FROM Registration WHERE event_id = e.event_id) as participant_count,
                   v.name as venue_name, v.capacity
            FROM Event e
            LEFT JOIN Venue v ON e.venue_id = v.venue_id
            WHERE e.org_id = ?
            ORDER BY e.start_datetime DESC
        `, [orgId]);
        
        res.render('organizer/reports', { events });
    } catch (error) {
        console.error('Error loading reports:', error);
        res.render('organizer/reports', { events: [], error: error.message });
    }
});

// Manage Participants (CRUD)
router.get('/participants', async (req, res) => {
    try {
        let pool;
        try {
            pool = getPool('organizer');
        } catch (poolError) {
            const { defaultPool } = require('../config/db');
            pool = defaultPool;
        }
        const orgId = req.session.user.id;
        // Only participants who are registered to events organized by this organizer
        const [participants] = await pool.execute(`
            SELECT p.*, 
                   COUNT(DISTINCT r.event_id) as events_registered
            FROM Participant p
            JOIN Registration r ON p.part_id = r.part_id
            JOIN Event e ON r.event_id = e.event_id
            WHERE e.org_id = ?
            GROUP BY p.part_id
            ORDER BY p.name ASC
        `, [orgId]);
        
        res.render('organizer/participants', { participants });
    } catch (error) {
        console.error('Error loading participants:', error);
        res.render('organizer/participants', { participants: [], error: error.message });
    }
});

// Create Participant
router.post('/participants', async (req, res) => {
    try {
        let pool;
        try {
            pool = getPool('organizer');
        } catch (poolError) {
            const { defaultPool } = require('../config/db');
            pool = defaultPool;
        }
        
        const { name, email, phone, dob } = req.body;
        const [result] = await pool.execute(
            'INSERT INTO Participant (name, email, phone, DOB) VALUES (?, ?, ?, ?)',
            [name, email, phone || null, dob || null]
        );
        
        res.json({ success: true, message: 'Participant created successfully', id: result.insertId });
    } catch (error) {
        console.error('Error creating participant:', error);
        res.status(500).json({ error: error.message || 'Failed to create participant', details: error.sqlMessage });
    }
});

// Update Participant
router.put('/participants/:id', async (req, res) => {
    try {
        let pool;
        try {
            pool = getPool('organizer');
        } catch (poolError) {
            const { defaultPool } = require('../config/db');
            pool = defaultPool;
        }
        
        const { name, email, phone, dob } = req.body;
        await pool.execute(
            'UPDATE Participant SET name = ?, email = ?, phone = ?, DOB = ? WHERE part_id = ?',
            [name, email, phone || null, dob || null, req.params.id]
        );
        
        res.json({ success: true, message: 'Participant updated successfully' });
    } catch (error) {
        console.error('Error updating participant:', error);
        res.status(500).json({ error: error.message || 'Failed to update participant', details: error.sqlMessage });
    }
});

// Delete Participant
router.delete('/participants/:id', async (req, res) => {
    try {
        let pool;
        try {
            pool = getPool('organizer');
        } catch (poolError) {
            const { defaultPool } = require('../config/db');
            pool = defaultPool;
        }
        // We'll perform a transaction to promote team members if the participant to be deleted is a leader
        const conn = await pool.getConnection();
        try {
            await conn.beginTransaction();

            const partId = req.params.id;

            // Find registrations for this participant
            const [regs] = await conn.execute('SELECT reg_id FROM Registration WHERE part_id = ?', [partId]);

            for (const r of regs) {
                const regId = r.reg_id;

                // Check if this registration is a team member and whether they are leader
                const [tmRows] = await conn.execute(
                    'SELECT team_member_id, team_id, is_leader FROM TeamMember WHERE reg_id = ?', [regId]
                );

                if (tmRows.length === 0) continue;

                const tm = tmRows[0];
                if (tm.is_leader) {
                    // Promote the oldest remaining member (excluding this reg_id) if any
                    const [nextRows] = await conn.execute(
                        'SELECT team_member_id FROM TeamMember WHERE team_id = ? AND reg_id != ? ORDER BY reg_id ASC LIMIT 1',
                        [tm.team_id, regId]
                    );
                    if (nextRows.length > 0) {
                        await conn.execute('UPDATE TeamMember SET is_leader = 1 WHERE team_member_id = ?', [nextRows[0].team_member_id]);
                    }
                }
            }

            // Now delete the participant (this will cascade to registrations and team members)
            await conn.execute('DELETE FROM Participant WHERE part_id = ?', [req.params.id]);

            await conn.commit();
            conn.release();

            res.json({ success: true, message: 'Participant deleted successfully' });
        } catch (txErr) {
            await conn.rollback();
            conn.release();
            throw txErr;
        }
    } catch (error) {
        console.error('Error deleting participant:', error);
        res.status(500).json({ error: error.message || 'Failed to delete participant', details: error.sqlMessage });
    }
});

// Manage Volunteers (CRUD)
router.get('/volunteers/manage', async (req, res) => {
    try {
        let pool;
        try {
            pool = getPool('organizer');
        } catch (poolError) {
            const { defaultPool } = require('../config/db');
            pool = defaultPool;
        }
        
        const [volunteers] = await pool.execute('SELECT * FROM Volunteer ORDER BY name ASC');
        
        res.render('organizer/volunteers-manage', { volunteers });
    } catch (error) {
        console.error('Error loading volunteers:', error);
        res.render('organizer/volunteers-manage', { volunteers: [], error: error.message });
    }
});

// Create Volunteer
router.post('/volunteers/create', async (req, res) => {
    try {
        let pool;
        try {
            pool = getPool('organizer');
        } catch (poolError) {
            const { defaultPool } = require('../config/db');
            pool = defaultPool;
        }
        
        const { name, email, phone } = req.body;
        const [result] = await pool.execute(
            'INSERT INTO Volunteer (name, email, phone) VALUES (?, ?, ?)',
            [name, email, phone || null]
        );
        
        res.json({ success: true, message: 'Volunteer created successfully', id: result.insertId });
    } catch (error) {
        console.error('Error creating volunteer:', error);
        res.status(500).json({ error: error.message || 'Failed to create volunteer', details: error.sqlMessage });
    }
});

// Update Volunteer
router.put('/volunteers/:id', async (req, res) => {
    try {
        let pool;
        try {
            pool = getPool('organizer');
        } catch (poolError) {
            const { defaultPool } = require('../config/db');
            pool = defaultPool;
        }
        
        const { name, email, phone } = req.body;
        await pool.execute(
            'UPDATE Volunteer SET name = ?, email = ?, phone = ? WHERE volunteer_id = ?',
            [name, email, phone || null, req.params.id]
        );
        
        res.json({ success: true, message: 'Volunteer updated successfully' });
    } catch (error) {
        console.error('Error updating volunteer:', error);
        res.status(500).json({ error: error.message || 'Failed to update volunteer', details: error.sqlMessage });
    }
});

// Delete Volunteer
router.delete('/volunteers/:id', async (req, res) => {
    try {
        let pool;
        try {
            pool = getPool('organizer');
        } catch (poolError) {
            const { defaultPool } = require('../config/db');
            pool = defaultPool;
        }
        
        await pool.execute('DELETE FROM Volunteer WHERE volunteer_id = ?', [req.params.id]);
        res.json({ success: true, message: 'Volunteer deleted successfully' });
    } catch (error) {
        console.error('Error deleting volunteer:', error);
        res.status(500).json({ error: error.message || 'Failed to delete volunteer', details: error.sqlMessage });
    }
});

module.exports = router;

