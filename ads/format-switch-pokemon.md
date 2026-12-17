# Format «Switch» — Pokémon iperrealistico → maglia

Video 4 s, 9:16, Seedance 2.5 su Higgsfield. Aggiornato 2026-12-14: tolto il Classico, prompt immagine definitivi.

**Struttura:** il video parte già in movimento → la creatura passa per la posa di @image1 → la camera le gira attorno → stacco nero → modello quasi fermo con la maglia (front o back) fino alla fine.

**Prompt immagine (definitivi)**
- **1 · GESTO** e **2 · LIBERO**: i due swagger. Il primo guida il gesto (diagonale, piede piantato, sguardo in camera), il secondo lascia tutto all'AI.
- **3 · CARINO**: per i Pokémon carini (da provare).

**Il video si sceglie guardando l'immagine uscita**

| Com'è la posa nell'immagine | Video |
|---|---|
| a metà di un'azione violenta, il movimento deve continuare | V-B · FEROCE |
| culmine di un gesto, si può tenere ferma con attitudine | V-C · COOL |
| fine di un gesto giocoso | V-D · CARINO |

Correzione del 15/12: nei vecchi V-B/V-C/V-D la posa cadeva a 0,5–1,2 s, così Seedance partiva da @image1, rifaceva l'azione «prima» e la ripeteva con un taglio verso 0,8–1,2 s (Typhlosion, Feraligatr, Tyranitar, Chansey, Magby, Elekid). Ora @image1 è sempre il primo fotogramma e l'azione va solo avanti, in un'unica ripresa.

Prove del 14/12: Typhlosion con V-B e Tyranitar con V-C hanno funzionato (stacco a 2,2 s, maglia ferma e leggibile per 1,6 s). Nel Tyranitar sono comparsi una barra luminosa e un pavimento grigio: ora sono vietati in tutti i video.

**Pipeline**
1. NBP: genera la posa con 1, 2 o 3. REF-A = emblema della maglia, REF-B = immagine per la luce (meglio non lo stesso Pokémon, sennò copia la posa).
2. NBP: genera il frame finale con FRONT o BACK.
3. Seedance 2.5: `@image1` posa, `@image2` frame finale, `@image3` emblema. Di base lo **stacco nero**; per il **ponte occhiali** sostituisci il blocco SWITCH con quello della sezione «Switch alternativo».
4. Montaggio (io), Remotion `~/jayl-motion/src/heros/Hero.tsx`: video intero col suo audio, nome sullo stacco, poi **subito la chiusa** su panna (dal 17/12, per accorciare): simbolo JAYL nel colore del Pokémon in alto, **WWW.JAYL.STORE** sotto, e sotto ancora il loghetto del Pokémon animato. Niente più stacco col loghetto su fondo scuro e niente musichetta finale. Ogni video ha un'animazione del loghetto diversa da quelle già usate (11 stili in `StileLogo`; per i nuovi inventarne altri). Il loghetto va pulito in `public/heros/pulito/` (alpha < 90 e righine sottili azzerate). Totale ~5,7 s.

Segnaposto: `{POKEMON}`. **Oggetto nell'emblema** (es. il porro di Farfetch'd): nei prompt immagine cambia la riga ONLY TWO THINGS in «ONLY THREE THINGS EXIST IN THE IMAGE: the creature, its sunglasses and the [oggetto] it holds in REF-A», e nei video aggiungi l'oggetto dopo «its sunglasses» nella riga AVOID.

---

# PROMPT IMMAGINE (NBP)

## 1 · GESTO

