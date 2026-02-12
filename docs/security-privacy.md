# Security and Privacy

## Data handling
- All parsing and conversion occurs locally within the add-in.
- No network calls by default.
- If telemetry is added, it must be opt-in and documented.

## Content safety
- Sanitize any HTML conversion to prevent script injection.
- Disallow embedded scripts or external active content.
- Validate image URLs and file paths.

## Permissions
- The add-in should request only the permissions required for insertion and settings storage.
