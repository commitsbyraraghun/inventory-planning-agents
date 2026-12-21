---
name: Agentic Inventory Planning
description: A planning run drawn as a metro line. Agents are stations, code is the interchange, a person is the terminus.
colors:
  paper: "#ffffff"
  paper-2: "#f2f3f5"
  ink: "#16181d"
  ink-2: "#474c57"
  rule: "#d5d8de"
  faint: "#8a909c"
  agent: "#e8590c"
  agent-ink: "#a8400a"
  code: "#1f5fbf"
  person: "#0b7a4b"
  person-ink: "#075c38"
  alarm: "#c8102e"
  alarm-ink: "#a00d25"
typography:
  display:
    fontFamily: "Overpass, Helvetica Neue, Arial, sans-serif"
    fontSize: "clamp(2rem, 4.4vw, 3.4rem)"
    fontWeight: 800
    lineHeight: 1.12
    letterSpacing: "-0.03em"
  headline:
    fontFamily: "Overpass, Helvetica Neue, Arial, sans-serif"
    fontSize: "clamp(1.6rem, 3vw, 2.2rem)"
    fontWeight: 800
    lineHeight: 1.12
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Overpass, Helvetica Neue, Arial, sans-serif"
    fontSize: "clamp(1.05rem, 1.7vw, 1.35rem)"
    fontWeight: 800
    lineHeight: 1.15
    letterSpacing: "-0.01em"
  body:
    fontFamily: "Overpass, Helvetica Neue, Arial, sans-serif"
    fontSize: "17px"
    fontWeight: 400
    lineHeight: 1.55
    fontFeature: "tnum"
  label:
    fontFamily: "Overpass, Helvetica Neue, Arial, sans-serif"
    fontSize: "0.78rem"
    fontWeight: 700
    lineHeight: 1
  mono:
    fontFamily: "ui-monospace, SF Mono, Menlo, monospace"
    fontSize: "0.78rem"
    fontWeight: 400
rounded:
  sign: "1px"
  square: "2px"
  soft: "4px"
  ring: "50%"
spacing:
  line: "8px"
  gap: "clamp(20px, 4vw, 48px)"
  width: "1180px"
  section: "clamp(56px, 8vw, 96px)"
components:
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.square}"
    padding: "12px 22px"
  button-approve:
    backgroundColor: "{colors.person}"
    textColor: "{colors.paper}"
    rounded: "{rounded.square}"
    padding: "12px 22px"
  button-secondary:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.square}"
    padding: "12px 22px"
  button-secondary-hover:
    backgroundColor: "{colors.paper-2}"
  departure-recorded:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.square}"
    padding: "18px 24px"
  departure-live:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.square}"
    padding: "18px 24px"
  route-chip:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.square}"
    padding: "8px 14px"
  route-chip-selected:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
  status-sign:
    backgroundColor: "{colors.paper-2}"
    textColor: "{colors.ink-2}"
    typography: "{typography.label}"
    rounded: "{rounded.sign}"
    padding: "6px 10px 5px"
  input:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.square}"
    padding: "10px 12px"
  sign-band:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    padding: "14px clamp(20px, 4vw, 48px)"
  terminus-head:
    backgroundColor: "{colors.person}"
    textColor: "{colors.paper}"
    padding: "16px clamp(18px, 3vw, 36px)"
---

# Design System: Agentic Inventory Planning

## Overview

**Creative North Star: "The Transit Network Map"**

The whole product is drawn as a metro line on white map paper. Every run travels the same route: four agent stations joined by an orange line, small blue interchange rings where coded steps happen, a dashed loop where the reviewer may send work back once, and a green terminus where a person decides. The visitor reads the system the way they read a transit diagram: by colour of line, by shape of stop, and by where the train is.

The material is signage, not interface chrome. Ink sign bands carry navigation and headings, labels are square-ended plates in bold Overpass, and structure is drawn with thick strokes (the 8px line weight) rather than boxed into cards. Motion is discrete: a train snaps to a stop with a slight overshoot, a station calls with a ring pulse, a stop arrives in the timeline. Nothing drifts.

Density is moderate and calm. One wide map, a pair of departure signs, then the journey and the terminus below, each separated by a heavy rule rather than a container.

**Key Characteristics:**
- One meaning per line colour: orange is an agent, blue is code, green is a person, red is accepted risk only.
- Thick 8px strokes for every line, rule and section break.
- Ink sign bands and square-ended plates; corners are 1 to 2px, only stops and rings are round.
- Overpass bold for anything that names a place; tabular numerals everywhere.
- Flat paper; depth appears only on the moving train and as a state response.

## Colors

A white map with ink type and four signal colours, each owning exactly one meaning.

