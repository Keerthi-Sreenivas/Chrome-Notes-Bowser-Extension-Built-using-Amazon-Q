'use strict';

/**
 * ============================================================================
 * CHROME NOTES EXTENSION - POPUP SCRIPT
 * ============================================================================
 * 
 * This script manages the core functionality of the Chrome Notes Extension popup.
 * It handles note creation, storage, search, and display of note history.
 * 
 * Key Features:
 * - Save notes with automatic timestamps
 * - Download notes to local file system
 * - Store recent notes in Chrome local storage
 * - Real-time search functionality
 * - Display last 5 notes with visual feedback
 * 
 * Storage Strategy:
 * - Uses Chrome Storage API for persistent note history
 * - Maximum 5 recent notes stored at any time
 * - Each note contains: date, content, and timestamp
 * 
 * @module PopupScript
 * @requires chrome.storage.local - For persistent note history
 * @requires chrome.downloads - For file download functionality
 * ============================================================================
 */

// Wait for DOM to be fully loaded before initializing
document.addEventListener('DOMContentLoaded', function() {
    // ========================================================================
    // DOM ELEMENT REFERENCES
    // ========================================================================
    // Cache DOM elements for better performance and code readability
    
    /** @type {HTMLTextAreaElement} Main input field for note content */
    const noteInput = document.getElementById('noteInput');
    
    /** @type {HTMLButtonElement} Primary save button trigger */
    const saveButton = document.getElementById('saveButton');
    
    /** @type {HTMLDivElement} Container for displaying note history */
    const noteHistory = document.getElementById('noteHistory');
    
    /** @type {HTMLInputElement} Search input for filtering notes */
    const searchInput = document.getElementById('searchInput');

    // ========================================================================
    // STATE MANAGEMENT
    // ========================================================================
    
    /**
     * Stores the complete note history in memory for efficient filtering
     * This prevents repeated Chrome storage API calls during search operations
     * @type {Array<{date: string, content: string, timestamp: number}>}
     */
    let fullNoteHistory = [];

    // ========================================================================
    // INITIALIZATION
    // ========================================================================
    // Load existing note history when popup opens
    // This ensures users can immediately see their recent notes
    loadNoteHistory();

    // ========================================================================
    // CORE FUNCTIONS - NOTE SAVING
    // ========================================================================
    
    /**
     * Saves the current note with a formatted timestamp and downloads it as a file.
     * 
     * Process Flow:
     * 1. Validates that note content exists (not empty after trimming)
     * 2. Generates formatted date string (e.g., "January 15, 2026")
     * 3. Creates a text blob with date + content
     * 4. Triggers Chrome download API to save as "rough_notes.txt"
     * 5. Saves note to history storage for display
     * 6. Clears the input field for next note
     * 
     * File Format:
     * The downloaded file contains: "[Date] [Content]\n"
     * Example: "January 15, 2026 This is my note\n"
     * 
     * @function saveNote
     * @returns {void}
     * 
     * @example
     * // User enters "Meeting notes" and clicks Save
     * // Downloads file: rough_notes.txt
     * // Content: "January 15, 2026 Meeting notes\n"
     */
    function saveNote() {
        // Input validation: Only proceed if note has actual content
        if (noteInput.value.trim() !== '') {
            // Generate formatted date string for the note header
            const date = new Date();
            const options = { year: 'numeric', month: 'long', day: 'numeric' };
            const formattedDate = date.toLocaleDateString('en-US', options);
            
            // Extract and clean the note content
            const noteContent = noteInput.value.trim();
            
            // Format: "Date Content\n" for file storage
            const noteWithDate = `${formattedDate} ${noteContent}\n`;

            // Create a Blob object for file download
            // Blob represents immutable raw data suitable for file operations
            const blob = new Blob([noteWithDate], {type: 'text/plain'});
            
            // Generate a temporary URL for the blob
            const url = URL.createObjectURL(blob);
            
            // Use Chrome Downloads API to save the file
            // saveAs: false -> saves directly to downloads folder without dialog
            chrome.downloads.download({
                url: url,
                filename: 'rough_notes.txt',
                saveAs: false
            });

            // Persist note in extension storage for history display
            saveToHistory(formattedDate, noteContent);
            
            // Clear input field to prepare for next note entry
            noteInput.value = '';
        }
    }

    // ========================================================================
    // STORAGE FUNCTIONS - PERSISTENCE
    // ========================================================================

    /**
     * Persists a note to Chrome's local storage for history display.
     * 
     * Storage Structure:
     * - Key: 'noteHistory'
     * - Value: Array of note objects (max 5 items)
     * - Each note: { date, content, timestamp }
     * 
     * History Management:
     * - New notes added to the beginning (most recent first)
     * - Maintains only the last 5 notes (FIFO queue behavior)
     * - Older notes automatically removed when limit exceeded
     * 
     * @function saveToHistory
     * @param {string} date - Formatted date string (e.g., "January 15, 2026")
     * @param {string} content - The note content text
     * @returns {void}
     * 
     * @example
     * saveToHistory("January 15, 2026", "Meeting notes")
     * // Storage: [{ date: "January 15, 2026", content: "Meeting notes", timestamp: 1705344000000 }]
     */
    function saveToHistory(date, content) {
        // Retrieve existing note history from Chrome storage
        // Chrome Storage API is asynchronous, so we use a callback
        chrome.storage.local.get(['noteHistory'], function(result) {
            // Initialize with empty array if no history exists yet
            let history = result.noteHistory || [];
            
            // Create note object with all metadata
            // timestamp: used for chronological ordering if needed
            history.unshift({
                date: date,
                content: content,
                timestamp: new Date().getTime()
            });
            
            // Enforce 5-note limit to prevent unbounded storage growth
            // slice(0, 5) keeps the first 5 items (most recent)
            if (history.length > 5) {
                history = history.slice(0, 5);
            }
            
            // Persist the updated history back to Chrome storage
            chrome.storage.local.set({noteHistory: history}, function() {
                // Update in-memory cache for search functionality
                fullNoteHistory = history;
                
                // Clear search input to show all notes after saving
                searchInput.value = '';
                
                // Refresh the UI to display the updated history
                displayNoteHistory(history);
            });
        });
    }

    /**
     * Loads note history from Chrome's local storage on popup initialization.
     * 
     * Called when:
     * - Popup window opens
     * - Extension is reloaded
     * 
     * Updates both:
     * - fullNoteHistory (in-memory cache for search)
     * - UI display (via displayNoteHistory)
     * 
     * @function loadNoteHistory
     * @returns {void}
     */
    function loadNoteHistory() {
        chrome.storage.local.get(['noteHistory'], function(result) {
            const history = result.noteHistory || [];
            
            // Update in-memory cache for efficient searching
            fullNoteHistory = history;
            
            // Render the history in the UI
            displayNoteHistory(history);
        });
    }

    // ========================================================================
    // SEARCH FUNCTIONS - FILTERING
    // ========================================================================

    /**
     * Filters the note history based on a search query string.
     * 
     * Search Behavior:
     * - Case-insensitive matching
     * - Searches both note content AND date fields
     * - Empty query shows all notes
     * - Real-time filtering (no submit button needed)
     * 
     * Performance:
     * - Uses in-memory fullNoteHistory array (no storage API calls)
     * - Efficient for small datasets (max 5 notes)
     * 
     * @function filterNoteHistory
     * @param {string} query - The search query entered by the user
     * @returns {void}
     * 
     * @example
     * // User types "meeting" in search box
     * filterNoteHistory("meeting")
     * // Displays only notes containing "meeting" in content or date
     */
    function filterNoteHistory(query) {
        // Handle empty search: show all notes
        if (query.trim() === '') {
            displayNoteHistory(fullNoteHistory);
            return;
        }

        // Normalize query for case-insensitive comparison
        const lowerQuery = query.toLowerCase();
        
        // Filter notes using Array.filter()
        // Returns new array with notes matching the search criteria
        const filteredHistory = fullNoteHistory.filter(function(note) {
            // Check if query appears in note content
            const contentMatch = note.content.toLowerCase().includes(lowerQuery);
            
            // Check if query appears in note date
            const dateMatch = note.date.toLowerCase().includes(lowerQuery);
            
            // Include note if either content or date matches
            return contentMatch || dateMatch;
        });

        // Display filtered results with query context for messaging
        displayNoteHistory(filteredHistory, query);
    }

    // ========================================================================
    // UI RENDERING FUNCTIONS
    // ========================================================================

    /**
     * Renders the note history in the DOM.
     * 
     * Display Logic:
     * - Empty history → shows "No recent notes" message
     * - Empty search results → shows "No notes match your search" message
     * - Has notes → renders each note as a history-item div
     * 
     * DOM Structure for Each Note:
     * <div class="history-item">
     *   <div class="history-date">January 15, 2026</div>
     *   <div class="history-content">Note content here...</div>
     * </div>
     * 
     * Performance:
     * - Clears entire noteHistory innerHTML and rebuilds
     * - Efficient for small datasets (max 5 notes)
     * - Uses DocumentFragment would be overkill here
     * 
     * @function displayNoteHistory
     * @param {Array<{date: string, content: string, timestamp: number}>} history - Array of note objects to display
     * @param {string} [searchQuery] - Optional search query for contextual messaging
     * @returns {void}
     */
    function displayNoteHistory(history, searchQuery) {
        // Clear existing content to prevent duplicates
        noteHistory.innerHTML = '';
        
        // Handle empty state: no notes at all or no search results
        if (history.length === 0) {
            if (searchQuery) {
                // User searched but no matches found
                noteHistory.innerHTML = '<p class="no-results">No notes match your search</p>';
            } else {
                // No notes exist yet in history
                noteHistory.innerHTML = '<p class="no-history">No recent notes</p>';
            }
            return;
        }
        
        // Render each note as a DOM element
        history.forEach(function(note) {
            // Create container for individual note
            const historyItem = document.createElement('div');
            historyItem.className = 'history-item';
            
            // Create and populate date element
            const dateElement = document.createElement('div');
            dateElement.className = 'history-date';
            dateElement.textContent = note.date;
            
            // Create and populate content element
            const contentElement = document.createElement('div');
            contentElement.className = 'history-content';
            contentElement.textContent = note.content;
            
            // Assemble the note structure
            historyItem.appendChild(dateElement);
            historyItem.appendChild(contentElement);
            
            // Add to the history container
            noteHistory.appendChild(historyItem);
        });
    }

    // ========================================================================
    // EVENT LISTENERS - USER INTERACTIONS
    // ========================================================================
    
    /**
     * EVENT: Save Button Click
     * Triggered when user clicks the "Save" button
     */
    saveButton.addEventListener('click', saveNote);

    /**
     * EVENT: Enter Key Press in Note Input
     * 
     * Keyboard Shortcuts:
     * - Enter (without Shift): Save the note
     * - Shift + Enter: Add new line within note (browser default)
     * 
     * UX Note: This allows power users to quickly save without mouse
     */
    noteInput.addEventListener('keypress', function(e) {
        // Check for Enter key, but not Shift+Enter
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault(); // Prevent default newline insertion
            saveNote();
        }
    });

    /**
     * EVENT: Search Input Changes
     * 
     * Triggers on: Every keystroke in the search field
     * Behavior: Real-time filtering (instant feedback)
     * 
     * 'input' event chosen over 'keyup' because:
     * - Captures paste operations
     * - Captures mobile keyboard input
     * - Fires after value has actually changed
     */
    searchInput.addEventListener('input', function(e) {
        filterNoteHistory(e.target.value);
    });
});