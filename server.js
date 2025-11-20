const express = require('express');
const session = require('express-session');
const bodyParser = require('body-parser');
const path = require('path');
require('dotenv').config();

const app = express();
const PORT = Number(process.env.PORT) || 3000;

// Middleware
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// Session configuration
app.use(session({
    secret: process.env.SESSION_SECRET || 'your-secret-key-change-in-production',
    resave: false,
    saveUninitialized: false,
    cookie: {
        secure: false, // Set to true if using HTTPS
        maxAge: 24 * 60 * 60 * 1000 // 24 hours
    }
}));

// View engine setup
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Middleware to make user data available to all views
app.use((req, res, next) => {
    res.locals.user = req.session.user || null;
    res.locals.role = req.session.role || null;
    next();
});

// Import routes
const authRoutes = require('./routes/auth');
const eventRoutes = require('./routes/events');
const organizerRoutes = require('./routes/organizer');
const participantRoutes = require('./routes/participant');
const volunteerRoutes = require('./routes/volunteer');
const analystRoutes = require('./routes/analyst');

// Public routes
app.get('/', (req, res) => {
    res.render('home');
});

app.get('/events', async (req, res) => {
    const { defaultPool } = require('./config/db');
    try {
        const [events] = await defaultPool.execute(`
            SELECT e.*, o.name as organizer_name, v.name as venue_name, v.capacity,
                   (SELECT COUNT(*) FROM Registration WHERE event_id = e.event_id) as participant_count
            FROM Event e
            LEFT JOIN Organizer o ON e.org_id = o.org_id
            LEFT JOIN Venue v ON e.venue_id = v.venue_id
            ORDER BY e.start_datetime ASC
        `);
        res.render('events', { events });
    } catch (error) {
        console.error('Error fetching events:', error);
        res.render('events', { events: [], error: 'Failed to load events' });
    }
});

app.get('/events/:id', async (req, res) => {
    const { defaultPool } = require('./config/db');
    try {
        const eventId = req.params.id;
        const [events] = await defaultPool.execute(`
            SELECT e.*, o.name as organizer_name, o.email as organizer_email, o.phone as organizer_phone,
                   v.name as venue_name, v.location, v.capacity,
                   (SELECT COUNT(*) FROM Registration WHERE event_id = e.event_id) as participant_count
            FROM Event e
            LEFT JOIN Organizer o ON e.org_id = o.org_id
            LEFT JOIN Venue v ON e.venue_id = v.venue_id
            WHERE e.event_id = ?
        `, [eventId]);
        
        if (events.length === 0) {
            return res.status(404).render('404', { message: 'Event not found' });
        }
        
        const event = events[0];
        
        // Get participants
        const [participants] = await defaultPool.execute(`
            SELECT p.name, p.email, r.ticket_no, r.payment_status, r.reg_datetime
            FROM Participant p
            JOIN Registration r ON p.part_id = r.part_id
            WHERE r.event_id = ?
            ORDER BY r.reg_datetime DESC
        `, [eventId]);
        
        event.participants = participants;
        
        // Get existing teams for this event
        const [teams] = await defaultPool.execute(`
            SELECT t.team_id, t.team_name,
                   (SELECT COUNT(*) FROM TeamMember WHERE team_id = t.team_id) as member_count
            FROM Team t
            WHERE t.event_id = ?
            ORDER BY t.team_name ASC
        `, [eventId]);
        event.teams = teams;
        
        res.render('event-details', { event });
    } catch (error) {
        console.error('Error fetching event details:', error);
        res.status(500).render('error', { error: 'Failed to load event details' });
    }
});

app.get('/about', (req, res) => {
    res.render('about');
});

app.get('/contact', (req, res) => {
    res.render('contact');
});

app.post('/contact', (req, res) => {
    // Simple contact form handler
    const { name, email, message } = req.body;
    // In a real app, you'd send an email or save to database
    res.redirect('/contact?success=1');
});

// Authentication routes
app.use('/', authRoutes);

// API routes
app.use('/api', eventRoutes);

// Role-based dashboard routes
app.use('/organizer', organizerRoutes);
app.use('/participant', participantRoutes);
app.use('/volunteer', volunteerRoutes);
app.use('/analyst', analystRoutes);

// 404 handler
app.use((req, res) => {
    res.status(404).render('404', { message: 'Page not found' });
});

// Error handler
app.use((err, req, res, next) => {
    console.error('Error:', err);
    res.status(500).render('error', { error: err.message || 'Internal server error' });
});

// Start server with simple retry on EADDRINUSE to help development on machines
function startServer(port, attempts = 5) {
    const server = app.listen(port, () => {
        console.log(`🚀 Server running on http://localhost:${port}`);
        console.log(`📊 Database: ${process.env.DB_NAME || 'EventManagementDB_Core'}`);
    });

    server.on('error', (err) => {
        if (err && err.code === 'EADDRINUSE') {
            console.warn(`Port ${port} in use.`);
            if (attempts > 0) {
                const nextPort = port + 1;
                console.warn(`Attempting to start on port ${nextPort} (remaining attempts: ${attempts - 1})`);
                // try next port after a short delay
                setTimeout(() => startServer(nextPort, attempts - 1), 200);
            } else {
                console.error('No available ports found after multiple attempts. Exiting.');
                process.exit(1);
            }
        } else {
            console.error('Server error:', err);
            process.exit(1);
        }
    });
}

startServer(PORT, 10);