```text
Editorial fashion-campaign photograph of the exact {POKEMON} depicted in REF-A as a real, living creature, caught mid-move in a moment of pure swagger — the confidence of a star walking into frame, shot in total darkness with a single light.
IDENTITY: keep the silhouette, signature features, markings and exact colours of REF-A, recognisable at a glance. Proportions stay true to the design, but the body is real: real skull, real musculature shifting under real skin, real weight on the planted foot.
ACTION: [AZIONE]. If no action is given, invent an original, stylish gesture that fits this creature's personality. Every generation must be a different gesture: vary the body angle, which limbs move, the direction of the rotation and the height of the head. Do not default to touching the sunglasses.
GROUNDED: at least one foot is firmly planted on an invisible floor and visibly carries the body's weight. Never airborne, never jumping, never floating. The pose must read as a gesture caught halfway from a planted stance: torso rotating against the hips, one limb in motion, a strong diagonal, never standing straight, never symmetrical. Chin slightly down, eyes on the lens over or through the tinted lenses, calm and totally in control.
MATERIALS: [MATERIALI — opzionale] real skin, scales, plates or fur as the design implies, with pores, small scars and natural uneven pigment; no paint, no plastic.
MOTION: shot at 1/500s — face and sunglasses razor sharp, the moving limb with a short directional motion blur. The movement is told only by the body.
ONLY TWO THINGS EXIST IN THE IMAGE: the creature and its sunglasses. No rocks, debris, ground, dust, smoke, particles, props or objects of any kind.
SUNGLASSES: the exact sunglasses from REF-A — frame shape, frame colour, lens tint and bridge — as a real object of metal or acetate and glass, scaled to its head, with weight, contact shadow, fine scratches, one warm highlight of the key light across the lenses. They are the focus of the shot.
LIGHT AND BLACK: match REF-B exactly — same single warm side key, direction, colour temperature and grade. Seamless true matte black #0A0A0A edge to edge, no gradient, texture, haze or floor line; the shadow side falls into the black; a thin warm orange rim traces the far edge.
CAMERA: low three-quarter angle, the creature filling about 70% of the frame, head in the upper third; top 13% and bottom 21% stay mostly black. 85mm, shallow depth of field, sharpest on the near lens, fine natural film grain, unretouched.
NEGATIVES: no jumping, leaping, flying or airborne pose, no both feet off the ground, no rocks, debris, dust, smoke, particles, props or objects, no visible ground or floor, no static or stiffly standing pose, no symmetrical pose, no sculpture, collectible figure, animatronic, puppet, vinyl toy, plush, 3D render, CGI, cel shading, cartoon eyes, plastic sheen; no person, clothing, text, watermark, circle or badge; no grey or gradient backdrop; no glasses that look drawn or composited; no real-animal substitution; no blur on the face or sunglasses.
Aspect ratio 9:16 vertical.
```

## 2 · LIBERO

```text
Editorial fashion-campaign photograph of the exact {POKEMON} depicted in REF-A as a real, living creature, caught mid-move in a moment of pure swagger, shot in total darkness with a single light.
IDENTITY: keep the silhouette, signature features, markings and exact colours of REF-A, recognisable at a glance. Proportions stay true to the design, but the body is real: real skull, real musculature shifting under real skin, real weight on the planted foot.
POSE — TOTAL CREATIVE FREEDOM: invent the pose from scratch. It must be a spectacular, cool, high-impact dynamic pose frozen mid-move, full of attitude, the kind of frame that stops a scroll. You alone decide the movement, the body orientation, where it faces, where the limbs, head and tail go, the expression, the gaze, the camera angle, the distance and the framing. Be surprising: treat this as one unique frame out of a thousand possible ones.
REFERENCES ARE NOT POSE REFERENCES: REF-A gives only identity, colours, markings and sunglasses; REF-B gives only light and grade. Do NOT reproduce the pose, body angle, limb position, head angle, framing or camera angle of REF-A or REF-B. Do not use the cliché of a three-quarter body with one arm stretched toward the camera.
GROUNDED: at least one foot stays on the ground and carries weight. Never airborne, never jumping, never floating.
MATERIALS: [MATERIALI — opzionale] real skin, scales, plates or fur as the design implies, with pores, small scars and natural uneven pigment; no paint, no plastic.
MOTION: shot at 1/500s — face and sunglasses razor sharp, the moving limb with a short directional motion blur. The movement is told only by the body.
ONLY TWO THINGS EXIST IN THE IMAGE: the creature and its sunglasses. No rocks, debris, ground, dust, smoke, particles, props or objects of any kind.
SUNGLASSES: the exact sunglasses from REF-A — frame shape, frame colour, lens tint and bridge — as a real object of metal or acetate and glass, scaled to its head, with weight, contact shadow, fine scratches, one warm highlight of the key light across the lenses. They are the focus of the shot.
LIGHT AND BLACK: match REF-B exactly — same single warm side key, direction, colour temperature and grade. Seamless true matte black #0A0A0A edge to edge, no gradient, texture, haze or floor line; the shadow side falls into the black; a thin warm orange rim traces the far edge.
CAMERA: angle, lens and distance chosen freely to maximise the impact of the pose; the creature dominates the frame; top 13% and bottom 21% stay mostly black. Shallow depth of field, sharpest on the sunglasses, fine natural film grain, unretouched.
NEGATIVES: no copy of the pose or framing of REF-A or REF-B, no three-quarter pose with an arm stretched toward the camera, no jumping, leaping, flying or airborne pose, no both feet off the ground, no rocks, debris, dust, smoke, particles, props or objects, no visible ground or floor, no static or stiffly standing pose, no sculpture, collectible figure, animatronic, puppet, vinyl toy, plush, 3D render, CGI, cel shading, cartoon eyes, plastic sheen; no person, clothing, text, watermark, circle or badge; no grey or gradient backdrop; no glasses that look drawn or composited; no real-animal substitution; no blur on the face or sunglasses.
Aspect ratio 9:16 vertical.
```

