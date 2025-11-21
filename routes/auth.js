const express = require('express');
const router = express.Router();
const { defaultPool, getPool } = require('../config/db');
const crypto = require('crypto');

// Login page
router.get('/login', (req, res) => {
    if (req.session.user) {
        return res.redirect(`/${req.session.role}/dashboard`);
    }
    res.render('login', { error: null });
});

// Login handler
router.post('/login', async (req, res) => {
    const { email, password, role } = req.body;
    
    // Validate inputs
    if (!email || !role) {
        return res.render('login', { error: 'Please provide both email and role' });
    }
    
    try {
        let user = null;
        
        if (role === 'organizer') {
            // Check organizer by email - try with org_admin pool first, fallback to defaultPool
            try {
                const pool = getPool('organizer');
                const [organizers] = await pool.execute(
                    'SELECT * FROM Organizer WHERE email = ?',
                    [email]
                );
                if (organizers.length > 0) {
                    user = organizers[0];
                    req.session.user = {
                        id: user.org_id,
                        name: user.name,
                        email: user.email,
                        role: 'organizer'
                    };
                    req.session.role = 'organizer';
                    return res.redirect('/organizer/dashboard');
                }
            } catch (poolError) {
                // If org_admin pool fails, try with defaultPool
                console.warn('Organizer pool failed, trying defaultPool:', poolError.message);
                try {
                    const [organizers] = await defaultPool.execute(
                        'SELECT * FROM Organizer WHERE email = ?',
                        [email]
                    );
                    if (organizers.length > 0) {
                        user = organizers[0];
                        req.session.user = {
                            id: user.org_id,
                            name: user.name,
                            email: user.email,
                            role: 'organizer'
                        };
                        req.session.role = 'organizer';
                        return res.redirect('/organizer/dashboard');
                    }
                } catch (err) {
                    console.error('Database error:', err);
                    return res.render('login', { error: 'Database connection error. Please check your database configuration.' });
                }
            }
        } else if (role === 'participant') {
            // Check participant by email
            const [participants] = await defaultPool.execute(
                'SELECT * FROM Participant WHERE email = ?',
                [email]
            );
            if (participants.length > 0) {
                user = participants[0];
                req.session.user = {
                    id: user.part_id,
                    name: user.name,
                    email: user.email,
                    role: 'participant'
                };
                req.session.role = 'participant';
                return res.redirect('/participant/dashboard');
            }
        } else if (role === 'volunteer') {
            // Check volunteer by email
            const [volunteers] = await defaultPool.execute(
                'SELECT * FROM Volunteer WHERE email = ?',
                [email]
            );
            if (volunteers.length > 0) {
                user = volunteers[0];
                req.session.user = {
                    id: user.volunteer_id,
                    name: user.name,
                    email: user.email,
                    role: 'volunteer'
                };
                req.session.role = 'volunteer';
                return res.redirect('/volunteer/dashboard');
            }
        } else if (role === 'analyst') {
            // Analyst login - no database check needed for demo
            if (email === 'data_analyst@college.edu') {
                req.session.user = {
                    id: 0,
                    name: 'Data Analyst',
                    email: email,
                    role: 'analyst'
                };
                req.session.role = 'analyst';
                return res.redirect('/analyst/dashboard');
            }
        } else {
            return res.render('login', { error: 'Invalid role selected' });
        }
        
        // If we get here, no user was found
        res.render('login', { error: `Invalid email or role combination. Please check:\n- Email: ${email}\n- Role: ${role}\n- Make sure the database is set up with sample data.` });
    } catch (error) {
        console.error('Login error:', error);
        console.error('Error details:', error.message);
        console.error('Stack:', error.stack);
        res.render('login', { 
            error: `Login failed: ${error.message}. Please check:\n1. Database is running\n2. Database users are created\n3. Sample data is loaded\n4. .env file is configured correctly` 
        });
    }
});

// Register page (participants only)
router.get('/register', (req, res) => {
    if (req.session.user) {
        return res.redirect(`/${req.session.role}/dashboard`);
    }
    res.render('register', { error: null, success: null });
});

// Register handler
router.post('/register', async (req, res) => {
    const { name, email, phone, dob } = req.body;
    
    try {
        // Check if email already exists
        const [existing] = await defaultPool.execute(
            'SELECT * FROM Participant WHERE email = ?',
            [email]
        );
        
        if (existing.length > 0) {
            return res.render('register', { 
                error: 'Email already registered', 
                success: null 
            });
        }
        
        // Insert new participant
        const [result] = await defaultPool.execute(
            'INSERT INTO Participant (name, email, phone, DOB) VALUES (?, ?, ?, ?)',
            [name, email, phone || null, dob || null]
        );
        
        // Auto-login after registration
        req.session.user = {
            id: result.insertId,
            name: name,
            email: email,
            role: 'participant'
        };
        req.session.role = 'participant';
        
        res.redirect('/participant/dashboard');
    } catch (error) {
        console.error('Registration error:', error);
        res.render('register', { 
            error: 'Registration failed. Please try again.', 
            success: null 
        });
    }
});

// Logout
router.get('/logout', (req, res) => {
    req.session.destroy((err) => {
        if (err) {
            console.error('Logout error:', err);
        }
        res.redirect('/');
    });
});

module.exports = router;

