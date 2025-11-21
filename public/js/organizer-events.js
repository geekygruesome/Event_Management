// Organizer Events Management JavaScript

let currentEventId = null;

// Open modal for creating new event
function openEventModal() {
    currentEventId = null;
    document.getElementById('modal-title').textContent = 'Create Event';
    document.getElementById('event-form').reset();
    document.getElementById('event-id').value = '';
    document.getElementById('event-modal').style.display = 'block';
}

// Close modal
function closeEventModal() {
    document.getElementById('event-modal').style.display = 'none';
    currentEventId = null;
}

// Edit event
async function editEvent(eventId) {
    try {
        const response = await fetch(`/api/events/${eventId}`);
        const event = await response.json();
        
        if (event.error) {
            alert('Failed to load event details');
            return;
        }
        
        currentEventId = eventId;
        document.getElementById('modal-title').textContent = 'Edit Event';
        document.getElementById('event-id').value = eventId;
        document.getElementById('event-name').value = event.name;
        document.getElementById('event-type').value = event.type;
        document.getElementById('event-budget').value = event.budget;
        
        // Format datetime for input
        const startDate = new Date(event.start_datetime);
        const endDate = new Date(event.end_datetime);
        
        document.getElementById('event-start').value = startDate.toISOString().slice(0, 16);
        document.getElementById('event-end').value = endDate.toISOString().slice(0, 16);
        document.getElementById('event-venue').value = event.venue_id || '';
        document.getElementById('event-organizer').value = event.org_id || '';
        
        document.getElementById('event-modal').style.display = 'block';
    } catch (error) {
        console.error('Error loading event:', error);
        alert('Failed to load event details');
    }
}

// Delete event
async function deleteEvent(eventId) {
    if (!confirm('Are you sure you want to delete this event? This action cannot be undone.')) {
        return;
    }
    
    try {
        const response = await fetch(`/api/events/${eventId}`, {
            method: 'DELETE'
        });
        
        const data = await response.json();
        
        if (data.success) {
            alert('Event deleted successfully');
            location.reload();
        } else {
            alert(data.error || 'Failed to delete event');
        }
    } catch (error) {
        console.error('Error deleting event:', error);
        alert('Error deleting event');
    }
}

// Handle form submission
document.getElementById('event-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const formData = {
        name: document.getElementById('event-name').value,
        type: document.getElementById('event-type').value,
        budget: parseFloat(document.getElementById('event-budget').value),
        start_datetime: new Date(document.getElementById('event-start').value).toISOString().slice(0, 19).replace('T', ' '),
        end_datetime: new Date(document.getElementById('event-end').value).toISOString().slice(0, 19).replace('T', ' '),
        venue_id: parseInt(document.getElementById('event-venue').value),
        org_id: parseInt(document.getElementById('event-organizer').value)
    };
    
    try {
        const url = currentEventId ? `/api/events/${currentEventId}` : '/api/events';
        const method = currentEventId ? 'PUT' : 'POST';
        
        const response = await fetch(url, {
            method: method,
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(formData)
        });
        
        const data = await response.json();
        
        if (data.success) {
            alert(currentEventId ? 'Event updated successfully!' : 'Event created successfully!');
            closeEventModal();
            location.reload();
        } else {
            alert(data.error || data.details || 'Failed to save event');
        }
    } catch (error) {
        console.error('Error saving event:', error);
        alert('Error saving event');
    }
});

// Close modal on close button click
document.querySelector('.close').addEventListener('click', closeEventModal);

