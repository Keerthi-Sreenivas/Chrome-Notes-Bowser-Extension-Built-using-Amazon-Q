# Backend API Quick Reference
## Chrome Notes Extension

This document provides a quick reference for all backend APIs used in the Chrome Notes Extension.

---

## Chrome Storage API

### chrome.storage.local.get()

**Purpose:** Retrieve data from persistent storage

**Syntax:**
```javascript
chrome.storage.local.get(keys, callback)
```

**Parameters:**
- `keys` (string[] | object): Keys to retrieve
- `callback` (function): Receives result object

**Example Usage in Extension:**
```javascript
chrome.storage.local.get(['noteHistory'], function(result) {
    let history = result.noteHistory || [];
    // Use history data
});
```

**Return Value (in callback):**
```javascript
{
    noteHistory: [
        {date: "January 15, 2026", content: "Note text", timestamp: 1705344000000},
        // ... more notes
    ]
}
```

**Error Handling:**
```javascript
chrome.storage.local.get(['noteHistory'], function(result) {
    if (chrome.runtime.lastError) {
        console.error('Storage error:', chrome.runtime.lastError);
        return;
    }
    // Process result
});
```

**Performance:**
- Typical latency: 10-30ms
- Asynchronous (non-blocking)
- Runs on background thread

---

### chrome.storage.local.set()

**Purpose:** Write data to persistent storage

**Syntax:**
```javascript
chrome.storage.local.set(items, callback)
```

**Parameters:**
- `items` (object): Key-value pairs to store
- `callback` (function): Optional completion callback

**Example Usage in Extension:**
```javascript
chrome.storage.local.set({noteHistory: history}, function() {
    console.log('Data saved');
});
```

**Data Serialization:**
- Automatic JSON serialization
- Supports: strings, numbers, booleans, objects, arrays
- Does NOT support: functions, Symbol, undefined

**Storage Limits:**
- Maximum size: 5MB per extension
- No per-key limit
- Sync storage limit: 100KB (not used in this extension)

**Error Handling:**
```javascript
chrome.storage.local.set({noteHistory: history}, function() {
    if (chrome.runtime.lastError) {
        console.error('Write failed:', chrome.runtime.lastError);
        return;
    }
    console.log('Success');
});
```

---

## Chrome Downloads API

### chrome.downloads.download()

**Purpose:** Download files to user's file system

**Syntax:**
```javascript
chrome.downloads.download(options, callback)
```

**Parameters:**
- `options` (object): Download configuration
- `callback` (function): Optional callback with download ID

**Options Object:**
```javascript
{
    url: string,           // Required: Data URL or HTTP(S) URL
    filename: string,      // Optional: Relative path in downloads folder
    saveAs: boolean,       // Optional: Show save dialog?
    conflictAction: string // Optional: 'uniquify', 'overwrite', 'prompt'
}
```

**Example Usage in Extension:**
```javascript
const blob = new Blob(['content'], {type: 'text/plain'});
const url = URL.createObjectURL(blob);

chrome.downloads.download({
    url: url,
    filename: 'rough_notes.txt',
    saveAs: false  // Auto-save, no dialog
});
```

**Download Behavior:**
- `saveAs: false` → Direct download to default folder
- `saveAs: true` → Show save dialog
- Default folder: User's downloads directory (configurable in browser)
- File name conflicts: Overwrites by default

**Return Value (in callback):**
```javascript
chrome.downloads.download({...}, function(downloadId) {
    if (chrome.runtime.lastError) {
        console.error('Download failed:', chrome.runtime.lastError);
        return;
    }
    console.log('Download ID:', downloadId);
});
```

**User Notifications:**
- Browser shows download notification
- Download appears in browser's download manager
- User can cancel via browser UI

---

## Web APIs (Non-Chrome)

### Blob Constructor

**Purpose:** Create file-like objects from raw data

**Syntax:**
```javascript
new Blob(array, options)
```

**Parameters:**
- `array` (Array): Array of data (strings, ArrayBuffers, etc.)
- `options` (object): Configuration options

**Example Usage in Extension:**
```javascript
const blob = new Blob(['Hello World'], {
    type: 'text/plain'
});
```

**Options:**
```javascript
{
    type: 'text/plain',     // MIME type
    endings: 'native'       // Line ending normalization
}
```

**Common MIME Types:**
- `text/plain` - Plain text files
- `text/csv` - CSV files
- `application/json` - JSON files
- `text/html` - HTML files

---

### URL.createObjectURL()

**Purpose:** Create temporary URL for Blob objects

**Syntax:**
```javascript
URL.createObjectURL(blob)
```

**Parameters:**
- `blob` (Blob | File | MediaSource): Object to create URL for

**Returns:** 
- `string`: Temporary URL (e.g., "blob:https://example.com/uuid")