## 3 · CARINO

```text
Tight action portrait of the exact {POKEMON} depicted in REF-A, photographed as a real living creature in a studio, caught at the very end of a playful, charming movement — the instant the gesture lands.
It keeps the exact fictional anatomy, silhouette, proportions, markings and colours of REF-A. The realism comes only from real materials, real light and photographic rendering, never from turning it into a real animal.
POSE — TOTAL CREATIVE FREEDOM: invent the gesture and the pose from scratch, joyful, cute and irresistible, fitting this creature's personality. Freeze it at the END of the movement: the gesture has just completed, while ears, fur, tail or soft parts still carry a little inertia. You alone decide the gesture, the body orientation, where it faces, where the limbs, head, ears and tail go, the expression, the gaze, the camera angle, the distance and the framing. Be surprising: treat this as one unique frame out of a thousand possible ones.
REFERENCES ARE NOT POSE REFERENCES: REF-A gives only identity, colours, markings and sunglasses; REF-B gives only light and grade. Do NOT reproduce the pose, body angle, limb position, head angle, framing or camera angle of REF-A or REF-B. Do not use the cliché of a three-quarter body with one arm stretched toward the camera.
GROUNDED: at least one foot stays on the ground and carries weight. Never airborne, never jumping, never floating.
SURFACE: real fur, real skin, real down or real scales as the design implies — soft, clean and touchable, every hair and fibre lit.
ONLY TWO THINGS EXIST IN THE IMAGE: the creature and its sunglasses. No rocks, ground, dust, particles, sparkles, petals, toys, props or objects of any kind.
SUNGLASSES: the exact sunglasses shown on the Pokémon in REF-A — identical frame shape, frame colour, lens tint and bridge — as a REAL physical object of real metal or acetate and real glass, scaled correctly to its head, sitting with real weight and slightly shifted by the movement, with a soft contact shadow. Fine scratches on the lenses, one warm highlight of the key light across them, the eyes faintly visible behind the tint.
LIGHT AND BLACK: match REF-B exactly — same single warm side key light, same direction, same colour temperature, same chiaroscuro and grade. Seamless true matte black backdrop #0A0A0A, uniform edge to edge, no gradient, no texture, no haze, no floor line. The shadow side falls into the black; a thin warm orange rim light traces its far edge.
CAMERA: angle, lens and distance chosen freely to maximise the charm of the pose; the creature dominates the frame; top 13% and bottom 21% stay mostly black. Shallow depth of field, fine natural film grain, real micro-texture.
NEGATIVES: no copy of the pose or framing of REF-A or REF-B, no three-quarter pose with an arm stretched toward the camera, no jumping, leaping, flying or airborne pose, no both feet off the ground, no rocks, dust, particles, sparkles, props or objects, no visible ground or floor, no stiffly standing pose, no person, no clothing, no text, no watermark, no circle or badge behind the creature, no charcoal or grey backdrop, no gradient backdrop, no glossy plastic look, no vinyl toy, no plush, no CGI render, no cel shading, no cartoon eyes, no sunglasses that look drawn on or composited, no real-animal substitution, no blur on the face or sunglasses.
Aspect ratio 9:16 vertical.
```

---

# FRAME FINALE (NBP)

## BACK

