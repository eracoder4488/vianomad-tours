# Testing and acceptance
Automate with Playwright or equivalent: navigation, tour filters, details, enquiry validation/success/failure using test backend, keyboard focus, mobile menu, skip link, reduced motion and WebGL fallback. Use screenshot comparisons with approved Stitch frames at 390, 768 and 1440 widths; manually review motion and composition, not just pixel differences.

Physical device matrix: iPhone Safari, Android Chrome, desktop Chrome/Safari/Firefox/Edge; tablet portrait/landscape if available. Test 320px and zoom, fast/reverse scrolling, orientation change, slow network, blocked autoplay, image/video errors, WebGL loss, back/forward navigation, keyboard and screen reader smoke tests.

Release gates: no critical accessibility issues, no horizontal overflow, no broken core routes, no fake data published, verified media rights, enquiry success only after server response, performance targets measured and deviations recorded. Use WCAG 2.2 AA as target; automated checks alone do not prove compliance. Maintain test evidence and known issues.

V2 precedence: follow MASTER_PROMPT, PROTOTYPE_V04_SPEC and MOBILE_EXPERIENCE if any earlier guidance conflicts. Commercial features are later scope.
