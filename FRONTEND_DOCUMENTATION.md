# Frontend Documentation - Chrome Notes Browser Extension

## Table of Contents
1. [Overview](#overview)
2. [Project Structure](#project-structure)
3. [HTML Structure](#html-structure)
4. [JavaScript Functionality](#javascript-functionality)
5. [CSS Architecture](#css-architecture)
6. [User Interactions](#user-interactions)
7. [Chrome Extension Manifest](#chrome-extension-manifest)
8. [Development Setup](#development-setup)
9. [API Reference](#api-reference)

---

## Overview

The Chrome Notes Browser Extension is a lightweight note-taking application built with vanilla JavaScript, HTML, and CSS. It provides users with the ability to quickly save notes with timestamps, search through recent notes, and download them to their local file system.

### Key Features
- **Note Creation**: Save notes with automatic timestamps
- **File Download**: Automatically downloads notes as `rough_notes.txt`
- **History Management**: Stores last 5 notes in Chrome's local storage
- **Real-time Search**: Filter notes by content or date
- **Keyboard Shortcuts**: Save notes using Enter key
- **Responsive UI**: Clean, compact interface optimized for Chrome popup

### Technology Stack
- **HTML5**: Semantic markup for popup interface
- **CSS3**: Modern styling with flexbox and grid
- **Vanilla JavaScript (ES5)**: No frameworks or libraries
- **Chrome Extension APIs**: Storage API and Downloads API

---

## Project Structure

```
Chrome-Notes-Extension/
├── manifest.json         # Extension configuration and permissions
├── popup.html           # Main UI interface (popup window)
├── popup.js             # Core business logic and event handlers
├── styles.css           # UI styling and layout
├── background.js        # Background script (minimal usage)
├── content.js           # Content script (not used in current version)
├── options.html         # Options page (placeholder)
├── options.js           # Options logic (placeholder)
└── images/              # Extension icons and assets
```

### Frontend Files (Core Focus)
- **popup.html**: 89 lines - UI structure
- **popup.js**: 234 lines - Application logic
- **styles.css**: 217 lines - Styling
- **manifest.json**: 13 lines - Configuration

---

## HTML Structure

### File: `popup.html`

The popup interface uses a simple, semantic HTML structure optimized for Chrome extension popups.

#### DOM Hierarchy

```
html
└── body
    └── div.container (main wrapper)
        ├── h2 (title: "Save Your Notes")
        ├── textarea#noteInput (note entry field)
        ├── button#saveButton (primary action)
        └── div.history-section
            ├── h3 (section title: "Recent Notes")
            ├── input#searchInput.search-input (search field)
            └── div#noteHistory.note-history (history container)
                └── [dynamically populated note items]
```

#### Key Components

##### 1. Container (`div.container`)
- Fixed width: 300px
- Main wrapper for all UI elements
- Provides consistent padding and layout

##### 2. Note Input Area (`textarea#noteInput`)
- **ID**: `noteInput` (referenced in JavaScript)
- **Placeholder**: "Enter your note here..."
- **Features**: 
  - Vertically resizable
  - Auto-focus on popup open (via JS)
  - Supports multi-line input

##### 3. Save Button (`button#saveButton`)
- **ID**: `saveButton` (referenced in JavaScript)
- **Text**: "Save"
- **Triggers**: `saveNote()` function
- **Keyboard Alternative**: Enter key (without Shift)

##### 4. History Section (`div.history-section`)
Contains two sub-components:

**Search Input** (`input#searchInput`)
- Real-time filtering
- Case-insensitive search
- Searches both content and dates

**History Display** (`div#noteHistory`)
- Dynamically populated by JavaScript
- Shows last 5 notes (newest first)
- Scrollable when content exceeds 200px
- Empty state: "No recent notes" message

#### Dynamic Elements

History items are created dynamically with this structure:

```html
<div class="history-item">
    <div class="history-date">January 15, 2026</div>
    <div class="history-content">Note content here...</div>
</div>
```

---

## JavaScript Functionality

### File: `popup.js`

The JavaScript file handles all business logic, state management, and user interactions.

#### Architecture Overview

**Pattern**: Event-driven architecture with functional programming
**Style**: ES5 syntax for maximum compatibility
**State Management**: Single source of truth (`fullNoteHistory` array)
**Storage**: Chrome Storage API (asynchronous)

#### Key Variables

```javascript
// DOM References (cached for performance)
const noteInput = document.getElementById('noteInput');
const saveButton = document.getElementById('saveButton');
const noteHistory = document.getElementById('noteHistory');
const searchInput = document.getElementById('searchInput');

// State
let fullNoteHistory = []; // In-memory cache of all notes
```

#### Core Functions

##### 1. `saveNote()`
**Purpose**: Saves a note with timestamp and downloads it as a file

**Flow**:
1. Validates input (non-empty after trim)
2. Generates formatted date (e.g., "January 15, 2026")
3. Creates text blob with date + content
4. Triggers Chrome download to `rough_notes.txt`
5. Saves to storage via `saveToHistory()`
6. Clears input field

**Code Signature**:
```javascript
function saveNote() -> void
```

**File Format**:
```
January 15, 2026 This is the note content
```

##### 2. `saveToHistory(date, content)`
**Purpose**: Persists note to Chrome's local storage

**Parameters**:
- `date` (string): Formatted date string
- `content` (string): Note text content

**Storage Strategy**:
- Maximum 5 notes retained (FIFO queue)
- New notes prepended (most recent first)
- Each note object: `{date, content, timestamp}`

**Code Signature**:
```javascript
function saveToHistory(date: string, content: string) -> void
```

##### 3. `loadNoteHistory()`
**Purpose**: Loads notes from storage on popup initialization

**Flow**:
1. Retrieves `noteHistory` from Chrome storage
2. Updates `fullNoteHistory` cache
3. Renders UI via `displayNoteHistory()`

**Code Signature**:
```javascript
function loadNoteHistory() -> void
```

##### 4. `filterNoteHistory(query)`
**Purpose**: Filters notes based on search query

**Parameters**:
- `query` (string): Search text entered by user

**Search Algorithm**:
- Case-insensitive matching
- Searches both `content` and `date` fields
- Uses `Array.filter()` for functional approach
- Empty query shows all notes

**Code Signature**:
```javascript
function filterNoteHistory(query: string) -> void
```

##### 5. `displayNoteHistory(history, searchQuery)`
**Purpose**: Renders note history in the DOM

**Parameters**:
- `history` (Array): Array of note objects to display
- `searchQuery` (string, optional): For contextual messaging

**Rendering Logic**:
1. Clears existing content (`innerHTML = ''`)
2. Handles empty states (no notes or no results)
3. Creates DOM elements for each note
4. Appends to history container

**Code Signature**:
```javascript
function displayNoteHistory(history: Array, searchQuery?: string) -> void
```

#### Event Handlers

##### Button Click Event
```javascript
saveButton.addEventListener('click', saveNote);
```
- Triggers: Mouse click on Save button
- Action: Calls `saveNote()`

##### Keyboard Event (Enter Key)
```javascript
noteInput.addEventListener('keypress', function(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        saveNote();
    }
});
```
- Triggers: Enter key press in textarea
- Condition: Enter without Shift (allows Shift+Enter for new lines)
- Action: Saves note and prevents default newline

##### Search Input Event
```javascript
searchInput.addEventListener('input', function(e) {
    filterNoteHistory(e.target.value);
});
```
- Triggers: Every keystroke in search field
- Action: Real-time filtering of notes
- Event Type: `input` (captures paste, mobile input, etc.)

---

## CSS Architecture

### File: `styles.css`

The stylesheet uses a component-based approach with flat, semantic class names.

#### Design System

##### Color Palette
```css
/* Primary Colors (Green) */
--primary-green: #4CAF50;      /* Buttons, accents */
--dark-green: #2e7d32;         /* Headers */
--hover-green: #388E3C;        /* Button hover */

/* Secondary Colors */
--accent-purple: #6a1b9a;      /* Date labels */

/* Neutral Colors */
--border-light: #f0f0f0;       /* Subtle borders */
--border-medium: #e0e0e0;      /* Section dividers */
--border-dark: #ccc;           /* Input borders */
--text-muted: #999;            /* Empty states */
```

##### Spacing System
```css
/* Consistent spacing values */
padding: 8px;          /* Small elements (buttons, inputs) */
padding: 15px;         /* Container */
margin-bottom: 10px;   /* Element separation */
margin-top: 20px;      /* Section separation */
```

##### Typography
```css
h2: default size, #2e7d32
h3: 16px, #2e7d32
body: default size
.history-item: 12px (compact display)
```

#### Component Styles

##### Container
```css
.container {
    width: 300px;      /* Fixed width for popup */
    padding: 15px;     /* Breathing room */
}
```

##### Form Elements
```css
textarea {
    width: 100%;
    height: 100px;
    resize: vertical;  /* Prevent horizontal resize */
}

.search-input {
    box-sizing: border-box;  /* Include padding in width */
    border-radius: 4px;      /* Subtle rounding */
}

.search-input:focus {
    border-color: #4CAF50;
    box-shadow: 0 0 3px rgba(76, 175, 80, 0.3);
    outline: none;
}
```

##### Buttons
```css
button {
    background-color: #4CAF50;
    color: white;
    padding: 8px 16px;
    border-radius: 4px;
    cursor: pointer;
}

button:hover {
    background-color: #388E3C;
}
```

##### History Components
```css
.note-history {
    max-height: 200px;
    overflow-y: auto;     /* Scrollable when needed */
}

.history-item {
    padding: 8px;
    border-bottom: 1px solid #f0f0f0;
    font-size: 12px;
}

.history-content {
    /* Text truncation with ellipsis */
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: pre-wrap;
}
```

#### Layout Strategy

**Approach**: Natural document flow (no flexbox/grid needed)
- Vertical stacking of elements
- Block-level elements for sections
- Inline-block for controls

**Responsive Design**: Not needed (fixed 300px popup width)

**Browser Support**: Chrome only (uses -webkit- prefixes)

---

## User Interactions

### Interaction Flow Diagram

```
User Opens Popup
    ↓
[Popup loads] → loadNoteHistory() → Display last 5 notes
    ↓
User enters note in textarea
    ↓
User triggers save (Click button OR Press Enter)
    ↓
saveNote() executes
    ↓
├─→ Validate input
├─→ Format with timestamp
├─→ Create blob
├─→ Download file (rough_notes.txt)
└─→ saveToHistory()
    ↓
Storage updated → UI refreshed → Input cleared
```

### Interaction Patterns

#### 1. Note Creation
**Steps**:
1. User clicks extension icon
2. Popup opens with empty textarea
3. User types note content
4. User saves via button or Enter key
5. File downloads automatically
6. Note appears in history section
7. Textarea clears for next note

**Keyboard Shortcuts**:
- `Enter`: Save note
- `Shift + Enter`: New line in note

#### 2. Search Functionality
**Steps**:
1. User types in search input
2. Real-time filtering occurs (no submit needed)
3. Matching notes remain visible
4. Non-matching notes hidden
5. Empty result shows "No notes match your search"

**Search Behavior**:
- Case-insensitive
- Searches content AND dates
- Instant feedback (no debounce)
- Clear search shows all notes

#### 3. History Display
**Behavior**:
- Shows last 5 notes (newest first)
- Auto-scrolls if more than ~3-4 notes
- Each note shows date and content
- Content truncated to 2 lines max
- Empty state: "No recent notes"

### State Transitions

```
Empty State (No Notes)
    ↓ [Save first note]
History State (1-5 Notes)
    ↓ [Save 6th note]
History State (Still 5 Notes - oldest removed)
    ↓ [Search query entered]
Filtered State (Subset of notes)
    ↓ [Clear search]
History State (All notes visible)
```

---

## Chrome Extension Manifest

### File: `manifest.json`

The manifest defines extension configuration, permissions, and behavior.

```json
{
    "manifest_version": 3,
    "name": "Local Notes Saver",
    "version": "1.0",
    "description": "Save notes locally with timestamps",
    "permissions": [
        "storage",
        "downloads"
    ],
    "action": {
        "default_popup": "popup.html"
    }
}
```

### Frontend-Relevant Configuration

#### 1. `manifest_version: 3`
- Latest Chrome extension manifest format
- Required for modern Chrome versions
- Affects API usage (e.g., `chrome.action` vs `chrome.browserAction`)

#### 2. `action.default_popup`
```json
"action": {
    "default_popup": "popup.html"
}
```
- **Purpose**: Defines which HTML file opens when extension icon clicked
- **Value**: `popup.html` (our main UI)
- **Behavior**: Opens in small popup window (not new tab)
- **Dimensions**: Auto-sized to content (our 300px width)

#### 3. `permissions`
Required for frontend functionality:

**`storage`**
- Enables: `chrome.storage.local` API
- Used for: Saving note history
- Scope: Local storage (not synced across devices)
- Frontend Impact: `saveToHistory()` and `loadNoteHistory()` functions

**`downloads`**
- Enables: `chrome.downloads` API
- Used for: Saving notes as files
- Frontend Impact: `saveNote()` function file download

### Security Considerations

**Content Security Policy (CSP)**: Default Manifest V3 policy applies
- No inline scripts (scripts loaded via `<script src>`)
- No `eval()` or `new Function()`
- No inline event handlers (`onclick` in HTML)

**Our compliance**:
- ✅ External script: `<script src="popup.js">`
- ✅ Event listeners in JS: `addEventListener()`
- ✅ No eval or dynamic code

---

## Development Setup

### Prerequisites
- **Google Chrome**: Version 88 or higher
- **Text Editor**: VS Code, Sublime, or any editor
- **Git**: For version control
- **Basic Knowledge**: HTML, CSS, JavaScript

### Local Development Setup

#### 1. Clone Repository
```bash
git clone <repository-url>
cd Chrome-Notes-Bowser-Extension-Built-using-Amazon-Q
```

#### 2. Load Extension in Chrome
```bash
# Open Chrome and navigate to:
chrome://extensions/

# Enable Developer Mode (toggle in top-right)

# Click "Load unpacked"

# Select the project directory
```

#### 3. Development Workflow

**Edit Files**:
```bash
# Make changes to:
- popup.html (UI structure)
- popup.js (functionality)
- styles.css (styling)
```

**Reload Extension**:
```bash
# After making changes:
1. Go to chrome://extensions/
2. Click reload icon on the extension card
3. Close and reopen popup to see changes
```

**Debug Console**:
```bash
# Open popup, then right-click inside popup
# Select "Inspect" to open DevTools
# Console, Elements, and Network tabs available
```

### File Organization Best Practices

```
Frontend Files Structure:
├── popup.html        # Entry point - keep clean and semantic
├── popup.js          # Business logic - modular functions
├── styles.css        # Styling - component-based classes
└── manifest.json     # Configuration - minimal changes
```

### Development Tools

#### Chrome DevTools for Extensions
```javascript
// In popup context (right-click popup → Inspect)
console.log('Debug popup script');

// View storage
chrome.storage.local.get(null, (data) => {
    console.log('All storage:', data);
});

// Clear storage (for testing)
chrome.storage.local.clear();
```

#### Hot Reload (Manual)
1. Edit file
2. Save changes
3. Click reload in `chrome://extensions/`
4. Close and reopen popup

**Note**: No automatic hot reload available for popups

### Testing Strategy

#### Manual Testing Checklist
- [ ] Save note with text
- [ ] Save empty note (should do nothing)
- [ ] Press Enter to save
- [ ] Press Shift+Enter for newline
- [ ] Search existing notes
- [ ] Search with no matches
- [ ] Clear search
- [ ] Save 6th note (verify oldest removed)
- [ ] Close and reopen popup (verify persistence)
- [ ] Check downloaded file content

#### Storage Inspection
```javascript
// Run in popup DevTools console
chrome.storage.local.get(['noteHistory'], (result) => {
    console.table(result.noteHistory);
});
```

### Common Development Issues

#### Issue: Changes not reflecting
**Solution**: 
1. Reload extension in `chrome://extensions/`
2. Hard refresh popup (Ctrl+Shift+R)
3. Clear cache if needed

#### Issue: Storage not persisting
**Solution**: 
- Check permissions in manifest.json
- Verify `chrome.storage.local` API usage
- Inspect storage in DevTools

#### Issue: Download not working
**Solution**: 
- Check downloads permission
- Verify blob creation
- Check Chrome's download settings

---

## API Reference

### Chrome APIs Used

#### 1. Chrome Storage API

**Purpose**: Persist note history across sessions

**Namespace**: `chrome.storage.local`

**Methods Used**:

##### `chrome.storage.local.get(keys, callback)`
```javascript
// Retrieve note history
chrome.storage.local.get(['noteHistory'], function(result) {
    const history = result.noteHistory || [];
    // Process history
});
```

**Parameters**:
- `keys`: Array of storage keys or single key string
- `callback`: Function called with result object

**Return**: Asynchronous (via callback)

##### `chrome.storage.local.set(items, callback)`
```javascript
// Save note history
chrome.storage.local.set({noteHistory: history}, function() {
    console.log('History saved');
});
```

**Parameters**:
- `items`: Object with key-value pairs to store
- `callback`: Optional function called on completion

**Storage Limits**:
- Max size: 5MB per extension
- Our usage: ~5KB (5 notes × ~1KB each)

#### 2. Chrome Downloads API

**Purpose**: Download notes as text files

**Namespace**: `chrome.downloads`

**Methods Used**:

##### `chrome.downloads.download(options)`
```javascript
chrome.downloads.download({
    url: url,              // Blob URL
    filename: 'rough_notes.txt',
    saveAs: false          // Auto-save to downloads folder
});
```

**Parameters**:
- `url`: Data URL or blob URL
- `filename`: Destination filename
- `saveAs`: Boolean (true = show save dialog)

**Behavior**:
- Downloads to default downloads folder
- Overwrites existing file with same name
- No confirmation dialog (saveAs: false)

### JavaScript Web APIs Used

#### 1. Blob API

**Purpose**: Create file content for download

```javascript
const blob = new Blob([content], {type: 'text/plain'});
```

**Constructor**:
- `content`: Array of strings or ArrayBuffers
- `options.type`: MIME type (e.g., 'text/plain')

#### 2. URL API

**Purpose**: Create temporary URL for blob

```javascript
const url = URL.createObjectURL(blob);
```

**Method**: Creates DOMString URL representing blob
**Lifecycle**: Revoked when document unloads

#### 3. Date API

**Purpose**: Generate formatted timestamps

```javascript
const date = new Date();
const formatted = date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
});
```

**Format Output**: "January 15, 2026"

### DOM APIs Used

#### Event Listeners
```javascript
element.addEventListener(event, handler);
```

**Events Used**:
- `DOMContentLoaded`: Popup initialization
- `click`: Button clicks
- `keypress`: Keyboard shortcuts
- `input`: Search field changes

#### DOM Manipulation
```javascript
// Element creation
const div = document.createElement('div');

// Property setting
div.className = 'history-item';
div.textContent = 'Content';

// DOM insertion
parent.appendChild(child);

// Clearing content
element.innerHTML = '';
```

---

## Summary

This frontend documentation covers all aspects of the Chrome Notes Extension interface:

- **HTML Structure**: Semantic, accessible markup
- **JavaScript Logic**: Event-driven, functional programming
- **CSS Styling**: Component-based, modern design
- **User Experience**: Intuitive interactions with keyboard shortcuts
- **Chrome APIs**: Storage and downloads integration
- **Development**: Setup, debugging, and testing strategies

The codebase is well-commented and follows best practices for Chrome extension development. All frontend code is vanilla JavaScript (no frameworks), making it lightweight and easy to maintain.

For questions or contributions, refer to the inline code comments in each file for detailed implementation notes.
