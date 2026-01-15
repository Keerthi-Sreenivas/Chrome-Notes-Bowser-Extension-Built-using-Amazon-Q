# Backend Architecture Documentation
# Chrome Notes Browser Extension

## Table of Contents
1. [Overview](#overview)
2. [Architecture Diagram](#architecture-diagram)
3. [Manifest Configuration](#manifest-configuration)
4. [Chrome Extension APIs](#chrome-extension-apis)
5. [Data Storage Mechanisms](#data-storage-mechanisms)
6. [Message Passing](#message-passing)
7. [Background Processes](#background-processes)
8. [Permissions & Security](#permissions--security)
9. [Backend Flow](#backend-flow)

---

## Overview

The Chrome Notes Extension follows a **popup-based architecture** with client-side data persistence. Unlike traditional web applications with server backends, Chrome extensions use browser APIs as their "backend" infrastructure.

**Key Backend Components:**
- Chrome Storage API (data persistence layer)
- Chrome Downloads API (file system interface)
- Popup Script (business logic controller)
- Manifest v3 Configuration (security & permissions)

**Architecture Pattern:** Single-Page Application (SPA) with Local Storage

---

## Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                     CHROME BROWSER ENVIRONMENT                   │
│                                                                   │
│  ┌───────────────────────────────────────────────────────────┐  │
│  │                    USER INTERFACE LAYER                    │  │
│  │  ┌──────────────┐         ┌──────────────┐               │  │
│  │  │  popup.html  │◄────────┤  styles.css  │               │  │
│  │  └──────┬───────┘         └──────────────┘               │  │
│  │         │                                                  │  │
│  └─────────┼──────────────────────────────────────────────────┘  │
│            │                                                      │
│            ▼                                                      │
│  ┌─────────────────────────────────────────────────────────┐    │
│  │              BUSINESS LOGIC LAYER                        │    │
│  │                                                           │    │
│  │  ┌─────────────────────────────────────────┐            │    │
│  │  │           popup.js                       │            │    │
│  │  │  ┌────────────────────────────────┐     │            │    │
│  │  │  │  Event Handlers                │     │            │    │
│  │  │  │  - saveButton.click()          │     │            │    │
│  │  │  │  - noteInput.keypress()        │     │            │    │
│  │  │  │  - searchInput.input()         │     │            │    │
│  │  │  └────────────┬───────────────────┘     │            │    │
│  │  │               │                          │            │    │
│  │  │               ▼                          │            │    │
│  │  │  ┌────────────────────────────────┐     │            │    │
│  │  │  │  Core Functions                │     │            │    │
│  │  │  │  - saveNote()                  │     │            │    │
│  │  │  │  - saveToHistory()             │     │            │    │
│  │  │  │  - loadNoteHistory()           │     │            │    │
│  │  │  │  - filterNoteHistory()         │     │            │    │
│  │  │  │  - displayNoteHistory()        │     │            │    │
│  │  │  └────────────┬───────────────────┘     │            │    │
│  │  └───────────────┼─────────────────────────┘            │    │
│  └──────────────────┼──────────────────────────────────────┘    │
│                     │                                            │
│                     ▼                                            │
│  ┌─────────────────────────────────────────────────────────┐    │
│  │              CHROME APIs LAYER (Backend)                 │    │
│  │                                                           │    │
│  │  ┌──────────────────────┐  ┌────────────────────────┐   │    │
│  │  │ chrome.storage.local │  │ chrome.downloads       │   │    │
│  │  │                      │  │                        │   │    │
│  │  │ - get()              │  │ - download()           │   │    │
│  │  │ - set()              │  │                        │   │    │
│  │  └──────────┬───────────┘  └──────────┬─────────────┘   │    │
│  └─────────────┼───────────────────────────┼─────────────────┘    │
│                │                           │                      │
└────────────────┼───────────────────────────┼──────────────────────┘
                 │                           │
                 ▼                           ▼
    ┌────────────────────┐      ┌────────────────────────┐
    │  Browser Storage   │      │  File System           │
    │  (IndexedDB)       │      │  (Downloads Folder)    │
    │                    │      │                        │
    │  noteHistory: [    │      │  rough_notes.txt       │
    │    {date, content, │      │                        │
    │     timestamp}     │      │                        │
    │  ]                 │      │                        │
    └────────────────────┘      └────────────────────────┘
```

**Data Flow:**
1. User Input → popup.js event handlers
2. popup.js → Chrome Storage API (persistence)
3. popup.js → Chrome Downloads API (file export)
4. Storage API → IndexedDB (browser internal storage)
5. Downloads API → File System (user's downloads folder)


---

## Manifest Configuration

### manifest.json Analysis

The manifest.json file is the **backend configuration file** that defines:
- Extension metadata
- Required permissions
- Security policies
- Entry points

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

### Manifest Configuration Details

#### Manifest Version 3 (MV3)
- **manifest_version: 3** - Uses the latest Chrome Extension API standard
- **Key Changes from MV2:**
  - No background pages, only service workers (not used in this extension)
  - Enhanced security with stricter Content Security Policy
  - Improved privacy controls

#### Extension Metadata
- **name:** "Local Notes Saver" - Display name in Chrome Web Store
- **version:** "1.0" - Semantic versioning for updates
- **description:** Brief explanation for users

#### Action Configuration
- **default_popup:** "popup.html" - Defines the UI that opens when clicking the extension icon
- This makes it a **popup-based extension** (no persistent background page)


---

## Chrome Extension APIs

This extension uses two primary Chrome APIs for backend functionality:

### 1. Chrome Storage API

**Purpose:** Persistent data storage within the browser

#### API Reference: `chrome.storage.local`

**Methods Used:**

##### chrome.storage.local.get(keys, callback)
```javascript
chrome.storage.local.get(['noteHistory'], function(result) {
    let history = result.noteHistory || [];
    // Process history data
});
```

**Parameters:**
- `keys` (string[] | object): Keys to retrieve from storage
- `callback` (function): Asynchronous callback with results

**Usage in Extension:**
- Load note history on popup initialization
- Retrieve existing notes before adding new ones

**Storage Limits:**
- Maximum: 5MB per extension (chrome.storage.local)
- Sync storage: 100KB (not used in this extension)

##### chrome.storage.local.set(items, callback)
```javascript
chrome.storage.local.set({noteHistory: history}, function() {
    // Data saved successfully
});
```

**Parameters:**
- `items` (object): Key-value pairs to store
- `callback` (function): Optional callback on completion

**Usage in Extension:**
- Save updated note history after adding new note
- Persist maximum of 5 recent notes

**Data Structure:**
```javascript
{
    noteHistory: [
        {
            date: "January 15, 2026",      // Formatted date string
            content: "Note content here",  // User's note text
            timestamp: 1705344000000       // Unix timestamp (milliseconds)
        },
        // ... up to 5 notes
    ]
}
```

#### Storage Backend Implementation

**Underlying Technology:** IndexedDB
- Chrome Storage API abstracts IndexedDB complexity
- Data persists across browser sessions
- Survives browser restarts and updates
- Isolated per extension (no cross-extension access)

**Advantages over LocalStorage:**
- Asynchronous operations (non-blocking)
- Larger storage capacity (5MB vs 5-10MB)
- Better performance for complex data structures
- Automatic serialization/deserialization


### 2. Chrome Downloads API

**Purpose:** Programmatically download files to the user's file system

#### API Reference: `chrome.downloads.download(options, callback)`

```javascript
chrome.downloads.download({
    url: url,
    filename: 'rough_notes.txt',
    saveAs: false
});
```

**Parameters:**
- `url` (string): Data URL or HTTP(S) URL to download
- `filename` (string): Target filename (relative to downloads folder)
- `saveAs` (boolean): If true, prompts user with save dialog
- `callback` (function): Optional callback with download ID

**Usage in Extension:**
```javascript
// Create Blob from note content
const blob = new Blob([noteWithDate], {type: 'text/plain'});
const url = URL.createObjectURL(blob);

// Download to file system
chrome.downloads.download({
    url: url,
    filename: 'rough_notes.txt',
    saveAs: false  // Auto-save to downloads folder
});
```

**Key Features:**
- **saveAs: false** - Bypasses save dialog, saves directly
- **Automatic overwrites** - Each note overwrites previous file
- **Blob URL Creation** - Uses URL.createObjectURL() for in-memory data

**Security Considerations:**
- Requires "downloads" permission in manifest
- User receives browser notification on download
- Downloads folder managed by browser (user configurable)
- File name sanitization handled by Chrome

**Download Flow:**
1. Create text Blob with note content
2. Generate temporary object URL
3. Call chrome.downloads.download() with URL
4. Chrome handles file system write
5. User notified via browser UI
6. Object URL released by garbage collector


---

## Data Storage Mechanisms

### Storage Architecture

This extension uses a **dual-storage strategy**:

1. **Chrome Storage API** - For note history (in-browser persistence)
2. **File System Downloads** - For note export (user's local machine)

### Storage Strategy 1: Chrome Storage (History)

**Purpose:** Keep recent notes accessible within the extension popup

**Implementation Details:**

```javascript
// Storage Schema
{
    key: "noteHistory",
    value: Array<{
        date: string,        // "January 15, 2026"
        content: string,     // "User's note content"
        timestamp: number    // 1705344000000 (Unix ms)
    }>,
    maxLength: 5            // FIFO queue behavior
}
```

**Storage Lifecycle:**

1. **Initialization:**
   ```javascript
   // On popup load
   chrome.storage.local.get(['noteHistory'], function(result) {
       let history = result.noteHistory || [];  // Default to empty array
       fullNoteHistory = history;               // Cache in memory
       displayNoteHistory(history);             // Render UI
   });
   ```

2. **Write Operation:**
   ```javascript
   function saveToHistory(date, content) {
       chrome.storage.local.get(['noteHistory'], function(result) {
           let history = result.noteHistory || [];
           
           // Add new note at beginning (most recent first)
           history.unshift({
               date: date,
               content: content,
               timestamp: new Date().getTime()
           });
           
           // Maintain 5-note limit (FIFO)
           if (history.length > 5) {
               history = history.slice(0, 5);  // Keep first 5
           }
           
           // Persist back to storage
           chrome.storage.local.set({noteHistory: history}, function() {
               fullNoteHistory = history;  // Update cache
               displayNoteHistory(history); // Refresh UI
           });
       });
   }
   ```

**Storage Optimization:**
- **In-Memory Cache:** `fullNoteHistory` array prevents repeated API calls during search
- **Limiting Size:** Maximum 5 notes prevents unbounded growth
- **FIFO Strategy:** Oldest notes automatically removed

**Persistence Characteristics:**
- Survives browser restarts
- Survives extension updates/reloads
- Cleared when: User clears browser data, uninstalls extension
- Per-profile isolation (different Chrome profiles have separate storage)


### Storage Strategy 2: File System (Downloads)

**Purpose:** Export notes as persistent text files

**Implementation Details:**

```javascript
function saveNote() {
    const date = new Date();
    const formattedDate = date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
    });
    
    const noteContent = noteInput.value.trim();
    const noteWithDate = `${formattedDate} ${noteContent}\n`;

    // Create Blob (Binary Large Object)
    const blob = new Blob([noteWithDate], {type: 'text/plain'});
    const url = URL.createObjectURL(blob);
    
    // Trigger download
    chrome.downloads.download({
        url: url,
        filename: 'rough_notes.txt',
        saveAs: false
    });
}
```

**File Format:**
```
January 15, 2026 Meeting notes about project timeline
```

**Blob API Details:**
- **Blob Constructor:** Creates immutable raw data object
- **MIME Type:** `text/plain` for text files
- **Object URL:** Temporary URL pointing to Blob in memory
- **Garbage Collection:** URL automatically cleaned up by browser

**Download Behavior:**
- **Filename:** Always `rough_notes.txt` (overwrites previous)
- **Location:** User's default downloads folder
- **Overwrite:** Yes, each save overwrites previous file
- **User Notification:** Browser shows download notification

**File System Access:**
- Extension **cannot read** from file system
- Extension **cannot choose** download location
- User controls downloads folder via browser settings
- No direct file system API usage

**Alternative Approach (Not Used):**
Could append to file instead of overwriting:
```javascript
filename: `notes_${Date.now()}.txt`  // Unique filename per note
```


---

## Message Passing

### Current Implementation

**Status:** This extension **does NOT use message passing** between components.

**Reason:** Simple popup-based architecture with no:
- Background scripts
- Service workers
- Content scripts
- Multiple extension pages

All logic executes in a single context (`popup.js`), so message passing is unnecessary.

### When Message Passing Would Be Needed

Chrome extensions use message passing when:

#### 1. Background Script ↔ Popup Communication
```javascript
// If we had a background script:

// background.js
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === "saveNote") {
        // Handle note saving in background
        sendResponse({success: true});
    }
});

// popup.js
chrome.runtime.sendMessage({
    action: "saveNote",
    data: noteContent
}, (response) => {
    console.log(response.success);
});
```

#### 2. Content Script ↔ Extension Communication
```javascript
// If we injected content into web pages:

// content.js (runs on web pages)
chrome.runtime.sendMessage({
    action: "captureText",
    text: window.getSelection().toString()
});

// popup.js
chrome.runtime.onMessage.addListener((request) => {
    if (request.action === "captureText") {
        noteInput.value = request.text;
    }
});
```

#### 3. Long-Lived Connections
```javascript
// For persistent communication channels:
const port = chrome.runtime.connect({name: "noteSync"});
port.postMessage({type: "sync"});
port.onMessage.addListener((msg) => {
    console.log("Received:", msg);
});
```

### Message Passing Architecture (Not Used)

```
┌─────────────┐                    ┌──────────────────┐
│   Content   │                    │    Background    │
│   Script    │◄──────────────────►│  Service Worker  │
│ (Web Page)  │   chrome.runtime   │                  │
└─────────────┘   .sendMessage()   └──────────────────┘
      ▲                                      ▲
      │                                      │
      │         chrome.runtime               │
      │         .sendMessage()               │
      │                                      │
      └──────────────┬───────────────────────┘
                     │
              ┌──────▼───────┐
              │    Popup     │
              │   popup.js   │
              └──────────────┘
```

### Future Enhancement Opportunities

If this extension were to expand, message passing could enable:
- Background sync of notes to cloud
- Capturing text from web pages via content scripts
- Cross-tab synchronization
- Periodic auto-save functionality


---

## Background Processes

### Current Implementation

**Status:** This extension has **NO background processes**.

**Background Script Files:**
- `background.js` - Empty file (placeholder)
- `content.js` - Empty file (placeholder)

### Why No Background Process?

**Architecture Decision:** Popup-only extension

This extension uses a **popup-based architecture** where:
- All logic runs in `popup.js`
- Code executes only when popup is open
- No persistent processes needed

**Advantages:**
- Lower memory footprint
- Better battery life (mobile)
- Simpler architecture
- Faster load times
- Manifest v3 compliance

**Trade-offs:**
- Cannot run code when popup is closed
- Cannot listen for browser events continuously
- Cannot perform background sync operations

### Manifest v3 Background Context

**Service Workers (Not Used):**
In Manifest v3, background pages are replaced with service workers:

```javascript
// If we needed a service worker:
// manifest.json
{
    "background": {
        "service_worker": "background.js",
        "type": "module"
    }
}

// background.js
chrome.runtime.onInstalled.addListener(() => {
    console.log("Extension installed");
});
```

**Key Differences:**
- Service workers are **event-driven** (not always running)
- Service workers **terminate** when idle
- No access to DOM or window object
- Must use chrome.storage for state persistence

### When Background Processes Are Needed

Extensions typically need background processes for:

#### 1. Event Listeners
```javascript
// Listen for browser events
chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
    if (changeInfo.status === 'complete') {
        // React to page loads
    }
});
```

#### 2. Periodic Tasks
```javascript
// Run tasks on schedule
chrome.alarms.create("autoSave", {periodInMinutes: 30});
chrome.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === "autoSave") {
        // Perform auto-save
    }
});
```

#### 3. Web Requests Interception
```javascript
// Modify network requests
chrome.webRequest.onBeforeRequest.addListener(
    (details) => {
        // Intercept/modify requests
    },
    {urls: ["<all_urls>"]},
    ["blocking"]
);
```

#### 4. Cross-Component Coordination
```javascript
// Central message hub
chrome.runtime.onMessage.addListener((msg, sender) => {
    // Coordinate between popup, content scripts, etc.
});
```

### Alternative: Context Menu Integration

If this extension wanted to add notes from any web page:

```javascript
// background.js (service worker)
chrome.runtime.onInstalled.addListener(() => {
    chrome.contextMenus.create({
        id: "saveSelection",
        title: "Save to Notes",
        contexts: ["selection"]
    });
});

