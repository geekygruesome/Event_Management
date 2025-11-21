const express = require('express');
const router = express.Router();
const { getPool } = require('../config/db');

// Middleware to check analyst role
const requireAnalyst = (req, res, next) => {
    if (!req.session.user || req.session.role !== 'analyst') {
        return res.redirect('/login');
    }
    next();
};

// Apply middleware to all routes
router.use(requireAnalyst);

// Dashboard
router.get('/dashboard', async (req, res) => {
    try {
        const pool = getPool('analyst');
        
        // Get total registrations per event
        const [registrations] = await pool.execute(`
            SELECT 
                e.name as event_name,
                e.type,
                COUNT(r.reg_id) as total_registrations,
                SUM(CASE WHEN r.payment_status = 'Paid' THEN 1 ELSE 0 END) as paid_count,
                SUM(CASE WHEN r.payment_status = 'Pending' THEN 1 ELSE 0 END) as pending_count
            FROM Event e
            LEFT JOIN Registration r ON e.event_id = r.event_id
            GROUP BY e.event_id, e.name, e.type
            ORDER BY total_registrations DESC
        `);
        
        // Get most popular event type
        const [eventTypes] = await pool.execute(`
            SELECT 
                e.type,
                COUNT(DISTINCT e.event_id) as event_count,
                COUNT(r.reg_id) as total_participants
            FROM Event e
            LEFT JOIN Registration r ON e.event_id = r.event_id
            GROUP BY e.type
            ORDER BY total_participants DESC
        `);
        
        // Get participant demographics
        const [demographics] = await pool.execute(`
            SELECT 
                COUNT(*) as total_participants,
                COUNT(DISTINCT email) as unique_emails,
                AVG(YEAR(CURDATE()) - YEAR(DOB)) as avg_age
            FROM Participant
            WHERE DOB IS NOT NULL
        `);
        
        res.render('analyst/dashboard', {
            registrations,
            eventTypes,
            demographics: demographics[0] || {}
        });
    } catch (error) {
        console.error('Error loading analyst dashboard:', error);
        res.render('analyst/dashboard', {
            registrations: [],
            eventTypes: [],
            demographics: {}
        });
    }
});

// Registrations report
router.get('/registrations', async (req, res) => {
    try {
        const pool = getPool('analyst');
        
        const [registrations] = await pool.execute(`
            SELECT 
                e.event_id,
                e.name as event_name,
                e.type,
                e.start_datetime,
                COUNT(r.reg_id) as total_registrations,
                COUNT(r.reg_id) as participant_count,
                SUM(CASE WHEN r.payment_status = 'Paid' THEN 1 ELSE 0 END) as paid_count,
                SUM(CASE WHEN r.payment_status = 'Pending' THEN 1 ELSE 0 END) as pending_count
            FROM Registration r
            RIGHT JOIN Event e ON r.event_id = e.event_id
            GROUP BY e.event_id, e.name, e.type, e.start_datetime
            ORDER BY total_registrations DESC
        `);
        
        res.render('analyst/registrations', { registrations });
    } catch (error) {
        console.error('Error loading registrations:', error);
        res.render('analyst/registrations', { registrations: [] });
    }
});

// Team analysis - show aggregated team stats per event
router.get('/teams', async (req, res) => {
    try {
        const pool = getPool('analyst');

        const [teamStats] = await pool.execute(`
            SELECT e.event_id,
                   e.name AS event_name,
                   COUNT(DISTINCT t.team_id) AS total_teams,
                   COUNT(tm.team_member_id) AS total_team_members,
                   IFNULL(ROUND(COUNT(tm.team_member_id) / NULLIF(COUNT(DISTINCT t.team_id), 0), 2), 0) AS avg_team_size
            FROM Event e
            LEFT JOIN Team t ON t.event_id = e.event_id
            LEFT JOIN TeamMember tm ON tm.team_id = t.team_id
            GROUP BY e.event_id, e.name
            ORDER BY total_team_members DESC
        `);

        res.render('analyst/teams', { teamStats });
    } catch (error) {
        console.error('Error loading team analysis:', error);
        res.status(500).render('error', { error: 'Failed to load team analysis' });
    }
});