### Primary
- **Agent Line Orange** (agent): the line between agent stations, the working station pulse, the recorded departure's platform disc, the train's calling ring, quote marks on the request, the "today" tick on the day scale, and the text-selection colour.
- **Agent Ink** (agent-ink): orange set dark enough for text: agent nicknames under station names, purchase rows in the timetable.

### Secondary
- **Code Interchange Blue** (code): interchange rings, code stops in the timeline, links, the live departure's platform ring, disclosure summaries, and every focus ring. Blue means "plain code did this" or "you can follow this".

### Tertiary
- **Terminus Green** (person): the final segment of the line, the terminus station, the decision panel border and head band, the Approve button, the "Arrived" rule. Green means a person.
- **Person Ink** (person-ink): green set for text, such as the terminus nickname and the version plate.
- **Alarm Red** (alarm) and **Alarm Ink** (alarm-ink): accepted risk only, always as a red hatch band with a dark-red heading on a pale red ground.

### Neutral
- **Map Paper** (paper): the page and every inverted label on a coloured ground.
- **Platform Grey** (paper-2): zebra rows, code blocks, hover fill for outlined buttons, the neutral status plate.
- **Ink** (ink): type, the sign band, the recorded departure, station rings at rest, table heads, section rules.
- **Ink Two** (ink-2): secondary text, ledes, captions, station subtitles.
- **Rule Grey** (rule): hairline dividers and resting input strokes.
- **Faint Grey** (faint): not-yet stations and the untaken send-back loop.

### Named Rules
**The One Meaning Per Line Rule.** Orange is an agent, blue is code, green is a person. A colour never appears in a role that belongs to another line; decoration does not get a line colour.

**The Alarm Is Labelled Rule.** Red appears only for accepted risk and never alone: it is always a hatch band plus a written heading.

## Typography

**Display Font:** Overpass (with Helvetica Neue, Arial, sans-serif), loaded through next/font as the sign face.
**Body Font:** Overpass, same family.
**Label/Mono Font:** ui-monospace, SF Mono, Menlo for raw agent output and inline code only.

**Character:** A highway-signage grotesque used at weight 800 for anything that names a place, and plain for reading. Tabular numerals are on at the root so days, units and money line up.

### Hierarchy
- **Display** (800, clamp(2rem, 4.4vw, 3.4rem), 1.12, -0.03em): the one page headline, max 26ch. The guide page runs slightly larger (clamp(2.2rem, 5vw, 3.6rem)).
- **Headline** (800, clamp(1.6rem, 3vw, 2.2rem), -0.02em): section heads for the journey, terminus and arrival. Guide sections use clamp(1.45rem, 2.6vw, 1.9rem) under a 4px ink rule.
- **Title** (800, clamp(1.05rem, 1.7vw, 1.35rem), 1.15): station names and departure destinations (departures run up to 1.6rem).
- **Body** (400, 17px, 1.55): reading text, held to 62 to 72ch. Ledes run at clamp(1.05rem, 1.6vw, 1.2rem) in Ink Two.
- **Label** (700, 0.78rem, line-height 1): status plates, branch plates, loop label. Sentence case, no tracking.

### Named Rules
**The Station Name Rule.** If it names a stop, a destination or an actor, it is Overpass 800 with slight negative tracking. Everything else is regular weight.

**The Sentence Case Sign Rule.** Signs and plates read as sentences ("Waiting for you", "Sent back once"); no uppercase tracking, no small labels above headings.

## Layout

A single centred column, max 1180px, side gutters of clamp(20px, 4vw, 48px). The line map spans the full column as a five-column grid, one station per column, with the line drawn at 10% to 90% so stations sit on it. Departures sit as two equal signs side by side beneath the map key.

Sections are separated by heavy rules, not containers: the journey opens on an 8px ink rule with clamp(56px, 8vw, 96px) above it; the arrival opens on an 8px green rule; the footer sits under an 8px ink rule. The terminus is the one bordered region (3px green).

Below 760px the line turns and runs down the page: stations become 76px rows, the line becomes a vertical 8px stroke 46px from the left, the send-back loop bows out to the left, departures stack and move above the map, form fields go to one column, and the timetable rewrites each row as a sentence with the quantity input pinned right.

## Elevation & Depth

The system is flat. Depth is conveyed by stroke weight and ink inversion, not shadows. One exception is earned by motion: the train, which is the only object that moves along the map.

