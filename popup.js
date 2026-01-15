'use strict';

/**
 * ============================================================================
 * CHROME NOTES EXTENSION - BACKEND CONTROLLER
 * ============================================================================
 * 
 * This script serves as the backend controller for the Chrome Notes Extension.
 * It interfaces with Chrome's backend APIs for data persistence and file I/O.
 * 
 * BACKEND ARCHITECTURE:
 * - Storage Layer: Chrome Storage API (chrome.storage.local)
 * - File System Layer: Chrome Downloads API (chrome.downloads)
 * - Data Format: JSON for storage, Plain Text for file export
 * - State Management: Event-driven with asynchronous callbacks
 * 
 * CHROME APIs USED:
 * - chrome.storage.local.get()  - Read persistent data
 * - chrome.storage.local.set()  - Write persistent data  
 * - chrome.downloads.download() - Export to file system
 * 
 * @module BackendController
 * @requires chrome.storage - For persistent note history (Manifest permission)
 * @requires chrome.downloads - For file export functionality (Manifest permission)
 * ============================================================================
 */

document.addEventListener('DOMContentLoaded', function() {
    // ========================================================================
    // DOM REFERENCES
    // ========================================================================
    const noteInput = document.getElementById('noteInput');
    const saveButton = document.getElementById('saveButton');
    const noteHistory = document.getElementById('noteHistory');

    // ========================================================================
    // INITIALIZATION - LOAD BACKEND DATA
    // ========================================================================
    // Load note history from Chrome Storage on popup initialization
    // This is the primary "backend read" operation
    loadNoteHistory();

    // ========================================================================
    // CORE BACKEND FUNCTION - SAVE NOTE
    // ========================================================================
    
    /**
     * Primary backend operation: Saves note to both file system and Chrome storage.
     * 
     * BACKEND OPERATIONS PERFORMED:
     * 1. Data validation and formatting
     * 2. File system write via Chrome Downloads API
     * 3. Persistent storage write via Chrome Storage API
     * 
     * FLOW:
     * User Input → Validation → Dual-Backend Write → UI Update
     * 
     * BACKEND APIS:
     * - chrome.downloads.download() - File system persistence
     * - chrome.storage.local.set()  - Browser storage persistence (via saveToHistory)
     * 
     * DATA TRANSFORMATIONS:
     * 1. Raw input → Trimmed string
     * 2. Date object → Formatted string ("January 15, 2026")
     * 3. Combined data → Text Blob
     * 4. Blob → Object URL → File download
     * 
     * @function saveNote
     * @returns {void}
     * 
     * @example
     * // User enters: "Important meeting at 3pm"
     * // Backend creates:
     * //   1. File: rough_notes.txt with content "January 15, 2026 Important meeting at 3pm\n"
     * //   2. Storage: {noteHistory: [{date, content, timestamp}]}
     */
    function saveNote() {
        // Input validation (backend data quality check)
        if (noteInput.value.trim() !== '') {
            // ================================================================
            // DATA FORMATTING LAYER
            // ================================================================
            const date = new Date();
            const options = { year: 'numeric', month: 'long', day: 'numeric' };
            const formattedDate = date.toLocaleDateString('en-US', options);
            const noteContent = noteInput.value.trim();
            const noteWithDate = `${formattedDate} ${noteContent}\n`;

            // ================================================================
            // BACKEND OPERATION 1: FILE SYSTEM WRITE
            // ================================================================
            // Using Web API + Chrome Downloads API for file persistence
            
            // Create Blob (Binary Large Object) - Web API
            // This represents the file data in memory before writing to disk
            const blob = new Blob([noteWithDate], {type: 'text/plain'});
            
            // Generate temporary object URL for the Blob
            // This creates a pseudo-URL (blob://...) that Chrome can download
            const url = URL.createObjectURL(blob);
            
            // CHROME DOWNLOADS API - Backend file write operation
            // This triggers the browser's download mechanism to persist data
            chrome.downloads.download({
                url: url,                    // Source: Blob object URL
                filename: 'rough_notes.txt', // Destination: Downloads folder
                saveAs: false                // No dialog: auto-save
            });
            // Note: Download completes asynchronously, no callback used
            // User receives browser notification on completion

            // ================================================================
            // BACKEND OPERATION 2: CHROME STORAGE WRITE
            // ================================================================
            // Save to persistent browser storage (IndexedDB wrapper)
            saveToHistory(formattedDate, noteContent);
            
            // ================================================================
            // UI CLEANUP
            // ================================================================
            noteInput.value = '';
        }
    }

    // ========================================================================
    // BACKEND STORAGE FUNCTION - CHROME STORAGE API
    // ========================================================================

    /**
     * Persists note data to Chrome's local storage backend.
     * 
     * BACKEND STORAGE ARCHITECTURE:
     * - API: chrome.storage.local (Manifest v3)
     * - Underlying Technology: IndexedDB (Chrome internal)
     * - Storage Limit: 5MB per extension
     * - Data Format: JSON serialization (automatic)
     * - Access Pattern: Asynchronous (callback-based)
     * 
     * STORAGE SCHEMA:
     * {
     *   noteHistory: [
     *     {
     *       date: string,      // "January 15, 2026"
     *       content: string,   // User's note text
     *       timestamp: number  // Unix epoch milliseconds
     *     }
     *   ]
     * }
     * 
     * DATA MANAGEMENT STRATEGY:
     * - FIFO queue with max 5 items
     * - Most recent notes at beginning (index 0)
     * - Automatic pruning of old notes
     * 
     * BACKEND OPERATIONS:
     * 1. Read: chrome.storage.local.get(['noteHistory'], callback)
     * 2. Transform: Add new note, enforce limit
     * 3. Write: chrome.storage.local.set({noteHistory: history}, callback)
     * 
     * ASYNCHRONOUS FLOW:
     * Call saveToHistory() → chrome.storage.local.get() → callback invoked →
     * → Modify data → chrome.storage.local.set() → callback invoked → UI update
     * 
     * @function saveToHistory
     * @param {string} date - Formatted date string (e.g., "January 15, 2026")
     * @param {string} content - The note content text
     * @returns {void}
     * 
     * @example
     * saveToHistory("January 15, 2026", "Meeting notes")
     * // Backend stores: {noteHistory: [{date: "...", content: "...", timestamp: 1705344000000}]}
     */
    function saveToHistory(date, content) {
        // ================================================================
        // BACKEND READ OPERATION - Retrieve existing data
        // ================================================================
        // chrome.storage.local.get() is ASYNCHRONOUS
        // Data retrieval happens in callback, not immediately
        chrome.storage.local.get(['noteHistory'], function(result) {
            // Callback executes when data is retrieved from IndexedDB
            
            // Extract history array, default to empty if no data exists
            let history = result.noteHistory || [];
            
            // ============================================================
            // DATA TRANSFORMATION LAYER
            // ============================================================
            // Create note object with full metadata for backend storage
            // unshift() adds to beginning (most recent first)
            history.unshift({
                date: date,                      // Human-readable date
                content: content,                // User's note text
                timestamp: new Date().getTime()  // Machine-readable timestamp (sortable)
            });
            
            // ============================================================
            // BACKEND DATA MANAGEMENT - Enforce storage limits
            // ============================================================
            // Keep only the last 5 notes (FIFO queue behavior)
            // This prevents unbounded storage growth
            // slice(0, 5) extracts first 5 elements (indices 0-4)
            if (history.length > 5) {
                history = history.slice(0, 5);
            }
            
            // ============================================================
            // BACKEND WRITE OPERATION - Persist updated data
            // ============================================================
            // chrome.storage.local.set() is ASYNCHRONOUS
            // Write completion happens in callback
            chrome.storage.local.set({noteHistory: history}, function() {
                // Callback executes when data is written to IndexedDB
                
                // ERROR HANDLING (implicit):
                // Check chrome.runtime.lastError for storage failures
                // Currently not implemented - production code should add this
                
                // ========================================================
                // UI UPDATE - Reflect backend changes
                // ========================================================
                // Update UI only after successful backend write
                displayNoteHistory(history);
            });
        });
    }

    // ========================================================================
    // BACKEND INITIALIZATION - LOAD PERSISTED DATA
    // ========================================================================

    /**
     * Loads note history from Chrome's persistent storage backend.
     * 
     * This is the initial "backend read" operation that occurs when the popup opens.
     * It hydrates the UI with data from the browser's persistent storage layer.
     * 
     * BACKEND READ OPERATION:
     * - API: chrome.storage.local.get()
     * - Storage Backend: IndexedDB (Chrome internal implementation)
     * - Data Retrieval: Asynchronous callback pattern
     * - Default Behavior: Empty array if no data exists
     * 
     * EXECUTION CONTEXT:
     * - Triggered: On DOMContentLoaded event
     * - Frequency: Once per popup open
     * - Timing: ~10-50ms for data retrieval
     * 
     * DATA FLOW:
     * IndexedDB → Chrome Storage API → Callback Function → UI Rendering
     * 
     * @function loadNoteHistory
     * @returns {void}
     * 
     * @example
     * // Popup opens → loadNoteHistory() called
     * // Backend retrieves: {noteHistory: [{date, content, timestamp}, ...]}
     * // UI displays: Recent notes list
     */
    function loadNoteHistory() {
        // ================================================================
        // CHROME STORAGE API - Backend read operation
        // ================================================================
        // Asynchronously retrieve 'noteHistory' key from storage
        chrome.storage.local.get(['noteHistory'], function(result) {
            // This callback executes after data is retrieved from IndexedDB
            
            // Extract history array from result object
            // Default to empty array if key doesn't exist (first-time use)
            const history = result.noteHistory || [];
            
            // ============================================================
            // UI RENDERING - Display backend data
            // ============================================================
            displayNoteHistory(history);
        });
    }

    // ========================================================================
    // UI RENDERING - DISPLAY BACKEND DATA
    // ========================================================================

    /**
     * Renders note history data from backend storage in the DOM.
     * 
     * This function bridges the backend storage layer with the frontend presentation layer.
     * It transforms backend data structures into user-visible HTML elements.
     * 
     * DATA SOURCE: Backend (Chrome Storage API)
     * DATA DESTINATION: Frontend (DOM elements)
     * 
     * DOM MANIPULATION:
     * - Clears existing history display
     * - Creates new DOM elements for each note
     * - Uses textContent (not innerHTML) for XSS prevention
     * 
     * SECURITY CONSIDERATION:
     * - Uses textContent to prevent XSS attacks
     * - Backend data is trusted, but best practice applied
     * 
     * @function displayNoteHistory
     * @param {Array<{date: string, content: string, timestamp: number}>} history - Array of note objects from backend
     * @returns {void}
     * 
     * @example
     * // Backend data: [{date: "Jan 15, 2026", content: "Note", timestamp: 1705344000000}]
     * // DOM output:
     * // <div class="history-item">
     * //   <div class="history-date">Jan 15, 2026</div>
     * //   <div class="history-content">Note</div>
     * // </div>
     */
    function displayNoteHistory(history) {
        // Clear current history display (idempotent rendering)
        noteHistory.innerHTML = '';
        
        // ================================================================
        // EMPTY STATE HANDLING
        // ================================================================
        if (history.length === 0) {
            // No backend data available (first-time use or cleared)
            noteHistory.innerHTML = '<p class="no-history">No recent notes</p>';
            return;
        }
        
        // ================================================================
        // RENDER BACKEND DATA TO DOM
        // ================================================================
        // Iterate through backend data and create DOM elements
        history.forEach(function(note) {
            // Create container for individual note
            const historyItem = document.createElement('div');
            historyItem.className = 'history-item';
            
            // Render date from backend
            const dateElement = document.createElement('div');
            dateElement.className = 'history-date';
            dateElement.textContent = note.date;  // XSS-safe: textContent, not innerHTML
            
            // Render content from backend
            const contentElement = document.createElement('div');
            contentElement.className = 'history-content';
            contentElement.textContent = note.content;  // XSS-safe: textContent, not innerHTML
            
            // Assemble DOM structure
            historyItem.appendChild(dateElement);
            historyItem.appendChild(contentElement);
            noteHistory.appendChild(historyItem);
        });
    }

    // ========================================================================
    // EVENT LISTENERS - USER INTERACTION HANDLERS
    // ========================================================================
    
    /**
     * EVENT: Save Button Click
     * Triggers backend save operation when user clicks the save button.
     * Initiates the dual-backend write (file system + Chrome storage).
     */
    saveButton.addEventListener('click', saveNote);

    /**
     * EVENT: Enter Key Press in Note Input
     * 
     * Provides keyboard shortcut for quick note saving.
     * Triggers the same backend save operation as the save button.
     * 
     * KEY HANDLING:
     * - Enter alone: Save note (trigger backend operations)
     * - Shift+Enter: New line within note (browser default, no backend action)
     * 
     * BACKEND OPERATIONS TRIGGERED:
     * - chrome.downloads.download() - File system write
     * - chrome.storage.local.set()  - Browser storage write
     * 
     * UX NOTE: Power users can save quickly without mouse interaction
     */
    noteInput.addEventListener('keypress', function(e) {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();  // Prevent default newline insertion
            saveNote();          // Trigger backend save operations
        }
    });
});