# Fight feel

## Overview
Lakhey fights with burning fists. Every blow should land, be heard and pay off.

## Rules
- Four-hit combo: jab, cross, hook, uppercut.
- Dodge (C, right click or button): 0.44 s when nothing can hurt him, 0.7 s before the next one.
- Perfect dodge: dodge in the last 0.38 s of an attack. Time slows for 0.55 s, he gains 12 fire, and the next punch within 3 s lands double.
- Dive: punch in the air to come down in a crater. 2.5 damage, 2.5 m wide.
- Streak: 8, 20 and 40 hits give Ember, Blaze and Inferno. Each step adds 7% speed and 8% damage. A gap of 3 s ends it.
- Embers: a spirit leaves 3 (a boss 16). They fly to him. Each heals 0.45 and adds 1.8 fire.

## Formulas
- Punch damage = base × (1 + 0.08 × streak step) × 2 after a perfect dodge
- Spirit health = base × (1 + 0.24 × (wave − 1))
- Damage taken = base × (1 + 0.07 × wave)

## Done when
- A steady player reaches the last wave and does not always win it.
