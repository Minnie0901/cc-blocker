# Chrome Web Store Submission Notes

## Store listing draft

Name: CC Blocker

Short description: Hide subtitles to practice listening.

Detailed description:

CC Blocker helps language learners practice listening by covering subtitles with a simple draggable overlay.

Use it on a video or learning page, turn it on for the current tab, and move the blocker over the subtitle area. You can resize it, choose a visual style, temporarily hide it, and double-click the page to bring it back.

## Trust notes

- Runs only when the user turns it on for the current tab.
- Does not inject into all pages automatically.
- Does not collect, sell, share, or transmit personal data.
- Saves only local preferences such as size, color, style, and layout memory.
- Uses minimal permissions: `activeTab`, `scripting`, and `storage`.

## Permission justification

`activeTab`: Lets the user activate CC Blocker only on the current tab.

`scripting`: Injects the blocker UI into the current tab after user action.

`storage`: Saves local preferences such as blocker size, color, style, and layout memory.

## Suggested category

Productivity or Education.

## Suggested privacy answer

Data collection: No user data collected.

Purpose: The extension only stores local settings needed for user preferences.

## Release checklist

- Reload the unpacked extension in `chrome://extensions`.
- Open a normal video page.
- Click the extension icon and confirm no blocker appears automatically.
- Turn on CC Blocker and confirm one blocker appears only in the current tab.
- Switch to another tab and confirm no blocker appears.
- Click `x` on the blocker and confirm it hides.
- Double-click the same page and confirm the blocker returns.
- Confirm `dist/cc-blocker-extension.zip` contains only runtime and trust files.