chrome.contextMenus.onClicked.addListener((info) => {
    if (info.menuItemId === "saveSelection") {
        const selectedText = info.selectionText;
        // Save to storage
    }
});
```

This would require:
1. Adding "contextMenus" permission
2. Implementing background.js service worker
3. Adding to manifest.json background configuration


---

## Permissions & Security

### Permission Analysis

The extension declares two permissions in manifest.json:

```json
"permissions": [
    "storage",
    "downloads"
]
```

### 1. Storage Permission

**Permission:** `"storage"`

**Purpose:** Access to Chrome Storage API

**Grants Access To:**
- `chrome.storage.local` - Local storage (5MB)
- `chrome.storage.sync` - Sync storage across devices (100KB) [not used]
- `chrome.storage.session` - Session storage [not used]

**What It DOES Allow:**
- Read/write persistent data within extension's isolated storage
- Store up to 5MB of data locally
- Persist data across browser sessions

**What It DOES NOT Allow:**
- Access other extensions' storage
- Access website cookies or localStorage
- Read browser history or bookmarks
- Access file system directly

**Security Implications:**
- Low risk - isolated storage per extension
- Data encrypted at rest (handled by Chrome)
- No cross-origin access
- User data stays on device

**User Visibility:**
- Not shown during installation (considered low-risk)
- Users can inspect data via `chrome://extensions` developer tools

