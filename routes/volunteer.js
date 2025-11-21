const express = require('express');
const router = express.Router();
const { defaultPool } = require('../config/db');

// Middleware to check volunteer role
const requireVolunteer = (req, res, next) => {
    if (!req.session.user || req.session.role !== 'volunteer') {
        return res.redirect('/login');
    }
    next();
};

// Apply middleware to all routes
router.use(requireVolunteer);

// Dashboard
router.get('/dashboard', async (req, res) => {
    try {
        const volunteerId = req.session.user.id;
        
        // Get assigned events
        const [events] = await defaultPool.execute(`
            SELECT e.*, ev.task, ev.event_volunteer_id,
                   o.name as organizer_name, v.name as venue_name,
                   (SELECT COUNT(*) FROM Registration WHERE event_id = e.event_id) as participant_count
            FROM Event e
            JOIN EventVolunteer ev ON e.event_id = ev.event_id
            LEFT JOIN Organizer o ON e.org_id = o.org_id
            LEFT JOIN Venue v ON e.venue_id = v.venue_id
            WHERE ev.volunteer_id = ?
            ORDER BY e.start_datetime DESC
        `, [volunteerId]);
        
        res.render('volunteer/dashboard', { events });
    } catch (error) {
        console.error('Error loading volunteer dashboard:', error);
        res.render('volunteer/dashboard', { events: [] });
    }
});

// Event details with contact list
router.get('/events/:id', async (req, res) => {
    try {
        const eventId = req.params.id;
        const volunteerId = req.session.user.id;
        
        // Verify volunteer is assigned to this event
        const [assignments] = await defaultPool.execute(`
            SELECT * FROM EventVolunteer 
            WHERE event_id = ? AND volunteer_id = ?
        `, [eventId, volunteerId]);
        
        if (assignments.length === 0) {
            return res.status(403).render('error', { error: 'You are not assigned to this event' });
        }
        
        // Get event details
        const [events] = await defaultPool.execute(`
            SELECT e.*, o.name as organizer_name, v.name as venue_name, v.location,
                   (SELECT COUNT(*) FROM Registration WHERE event_id = e.event_id) as participant_count
            FROM Event e
            LEFT JOIN Organizer o ON e.org_id = o.org_id
            LEFT JOIN Venue v ON e.venue_id = v.venue_id
            WHERE e.event_id = ?
        `, [eventId]);
        
        if (events.length === 0) {
            return res.status(404).render('error', { error: 'Event not found' });
        }
        
        // Get contact list using stored procedure
        let contactList = [];
        try {
            const [contacts] = await defaultPool.execute(
                'CALL sp_GetEventContactList(?)',
                [eventId]
            );
            
            // MySQL returns results in an array, get the first result set
            contactList = Array.isArray(contacts) && contacts.length > 0 ? contacts[0] : contacts || [];
        } catch (procError) {
            console.error('Error calling stored procedure, using manual query:', procError);
            // Fallback: manually get contacts
            try {
                // Get organizer
                const [orgs] = await defaultPool.execute(`
                    SELECT 'Organizer' AS Role, o.name, o.email, o.phone
                    FROM Organizer o
                    JOIN Event e ON o.org_id = e.org_id
                    WHERE e.event_id = ?
                `, [eventId]);
                
                // Get volunteers
                const [vols] = await defaultPool.execute(`
                    SELECT 'Volunteer' AS Role, v.name, v.email, v.phone
                    FROM Volunteer v
                    JOIN EventVolunteer ev ON v.volunteer_id = ev.volunteer_id
                    WHERE ev.event_id = ?
                `, [eventId]);
                
                // Get participants
                const [parts] = await defaultPool.execute(`
                    SELECT 'Participant' AS Role, p.name, p.email, p.phone
                    FROM Participant p
                    JOIN Registration r ON p.part_id = r.part_id
                    WHERE r.event_id = ?
                    ORDER BY p.name ASC
                `, [eventId]);
                
                contactList = [...orgs, ...vols, ...parts];
            } catch (fallbackError) {
                console.error('Fallback query also failed:', fallbackError);
                contactList = [];
            }
        }
        
        res.render('volunteer/event-details', { 
            event: events[0], 
            contacts: contactList,
            task: assignments[0].task
        });
    } catch (error) {
        console.error('Error loading event details:', error);
        res.status(500).render('error', { error: 'Failed to load event details' });
    }
});

module.exports = router;