```text
The camera is BEHIND a model turned roughly three quarters away, head turned over the shoulder so the face is only slightly visible in profile while the BACK stays toward the lens. The model wears realistic human sunglasses identical to those in REF-A. The front of the shirt is never shown.
The large back emblem (identical to REF-A) on the t-shirt from REF-B is centred between the shoulder blades, crisp, the hero of the shot.
Outfit freely varied — jacket, hoodie, vest, or the tee alone — always in REF-A's palette, but worn open, off the shoulders or hanging from the elbows so it never covers, overlaps or merges with the back emblem.
POKEMON EMBODIMENT: build matched to the Pokémon's physique, hair a natural human colour from its dominant tone in a realistic cut, posture channelling its personality. Southern European or Western features, natural complexion only.
Calm, still, confident stance — the stillness after the action.
Background seamless true matte black #0A0A0A, single warm side light, chiaroscuro, thin warm orange rim light, medium format, shallow depth of field, film grain, real skin micro-texture. The emblem sits in the middle of the frame, clear of the top 13% and bottom 21%.
Negatives: no front view, no chest print, garments not merging with the tee, no panel borders, no captions, no text overlay, no watermark, no UI, no brand logos, no neon, no Instagram filter, no cartoon elements, no animal features on the human, no tinted human skin, purely human subject.
Aspect ratio 9:16 vertical.
```

## FRONT

```text
The camera is IN FRONT of a model standing in a relaxed three-quarter stance, chest open toward the lens, head turned slightly off-axis with the chin a touch down. The model wears realistic human sunglasses identical to those in REF-A. The back of the shirt is never shown.
The front emblem (identical to REF-A) on the t-shirt from REF-B is centred on the chest, crisp, flat, fully readable, the hero of the shot. Arms down or one hand in a pocket — hands, hair and garments never cover any part of the print.
Outfit freely varied — jacket, overshirt, vest, or the tee alone — always in REF-A's palette, worn wide open and pushed back off the chest so it never covers, overlaps or merges with the emblem.
POKEMON EMBODIMENT: build matched to the Pokémon's physique, hair a natural human colour from its dominant tone in a realistic cut, posture channelling its personality. Southern European or Western features, natural complexion only.
Calm, still, confident stance — the stillness after the action.
Framing: from mid-thigh to just above the head, the emblem in the middle of the frame, clear of the top 13% and bottom 21%. The face stays in the upper part, never overlapping the safe zones.
Background seamless true matte black #0A0A0A, single warm side light, chiaroscuro, thin warm orange rim light, medium format, shallow depth of field, film grain, real skin micro-texture. Sharpest on the print.
Negatives: no back view, no back print, garments not merging with the tee, no crossed arms over the chest, no wrinkles distorting the print, no panel borders, no captions, no text overlay, no watermark, no UI, no brand logos, no neon, no Instagram filter, no cartoon elements, no animal features on the human, no tinted human skin, purely human subject.
Aspect ratio 9:16 vertical.
```

## FRONT · stampa piccola sul petto
(per le maglie con il disegno piccolo a sinistra sul petto, come il drop 11)

```text
The camera is IN FRONT of a model standing in a relaxed three-quarter stance, chest open toward the lens, head turned slightly off-axis with the chin a touch down. The model wears realistic human sunglasses identical to those in REF-A. The back of the shirt is never shown.
The small chest print (identical to REF-A) on the t-shirt from REF-B sits exactly where REF-B places it — same size, same position on the left chest, never enlarged, never moved to the centre. It is crisp, flat and fully readable: hands, hair and garments never cover any part of it.
Framing: from the waist to just above the head, close enough that the small print reads clearly; the print sits in the middle band of the frame, clear of the top 13% and bottom 21%.
Outfit freely varied — jacket, overshirt, vest, or the tee alone — always in REF-A's palette, worn wide open and pushed back off the chest so it never covers, overlaps or merges with the print.
POKEMON EMBODIMENT: build matched to the Pokémon's physique, hair a natural human colour from its dominant tone in a realistic cut, posture channelling its personality. Southern European or Western features, natural complexion only.
Calm, still, confident stance — the stillness after the action.
Background seamless true matte black #0A0A0A, single warm side light, chiaroscuro, thin warm orange rim light, medium format, shallow depth of field, film grain, real skin micro-texture. Sharpest on the print.
Negatives: no enlarged or centred print, no back view, no back print, garments not merging with the tee, no crossed arms over the chest, no wrinkles distorting the print, no panel borders, no captions, no text overlay, no watermark, no UI, no brand logos, no neon, no Instagram filter, no cartoon elements, no animal features on the human, no tinted human skin, purely human subject.
Aspect ratio 9:16 vertical.
```

---

# PROMPT VIDEO (Seedance 2.5)