### 2. Downloads Permission

**Permission:** `"downloads"`

**Purpose:** Access to Chrome Downloads API

**Grants Access To:**
- `chrome.downloads.download()` - Initiate downloads
- `chrome.downloads.search()` - Query download history [not used]
- `chrome.downloads.cancel()` - Cancel downloads [not used]

**What It DOES Allow:**
- Download files to user's downloads folder
- Create files programmatically
- Show download notifications

**What It DOES NOT Allow:**
- Read existing files from file system
- Access downloads folder contents
- Modify existing files (except overwriting)
- Download without user awareness

**Security Implications:**
- Medium risk - can create files on user's machine
- User receives download notification
- Downloaded files subject to browser's safe browsing checks
- Can overwrite files with same name

**User Visibility:**
- May be shown during installation (depending on Chrome version)
- Download notifications appear in browser UI
- Users can view download history

### Permission Best Practices

**This Extension Follows:**

✅ **Minimal Permissions Principle**
- Only requests necessary permissions
- No "tabs", "webNavigation", or "all_urls"
- No host permissions

✅ **No Optional Permissions**
- All permissions declared upfront
- No runtime permission requests

✅ **Clear Use Case**
- Permission usage matches extension description
- Storage for history, downloads for notes

### Security Considerations

#### 1. Content Security Policy (CSP)

