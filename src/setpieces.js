// Offsets are relative to the current objective, in projected world coordinates.
// These short circuits make an action a physical sequence without adding another HUD.
const pin = (x, y, name, detail) => ({ x, y, name, detail })
export const SETPIECES = {
  '4:0': [
    pin(-68, 48, 'Take Ilse’s line', 'Ilse lets the line run with the swell.'),
    pin(-12, -69, 'Pass the line around the deck cleat', 'The first turn takes the weight.'),
    pin(60, 35, 'Belay the standing end', 'The boat falls into the lee.'),
  ],
  '4:2': [
    pin(-63, -49, 'Set the cargo chock', 'The chock catches between the planks.'),
    pin(29, 42, 'Pull the brake on the far side', 'The crate moves onto the chock.'),
    pin(72, -38, 'Lift the ladder clear', 'The ladder comes free without losing the load.'),
  ],
  '4:12': [
    pin(-59, -49, 'Lift the empty sling', 'Pull the rope clear of the trunnion.'),
    pin(17, 46, 'Pin the first wheel', 'The cart rolls back against the pin.'),
    pin(74, -37, 'Lash the rolling cargo', 'The deck clears all the way to the chart room.'),
  ],
  '5:0': [
    pin(-52, 51, 'Open the low beacon’s windward shutter', 'The flame bends away from the stone.'),
    pin(5, -62, 'Strike the taper inside the windbreak', 'The wick lights beyond the draft.'),
    pin(69, 40, 'Raise the signal hood', 'One flame. The next tower answers with none.'),
  ],
  '5:5': [
    pin(-67, -48, 'Gather the mirror from the scree', 'Its wooden frame is split.'),
    pin(-4, 55, 'Set the mirror in the stone notch', 'The old notch still faces the upper tower.'),
    pin(70, -30, 'Flash the terrace once', 'A watcher on the east side closes the shutter.'),
  ],
  '5:10': [
    pin(-61, 48, 'Count the hinge marks below the vent', 'The fifth notch has chalk in it.'),
    pin(-2, -54, 'Loosen the retaining cord', 'The mirror hangs on the last loop.'),
    pin(
      74,
      40,
      'Turn the mirror away from the royal ships',
      'The reflection runs uphill instead of out to sea.',
    ),
  ],
  '6:1': [
    pin(-49, 47, 'Read the aisle mark by the pillar', 'Two scratches at knee height.'),
    pin(
      8,
      -53,
      'Free the fallen lamp from the broken bracket',
      'The bracket lifts just enough to slide the lamp out.',
    ),
    pin(66, 37, 'Set the lamp on the stair column', 'The cold stone throws back your light.'),
  ],
  '6:4': [
    pin(-58, 44, 'Open the choir stair’s bronze shutter', 'Only one aisle answers with light.'),
    pin(
      6,
      -52,
      'Turn the lamp away from the burial slots',
      'The service door appears between the columns.',
    ),
    pin(
      76,
      38,
      'Light the narrow hinge mark',
      'The route is visible even with your sword lowered.',
    ),
  ],
  '6:12': [
    pin(-55, 50, 'Read the families’ drawer labels', 'There were royal names in these too.'),
    pin(2, -47, 'Return the worn company tags', 'The tags no longer lie on royal linen.'),
    pin(70, 39, 'Set the order apart from the tags', 'The date stays legible in the vestry light.'),
  ],
  '7:2': [
    pin(-54, -47, 'Lift the brass rail pin', 'The rail hangs on its last hook.'),
    pin(8, 46, 'Wedge the cracked stair', 'The wedge takes the weight off the broken tread.'),
    pin(
      68,
      -41,
      'Drop the loose rail clear of the landing',
      'The loose rail falls first. The stairs hold.',
    ),
  ],
  '7:8': [
    pin(
      -64,
      50,
      'Touch the good edge of the next tread',
      'The hollow step shifts away from your hand.',
    ),
    pin(-3, -51, 'Drag the long brace into the slot', 'The uncut beam catches the vault wall.'),
    pin(61, 40, 'Brace the floor over the gold chute', 'The sound of coins below finally stops.'),
  ],
  '8:3': [
    pin(-63, 50, 'Pull the banner out of the mud', 'Water spills from the lower hem.'),
    pin(-8, -66, 'Fasten the banner to the planted spear', 'Hadda ties the cord around the haft.'),
    pin(77, 28, 'Break the spear at the old notch', 'The storm rolls down the field.'),
  ],
  '8:10': [
    pin(
      -71,
      47,
      'Find the broken standard’s ferrule',
      'Hadda puts both hands around the wet cloth.',
    ),
    pin(-4, -66, 'Secure the upper pin', 'The pole bends but does not separate.'),
    pin(74, 42, 'Carry the standard above the water', 'You can see the far bank beneath it.'),
  ],
  '9:3': [
    pin(-54, 46, 'Read the empty mill tally', 'There are four new marks and no sacks.'),
    pin(8, -45, 'Free the frozen sluice pin', 'Only a thread of water reaches the wheel.'),
    pin(67, 40, 'Silence the knocking mill wheel', 'The empty bins stop jumping against the wall.'),
  ],
  '10:0': [
    pin(
      -54,
      43,
      'Read the tailor’s chalk beside the shutter',
      'The unfinished coats are marked by sleeve length.',
    ),
    pin(6, -57, 'Lift the loose shutter hook', 'The shutter opens without breaking the glass.'),
    pin(68, 35, 'Look for your coat inside', 'The peg where the good coat hung is clean.'),
  ],
  '10:5': [
    pin(-62, -45, 'Set the ledger on the sill', 'The ash has settled into the stitching.'),
    pin(
      4,
      49,
      'Compare the offcut to the clerk’s sample',
      'The missing coat is not listed as collected.',
    ),
    pin(
      68,
      -35,
      'Read the king’s mark on the payment stub',
      'The clerk was paid to leave the hook empty.',
    ),
  ],
  '11:1': [
    pin(
      -50,
      -42,
      'Wait in the fabric seller’s shadow',
      'From here the lamp cannot see under the stall.',
    ),
    pin(8, 46, 'Pull the loose cord on the blind side', 'The fabric drops across the light.'),
    pin(62, -44, 'Lift the stall curtain', 'The stallholder looks the other way.'),
  ],
  '11:8': [
    pin(
      -59,
      -45,
      'Watch the back-door latch from the awning',
      'The last guard only pulls it from the south.',
    ),
    pin(2, 51, 'Wait in the recess beside the chain', 'The footsteps go down one more flight.'),
    pin(
      75,
      -32,
      'Move the latch from the chain to the post',
      'The door won’t rattle while you cross.',
    ),
  ],
  '12:0': [
    pin(-67, -56, 'Slip the pawl into the ratchet', 'Brask had oiled the first tooth.'),
    pin(5, 60, 'Release the far chain', 'The loose end lands inside the wall.'),
    pin(83, -42, 'Turn the winch from inside', 'The old gate moves one tooth at a time.'),
  ],
  '12:3': [
    pin(-61, -53, 'Raise the first portcullis pawl', 'The weight moves to the far spindle.'),
    pin(-5, 58, 'Fit the loose bar through the bracket', 'The bracket rolls one tooth forward.'),
    pin(68, -39, 'Raise the inside portcullis', 'The line can retreat behind you now.'),
  ],
}

export const MOVE_STYLES = {
  ship: { cadence: 6.2, radius: 47, cue: 'A wash crosses the deck.' },
  beacon: { cadence: 7.2, radius: 41, cue: 'The ridge wind is turning.' },
  cathedral: { cadence: 8.6, radius: 39, cue: 'Dust falls from the vault.' },
  vault: { cadence: 5.8, radius: 47, cue: 'The ceiling groans above you.' },
  field: { cadence: 5.4, radius: 53, cue: 'Incoming across the field.' },
  snow: { cadence: 7.8, radius: 37, cue: 'The wind sweeps across the road.' },
  ash: { cadence: 7.4, radius: 43, cue: 'Embers are lifting from the stones.' },
  gate: { cadence: 5.6, radius: 46, cue: 'Stone splinters above the gate.' },
}
export const circuitKey = (chapter, index) => chapter + ':' + index