Tutti: 4 s, 9:16. Il tipo si sceglie dall'immagine uscita (vedi tabella in alto). `@image1` posa · `@image2` frame finale (front o back) · `@image3` emblema.
La parte della creatura occupa 0–2.2 s e cambia per tipo; lo SWITCH (2.2–4.0 s) è uguale in tutti, così puoi sostituirlo con il ponte occhiali.

## V-B · per il FEROCE
La posa è a metà dell'azione: ci passa attraverso e l'azione continua.

```text
4-second vertical 9:16 photoreal commercial, two shots separated by a hard cut to black. No on-screen text.

REFERENCES
@image1 — the hyper-realistic {POKEMON}: lock identity, materials, sunglasses, light and black background. Its pose is the FIRST FRAME of the video, caught in the MIDDLE of the action: the movement is already under way at 0.0s and only goes forward from there.
@image2 — the final shot: lock the person, outfit, t-shirt, print position, framing and light exactly. The print must stay identical to @image3 and fully readable.
@image3 — the emblem: the creature's colours and sunglasses, and the exact print on the t-shirt. Never show @image3 as a flat graphic on screen.

0.0–1.0s — The very first frame IS @image1, already at full speed: the violent, aggressive movement continues forward from that pose with real force and weight, at least one foot always on the ground — never jumping. The camera is already moving fast from frame one, close to the creature.
1.0–2.2s — The same movement completes, then a second, different aggressive beat that ends with the creature facing the lens, breathing hard. The camera follows with an energetic, fast orbit at close range, then snaps in toward the face and sunglasses.
ONE TAKE: 0.0–2.2s is a single continuous shot — no cut, no jump cut, no second angle, no rewind; no movement is ever shown twice.

SWITCH
2.2–2.4s — HARD CUT to pure black (#0A0A0A), no image at all.
2.4–4.0s — HARD CUT IN to @image2 exactly: the person in the t-shirt, nearly still — only breathing, a blink, the head moving a few degrees. The camera is locked off with an almost imperceptible push-in. The print stays fully visible, sharp and undistorted until the last frame; the body never turns.

CONTINUITY: one single warm side key light from the same direction in both shots, thin warm orange rim, seamless true matte black #0A0A0A, same grade and film grain. The creature never morphs into the person: they are two separate shots.
AUDIO: free.
AVOID: any cut or jump cut before 2.2s, an action shown twice or rewound, a movement that happens before @image1, slow or static opening, stopping on the pose of @image1, jumping or airborne creature, rocks, debris, dust, particles, visible floor or floor reflections, lamps, light bars or any visible light source, or any object other than the creature and its sunglasses, morphing or blending between creature and person, the person turning or covering the print, text, logos, watermarks, cartoon or CGI look, grey or gradient backgrounds.
```

## V-C · per il COOL
L'azione è già fatta: la posa è il culmine, si tiene, e lavora la camera.

```text
4-second vertical 9:16 photoreal commercial, two shots separated by a hard cut to black. No on-screen text.

REFERENCES
@image1 — the hyper-realistic {POKEMON}: lock identity, materials, sunglasses, light and black background. Its pose is the FIRST FRAME of the video: the CULMINATION of a swagger move, already reached at 0.0s and then held.
@image2 — the final shot: lock the person, outfit, t-shirt, print position, framing and light exactly. The print must stay identical to @image3 and fully readable.
@image3 — the emblem: the creature's colours and sunglasses, and the exact print on the t-shirt. Never show @image3 as a flat graphic on screen.

0.0–0.4s — The very first frame IS @image1, the move has just landed: a crisp settle of inertia (head, tail, fur or plates), at least one foot on the ground.
0.4–2.2s — It holds the pose of @image1 with total attitude, almost frozen: only a breath, a slight settle of the head, a hint of a smirk. The camera does the work: a fast, dramatic orbit around the held pose, low angle, then a push in to the sunglasses as the key light slides across the lenses.
ONE TAKE: 0.0–2.2s is a single continuous shot — no cut, no jump cut, no second angle, no rewind; no movement is ever shown twice.

SWITCH
2.2–2.4s — HARD CUT to pure black (#0A0A0A), no image at all.
2.4–4.0s — HARD CUT IN to @image2 exactly: the person in the t-shirt, nearly still — only breathing, a blink, the head moving a few degrees. The camera is locked off with an almost imperceptible push-in. The print stays fully visible, sharp and undistorted until the last frame; the body never turns.

CONTINUITY: one single warm side key light from the same direction in both shots, thin warm orange rim, seamless true matte black #0A0A0A, same grade and film grain. The creature never morphs into the person: they are two separate shots.
AUDIO: free.
AVOID: any cut or jump cut before 2.2s, an action shown twice or rewound, a movement that happens before @image1, static camera on the creature, the creature breaking the pose, jumping or airborne creature, rocks, debris, dust, particles, visible floor or floor reflections, lamps, light bars or any visible light source, or any object other than the creature and its sunglasses, morphing or blending between creature and person, the person turning or covering the print, text, logos, watermarks, cartoon or CGI look, grey or gradient backgrounds.
```