// Team detail under an event
router.get('/events/:eventId/teams/:teamId', async (req, res) => {
    try {
        const pool = getPool('analyst');
        const { eventId, teamId } = req.params;
        
        const [teamRows] = await pool.execute(`
            SELECT t.*, e.name as event_name
            FROM Team t
            JOIN Event e ON t.event_id = e.event_id
            WHERE t.team_id = ? AND t.event_id = ?
        `, [teamId, eventId]);
        if (teamRows.length === 0) return res.status(404).render('error', { error: 'Team not found' });
        
        const [members] = await pool.execute(`
            SELECT tm.*, p.name as participant_name, p.email, p.phone, r.ticket_no, tm.is_leader
            FROM TeamMember tm
            INNER JOIN Registration r ON tm.reg_id = r.reg_id
            INNER JOIN Participant p ON r.part_id = p.part_id
            WHERE tm.team_id = ?
            ORDER BY tm.is_leader DESC, p.name ASC
        `, [teamId]);

        // Organizer contact(s)
        const [organizers] = await pool.execute(`
            SELECT o.name, o.email, o.phone
            FROM Organizer o
            JOIN Event e ON e.org_id = o.org_id
            WHERE e.event_id = ?
        `, [eventId]);

        // Volunteers for the event
        const [volunteers] = await pool.execute(`
            SELECT v.name, v.email, v.phone, ev.task
            FROM Volunteer v
            JOIN EventVolunteer ev ON v.volunteer_id = ev.volunteer_id
            WHERE ev.event_id = ?
            ORDER BY v.name ASC
        `, [eventId]);

        // All participants registered for the event (contacts)
        const [participants] = await pool.execute(`
            SELECT p.name, p.email, p.phone, r.ticket_no
            FROM Participant p
            JOIN Registration r ON p.part_id = r.part_id
            WHERE r.event_id = ?
            ORDER BY p.name ASC
        `, [eventId]);

        res.render('analyst/team', { team: teamRows[0], members, organizers, volunteers, participants });
    } catch (e) {
        console.error('Analyst team detail error:', e);
        res.status(500).render('error', { error: 'Failed to load team details' });
    }
});

// Event detail: contacts, registrations, teams, quick reports
router.get('/events/:id', async (req, res) => {
    try {
        const pool = getPool('analyst');
        const eventId = req.params.id;
        
        // Event info
        const [events] = await pool.execute(`
            SELECT e.*, o.name as organizer_name, o.email as organizer_email, o.phone as organizer_phone,
                   v.name as venue_name, v.location, v.capacity,
                   (SELECT COUNT(*) FROM Registration WHERE event_id = e.event_id) as participant_count
            FROM Event e
            LEFT OUTER JOIN Organizer o ON e.org_id = o.org_id
            LEFT OUTER JOIN Venue v ON e.venue_id = v.venue_id
            WHERE e.event_id = ?
        `, [eventId]);
        if (events.length === 0) {
            return res.status(404).render('error', { error: 'Event not found' });
        }
        const event = events[0];
        
        // Contacts via stored procedure (preferred)
        let contacts = [];
        try {
            const [procRes] = await pool.execute('CALL sp_GetEventContactList(?)', [eventId]);
            contacts = Array.isArray(procRes) && procRes.length > 0 ? procRes[0] : procRes || [];
        } catch (e) {
            // Fallback manual if EXECUTE not granted
            const [orgs] = await pool.execute(`
                SELECT 'Organizer' AS Role, o.name, o.email, o.phone
                FROM Organizer o
                JOIN Event e ON o.org_id = e.org_id
                WHERE e.event_id = ?
            `, [eventId]);
            const [vols] = await pool.execute(`
                SELECT 'Volunteer' AS Role, v.name, v.email, v.phone
                FROM Volunteer v
                JOIN EventVolunteer ev ON v.volunteer_id = ev.volunteer_id
                WHERE ev.event_id = ?
            `, [eventId]);
            const [parts] = await pool.execute(`
                SELECT 'Participant' AS Role, p.name, p.email, p.phone
                FROM Participant p
                JOIN Registration r ON p.part_id = r.part_id
                WHERE r.event_id = ?
                ORDER BY p.name ASC
            `, [eventId]);
            contacts = [...orgs, ...vols, ...parts];
        }
        
        // Registrations summary
        const [registrations] = await pool.execute(`
            SELECT payment_status, COUNT(*) as count
            FROM Registration
            WHERE event_id = ?
            GROUP BY payment_status
        `, [eventId]);
        
        // Teams summary
        const [teams] = await pool.execute(`
            SELECT t.team_id, t.team_name,
                   (SELECT COUNT(*) FROM TeamMember tm WHERE tm.team_id = t.team_id) as member_count
            FROM Team t
            WHERE t.event_id = ?
            ORDER BY t.team_name ASC
        `, [eventId]);
        
        res.render('analyst/event', { event, contacts, registrations, teams });
    } catch (error) {
        console.error('Error loading analyst event detail:', error);
        res.status(500).render('error', { error: 'Failed to load event details' });
    }
});

module.exports = router;

