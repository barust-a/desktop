/* Any copyright is dedicated to the Public Domain.
   https://creativecommons.org/publicdomain/zero/1.0/ */

"use strict";

// Records where the incoming space starts sliding from during `switchSpace`.
async function incomingSlideStart(switchSpace) {
  const { motion } = gZenUIManager;
  const animate = motion.animate;
  const starts = new Map();
  motion.animate = (element, keyframes, options) => {
    if (
      element.localName === "zen-workspace" &&
      Array.isArray(keyframes.transform)
    ) {
      starts.set(element.id, parseFloat(keyframes.transform[0].split("(")[1]));
    }
    return animate.call(motion, element, keyframes, options);
  };
  try {
    await switchSpace();
  } finally {
    motion.animate = animate;
  }
  return starts.get(gZenWorkspaces.activeWorkspace);
}

add_task(async function test_space_switch_slides_from_its_side() {
  await gZenWorkspaces.promiseInitialized;
  await SpecialPowers.pushPrefEnv({
    set: [["zen.workspaces.wrap-around-navigation", true]],
  });
  const originalWorkspace = gZenWorkspaces.activeWorkspace;
  const addedSpaces = [];
  try {
    while (gZenWorkspaces.getWorkspaces().length < 3) {
      const space = await gZenWorkspaces.createAndSaveWorkspace("Slide test");
      addedSpaces.push(space.uuid);
    }
    const spaces = gZenWorkspaces.getWorkspaces();
    const last = spaces.at(-1);
    await gZenWorkspaces.changeWorkspace(spaces[0]);

    let start = await incomingSlideStart(() =>
      gZenWorkspaces.changeWorkspace(last)
    );
    Assert.greater(
      start,
      0,
      "Picking the last space from the first slides it in from the right"
    );

    start = await incomingSlideStart(() =>
      gZenWorkspaces.changeWorkspace(spaces[0])
    );
    Assert.less(
      start,
      0,
      "Picking the first space from the last slides it in from the left"
    );

    start = await incomingSlideStart(() =>
      gZenWorkspaces.changeWorkspaceShortcut(-1)
    );
    Assert.equal(
      gZenWorkspaces.activeWorkspace,
      last.uuid,
      "Going back from the first space wraps around to the last"
    );
    Assert.less(start, 0, "A switch that wraps around slides around the loop");
  } finally {
    await gZenWorkspaces.changeWorkspaceWithID(originalWorkspace);
    for (const uuid of addedSpaces) {
      await gZenWorkspaces.removeWorkspace(uuid);
    }
    await SpecialPowers.popPrefEnv();
  }
});
