# Login Troubleshooting Guide

## Common Login Issues and Solutions

### 1. "Login failed" or "Invalid email or role combination"

**Possible Causes:**
- Database not running
- Database users not created
- Sample data not loaded
- Incorrect .env configuration

**Solution Steps:**

#### Step 1: Check if MySQL is Running
```bash
# Windows (PowerShell)
Get-Service MySQL*

# Or check if MySQL is running in Task Manager
```

#### Step 2: Verify Database Setup
1. Open MySQL (command line or MySQL Workbench)
2. Run the `db_Script.sql` file completely
3. Verify the database exists:
   ```sql
   SHOW DATABASES;
   USE EventManagementDB_Core;
   SELECT COUNT(*) FROM Organizer;
   SELECT COUNT(*) FROM Participant;
   SELECT COUNT(*) FROM Volunteer;
   ```

#### Step 3: Check .env File
Create a `.env` file in the project root with:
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

#### Step 4: Test Database Connection
Run the test script:
```bash
node test-db-connection.js
```

This will show you:
- Which database users can connect
- If sample data exists
- Specific error messages

### 2. "Database connection error"

**Causes:**
- Wrong database credentials
- MySQL server not running
- Database user doesn't exist
- Wrong port number

**Solutions:**
1. Check if MySQL is running on port 3306 (default)
2. Verify database users exist:
   ```sql
   SELECT user, host FROM mysql.user WHERE user IN ('app_user', 'org_admin', 'data_analyst');
   ```
3. If users don't exist, run the user creation part of `db_Script.sql`:
   ```sql
   CREATE USER 'app_user'@'localhost' IDENTIFIED BY 'user123';
   CREATE USER 'org_admin'@'localhost' IDENTIFIED BY 'admin123';
   CREATE USER 'data_analyst'@'localhost' IDENTIFIED BY 'analyst123';
   -- Then grant privileges (see db_Script.sql)
   FLUSH PRIVILEGES;
   ```

### 3. "Invalid email or role combination"

**Causes:**
- Email doesn't exist in database
- Wrong role selected
- Case sensitivity issues

**Solutions:**
1. Use exact emails from the database (case-sensitive):
   - Organizer: `priya.sharma@college.edu`
   - Participant: `aditya.v@gmail.com`
   - Volunteer: `rajesh.s@volunteer.com`
   - Analyst: `data_analyst@college.edu`

2. Verify the user exists:
   ```sql
   -- Check organizer
   SELECT * FROM Organizer WHERE email = 'priya.sharma@college.edu';
   
   -- Check participant
   SELECT * FROM Participant WHERE email = 'aditya.v@gmail.com';
   
   -- Check volunteer
   SELECT * FROM Volunteer WHERE email = 'rajesh.s@volunteer.com';
   ```

### 4. Quick Test Login Credentials

**For Testing (Password: any value works):**

- **Organizer**: 
  - Email: `priya.sharma@college.edu`
  - Role: Organizer
  - Password: (any value)

- **Participant**: 
  - Email: `aditya.v@gmail.com`
  - Role: Participant
  - Password: (any value)

- **Volunteer**: 
  - Email: `rajesh.s@volunteer.com`
  - Role: Volunteer
  - Password: (any value)

- **Analyst**: 
  - Email: `data_analyst@college.edu`
  - Role: Analyst
  - Password: (any value)

### 5. Server Console Errors

Check the server console (where you ran `npm start`) for detailed error messages. The improved error handling will now show:
- Database connection errors
- Specific SQL errors
- Which step failed

### 6. Still Not Working?

1. **Check server logs**: Look at the terminal where `npm start` is running
2. **Test with test script**: Run `node test-db-connection.js`
3. **Verify database**: Ensure `db_Script.sql` ran completely without errors
4. **Check .env file**: Make sure it's in the project root and has correct values
5. **Restart server**: Stop (Ctrl+C) and restart with `npm start`

### 7. Database Users Not Created?

If you skipped the user creation part of `db_Script.sql`, you can create them manually:

```sql
-- Create users
CREATE USER 'app_user'@'localhost' IDENTIFIED BY 'user123';
CREATE USER 'org_admin'@'localhost' IDENTIFIED BY 'admin123';
CREATE USER 'data_analyst'@'localhost' IDENTIFIED BY 'analyst123';

-- Grant privileges (see db_Script.sql for full privileges)
GRANT SELECT ON EventManagementDB_Core.* TO 'app_user'@'localhost';
GRANT INSERT, UPDATE ON EventManagementDB_Core.Participant TO 'app_user'@'localhost';
-- ... (see full script)

FLUSH PRIVILEGES;
```

Or simply run the entire `db_Script.sql` file again.

