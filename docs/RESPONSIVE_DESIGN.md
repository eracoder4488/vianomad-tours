# Responsive design contract
Support 320px onward; test 320/360/390/430/768/1024/1440/1920. Layout changes are content-driven, not solely device labels. Use mobile-first CSS, fluid sizing, responsive media sources and safe-area insets. Use svh/dvh with stable fallback for mobile browser chrome; avoid 100vh overflow and layout jumps.

Desktop: panoramic 16:9/21:9 composition, full navigation, chapter indicators. Tablet: fewer columns, touch-friendly navigation and landscape/portrait testing. Mobile: portrait 9:16 or art-directed 4:5 crops, headline positioned clear of focal subjects, menu and tour CTA accessible with one hand. No accidental horizontal overflow. Respect zoom and text resizing; map has list alternative.

At each viewport maintain story, CTA, accessible text and visual identity. Differences in rendering quality are allowed, loss of functionality is not. Capture Stitch-approved screenshots and implementation screenshots at matching sizes.

V2 precedence: follow MASTER_PROMPT, PROTOTYPE_V04_SPEC and MOBILE_EXPERIENCE if any earlier guidance conflicts. Commercial features are later scope.