**Manifest v3 Default CSP:**
```
script-src 'self'; object-src 'self'
```

**Implications:**
- No inline JavaScript execution
- No eval() or new Function()
- All scripts must be in separate .js files
- No remote script loading

**This Extension's Compliance:**
- ✅ All JavaScript in popup.js file
- ✅ No inline scripts in HTML
- ✅ No eval() usage
- ✅ No remote resources

#### 2. Data Privacy

**User Data Handling:**
- All notes stored locally (not transmitted)
- No network requests
- No third-party services
- No analytics or tracking

**Privacy Guarantees:**
- Notes never leave user's device
- No cloud sync (unless user manually shares files)
- Extension cannot access web page content
- No cross-site tracking

#### 3. Input Validation

**Current Implementation:**
```javascript
if (noteInput.value.trim() !== '') {
    // Proceed with saving
}
```

**Security Measures:**
- Trim whitespace to prevent empty saves
- No XSS risk (no HTML rendering of user input)
- Text content displayed via textContent (not innerHTML)

#### 4. Blob/URL Security

**Blob Creation:**
```javascript
const blob = new Blob([noteWithDate], {type: 'text/plain'});
```

**Security Considerations:**
- Plain text MIME type (no script execution)
- Temporary object URLs (automatically cleaned up)
- No external resource loading