### Shadow Vocabulary
- **Train** (`box-shadow: 0 0 0 4px #16181d, 0 6px 16px rgba(22, 24, 29, 0.28)`): an ink ring plus soft drop on the moving marker only.
- **Calling pulse** (ring expanding from 0 to 14px in rgba(232, 89, 12, 0.5) to transparent over 1.1s): the working station and the moving train.
- **Departure lift** (`translateY(-3px)`, no shadow): hover response on departure signs only.
- **Chosen ring** (`0 0 0 4px paper, 0 0 0 7px` in the departure's line colour): the selected departure.
- **Inset plate stroke** (`inset 0 0 0 2px ink`): outlined status and branch plates, the notice.

### Named Rules
**The Flat Map Rule.** Surfaces are flat at rest. Nothing is a card with a shadow; a shadow appears only on the train.

## Shapes

Square-ended signage and round stops. Plates and buttons use 1 to 2px corners so they read as cut signs; code blocks and timeline rows soften to 4px. Circles are reserved for things on the line: station markers (28px with a 6px ring, the terminus 34px with an 8px ring), interchange rings (18px with a 4px blue ring), the platform discs on departure signs, and the brand roundel. The send-back loop is the one curve: a 6px stroke arc, dashed grey when untaken and solid orange when taken. Hatching (45 degree, 8px stripes) is reserved for alarm.

## Components

### Buttons
Solid, square and decisive.
- **Shape:** square-ended (2px), 2px ink border, weight 700.
- **Primary:** ink fill with white text, 12px 22px; lifts 2px on hover.
- **Approve:** the primary in Terminus Green; used only for a person's yes.
- **Secondary:** paper fill, ink border and text; fills Platform Grey on hover.
- **Text button:** blue, underlined at 2px, no box, for minor skips.
- **Disabled:** 50% opacity, not-allowed cursor.

### Departure Signs
The signature call to action, drawn as platform departure boards.
- **Recorded:** ink sign, white destination in Title weight, orange numbered platform disc.
- **Live:** paper sign with a 3px ink border, platform disc as a blue ring.
- **States:** hover lifts 3px with no shadow; chosen gets a paper gap and a 3px ring in the departure's line colour.

### Chips
- **Route chip:** 2px ink outline on paper, 0.92rem weight 600; selected inverts to ink.
- **Suggestion chip:** lighter variant, 1px Rule Grey outline, regular weight.

### Status Plates
- **Style:** square plates (1px corner), 0.78rem weight 700, sentence case.
- **State:** passed is ink; working is orange; waiting and decided are green; sent back, asked and stopped are outlined in ink on paper; not yet is Platform Grey.

### Inputs / Fields
- **Style:** 2px Rule Grey stroke, 2px corners, paper fill, 10px 12px.
- **Hover / Focus:** stroke darkens to Faint Grey on hover; focus turns the stroke blue with a 3px 20% blue halo.

### Navigation
- **Sign band:** a full-width ink band with the roundel brand mark at left and white links at right, weight 600. Hover draws a 3px orange underline bar. The author credit link is regular weight in a lighter grey. On mobile the links shrink to 0.84rem and stay on one line.

### Line Map
The core component. Five stations on an 8px line, orange for agents and green into the terminus; blue interchange rings between stations; the dashed send-back loop above Review; a 50px train marker that snaps between stations with the overshoot curve (cubic-bezier(0.3, 1.25, 0.5, 1), 460ms). Track ahead of the train is washed out with a 74% white veil. Passed and reachable stations become buttons that jump to their stop. A key beneath names each line colour.

### Timeline (Stops)
The journey repeated vertically: each stop is a dot on an 8px orange spine (green into the terminus), code stops shrink to blue rings, a send-back draws an orange loop on the left, and each new stop arrives with a 360ms drop-in.

### Terminus
The decision panel: 3px green border, a green head band holding the headline and a white version plate, a day scale (ink rail with ticks, orange "today" tick), a timetable with ink head and zebra rows, the alarm block when risk is accepted, then the actions.

## Do's and Don'ts

### Do:
- **Do** give every line, rule and section break the 8px stroke weight (`--line`).
- **Do** keep one meaning per colour: orange agent, blue code, green person, red accepted risk with a hatch and heading.
- **Do** set station names, destinations and section heads in Overpass 800 with negative tracking.
- **Do** keep numbers tabular and put a day scale under every proposed move.
- **Do** move in discrete steps: snap with the overshoot curve, pulse to show work, and drop new stops in; honour reduced motion by switching all of it off.
- **Do** separate sections with heavy rules instead of wrapping them in containers.

### Don't:
- **Don't** use cards with shadows; the map is flat paper.
- **Don't** use red for emphasis, errors of style, or decoration; it means accepted risk only.
- **Don't** round signs and buttons beyond 2px; circles belong to stops, rings and the train.
- **Don't** add uppercase tracked labels or small eyebrow text above headings.
- **Don't** animate with drift, parallax or continuous ambient motion.
- **Don't** use em dashes in any copy.
