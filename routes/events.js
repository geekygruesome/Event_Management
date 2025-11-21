const express = require('express');
const router = express.Router();
const { defaultPool, getPool } = require('../config/db');

// Middleware to check authentication
const requireAuth = (req, res, next) => {
    if (!req.session.user) {
        return res.status(401).json({ error: 'Authentication required' });
    }
    next();
};

// Get all events (API)
router.get('/events', async (req, res) => {
    try {
        const pool = req.session.role === 'organizer' ? getPool('organizer') : defaultPool;
        const [events] = await pool.execute(`
            SELECT e.*, o.name as organizer_name, v.name as venue_name, v.capacity,
                   (SELECT COUNT(*) FROM Registration WHERE event_id = e.event_id) as participant_count
            FROM Event e
            LEFT JOIN Organizer o ON e.org_id = o.org_id
            LEFT JOIN Venue v ON e.venue_id = v.venue_id
            ORDER BY e.start_datetime ASC
        `);
        res.json(events);
    } catch (error) {
        console.error('Error fetching events:', error);
        res.status(500).json({ error: 'Failed to fetch events' });
    }
});

// Get single event (API)
router.get('/events/:id', async (req, res) => {
    try {
        const pool = req.session.role === 'organizer' ? getPool('organizer') : defaultPool;
        const [events] = await pool.execute(`
            SELECT e.*, o.name as organizer_name, o.email as organizer_email, o.phone as organizer_phone,
                   v.name as venue_name, v.location, v.capacity,
                   (SELECT COUNT(*) FROM Registration WHERE event_id = e.event_id) as participant_count
            FROM Event e
            LEFT JOIN Organizer o ON e.org_id = o.org_id
            LEFT JOIN Venue v ON e.venue_id = v.venue_id
            WHERE e.event_id = ?
        `, [req.params.id]);
        
        if (events.length === 0) {
            return res.status(404).json({ error: 'Event not found' });
        }
        
        res.json(events[0]);
    } catch (error) {
        console.error('Error fetching event:', error);
        res.status(500).json({ error: 'Failed to fetch event' });
    }
});

// Create event (Organizer only)
router.post('/events', requireAuth, async (req, res) => {
    if (req.session.role !== 'organizer') {
        return res.status(403).json({ error: 'Only organizers can create events' });
    }
    
    try {
        const { name, type, budget, start_datetime, end_datetime, org_id, venue_id } = req.body;
        const pool = getPool('organizer');
        
        const [result] = await pool.execute(`
            INSERT INTO Event (name, type, budget, start_datetime, end_datetime, org_id, venue_id)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        `, [name, type, budget, start_datetime, end_datetime, org_id, venue_id]);
        
        res.json({ 
            success: true, 
            event_id: result.insertId,
            message: 'Event created successfully' 
        });
    } catch (error) {
        console.error('Error creating event:', error);
        res.status(500).json({ 
            error: error.message || 'Failed to create event',
            details: error.sqlMessage 
        });
    }
});

// Update event (Organizer only)
router.put('/events/:id', requireAuth, async (req, res) => {
    if (req.session.role !== 'organizer') {
        return res.status(403).json({ error: 'Only organizers can update events' });
    }
    
    try {
        const { name, type, budget, start_datetime, end_datetime, org_id, venue_id } = req.body;
        const pool = getPool('organizer');
        
        await pool.execute(`
            UPDATE Event 
            SET name = ?, type = ?, budget = ?, start_datetime = ?, end_datetime = ?, org_id = ?, venue_id = ?
            WHERE event_id = ?
        `, [name, type, budget, start_datetime, end_datetime, org_id, venue_id, req.params.id]);
        
        res.json({ success: true, message: 'Event updated successfully' });
    } catch (error) {
        console.error('Error updating event:', error);
        res.status(500).json({ 
            error: error.message || 'Failed to update event',
            details: error.sqlMessage 
        });
    }
});

// Delete event (Organizer only)
router.delete('/events/:id', requireAuth, async (req, res) => {
    if (req.session.role !== 'organizer') {
        return res.status(403).json({ error: 'Only organizers can delete events' });
    }
    
    try {
        const pool = getPool('organizer');
        await pool.execute('DELETE FROM Event WHERE event_id = ?', [req.params.id]);
        res.json({ success: true, message: 'Event deleted successfully' });
    } catch (error) {
        console.error('Error deleting event:', error);
        res.status(500).json({ error: 'Failed to delete event' });
    }
});

// Get venues (for dropdowns)
router.get('/venues', async (req, res) => {
    try {
        const [venues] = await defaultPool.execute('SELECT * FROM Venue ORDER BY name');
        res.json(venues);
    } catch (error) {
        console.error('Error fetching venues:', error);
        res.status(500).json({ error: 'Failed to fetch venues' });
    }
});

// Get organizers (for dropdowns)
router.get('/organizers', async (req, res) => {
    try {
        const pool = req.session.role === 'organizer' ? getPool('organizer') : defaultPool;
        const [organizers] = await pool.execute('SELECT * FROM Organizer ORDER BY name');
        res.json(organizers);
    } catch (error) {
        console.error('Error fetching organizers:', error);
        res.status(500).json({ error: 'Failed to fetch organizers' });
    }
});

// Get participant by ID (for editing)
router.get('/participants/:id', async (req, res) => {
    try {
        const pool = req.session.role === 'organizer' ? getPool('organizer') : defaultPool;
        const [participants] = await pool.execute(
            'SELECT * FROM Participant WHERE part_id = ?',
            [req.params.id]
        );
        
        if (participants.length === 0) {
            return res.status(404).json({ error: 'Participant not found' });
        }
        
        res.json(participants[0]);
    } catch (error) {
        console.error('Error fetching participant:', error);
        res.status(500).json({ error: 'Failed to fetch participant' });
    }
});

module.exports = router;