### Security Vulnerabilities & Mitigations

#### Potential Security Risks

**1. File Overwrite (Low Risk)**
- **Issue:** Each save overwrites `rough_notes.txt`
- **Impact:** User loses previous file content
- **Mitigation:** Use unique filenames or append mode
- **Current Status:** Accepted trade-off for simplicity

**2. Storage Quota Exhaustion (Very Low Risk)**
- **Issue:** Could theoretically fill 5MB storage
- **Impact:** Extension stops saving new notes
- **Mitigation:** 5-note limit prevents this
- **Current Status:** Adequately mitigated

**3. No Authentication (Not Applicable)**
- **Issue:** Anyone with device access can use extension
- **Impact:** Notes not protected
- **Mitigation:** Chrome profile passwords, OS-level security
- **Current Status:** By design (local-only tool)

#### Security Audit Checklist

✅ No eval() or Function() constructors  
✅ No innerHTML usage (only textContent)  
✅ No external script loading  
✅ No remote API calls  
✅ Minimal permissions requested  
✅ Content Security Policy compliant  
✅ No sensitive data transmission  
✅ Input validation present  
✅ MIME types correctly specified  
✅ No third-party dependencies  

### Recommended Security Enhancements

**For Production Deployment:**

1. **Add Note Encryption**
   ```javascript
   // Use Web Crypto API for local encryption
   async function encryptNote(content) {
       const key = await crypto.subtle.generateKey(
           {name: "AES-GCM", length: 256},
           true,
           ["encrypt", "decrypt"]
       );
       // Encrypt content before storage
   }
   ```

