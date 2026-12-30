# Review List (Visual Quality Awaiting Human Review)

Automated checks verify geometry, contacts, framing ranges, contrast, blank regions, stillness and motion jumps — they do **not** judge beauty. Please review these previews and report problems in words.

| Preview | File | Watch at | What you should see |
|---|---|---|---|
| Cast lineup | `docs/previews/cast-lineup.png` | still | Twelve original characters, two rows, universal white fill, outlined eye rings, paired catchlights, thin lines, new cartoon hairstyles, varied ages/outfits/professions, no head coverings, no overlap |
| Child adventure | `projects/example-child-adventure-en/output/preview.mp4` | 0:01, 0:04, 0:07 | Setareh and Kian in a bright park, ball on ground, warm captions revealing word by word, camera gentle |
| Night mystery | `projects/example-night-mystery-en/output/preview.mp4` | 0:01, 0:04, 0:08 | Vertical night park, deep blue palette, one warm light, cream heads lit with rim, calm mystery captions |
| Persian family | `projects/example-persian-family-fa/output/preview.mp4` | 0:01, 0:04, 0:07 | Vertical warm kitchen, woman with long chestnut hair, child and elderly grandfather; Persian RTL word reveal; bottom fifth clear |
| Word-reveal explainer | `projects/example-word-reveal-en/output/preview.mp4` | 0:01, 0:07, 0:14 | 16:9 bright explainer; each word appears with narration timing; one active word highlighted |
| Dialogue EN | `projects/example-agent-en/output/preview.mp4` | 0:01, 0:04, 0:07 | Warm cafe, Mira and Dara, minimal cut-corner speech boxes above heads, listener reactions |
| Explainer EN | `projects/example-explainer-en/output/preview.mp4` | 0:01, 0:04, 0:07 | Office (Rana, Omid) then park; clean/bright mood; captions reveal on the word |
| Pure animation | `projects/example-animation-en/output/preview.mp4` | 0:01, 0:04, 0:07 | No text; Kian and Setareh play ball in day park, warm evening second scene |
| Narration FA | `projects/example-agent-fa/output/preview.mp4` | 0:01, 0:05, 0:10 | Persian narration-first captions, word-by-word reveal, RTL joining intact, mother + child cast |
| Presentation EN | `projects/example-preview-en/output/preview.mp4` | 0:01, 0:04, 0:07 | Clean white stage, card and takeaway strip, actor to the side, no overlaps |
| Presentation FA | `projects/example-preview-fa/output/preview.mp4` | 0:01, 0:04, 0:07 | RTL Persian cards, bar chart, actor on right, Persian text correctly shaped |
| Context guide | `projects/example-childhood-amnesia/output/preview.mp4` (+ `preview-fa.mp4`) | 0:02, 0:08 | Restyled guide scenes, new cast, readable captions |
| Story continuity | `projects/example-story-continuity/output/preview.mp4` | 0:01, 0:04 | New cast styling, carried motif across scenes |
| Action showcase | `projects/example-action-showcase/output/preview.mp4` | 0:01, 0:04 | New cast styling, action poses readable |

Pre-publish reports are at `projects/<id>/review/prepublish.html`; automated visual audits at `projects/<id>/review/visual-audit.json` (run `npm run studio -- audit <id>`).

Refinement review (follow-up): check lighter ~0.6% outlines, no halo/rim strokes, heads with a visible neck gap (adult 38% head/31% torso/27% legs, child 44/30/23), no head coverings/wraps/hoods, simpler hair, Parvin/Dara/Setareh kept recognizable, packed outfits/professions, landmark-sized furniture, and no contact-sheet PNGs.

Final-round review: universal white character fill (no skin-tone/ethnic differences), one universal outfit pack (no Iranian pack), new richer hair styles (side part, crop, quiff, child tuft, ponytail, top bun, pigtails, bob, elder) with one global hair off switch, and no old hairstyles/contact sheets.
