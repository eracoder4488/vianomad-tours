# Design system
Use CSS custom properties for semantic tokens (surface, text, muted, accent, border, focus, overlay). Support dark photographic chapters and light editorial surfaces. Define spacing 4/8/12/16/24/32/48/64/96; use fluid typography with clamp; hero 48–112px desktop and 38–62px mobile as starting ranges, body 16–18px. Keep paragraphs roughly 45–75 characters wide.

Components: header, accessible mobile menu, primary/secondary buttons, destination card, tour card, filter chips, itinerary accordion, gallery, map marker, enquiry form, alert, loading skeleton, footer. Specify default, hover, focus-visible, pressed, disabled, loading, error and success states where relevant. Use at least 44px touch targets as project goal. Never rely on color or hover alone. Provide contrast overlays over photos; do not bake text into images.

Grid: 12 columns desktop, 8 tablet, 4 mobile; gutters 24–40 desktop, 16 mobile. Use semantic landmarks and consistent heading hierarchy. Stitch design exports must include component states, spacing and tokens.

V2 precedence: follow MASTER_PROMPT, PROTOTYPE_V04_SPEC and MOBILE_EXPERIENCE if any earlier guidance conflicts. Commercial features are later scope.
