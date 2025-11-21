const express = require('express');
const router = express.Router();
const { defaultPool } = require('../config/db');

// Middleware to check participant role
const requireParticipant = (req, res, next) => {
    if (!req.session.user || req.session.role !== 'participant') {
        return res.redirect('/login');
    }
    next();
};

// Apply middleware to all routes
router.use(requireParticipant);

// Dashboard
router.get('/dashboard', async (req, res) => {
    try {
        const partId = req.session.user.id;
        
        // Get registered events
        const [registrations] = await defaultPool.execute(`
            SELECT r.*, e.name as event_name, e.type, e.start_datetime, e.end_datetime,
                   e.event_id, o.name as organizer_name, v.name as venue_name
            FROM Registration r
            JOIN Event e ON r.event_id = e.event_id
            LEFT JOIN Organizer o ON e.org_id = o.org_id
            LEFT JOIN Venue v ON e.venue_id = v.venue_id
            WHERE r.part_id = ?
            ORDER BY e.start_datetime DESC
        `, [partId]);
        
        res.render('participant/dashboard', { registrations });
    } catch (error) {
        console.error('Error loading participant dashboard:', error);
        res.render('participant/dashboard', { registrations: [] });
    }
});

// Browse Events
router.get('/events', async (req, res) => {
    try {
        const partId = req.session.user.id;
        
        // Get all events
        const [events] = await defaultPool.execute(`
            SELECT e.*, o.name as organizer_name, v.name as venue_name, v.capacity,
                   (SELECT COUNT(*) FROM Registration WHERE event_id = e.event_id) as participant_count,
                   (SELECT COUNT(*) FROM Registration WHERE event_id = e.event_id AND part_id = ?) as is_registered
            FROM Event e
            LEFT JOIN Organizer o ON e.org_id = o.org_id
            LEFT JOIN Venue v ON e.venue_id = v.venue_id
            ORDER BY e.start_datetime ASC
        `, [partId]);
        
        res.render('participant/events', { events });
    } catch (error) {
        console.error('Error loading events:', error);
        res.render('participant/events', { events: [] });
    }
});

// Register for event
router.post('/events/:id/register', async (req, res) => {
    try {
        const partId = req.session.user.id;
        const eventId = req.params.id;
        
        // Check if already registered
        const [existing] = await defaultPool.execute(`
            SELECT * FROM Registration WHERE part_id = ? AND event_id = ?
        `, [partId, eventId]);
        
        if (existing.length > 0) {
            return res.json({ error: 'Already registered for this event' });
        }
        
        // Generate ticket number
        const ticketNo = `TKT-${Date.now()}-${partId}`;
        
        // Insert registration (trigger will check capacity)
        await defaultPool.execute(`
            INSERT INTO Registration (ticket_no, payment_status, part_id, event_id)
            VALUES (?, 'Pending', ?, ?)
        `, [ticketNo, partId, eventId]);
        
        res.json({ success: true, message: 'Successfully registered for event' });
    } catch (error) {
        console.error('Error registering for event:', error);
        res.status(500).json({ 
            error: error.message || 'Failed to register for event',
            details: error.sqlMessage || 'Venue may be at full capacity'
        });
    }
});

// My Teams
router.get('/teams', async (req, res) => {
    try {
        const partId = req.session.user.id;
        
        // Get teams where user is a member
        const [teams] = await defaultPool.execute(`
            SELECT t.*, tm.is_leader, e.name as event_name, e.event_id,
                   (SELECT COUNT(*) FROM TeamMember WHERE team_id = t.team_id) as member_count
            FROM Team t
            JOIN TeamMember tm ON t.team_id = tm.team_id
            JOIN Registration r ON tm.reg_id = r.reg_id
            JOIN Event e ON t.event_id = e.event_id
            WHERE r.part_id = ?
            ORDER BY e.start_datetime DESC, t.team_name ASC
        `, [partId]);
        
        // Get user's registrations for creating new teams
        const [registrations] = await defaultPool.execute(`
            SELECT r.reg_id, e.name as event_name, e.event_id, e.start_datetime
            FROM Registration r
            JOIN Event e ON r.event_id = e.event_id
            WHERE r.part_id = ?
            ORDER BY e.start_datetime ASC
        `, [partId]);
        
        res.render('participant/teams', { teams, registrations });
    } catch (error) {
        console.error('Error loading teams:', error);
        res.render('participant/teams', { teams: [], registrations: [] });
    }
});

// Create team (using stored procedure)
router.post('/teams/create', async (req, res) => {
    try {
        const { reg_id, team_name } = req.body;
        
        // Call stored procedure
        const [result] = await defaultPool.execute(
            'CALL sp_CreateTeamWithLeader(?, ?)',
            [reg_id, team_name]
        );
        
        res.json({ success: true, message: 'Team created successfully', team: result[0] });
    } catch (error) {
        console.error('Error creating team:', error);
        res.status(500).json({ 
            error: error.message || 'Failed to create team',
            details: error.sqlMessage 
        });
    }
});

