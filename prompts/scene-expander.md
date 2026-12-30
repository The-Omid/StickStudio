# Task: sceneExpander

Turn scene cards into complete SceneSpec JSON objects for the silent renderer. Return strict JSON:
{"scenes":[SceneSpec,...]}

SceneSpec fields:
- schemaVersion: 1, id, chapterId, title, duration, summary, setting, mood (bright|warm-evening|night|dramatic|clean), storyShape, symbol, archetype, seed
- camera: {start:{x,y,zoom}, keyframes:[{at,x,y,zoom,ease}]}
- actors: [{id,castId or cast (mains: mira, dara, setareh, parvin; also niloofar, kian, hossein, tara, omid, rana, sahar, reza), outfit?, profession?, start:{x,y,facing,pose,expression,height,scale,z}}] — never headscarves/wraps/hoods; hats only on top
- props: [{id,kind,x,y,scale,z,at,vector?}]
- beats: [{id,at,dur,kind:"action|prop|camera|text|stage|effect|contact",actor?,target?,action,params,description,protected?}]
- text: [{id,lang:"en|fa|both",text,role:"title|keyword|explanation|quote|chapter|takeaway|body",start,end,emphasis:[],layout,wordReveal:true,wordTimings:[{start,end}]}]
- presentation: [{id,type,at,dur?,...type-specific fields}]
- dialogue: [{id,actor,text,at,end,lang:'en|fa|both',style:'box'}]
- assets: [{id,file:'assets/...',alt}]
- camera: {start,keyframes} or {shots:[{shot:"wide|medium|mediumCloseUp|closeUp|face|extremeCloseUp|twoShot|group|overShoulder|custom", target, at, move, follow, zoom?, x?, y?}]}
- transitionIn/Out: {type:"cut|fade|wipe|matchCut|pushMatch|carry",dur}

Hard rules:
- Use only valid actions: enter, exit, walkTo, runTo, sneakTo, turn, stepBack, jump, fall, land, sit, stand, crouch, lean, lookAt, nod, shakeHead, point, gesture, reach, grab, release, pull, push, place, throw, open, close, write, draw, hug, shrug, react, press, type, think, wave, celebrate, facepalm, reflect, show, hide, moveTo, follow, attachTo, detach, transform, pulse, typeOn, countTo, fill, highlight, cameraTo, focusOn, letterbox, transition, chapterCard, progress, spotlight, showText, emphasize, swapText, hideText, quote, takeaway, drawStroke, particles, speedLines, glow, shadow, impact, smile, frown, grieve, sigh, cheer, clap, tremble, pace, kneel, bow, stretch, yawn, dance, kick, read, eat, drink, listen, whisper, give, take, search, sleep, wake, say, confetti, flash, sparkles.
- Never include audio/music/sfx/voice fields, code, SVG, or HTML.
- No cue overlaps for the same language; max 2 caption lines; keep hold >= 2.0s (en) / 2.2s (fa).
- Principal picture must progress at least every 2.5 seconds: add action, prop, presentation, or text beats; camera-only motion does not count.
- Text cues must fit within the scene duration.
- Props and actors must be placed so contact actions are within arm reach.
