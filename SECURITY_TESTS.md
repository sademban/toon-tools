# Security Test Checklist

These checks verify the auto-convert safety behavior before publishing.

## Setup

1. Press `F5` from the extension project.
2. In the Extension Development Host, open Settings.
3. Search for `toon`.
4. Enable `TOON Tools: Auto Convert On Save`.
5. Set `TOON Tools: Auto Convert Direction` to `both`.
6. Leave `TOON Tools: Auto Convert Overwrite Existing` unchecked.

## Test 1: Ask Before Overwrite

1. Open `samples/users.json`.
2. Save the file.
3. If `samples/users.toon` already exists, VS Code should ask before overwriting it.
4. Choose `Cancel`.
5. Confirm `samples/users.toon` was not overwritten.
6. Save again and choose `Overwrite once`.
7. Confirm `samples/users.toon` updates.

## Test 2: Always Overwrite Setting

1. Open Settings.
2. Enable `TOON Tools: Auto Convert Overwrite Existing`.
3. Open `samples/users.json`.
4. Make a small edit.
5. Save.
6. Confirm `samples/users.toon` updates without prompting.

## Test 3: Extensionless File Is Skipped

1. Create a new file named `samples/extensionless`.
2. Set its language mode to JSON.
3. Paste valid JSON.
4. Save.
5. Confirm the original file content is not replaced with TOON.

## Test 4: File Size Limit

1. Open Settings.
2. Set `TOON Tools: Auto Convert Max File Size Kb` to `1`.
3. Open a JSON file larger than 1 KB.
4. Save.
5. Confirm TOON Tools shows a warning and skips auto-convert.
