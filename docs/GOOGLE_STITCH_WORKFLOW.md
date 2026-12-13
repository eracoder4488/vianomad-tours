# Google Stitch + Claude Code workflow
Official starting points: https://stitch.withgoogle.com/ and https://stitch.withgoogle.com/docs/mcp/setup ; skills repository https://github.com/google-labs-code/stitch-skills . Setup and available actions may change. Read current official instructions in the local environment, verify authentication and inspect actual MCP tools before use. Do not invent commands, endpoints or credentials. Never commit API keys or secrets.

1. In the existing project, confirm Claude Code can access Stitch through the configured MCP integration (or manually use Stitch if unavailable).
2. Use STITCH_MASTER_PROMPT.md; create three homepage directions and separate 390px mobile, 768px tablet and 1440px desktop layouts. Preserve design consistency and request explicit mobile compositions, not resized desktops.
3. Use STITCH_SCREEN_PROMPTS.md for the complete screen inventory. Generate keyframes for the cinematic sequence; static frames describe design, not working animation.
4. Export available screenshots/design artifacts and implementation handoff to designs/; record project/screen identifiers if available. Never claim an export happened unless verified.
5. Evaluate DESIGN_REVIEW_CRITERIA.md. Obtain user approval; update DESIGN.md and log decisions. Use generated code as reference, refactor for semantics, responsiveness, accessibility and maintainability.
6. Implement effects separately in Claude Code; compare screenshots at matching viewport sizes. If MCP cannot generate or export a required format, document the blocker and use manual Stitch exports rather than pretending success.
