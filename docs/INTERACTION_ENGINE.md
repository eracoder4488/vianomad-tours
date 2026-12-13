# Interaction engine
Treat scene progression as normalized 0–1 input; expose current chapter separately from animation state. Native scroll drives progress; pointer movement is optional decorative input with bounded offsets. Touch equivalent: drag only on explicitly interactive media or map; preserve vertical scroll and pinch zoom. No essential hover-only content. Avoid intercepting wheel/touch globally.

Use semantic buttons and links; focus-visible, Escape closes dialogs, focus restored to trigger, keyboard navigation works, no unexpected focus shifts. Chapter indicators can jump to sections with standard anchors. Audio is opt-in, muted by default, persistent control; stop when leaving experience. Optional device orientation must request permission when necessary, only after action; no requirement for sensors.

Acceptance: user can skip animation, browse tours, submit enquiry and return using keyboard or touch with WebGL disabled.