// Join team
router.post('/teams/:id/join', async (req, res) => {
    try {
        const partId = req.session.user.id;
        const teamId = req.params.id;
        
        // Get user's registration for this event
        const [teams] = await defaultPool.execute(`
            SELECT event_id FROM Team WHERE team_id = ?
        `, [teamId]);
        
        if (teams.length === 0) {
            return res.status(404).json({ error: 'Team not found' });
        }
        
        const eventId = teams[0].event_id;
        
        // Enforce team capacity 4
        const [countRows] = await defaultPool.execute(
            'SELECT COUNT(*) as cnt FROM TeamMember WHERE team_id = ?'
        , [teamId]);
        const memberCount = countRows[0]?.cnt || 0;
        if (memberCount >= 4) {
            return res.json({ error: 'Team is full (capacity 4)' });
        }
        
        // Get user's registration
        const [registrations] = await defaultPool.execute(`
            SELECT reg_id FROM Registration WHERE part_id = ? AND event_id = ?
        `, [partId, eventId]);
        
        if (registrations.length === 0) {
            return res.json({ error: 'You must be registered for this event first' });
        }
        
        const regId = registrations[0].reg_id;
        
        // Check if already in team
        const [existing] = await defaultPool.execute(`
            SELECT * FROM TeamMember WHERE reg_id = ?
        `, [regId]);
        
        if (existing.length > 0) {
            return res.json({ error: 'You are already in a team for this event' });
        }
        
        // Add to team
        await defaultPool.execute(`
            INSERT INTO TeamMember (team_id, reg_id, is_leader)
            VALUES (?, ?, FALSE)
        `, [teamId, regId]);
        
        res.json({ success: true, message: 'Successfully joined team' });
    } catch (error) {
        console.error('Error joining team:', error);
        res.status(500).json({ 
            error: error.message || 'Failed to join team',
            details: error.sqlMessage 
        });
    }
});

// Promote another member to leader (only current team leader can do this)
router.post('/teams/:teamId/promote', async (req, res) => {
    try {
        const partId = req.session.user.id;
        const teamId = req.params.teamId;
        const { new_reg_id, email } = req.body;

        // Verify requester is a leader of this team
        const [leaderCheck] = await defaultPool.execute(`
            SELECT tm.team_member_id, tm.reg_id, tm.is_leader
            FROM TeamMember tm
            JOIN Registration r ON tm.reg_id = r.reg_id
            WHERE tm.team_id = ? AND r.part_id = ?
        `, [teamId, partId]);

        if (leaderCheck.length === 0) return res.status(403).json({ error: 'You are not a member of this team' });
        if (!leaderCheck[0].is_leader) return res.status(403).json({ error: 'Only the current team leader may promote another member' });

        let newRegId = new_reg_id;
        if (!newRegId && email) {
            // find registration id for participant email within same event
            const [teamInfo] = await defaultPool.execute('SELECT event_id FROM Team WHERE team_id = ?', [teamId]);
            if (teamInfo.length === 0) return res.status(404).json({ error: 'Team not found' });
            const eventId = teamInfo[0].event_id;
            const [regRows] = await defaultPool.execute(`
                SELECT r.reg_id FROM Registration r JOIN Participant p ON r.part_id = p.part_id
                WHERE p.email = ? AND r.event_id = ?
            `, [email, eventId]);
            if (regRows.length === 0) return res.status(404).json({ error: 'Participant with that email is not registered for this event' });
            newRegId = regRows[0].reg_id;
        }

        if (!newRegId) return res.status(400).json({ error: 'new_reg_id or email is required' });

        // Call stored procedure to demote current leader(s) and promote new leader
        try {
            const [procResult] = await defaultPool.execute('CALL sp_DemoteLeaderAndPromote(?, ?)', [teamId, newRegId]);
            // procResult may be an array with result sets; return simplified response
            res.json({ success: true, message: 'Leader changed', result: procResult[0] || procResult });
        } catch (procErr) {
            console.error('Stored procedure error promoting leader:', procErr);
            // Fallback to app-level update if procedure not available or permission denied
            // Ensure the newRegId is a member of the team
            const [memberCheck] = await defaultPool.execute('SELECT * FROM TeamMember WHERE team_id = ? AND reg_id = ?', [teamId, newRegId]);
            if (memberCheck.length === 0) return res.status(400).json({ error: 'Selected participant is not a member of this team' });

            // Wrap in transaction: demote existing leaders, promote new
            const conn = await defaultPool.getConnection();
            try {
                await conn.beginTransaction();
                await conn.execute('UPDATE TeamMember SET is_leader = FALSE WHERE team_id = ?', [teamId]);
                await conn.execute('UPDATE TeamMember SET is_leader = TRUE WHERE team_id = ? AND reg_id = ?', [teamId, newRegId]);
                await conn.commit();
                conn.release();
                res.json({ success: true, message: 'Leader changed (fallback)'});
            } catch (txErr) {
                await conn.rollback();
                conn.release();
                console.error('Fallback promotion tx error:', txErr);
                res.status(500).json({ error: 'Failed to promote new leader', details: txErr.message });
            }
        }
    } catch (error) {
        console.error('Error promoting team member:', error);
        res.status(500).json({ error: error.message || 'Failed to promote member', details: error.sqlMessage });
    }
});