**Example Usage in Extension:**
```javascript
const blob = new Blob(['data'], {type: 'text/plain'});
const url = URL.createObjectURL(blob);
// url = "blob:chrome-extension://extension-id/uuid"

chrome.downloads.download({url: url, filename: 'file.txt'});
```

**Cleanup:**
```javascript
// Manual cleanup (if needed)
URL.revokeObjectURL(url);

// Note: Extension doesn't manually revoke, garbage collector handles it
```

**Lifecycle:**
- URL valid until:
  - Page unloads
  - URL.revokeObjectURL() called
  - Garbage collector runs

---

## Data Structures

### Note Object (Storage Format)

```javascript
{
    date: string,        // "January 15, 2026"
    content: string,     // "User's note text"
    timestamp: number    // 1705344000000 (Unix ms)
}
```

**Field Details:**
- `date`: Human-readable, formatted via `Date.toLocaleDateString()`
- `content`: Raw user input (trimmed)
- `timestamp`: Machine-readable, for sorting/filtering

### Storage Schema

```javascript
{
    noteHistory: [
        // Array of Note Objects
        // Maximum 5 items
        // Most recent first (index 0)
    ]
}
```

---

## Manifest Permissions

### Required Permissions

```json
{
    "permissions": [
        "storage",     // Required for chrome.storage API
        "downloads"    // Required for chrome.downloads API
    ]
}
```

**Permission Details:**
- `storage`: Low-risk, not shown to users during install
- `downloads`: Medium-risk, may be shown during install

**What Permissions Grant:**
- `storage`: Access to chrome.storage.local (5MB), chrome.storage.sync (100KB)
- `downloads`: Ability to download files, query download history

**What Permissions DO NOT Grant:**
- Access to other extensions' storage
- Access to website cookies/localStorage
- Read access to file system
- Access to other extensions' downloads

---

## Error Handling Patterns

### Check for Runtime Errors

```javascript
chrome.storage.local.get(['key'], function(result) {
    if (chrome.runtime.lastError) {
        console.error('Error:', chrome.runtime.lastError.message);
        // Handle error
        return;
    }
    // Success path
});
```

### Common Errors

**Storage API:**
- `QUOTA_EXCEEDED`: Storage limit reached (5MB)
- `UNKNOWN_ERROR`: IndexedDB corruption or permission issue

**Downloads API:**
- `USER_CANCELLED`: User cancelled download
- `FILE_ACCESS_DENIED`: Cannot write to downloads folder
- `NETWORK_FAILED`: Blob URL invalid or expired

---

## Performance Characteristics

| Operation | Typical Latency | Notes |
|-----------|----------------|-------|
| chrome.storage.local.get() | 10-30ms | Async, IndexedDB read |
| chrome.storage.local.set() | 20-50ms | Async, IndexedDB write |
| chrome.downloads.download() | 50-200ms | Async, file system write |
| Blob creation | < 1ms | Sync, in-memory |
| URL.createObjectURL() | < 1ms | Sync, URL generation |

**Notes:**
- All Chrome APIs are asynchronous
- Latencies vary based on system load
- Storage operations may be slower on first access

---

## Best Practices

### 1. Always Use Callbacks
```javascript
// ✅ Good
chrome.storage.local.get(['key'], function(result) {
    console.log(result);
});

// ❌ Bad (data not available yet)
chrome.storage.local.get(['key']);
console.log(result); // undefined!
```

### 2. Provide Default Values
```javascript
chrome.storage.local.get(['noteHistory'], function(result) {
    let history = result.noteHistory || []; // ✅ Default to empty array
});
```

### 3. Handle Errors
```javascript
chrome.storage.local.set({data: value}, function() {
    if (chrome.runtime.lastError) {
        console.error(chrome.runtime.lastError);
        return;
    }
    // Success
});
```

### 4. Limit Storage Size
```javascript
// Keep history under control
if (history.length > 5) {
    history = history.slice(0, 5);
}
```

### 5. Use Appropriate MIME Types
```javascript
// ✅ Correct MIME type
const blob = new Blob([data], {type: 'text/plain'});

// ❌ Wrong MIME type (security risk)
const blob = new Blob([data], {type: 'text/html'});
```

---

## Debugging

### View Storage Contents
```javascript
// In browser console or popup
chrome.storage.local.get(null, function(items) {
    console.log('All storage:', items);
});
```

### Monitor Storage Changes
```javascript
chrome.storage.onChanged.addListener(function(changes, namespace) {
    for (let key in changes) {
        let change = changes[key];
        console.log(`${key}: ${change.oldValue} → ${change.newValue}`);
    }
});
```

### Clear Storage (for testing)
```javascript
chrome.storage.local.clear(function() {
    console.log('Storage cleared');
});
```

### Check Storage Usage
```javascript
chrome.storage.local.getBytesInUse(null, function(bytes) {
    console.log(`Using ${bytes} bytes of 5MB limit`);
});
```

---

**Document Version:** 1.0  
**Last Updated:** January 15, 2026  
**Extension Version:** 1.0
