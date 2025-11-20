# Event Management System

A comprehensive full-stack web application for managing events, built with Node.js, Express, MySQL, and EJS.

## Features

- **Multi-role Support**: Organizers, Participants, Volunteers, and Analysts
- **Event Management**: Create, edit, delete, and view events
- **Registration System**: Participants can register for events with capacity checking
- **Team Management**: Create and manage teams using stored procedures
- **Volunteer Assignment**: Assign volunteers to events with tasks
- **Analytics Dashboard**: View statistics and insights for data analysts
- **Responsive Design**: Modern UI with custom color palette

## Tech Stack

- **Frontend**: HTML5, CSS3, JavaScript (Vanilla)
- **Backend**: Node.js, Express.js
- **Database**: MySQL
- **Template Engine**: EJS
- **Authentication**: Session-based (Express-session)

## Prerequisites

- Node.js (v14 or higher)
- MySQL (v8.0 or higher)
- npm or yarn

## Installation

1. **Clone the repository** (or extract the project files)

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Set up the database**:
   - Run the `db_Script.sql` file in MySQL to create the database, tables, and sample data
   - Make sure MySQL is running

4. **Configure environment variables**:
   - Create a `.env` file in the root directory
   - Copy the structure from `.env.example` (if available) or use:
   ```env
   DB_HOST=localhost
   DB_USER=app_user
   DB_PASSWORD=user123
   DB_NAME=EventManagementDB_Core
   DB_PORT=3306
   SESSION_SECRET=your-secret-key-here
   PORT=3000
   DB_ORG_ADMIN_USER=org_admin
   DB_ORG_ADMIN_PASSWORD=admin123
   DB_ANALYST_USER=data_analyst
   DB_ANALYST_PASSWORD=analyst123
   ```

5. **Start the server**:
   ```bash
   npm start
   ```

   Or for development with auto-reload:
   ```bash
   npm run dev
   ```

6. **Access the application**:
   - Open your browser and navigate to `http://localhost:3000`

## User Roles & Login

### Organizer
- Email: Use any organizer email from the database (e.g., `priya.sharma@college.edu`)
- Role: Select "Organizer"
- Password: Any (simplified for demo)

### Participant
- Register as a new participant, or
- Login with existing participant email (e.g., `aditya.v@gmail.com`)
- Role: Select "Participant"

### Volunteer
- Email: Use any volunteer email from the database (e.g., `rajesh.s@volunteer.com`)
- Role: Select "Volunteer"
- Password: Any (simplified for demo)

### Analyst
- Email: `data_analyst@college.edu`
- Role: Select "Analyst"
- Password: Any (simplified for demo)

## Project Structure

```
event-management/
├── config/
│   └── db.js              # Database configuration
├── public/
│   ├── css/
│   │   └── style.css      # Main stylesheet
│   ├── js/
│   │   ├── main.js        # General JavaScript
│   │   └── organizer-events.js
│   └── images/
├── routes/
│   ├── auth.js            # Authentication routes
│   ├── events.js          # Event API routes
│   ├── organizer.js       # Organizer dashboard routes
│   ├── participant.js     # Participant dashboard routes
│   ├── volunteer.js       # Volunteer dashboard routes
│   └── analyst.js         # Analyst dashboard routes
├── views/
│   ├── layout.ejs         # Main layout template
│   ├── home.ejs           # Homepage
│   ├── events.ejs         # Events listing
│   ├── event-details.ejs  # Event details page
│   ├── login.ejs          # Login page
│   ├── register.ejs       # Registration page
│   ├── about.ejs          # About page
│   ├── contact.ejs        # Contact page
│   ├── organizer/         # Organizer views
│   ├── participant/       # Participant views
│   ├── volunteer/         # Volunteer views
│   └── analyst/           # Analyst views
├── server.js              # Main server file
├── package.json           # Dependencies
└── db_Script.sql          # Database script
```

## Key Features

### Organizer Dashboard
- View event statistics
- Create, edit, and delete events
- Manage teams
- Assign volunteers to events
- View reports with participant counts

### Participant Dashboard
- Browse and register for events
- Create and join teams
- View registration history
- Update profile

### Volunteer Dashboard
- View assigned events and tasks
- Access event contact lists (organizers, participants, volunteers)

### Analyst Dashboard
- View registration statistics
- Analyze event type popularity
- View participant demographics
- Team analysis reports

## Database Features

- **Stored Procedures**: `sp_CreateTeamWithLeader`, `sp_GetEventContactList`
- **Functions**: `fn_GetEventParticipantCount`
- **Triggers**: `trg_CheckVenueCapacity` (prevents over-capacity registrations)
- **Role-based Access**: Different database users for different roles

## API Endpoints

- `GET /api/events` - Get all events
- `GET /api/events/:id` - Get event by ID
- `POST /api/events` - Create event (Organizer only)
- `PUT /api/events/:id` - Update event (Organizer only)
- `DELETE /api/events/:id` - Delete event (Organizer only)
- `GET /api/venues` - Get all venues
- `GET /api/organizers` - Get all organizers

## Color Palette

- Background: `#F4EFFA`
- Primary Text: `#2F184B`
- Accent: `#532B88`
- Highlight: `#9B72CF`
- Soft UI: `#C8B1E4`

## Notes

- Authentication is simplified for demo purposes. In production, implement proper password hashing and validation.
- The system uses MySQL stored procedures and triggers for data integrity.
- Capacity checking is enforced at the database level via triggers.

## Troubleshooting

1. **Database connection errors**: Ensure MySQL is running and credentials in `.env` are correct
2. **Port already in use**: Change the PORT in `.env` file
3. **Module not found**: Run `npm install` again

## License

This project is for educational purposes.