// Get team details
router.get('/teams/:id', async (req, res) => {
    try {
        const teamId = req.params.id;
        
        const [teams] = await defaultPool.execute(`
            SELECT t.*, e.name as event_name, e.type, e.start_datetime, e.end_datetime, v.name as venue_name, v.location
            FROM Team t
            JOIN Event e ON t.event_id = e.event_id
            LEFT JOIN Venue v ON e.venue_id = v.venue_id
            WHERE t.team_id = ?
        `, [teamId]);
        
        if (teams.length === 0) {
            return res.status(404).json({ error: 'Team not found' });
        }
        
        const [members] = await defaultPool.execute(`
            SELECT tm.*, p.name as participant_name, p.email, r.ticket_no, tm.is_leader
            FROM TeamMember tm
            JOIN Registration r ON tm.reg_id = r.reg_id
            JOIN Participant p ON r.part_id = p.part_id
            WHERE tm.team_id = ?
            ORDER BY tm.is_leader DESC, p.name ASC
        `, [teamId]);
        // Determine if requester is leader (find their registration for this event)
        let isRequesterLeader = false;
        let requesterRegId = null;
        try {
            const requesterPartId = req.session.user && req.session.user.id;
            if (requesterPartId) {
                // find registration for this participant in the same event
                const [regRows] = await defaultPool.execute(
                    'SELECT reg_id FROM Registration WHERE part_id = ? AND event_id = ?',
                    [requesterPartId, teams[0].event_id]
                );
                if (regRows.length > 0) {
                    requesterRegId = regRows[0].reg_id;
                    isRequesterLeader = members.some(m => m.reg_id === requesterRegId && m.is_leader === 1);
                }
            }
        } catch (e) {
            // ignore and default to false
            console.error('Error determining requester leader status:', e);
        }

        res.json({ team: teams[0], members, isRequesterLeader, requesterRegId });
    } catch (error) {
        console.error('Error loading team details:', error);
        res.status(500).json({ error: 'Failed to load team details' });
    }
});

// Add member to team by email (must be registered for the same event)
router.post('/teams/:id/add-member', async (req, res) => {
    try {
        const teamId = req.params.id;
        const { email } = req.body;
        
        // Get event for the team
        const [teamRows] = await defaultPool.execute('SELECT event_id FROM Team WHERE team_id = ?', [teamId]);
        if (teamRows.length === 0) return res.status(404).json({ error: 'Team not found' });
        const eventId = teamRows[0].event_id;
        
        // Find participant registration for the same event
        const [regRows] = await defaultPool.execute(`
            SELECT r.reg_id
            FROM Registration r
            JOIN Participant p ON r.part_id = p.part_id
            WHERE p.email = ? AND r.event_id = ?
        `, [email, eventId]);
        if (regRows.length === 0) return res.json({ error: 'Participant is not registered for this event' });
        const regId = regRows[0].reg_id;
        
        // Ensure they are not already in any team (unique on reg_id)
        const [existing] = await defaultPool.execute('SELECT * FROM TeamMember WHERE reg_id = ?', [regId]);
        if (existing.length > 0) return res.json({ error: 'Participant already in a team for this event' });
        
        await defaultPool.execute('INSERT INTO TeamMember (team_id, reg_id, is_leader) VALUES (?, ?, FALSE)', [teamId, regId]);
        res.json({ success: true, message: 'Member added to team' });
    } catch (error) {
        console.error('Error adding team member:', error);
        res.status(500).json({ error: error.message || 'Failed to add member', details: error.sqlMessage });
    }
});

// Profile
router.get('/profile', async (req, res) => {
    try {
        const partId = req.session.user.id;
        const [participants] = await defaultPool.execute(
            'SELECT * FROM Participant WHERE part_id = ?',
            [partId]
        );
        
        res.render('participant/profile', { participant: participants[0] || {} });
    } catch (error) {
        console.error('Error loading profile:', error);
        res.render('participant/profile', { participant: {} });
    }
});

// Update profile
router.post('/profile', async (req, res) => {
    try {
        const partId = req.session.user.id;
        const { name, phone, dob } = req.body;
        
        await defaultPool.execute(`
            UPDATE Participant 
            SET name = ?, phone = ?, DOB = ?
            WHERE part_id = ?
        `, [name, phone, dob, partId]);
        
        // Update session
        req.session.user.name = name;
        
        res.json({ success: true, message: 'Profile updated successfully' });
    } catch (error) {
        console.error('Error updating profile:', error);
        res.status(500).json({ error: 'Failed to update profile' });
    }
});

module.exports = router;