## V-D · per il CARINO
Il gesto si conclude nella posa, con un piccolo assestamento morbido.

```text
4-second vertical 9:16 photoreal commercial, two shots separated by a hard cut to black. No on-screen text.

REFERENCES
@image1 — the hyper-realistic {POKEMON}: lock identity, materials, sunglasses, light and black background. Its pose is the FIRST FRAME of the video: the instant a playful gesture lands.
@image2 — the final shot: lock the person, outfit, t-shirt, print position, framing and light exactly. The print must stay identical to @image3 and fully readable.
@image3 — the emblem: the creature's colours and sunglasses, and the exact print on the t-shirt. Never show @image3 as a flat graphic on screen.

0.0–1.2s — The very first frame IS @image1, the gesture has just landed: ears, fur, tail or soft parts settle with a soft bounce of inertia, at least one foot always on the ground — never jumping. The camera moves from frame one in a lively orbit.
1.2–2.2s — One small new charming beat that only goes forward (a blink behind the lenses, a tilt of the head, a tiny wiggle). The camera slows its orbit and pushes in gently toward the face and sunglasses.
ONE TAKE: 0.0–2.2s is a single continuous shot — no cut, no jump cut, no second angle, no rewind; no gesture is ever shown twice.

SWITCH
2.2–2.4s — HARD CUT to pure black (#0A0A0A), no image at all.
2.4–4.0s — HARD CUT IN to @image2 exactly: the person in the t-shirt, nearly still — only breathing, a blink, the head moving a few degrees. The camera is locked off with an almost imperceptible push-in. The print stays fully visible, sharp and undistorted until the last frame; the body never turns.

CONTINUITY: one single warm side key light from the same direction in both shots, thin warm orange rim, seamless true matte black #0A0A0A, same grade and film grain. The creature never morphs into the person: they are two separate shots.
AUDIO: free.
AVOID: any cut or jump cut before 2.2s, a gesture shown twice or rewound, a gesture that happens before @image1, static opening, jumping or airborne creature, rocks, debris, dust, particles, visible floor or floor reflections, lamps, light bars or any visible light source, or any object other than the creature and its sunglasses, morphing or blending between creature and person, the person turning or covering the print, text, logos, watermarks, cartoon or CGI look, grey or gradient backgrounds.
```

## Switch alternativo — PONTE OCCHIALI
In qualsiasi V-B…V-D sostituisci tutto il blocco SWITCH con questo, e nella prima riga cambia «separated by a hard cut to black» in «joined by a match cut through the sunglasses».

```text
SWITCH
2.2–2.5s — The camera pushes fast into the near lens of the creature's sunglasses until the tinted glass fills the whole frame; the warm highlight of the key light sweeps across it.
2.5s — MATCH CUT on the highlight to an extreme close-up of the same sunglasses on the person of @image2: same lens, same highlight, same position in frame.
2.5–3.0s — The camera pulls back quickly and smoothly to the exact framing of @image2, revealing the t-shirt and its print.
3.0–4.0s — Hold on @image2: the person nearly still — only breathing, a blink, the head moving a few degrees. The print stays fully visible, sharp and undistorted until the last frame; the body never turns.
```

---

## Note di controllo
- Se la creatura apre ferma: anticipa di 0.2 s il momento della posa e aggiungi «motion blur on frame one».
- Se nel finale il modello si gira o la stampa si deforma: anticipa lo switch a 2.0 s e allunga la tenuta finale.
- Se l'audio mette voci e non ti piace: aggiungi «no dialogue» alla riga AUDIO.
- Il ponte occhiali è più fragile (il pull-back può deformare il viso): prova prima lo stacco nero.