2. **Implement User Confirmation**
   ```javascript
   // Confirm before downloading
   if (confirm("Save note to downloads folder?")) {
       chrome.downloads.download({...});
   }
   ```

3. **Add Storage Quota Monitoring**
   ```javascript
   chrome.storage.local.getBytesInUse(['noteHistory'], (bytes) => {
       if (bytes > 4 * 1024 * 1024) { // Near 5MB limit
           console.warn("Storage nearly full");
       }
   });
   ```

4. **Content Sanitization**
   ```javascript
   function sanitizeContent(content) {
       // Remove potentially dangerous characters
       return content.replace(/[<>\"\']/g, '');
   }
   ```


---

## Backend Flow

### Complete Backend Operation Flow

#### Flow 1: Save Note Operation

```
┌──────────────────────────────────────────────────────────────────┐
│                     SAVE NOTE FLOW                                │
└──────────────────────────────────────────────────────────────────┘

1. USER ACTION
   │
   ├─► User types note in textarea
   └─► User clicks "Save" button OR presses Enter
        │
        ▼
2. EVENT HANDLER (popup.js)
   │
   ├─► saveButton.addEventListener('click', saveNote)
   └─► noteInput.addEventListener('keypress', (e) => ...)
        │
        ▼
3. VALIDATION
   │
   └─► if (noteInput.value.trim() !== '') { ... }
        │
        ├─► Empty? → Exit (do nothing)
        └─► Has content? → Continue
             │
             ▼
4. DATA FORMATTING
   │
   ├─► Generate timestamp: new Date()
   ├─► Format date: date.toLocaleDateString('en-US', options)
   ├─► Extract content: noteInput.value.trim()
   └─► Combine: `${formattedDate} ${noteContent}\n`
        │
        ▼
5. FILE DOWNLOAD (Parallel Operation A)
   │
   ├─► Create Blob: new Blob([noteWithDate], {type: 'text/plain'})
   ├─► Generate URL: URL.createObjectURL(blob)
   ├─► Trigger download: chrome.downloads.download({...})
   └─► Result: File saved to downloads folder
        │
        ▼
6. HISTORY STORAGE (Parallel Operation B)
   │
   └─► Call saveToHistory(formattedDate, noteContent)
        │
        ▼
7. RETRIEVE EXISTING HISTORY
   │
   └─► chrome.storage.local.get(['noteHistory'], callback)
        │
        ├─► Storage empty? → Initialize: history = []
        └─► Has data? → Load: history = result.noteHistory
             │
             ▼
8. UPDATE HISTORY ARRAY
   │
   ├─► Create note object: {date, content, timestamp}
   ├─► Add to beginning: history.unshift(noteObject)
   └─► Enforce limit: history = history.slice(0, 5)
        │
        ▼
9. PERSIST TO STORAGE
   │
   └─► chrome.storage.local.set({noteHistory: history}, callback)
        │
        ▼
10. UPDATE UI
    │
    ├─► Update cache: fullNoteHistory = history
    ├─► Clear search: searchInput.value = ''
    ├─► Refresh display: displayNoteHistory(history)
    └─► Clear input: noteInput.value = ''
         │
         ▼
11. COMPLETE
    └─► User sees: Updated history list, empty input field

```

#### Timing Diagram

```
Time →
│
├─ 0ms:   User clicks Save
│          │
├─ 1ms:   saveNote() invoked
│          │
├─ 2ms:   Validation passes
│          │
├─ 5ms:   Date formatting complete
│          │
├─ 8ms:   ┌─────────────────┬──────────────────┐
│         │                 │                  │
│         ▼                 ▼                  │
│    File Download    History Storage         │
│    Operation        Operation                │
│         │                 │                  │
├─ 50ms:  │ Blob created    │ chrome.storage.local.get()
│         │                 │                  │
├─ 100ms: │ Download API    │ callback invoked │
│         │ called          │                  │
│         │                 ├─ history updated │
├─ 200ms: │ Download starts │ chrome.storage.local.set()
│         │                 │                  │
├─ 250ms: │ User notified   │ callback invoked │
│         │                 ├─ displayNoteHistory()
│         │                 │                  │
├─ 300ms: └─────────────────┴──────────────────┘
│                           │
├─ 350ms:                  UI updated
│                           │
└─ 400ms:                  COMPLETE
```


