# CC Blocker Tab-Scoped Logic Update Report

## Background

CC Blocker is a Chrome extension for listening practice. Its core use case is covering subtitles on a specific video or learning page, so the blocker should behave like a page-level tool rather than a browser-wide overlay.

Before this update, enabling CC Blocker could cause blockers to appear across multiple open tabs. This created a feeling that the extension was acting outside the user's current intent.

## Product Decision

The blocker should only appear in the tab where the user explicitly turns it on.

This matches the user's mental model:

- Clicking the extension icon means "open the control panel".
- Turning on CC Blocker means "start blocker in this tab".
- Closing the blocker means "temporarily hide it in this tab".
- Double-clicking the page means "bring back the temporarily hidden blocker in this tab".

## Updated User Logic

```mermaid
flowchart TD
    A[User opens a webpage] --> B[Content script becomes ready]
    B --> C[No blocker is created by default]

    D[User clicks extension icon] --> E[Popup control panel opens]
    E --> F[No blocker is created automatically]

    F --> G{User turns on CC Blocker?}
    G -- Yes --> H[Create blocker only in current active tab]
    G -- No --> I[Keep page unchanged]

    H --> J[User clicks x on blocker]
    J --> K[Temporarily hide blocker in this tab]

    K --> L{User double-clicks page?}
    L -- Yes --> M[Show hidden blocker again]
    L -- No --> K

    N[User switches to another tab] --> O[Other tab remains unchanged]
```

## State Model

```mermaid
flowchart LR
    Browser[Chrome Browser] --> GlobalPrefs[Global preferences<br/>style / color / size / remember layout]
    Browser --> TabA[Tab A]
    Browser --> TabB[Tab B]

    TabA --> StateA[Local blocker state<br/>on / hidden / position]
    TabB --> StateB[Local blocker state<br/>on / hidden / position]

    GlobalPrefs --> StateA
    GlobalPrefs --> StateB
```

## Behavior Rules

1. Clicking the extension icon only opens the popup. It does not create or wake a blocker.
2. Turning on CC Blocker creates a blocker only in the current active tab.
3. Other open tabs do not receive or show blockers automatically.
4. The blocker close button temporarily hides the blocker in the current tab.
5. Double-clicking the page can only restore a blocker that was already turned on and temporarily hidden in that same tab.
6. Double-clicking a page that has never turned on CC Blocker will not create a new blocker.
7. Shared preferences such as style, color, size, and Remember layout remain global settings.

## User Value

- Reduces surprise: the extension no longer affects unrelated tabs.
- Improves user control: blocker appears only after an explicit turn-on action.
- Preserves useful shortcut behavior: double-click still restores a temporarily hidden blocker.
- Keeps setup efficient: style and size preferences remain reusable across tabs.

## Implementation Summary

- Removed browser-wide enabled behavior from the popup/content interaction.
- Made the content script passive on page load: it prepares listeners but does not create a blocker.
- Added current-tab status querying so the popup can show whether CC Blocker is on for the active tab.
- Replaced automatic popup sync with explicit `turnOn` and `turnOff` messages.
- Restricted double-click restore to tabs where CC Blocker has already been turned on.

## Suggested QA Checklist

- Open Tab A and Tab B.
- In Tab A, click the extension icon. Confirm no blocker appears automatically.
- In Tab A, turn on CC Blocker. Confirm one blocker appears in Tab A.
- Switch to Tab B. Confirm no blocker appears.
- In Tab B, click the extension icon. Confirm no blocker appears automatically.
- In Tab A, click the blocker x. Confirm it hides.
- In Tab A, click the extension icon. Confirm the blocker does not wake automatically.
- In Tab A, double-click the page. Confirm the hidden blocker returns.
- In a never-enabled tab, double-click the page. Confirm no blocker appears.

## Recommended Product Copy

- Popup action: "Turn on CC Blocker"
- Helper text: "Only creates a blocker in this tab."
- Hidden blocker behavior: "Double-click the page to bring it back."
