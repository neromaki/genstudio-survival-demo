# GenStudio Recipe Builder — Definitive Spec

## Position in GenStudio
The Game Plan tab inside the editor. Lives alongside the Scene (3D viewport) tab.

## Landing Page
- Spark input at top: "What's your game idea?" with textarea and suggestion chips
- Template gallery below: "Or start from a template" with visual cards (hero image, genre name, description, node count)

## Entry Transitions
- Spark idea → "Decomposing..." → spark card fades → nodes bloom outward in radial tree cascade
- Template → instant populate, canvas appears with nodes already placed

## Canvas (Game Plan tab)
- Warm gray canvas (#E8E4DF), pannable, zoomable (cursor-relative)
- Radial tree layout from center

## Top Bar
GenStudio logo → project name → Scene / Game Plan tabs → undo/redo → zoom → Create Game

## Nodes
Pills (colored icon + title) → hover shows mini-card → click locks full detail

## Connections
Curved bezier, color-coded by relationship type, labels on hover

## Bottom Toolbar
AI-suggested next steps in plain language, "Browse all" for category access

## Balance Widget
Adaptive radar, dynamic axes based on inferred game type

## Selection + Partial Generation
Click nodes or parent for branch select. Floating bar: "N nodes selected → Generate."
Scene tab shows simulated 3D loading/preview.

## Create Game
Full compile → simulated handoff to Scene tab

## Scene Tab
Simulated 3D viewport placeholder. Shows loading/preview when generating.

## Visual Style
Focused Workflows aesthetic: warm gray canvas (#E8E4DF), floating white panels, Meta blue (#1877F2) accents, Inter font, 12px border radius, subtle shadows.

## Relationship Colors
- Blue: Contains / has
- Green: Rewards / produces
- Orange: Interacts with / uses
- Red: Conflicts / challenges
- Purple: Takes place in / located
- Gray: Generic / untyped