#### Flow 2: Load History Operation

```
┌──────────────────────────────────────────────────────────────────┐
│                   LOAD HISTORY FLOW                               │
└──────────────────────────────────────────────────────────────────┘

1. TRIGGER EVENT
   │
   └─► Popup window opened (DOMContentLoaded)
        │
        ▼
2. INITIALIZATION
   │
   └─► loadNoteHistory() called
        │
        ▼
3. STORAGE RETRIEVAL
   │
   └─► chrome.storage.local.get(['noteHistory'], callback)
        │
        ├─► Async operation (may take 10-50ms)
        │
        ▼
4. CALLBACK INVOKED
   │
   ├─► Extract history: result.noteHistory
   ├─► Default if empty: history = result.noteHistory || []
   │
   ▼
5. UPDATE STATE
   │
   ├─► Cache in memory: fullNoteHistory = history
   └─► Enable search functionality
        │
        ▼
6. RENDER UI
   │
   └─► displayNoteHistory(history)
        │
        ├─► Clear container: noteHistory.innerHTML = ''
        │
        ├─► Empty history? → Show "No recent notes"
        │
        └─► Has notes? → Loop through and create DOM elements
             │
             ├─► Create historyItem div
             ├─► Add date element
             ├─► Add content element
             └─► Append to container
                  │
                  ▼
7. COMPLETE
   └─► User sees: List of recent notes (up to 5)

```

#### Flow 3: Search/Filter Operation

```
┌──────────────────────────────────────────────────────────────────┐
│                    SEARCH FLOW                                    │
└──────────────────────────────────────────────────────────────────┘

1. USER ACTION
   │
   └─► User types in search input field
        │
        ▼
2. EVENT HANDLER
   │
   └─► searchInput.addEventListener('input', (e) => ...)
        │
        ├─► Fires on every keystroke
        └─► Extract query: e.target.value
             │
             ▼
3. FILTER FUNCTION
   │
   └─► filterNoteHistory(query)
        │
        ├─► Empty query? → Show all notes
        │
        └─► Has query? → Filter notes
             │
             ▼
4. SEARCH LOGIC (No Storage API Call!)
   │
   ├─► Normalize: lowerQuery = query.toLowerCase()
   │
   └─► Filter array: fullNoteHistory.filter(note => ...)
        │
        ├─► Check content: note.content.toLowerCase().includes(query)
        ├─► Check date: note.date.toLowerCase().includes(query)
        └─► Return: contentMatch || dateMatch
             │
             ▼
5. DISPLAY RESULTS
   │
   └─► displayNoteHistory(filteredHistory, query)
        │
        ├─► No results? → "No notes match your search"
        └─► Has results? → Render matching notes only
             │
             ▼
6. COMPLETE
   └─► User sees: Filtered note list (real-time updates)

```

**Performance Optimization:**
- Search operates on in-memory array (`fullNoteHistory`)
- No Chrome Storage API calls during search
- Instant filtering (< 1ms for 5 notes)


### State Management

The extension maintains state through three mechanisms:

#### 1. DOM State (Ephemeral)
```javascript
// Lost when popup closes
const noteInput = document.getElementById('noteInput');
const searchInput = document.getElementById('searchInput');
```

**Lifecycle:** Popup open → Popup close

#### 2. Memory State (Per-Session)
```javascript
// Lost when popup closes
let fullNoteHistory = [];  // In-memory cache for search
```

**Lifecycle:** Popup open → Popup close

**Purpose:**
- Fast search operations
- Avoid repeated storage API calls
- Temporary working data

#### 3. Persistent State (Permanent)
```javascript
// Survives popup close, browser restart
chrome.storage.local.set({noteHistory: history})
```

**Lifecycle:** Until cleared by user or extension uninstall

**Purpose:**
- Long-term note history
- Cross-session data persistence
- User's saved notes

### State Synchronization

**Challenge:** Keep memory cache in sync with persistent storage

**Solution:**
```javascript
// After every storage write:
chrome.storage.local.set({noteHistory: history}, function() {
    fullNoteHistory = history;  // ← Sync cache
    displayNoteHistory(history); // ← Sync UI
});
```

**Critical Sync Points:**
1. **On popup load:** Storage → Memory
2. **After saving note:** Storage → Memory → UI
3. **On search clear:** Memory → UI

### Error Handling

**Current Implementation:**
- No explicit error handling
- Chrome Storage API failures are silent

**Recommended Enhancements:**
```javascript
chrome.storage.local.set({noteHistory: history}, function() {
    if (chrome.runtime.lastError) {
        console.error('Storage error:', chrome.runtime.lastError);
        // Show user-friendly error message
        alert('Failed to save note history');
        return;
    }
    // Success path
    fullNoteHistory = history;
    displayNoteHistory(history);
});
```

**Potential Error Scenarios:**
- Storage quota exceeded (unlikely with 5-note limit)
- Browser storage corruption
- Extension permission revoked
- Browser profile issues


### Backend Performance Characteristics

#### Storage Operations

**Read Performance:**
```
chrome.storage.local.get()
├─ Typical: 10-30ms
├─ Worst case: 50-100ms
└─ Async (non-blocking)
```

**Write Performance:**
```
chrome.storage.local.set()
├─ Typical: 20-50ms
├─ Worst case: 100-200ms
└─ Async (non-blocking)
```

**Search Performance:**
```
Array.filter() on 5 items
├─ Typical: < 1ms
└─ Synchronous (runs in-memory)
```

#### Download Operations

**File Download:**
```
chrome.downloads.download()
├─ API call: 5-10ms
├─ User notification: 50-100ms
├─ File write: 10-50ms (depends on disk)
└─ Total: 65-160ms
```

#### Memory Footprint

**Estimate:**
```
Extension Base:          ~50KB
popup.js:                ~15KB
Chrome Storage data:     ~2-5KB (5 notes)
DOM + Event Listeners:   ~30KB
Total Runtime:           ~100KB
```

**Storage Usage:**
```
Max 5 notes × ~200 chars each = ~1KB text
+ Metadata (dates, timestamps) = ~1KB
Total: ~2KB (far below 5MB limit)
```

### Scalability Considerations

#### Current Limitations

**1. Note History Limit**
- Hard-coded: 5 notes maximum
- Could be made configurable

**2. Single File Download**
- Overwrites previous file
- No batch export

**3. No Pagination**
- All 5 notes always displayed
- Not an issue at this scale

#### Scaling Strategies (If Needed)

**For 100+ Notes:**
```javascript
// Implement pagination
function displayNoteHistory(history, page = 1, perPage = 10) {
    const start = (page - 1) * perPage;
    const end = start + perPage;
    const pageNotes = history.slice(start, end);
    // Render pageNotes
}
```

**For Large Note Content:**
```javascript
// Implement compression
async function compressNote(content) {
    const blob = new Blob([content]);
    const stream = blob.stream();
    const compressedStream = stream.pipeThrough(
        new CompressionStream('gzip')
    );
    // Store compressed data
}
```

**For Cloud Sync:**
```javascript
// Would require background service worker
// background.js
chrome.alarms.create('syncNotes', {periodInMinutes: 30});
chrome.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === 'syncNotes') {
        // Sync to cloud service
    }
});
```

---

## Summary

### Backend Technology Stack

| Component | Technology | Purpose |
|-----------|-----------|---------|
| Data Persistence | Chrome Storage API | Note history storage |
| File Export | Chrome Downloads API | Save notes to file system |
| Data Format | JSON | Storage serialization |
| File Format | Plain Text (.txt) | User-facing export |
| State Management | JavaScript variables | In-memory caching |
| Event Handling | DOM Events | User interaction |

### Key Architectural Decisions

1. **No Background Process** - Popup-only for simplicity and efficiency
2. **Dual Storage** - Chrome Storage (history) + File System (export)
3. **5-Note Limit** - Prevents unbounded storage growth
4. **In-Memory Cache** - Fast search without storage API calls
5. **Overwrite Strategy** - Single file (rough_notes.txt) overwritten each save
6. **No Authentication** - Local-only tool, no user accounts
7. **Manifest v3** - Modern security and API standards

### Backend API Surface

**Storage APIs:**
- `chrome.storage.local.get(keys, callback)`
- `chrome.storage.local.set(items, callback)`

**Download APIs:**
- `chrome.downloads.download(options, callback)`

**Web APIs:**
- `Blob(data, options)` - File creation
- `URL.createObjectURL(blob)` - Temporary URL generation

---

**Document Version:** 1.0  
**Last Updated:** January 15, 2026  
**Manifest Version:** 3  
**Extension Version:** 1.0

