import test from 'node:test';
import assert from 'node:assert/strict';
import {
  activateSkateboard,
  advanceMultiplier,
  CHASE_DANGER_GAP,
  classifyHitSeverity,
  computeDynamicFov,
  computeNearMissPoints,
  computePowerUpDuration,
  computeRunSpeed,
  computeSurfaceHeightAt,
  computeTrampolineJumpVelocity,
  consumeSkateboardOnHit,
  createInitialChaseState,
  createInitialSkateboardState,
  evaluateObstacleInteraction,
  getCharacterConfig,
  getCollectiblePoints,
  getEffectiveScoreMultiplier,
  getNextCulturalMilestone,
  getObstacleBoundingBox,
  GRAVITY_ACCEL,
  INITIAL_CHASE_GAP,
  loadBestScore,
  MAX_CHASE_GAP,
  NORMAL_JUMP_VELOCITY,
  planSpawnGroup,
  resolveChaseOnCollision,
  saveBestScore,
  SKATEBOARD_COOLDOWN,
  SKATEBOARD_DURATION,
  SKATEBOARD_GRACE_DURATION,
  addGoldToVault,
  consumeStarterShieldForRun,
  createDefaultMarketState,
  equipMarketItem,
  getActiveSpecialModifiers,
  getEquippedSkateboardConfig,
  loadMarketState,
  purchaseMarketItem,
  computeLevelStars,
  getInitialSceneZoneForEndless,
  getInitialSceneZoneForLevel,
  getLevelConfig,
  getNextSceneZone,
  getSceneZoneConfig,
  getStoryThemeForLevel,
  loadStoryProgress,
  resolveSurfaceAndWallBounds,
  saveStoryLevelResult,
  SCENE_ZONE_SEGMENT_METERS,
  stepChaseState,
  stepSkateboardState,
  STORY_STARS_STORAGE_KEY,
  STORY_UNLOCKED_STORAGE_KEY,
} from './rules';
import {
  BASE_FOV,
  BASE_RUN_SPEED,
  CHARACTERS,
  LANE_X_POSITIONS,
  MAX_FOV,
  MAX_RUN_SPEED,
  SCENE_ZONE_ORDER,
  SCENE_ZONES,
} from './types';
import { MARKET_OUTFITS, MARKET_SKATEBOARDS } from './rules';

test('speed and FOV scale monotonically and clamp to configured bounds', () => {
  assert.equal(computeRunSpeed(0), BASE_RUN_SPEED);
  assert.equal(computeRunSpeed(10000), MAX_RUN_SPEED);
  assert.ok(computeRunSpeed(500) > BASE_RUN_SPEED);

  assert.equal(computeDynamicFov(BASE_RUN_SPEED), BASE_FOV);
  assert.equal(computeDynamicFov(MAX_RUN_SPEED), MAX_FOV);
  assert.ok(computeDynamicFov(25) > BASE_FOV && computeDynamicFov(25) < MAX_FOV);
});

test('22-character roster includes all requested mixed-gender names, titles, and passives', () => {
  assert.equal(CHARACTERS.length, 22);
  const expectedRoster = [
    ['furkan', 'Furkan', 'Hatay Koşucusu'],
    ['hamdi', 'Avcı Böcek Faruk', 'Çarşı Efsanesi'],
    ['hakan', 'Hakan', 'Asi Şimşeği'],
    ['busra', 'Büşra', 'Kış Yıldızı'],
    ['mustafa', 'Mustafa', 'Küre Üstadı'],
    ['rumeysa', 'Rümeysa', 'Harbiye Perisi'],
    ['zeynep', 'Zeynep', 'Defne Güzeli'],
    ['hatice', 'Hatice', 'Antakya Prensesi'],
    ['mehmet', 'Mehmet', 'Çarşı Ustası'],
    ['emre', 'Emre', 'Çarşı Mucidi'],
    ['elif', 'Elif', 'Samandağ Fırtınası'],
    ['burak', 'Burak', 'İskenderun Kaptanı'],
    ['melis', 'Melis', 'Künefe Kraliçesi'],
    ['kerem', 'Kerem', 'Amanos Kartalı'],
    ['esra', 'Esra', 'Kar Taneciği'],
    ['cemre', 'Cemre', 'Zümrüt Ateşi'],
    ['can', 'Can', 'Hızlı Dolmuşçu'],
    ['ece', 'Ece', 'Gece Işığı'],
    ['oguz', 'Oğuz', 'Yayla Beyi'],
    ['derya', 'Derya', 'Sahil Güneşi'],
    ['kaan', 'Kaan', 'Gölge Koşucu'],
    ['arda', 'Arda', 'Hatay Şampiyonu'],
  ] as const;

  assert.deepEqual(
    CHARACTERS.map((c) => [c.id, c.name, c.title]),
    expectedRoster,
  );
  assert.equal(CHARACTERS.filter((c) => c.gender === 'female').length, 10);
  assert.equal(CHARACTERS.filter((c) => c.gender === 'male').length, 11);

  const furkan = getCharacterConfig('furkan');
  const hamdi = getCharacterConfig('hamdi');
  const hakan = getCharacterConfig('hakan');
  const mehmet = getCharacterConfig('mehmet');
  const cemre = getCharacterConfig('cemre');
  const busra = getCharacterConfig('busra');
  const mustafa = getCharacterConfig('mustafa');
  const emre = getCharacterConfig('emre');
  const arda = getCharacterConfig('arda');

  // Furkan: +25% near-miss bonus (50 -> 63) & speed trail
  assert.equal(computeNearMissPoints(furkan), 63);
  assert.equal(furkan.hasSpeedTrail, true);
  assert.equal(furkan.price, 0);

  // Hakan: higher jump & speed trail
  assert.ok(hakan.jumpForceMultiplier > 1.1);
  assert.equal(hakan.hasSpeedTrail, true);

  // Mehmet: extended power duration & near-miss bonus
  assert.ok(mehmet.powerDurationMultiplier > 1.2);
  assert.ok(mehmet.nearMissBonusMultiplier > 1.1);

  // Cemre: agile female runner with speed trail & magnet range
  assert.equal(cemre.gender, 'female');
  assert.ok(cemre.laneSwitchSpeedMultiplier > 1.35);
  assert.ok(cemre.magnetRadiusMultiplier >= 1.5);
  assert.equal(cemre.hasSpeedTrail, true);

  // Mustafa: +30% power duration
  assert.ok(
    computePowerUpDuration('doner', mustafa) >
      computePowerUpDuration('doner', furkan),
  );
  assert.equal(computePowerUpDuration('nar_elixir', mustafa), 13);

  // Büşra: faster lane switching & magnet range
  assert.ok(busra.laneSwitchSpeedMultiplier > 1.3);
  assert.ok(busra.magnetRadiusMultiplier > 1.5);

  // Emre: faster multiplier gain per collected coin
  const emreMult = advanceMultiplier(1, emre);
  const furkanMult = advanceMultiplier(1, furkan);
  assert.ok(emreMult > furkanMult);
  assert.equal(getEffectiveScoreMultiplier(2.4, true), 4);

  // Avcı Böcek Faruk: balanced agile winter beetle bonuses
  assert.equal(computeNearMissPoints(hamdi), 57);
  assert.ok(hamdi.jumpForceMultiplier > 1.05);
  assert.ok(hamdi.laneSwitchSpeedMultiplier > 1.15);

  // Arda: peak final champion bonuses
  assert.ok(arda.nearMissBonusMultiplier > furkan.nearMissBonusMultiplier);
  assert.ok(arda.powerDurationMultiplier > mustafa.powerDurationMultiplier);
});

test('obstacle collision and near-miss detection distinguish jump, slide, and adjacent lanes', () => {
  const barrier = getObstacleBoundingBox('wooden_barrier', 1, 0);
  // Standing directly in barrier -> hit
  assert.equal(
    evaluateObstacleInteraction(
      { x: 0, y: 0, z: 0, halfWidth: 0.35, height: 1.75, halfDepth: 0.35 },
      barrier,
    ),
    'hit',
  );
  // Jumping closely over barrier -> near_miss
  assert.equal(
    evaluateObstacleInteraction(
      { x: 0, y: 1.2, z: 0, halfWidth: 0.35, height: 1.75, halfDepth: 0.35 },
      barrier,
    ),
    'near_miss',
  );
  // Adjacent lane close pass -> near_miss
  assert.equal(
    evaluateObstacleInteraction(
      { x: 1.6, y: 0, z: 0, halfWidth: 0.35, height: 1.75, halfDepth: 0.35 },
      barrier,
    ),
    'near_miss',
  );

  // High hanging sign: standing hits, sliding passes underneath with near_miss
  const sign = getObstacleBoundingBox('hanging_sign', 1, 0);
  assert.equal(
    evaluateObstacleInteraction(
      { x: 0, y: 0, z: 0, halfWidth: 0.35, height: 1.75, halfDepth: 0.35 },
      sign,
    ),
    'hit',
  );
  assert.equal(
    evaluateObstacleInteraction(
      { x: 0, y: 0, z: 0, halfWidth: 0.34, height: 0.68, halfDepth: 0.34 },
      sign,
    ),
    'near_miss',
  );
});

test('diversified collectibles award distinct scaled points for gold_coin, kebab_meat, and kunefe_dessert', () => {
  assert.equal(getCollectiblePoints('gold_coin', 1), 10);
  assert.equal(getCollectiblePoints('kebab_meat', 1), 35);
  assert.equal(getCollectiblePoints('kunefe_dessert', 1), 50);
  assert.equal(getCollectiblePoints('kebab_meat', 2), 70);
  assert.equal(getCollectiblePoints('kunefe_dessert', 3), 150);
});

test('cultural milestones trigger once in order and localStorage best score persists', () => {
  const shown = new Set<string>();
  assert.equal(getNextCulturalMilestone(100, shown), null);

  const first = getNextCulturalMilestone(260, shown);
  assert.equal(first?.id, 'habibi-neccar');
  shown.add(first!.id);

  assert.equal(getNextCulturalMilestone(300, shown), null);
  const second = getNextCulturalMilestone(510, shown);
  assert.equal(second?.id, 'uzun-carsi');

  const map = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
  };
  assert.equal(loadBestScore(mockStorage), 0);
  assert.deepEqual(saveBestScore(420, mockStorage), {
    bestScore: 420,
    isNewBest: true,
  });
  assert.deepEqual(saveBestScore(300, mockStorage), {
    bestScore: 420,
    isNewBest: false,
  });
  assert.equal(loadBestScore(mockStorage), 420);
});

test('MONUMENT_META defines all 6 Hatay mosques and landmarks with Turkish copy', async () => {
  const { MONUMENT_META } = await import('./types');
  const expected = [
    'habibi_neccar',
    'ulu_camii',
    'kaptan_pasa',
    'uzun_carsi',
    'meclis_binasi',
    'ataturk_aniti',
  ] as const;
  for (const kind of expected) {
    assert.ok(MONUMENT_META[kind], `Missing MONUMENT_META for ${kind}`);
    assert.ok(MONUMENT_META[kind].title.length > 3);
    assert.ok(MONUMENT_META[kind].fact.includes('—'));
  }
});

test('green_block obstacle blocks standing players and clears on jump with near_miss', () => {
  const block = getObstacleBoundingBox('green_block', 1, 0);
  assert.equal(
    evaluateObstacleInteraction(
      { x: 0, y: 0, z: 0, halfWidth: 0.34, height: 1.72, halfDepth: 0.34 },
      block,
    ),
    'hit',
  );
  assert.equal(
    evaluateObstacleInteraction(
      { x: 0, y: 1.15, z: 0, halfWidth: 0.34, height: 1.72, halfDepth: 0.34 },
      block,
    ),
    'near_miss',
  );
});

test('planSpawnGroup always leaves a clear escape lane, avoids duplicate lanes, and balances all obstacle types', () => {
  const seenKinds = new Set<string>();
  let prevStaticLanes: number[] = [];

  for (let i = 1; i <= 80; i++) {
    const plan = planSpawnGroup(i, prevStaticLanes);
    const usedLanes = new Set<number>();

    for (const obs of plan.obstacles) {
      seenKinds.add(obs.kind);
      assert.equal(usedLanes.has(obs.lane), false, `Duplicate lane in pattern ${i}`);
      usedLanes.add(obs.lane);
      assert.notEqual(obs.lane, plan.clearLane, `Clear lane ${plan.clearLane} was blocked in pattern ${i}`);
      if (obs.kind === 'dolmus' && obs.moving) {
        assert.equal(
          prevStaticLanes.includes(obs.lane),
          false,
          `Moving dolmus spawned behind static obstacle in lane ${obs.lane}`,
        );
      }
    }

    assert.ok(usedLanes.size <= 2, 'Never form a 3-lane impenetrable wall');
    assert.ok(plan.collectibles.length >= 1);
    prevStaticLanes = plan.obstacles.filter((o) => !o.moving).map((o) => o.lane);
  }

  for (const required of [
    'kunefe_stall',
    'wooden_barrier',
    'green_block',
    'hanging_sign',
    'dolmus',
  ]) {
    assert.ok(seenKinds.has(required), `Expected obstacle kind ${required} in rotation`);
  }
});

test('trampoline jump velocity yields 2.5x normal jump peak height', () => {
  const normalPeak = (NORMAL_JUMP_VELOCITY * NORMAL_JUMP_VELOCITY) / (2 * GRAVITY_ACCEL);
  const trampVy = computeTrampolineJumpVelocity(1.0);
  const trampPeak = (trampVy * trampVy) / (2 * GRAVITY_ACCEL);
  assert.ok(Math.abs(trampPeak / normalPeak - 2.5) < 0.001);
});

test('police & dog chase opens gap on clean run, closes on stumble, and catches on second stumble or crash', () => {
  let chase = createInitialChaseState();
  assert.equal(chase.gapMeters, INITIAL_CHASE_GAP);

  // Clean running pushes police & dog out off-screen
  for (let i = 0; i < 12; i++) {
    chase = stepChaseState(chase, 1.0, { speedBoostActive: false, donerActive: false });
  }
  assert.equal(chase.gapMeters, MAX_CHASE_GAP);

  // Lateral graze classifies as stumble and brings police close inside danger gap
  const box = getObstacleBoundingBox('green_block', 1, 0);
  const grazeSeverity = classifyHitSeverity(
    { x: 1.02, y: 0, z: 0, halfWidth: 0.34, height: 1.72, halfDepth: 0.34 },
    box,
  );
  assert.equal(grazeSeverity, 'stumble');

  const firstStumble = resolveChaseOnCollision(chase, grazeSeverity);
  assert.equal(firstStumble.caught, false);
  assert.ok(firstStumble.nextState.gapMeters <= CHASE_DANGER_GAP);

  // Second stumble while close -> Yakalandın!
  const secondStumble = resolveChaseOnCollision(firstStumble.nextState, 'stumble');
  assert.equal(secondStumble.caught, true);

  // Direct center hit -> crash -> immediate catch even from far chase gap
  const centerSeverity = classifyHitSeverity(
    { x: 0, y: 0, z: 0, halfWidth: 0.34, height: 1.72, halfDepth: 0.34 },
    box,
  );
  assert.equal(centerSeverity, 'crash');
  assert.equal(resolveChaseOnCollision(chase, centerSeverity).caught, true);
});

test('computeSurfaceHeightAt solves overpass ramp, upper deck, pass-underneath, and river bridge walkways', () => {
  const overpass = { z: -11, rampLane: 0, deckLanes: [0, 1] as const, deckHeight: 2.75 };
  // Mid-ramp on lane 0 (ramp spans z+14=+3 to z+8=-3, so z=-11 puts origin halfway up ramp)
  const midRampY = computeSurfaceHeightAt(LANE_X_POSITIONS[0], 0.8, [overpass], []);
  assert.ok(midRampY > 1.2 && midRampY < 1.5);

  // On upper deck of lane 1 when high enough
  const overpassDeck = { z: 0, rampLane: 0, deckLanes: [0, 1] as const, deckHeight: 2.75 };
  assert.equal(
    computeSurfaceHeightAt(LANE_X_POSITIONS[1], 2.75, [overpassDeck], []),
    2.75,
  );
  // Running underneath lane 1 at ground height remains at y = 0
  assert.equal(
    computeSurfaceHeightAt(LANE_X_POSITIONS[1], 0, [overpassDeck], []),
    0,
  );

  // Stone river bridge: raised side lane vs main deck
  const bridge = { z: 0, raisedLane: 2, deckHeight: 0.42, raisedHeight: 1.08 };
  assert.equal(
    computeSurfaceHeightAt(LANE_X_POSITIONS[1], 0, [], [bridge]),
    0.42,
  );
  assert.equal(
    computeSurfaceHeightAt(LANE_X_POSITIONS[2], 0.5, [], [bridge]),
    1.08,
  );
});

test('skateboard activates for duration, enters cooldown on expiry, and sacrifices on hit with grace protection', () => {
  let sk = createInitialSkateboardState();
  const act1 = activateSkateboard(sk);
  assert.equal(act1.activated, true);
  assert.equal(act1.nextState.activeTimer, SKATEBOARD_DURATION);
  sk = act1.nextState;

  // Cannot re-activate while already active
  assert.equal(activateSkateboard(sk).activated, false);

  // Hitting an obstacle while riding sacrifices the skateboard & starts cooldown + grace
  const hitRes = consumeSkateboardOnHit(sk);
  assert.equal(hitRes.absorbed, true);
  assert.equal(hitRes.nextState.activeTimer, 0);
  assert.equal(hitRes.nextState.cooldownTimer, SKATEBOARD_COOLDOWN);
  assert.equal(hitRes.nextState.graceTimer, SKATEBOARD_GRACE_DURATION);
  sk = hitRes.nextState;

  // Cannot re-activate during cooldown
  assert.equal(activateSkateboard(sk).activated, false);

  // Advance past cooldown -> ready again, then let natural duration expire into cooldown
  sk = stepSkateboardState(sk, SKATEBOARD_COOLDOWN + 0.1);
  assert.equal(sk.cooldownTimer, 0);
  assert.equal(sk.graceTimer, 0);

  const act2 = activateSkateboard(sk);
  assert.equal(act2.activated, true);
  sk = stepSkateboardState(act2.nextState, SKATEBOARD_DURATION + 0.1);
  assert.equal(sk.activeTimer, 0);
  assert.equal(sk.cooldownTimer, SKATEBOARD_COOLDOWN);
});

test('gold vault accumulates persistently and reloads intact from storage', () => {
  const map = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
  };

  let market = loadMarketState(mockStorage);
  assert.equal(market.vaultGold, 0);
  assert.equal(market.equippedOutfit, 'holiday_knit');
  assert.equal(market.equippedSkateboard, 'classic');

  market = addGoldToVault(market, 45, mockStorage);
  market = addGoldToVault(market, 80, mockStorage);
  assert.equal(market.vaultGold, 125);

  const reloaded = loadMarketState(mockStorage);
  assert.equal(reloaded.vaultGold, 125);
});

test('market blocks unaffordable purchases with Turkish message and supports buy -> equip flow across all categories', () => {
  const map = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
  };

  assert.equal(MARKET_OUTFITS.length, 12);
  assert.equal(MARKET_SKATEBOARDS.length, 12);

  let state = createDefaultMarketState();
  assert.equal(state.equippedCharacter, 'furkan');
  assert.deepEqual(state.unlockedCharacters, ['furkan']);

  // Removed legacy 'ahmet' character migrates cleanly to 'furkan', while 'hakan' remains valid
  const legacyMap = new Map<string, string>([
    [
      'hatay_kosusu_market_v1',
      JSON.stringify({
        vaultGold: 50,
        unlockedCharacters: ['ahmet', 'hakan', 'busra'],
        equippedCharacter: 'ahmet',
      }),
    ],
  ]);
  const migrated = loadMarketState({
    getItem: (k) => legacyMap.get(k) ?? null,
  });
  assert.equal(migrated.equippedCharacter, 'furkan');
  assert.equal(migrated.unlockedCharacters.includes('furkan'), true);
  assert.equal(migrated.unlockedCharacters.includes('hakan'), true);

  // Attempting to buy with 0 gold returns insufficient_gold and keeps balance 0
  const failBuy = purchaseMarketItem(state, 'outfits', 'winter_parka', mockStorage);
  assert.equal(failBuy.status, 'insufficient_gold');
  assert.equal(failBuy.message, 'Yeterli altın yok!');
  assert.equal(failBuy.nextState.vaultGold, 0);
  assert.equal(failBuy.nextState.unlockedOutfits.includes('winter_parka'), false);

  const failCharBuy = purchaseMarketItem(state, 'characters', 'busra', mockStorage);
  assert.equal(failCharBuy.status, 'insufficient_gold');
  assert.equal(failCharBuy.nextState.unlockedCharacters.includes('busra'), false);

  // Add 700 gold -> buy character, outfit, skateboard, and special perks
  state = addGoldToVault(state, 700, mockStorage);

  const buyChar = purchaseMarketItem(state, 'characters', 'busra', mockStorage);
  assert.equal(buyChar.status, 'purchased');
  state = buyChar.nextState;
  assert.equal(state.vaultGold, 580);
  assert.equal(state.equippedCharacter, 'busra');
  assert.equal(state.unlockedCharacters.includes('busra'), true);

  state = equipMarketItem(state, 'characters', 'furkan', mockStorage).nextState;
  assert.equal(state.equippedCharacter, 'furkan');
  state = equipMarketItem(state, 'characters', 'busra', mockStorage).nextState;
  assert.equal(state.equippedCharacter, 'busra');

  const buyOutfit = purchaseMarketItem(state, 'outfits', 'royal_gold', mockStorage);
  assert.equal(buyOutfit.status, 'purchased');
  state = buyOutfit.nextState;
  assert.equal(state.vaultGold, 360);
  assert.equal(state.equippedOutfit, 'royal_gold');
  assert.equal(state.unlockedOutfits.includes('royal_gold'), true);

  // Equip back to starter outfit then back to royal_gold
  state = equipMarketItem(state, 'outfits', 'holiday_knit', mockStorage).nextState;
  assert.equal(state.equippedOutfit, 'holiday_knit');
  state = equipMarketItem(state, 'outfits', 'royal_gold', mockStorage).nextState;
  assert.equal(state.equippedOutfit, 'royal_gold');

  // Buy flame skateboard
  const buyBoard = purchaseMarketItem(state, 'skateboards', 'flame', mockStorage);
  assert.equal(buyBoard.status, 'purchased');
  state = buyBoard.nextState;
  assert.equal(state.vaultGold, 280);
  assert.equal(state.equippedSkateboard, 'flame');
  assert.ok(getEquippedSkateboardConfig('flame').speedBonus > 0);

  // Buy starter shield charge & magnet_coin_boost perk
  const buyShield = purchaseMarketItem(state, 'specials', 'starter_shield', mockStorage);
  assert.equal(buyShield.status, 'purchased');
  state = buyShield.nextState;
  assert.equal(state.starterShieldCharges, 1);
  assert.equal(state.vaultGold, 230);

  const buyPerk = purchaseMarketItem(state, 'specials', 'magnet_coin_boost', mockStorage);
  assert.equal(buyPerk.status, 'purchased');
  state = buyPerk.nextState;
  assert.equal(state.vaultGold, 120);
  assert.equal(state.activePerks.includes('magnet_coin_boost'), true);

  const mods = getActiveSpecialModifiers(state);
  assert.equal(mods.extraVaultCoinPerPickup, 1);
  assert.ok(mods.magnetRangeMultiplier > 1.3);

  // Consuming starter shield decrements stored charges and persists
  const shieldUse = consumeStarterShieldForRun(state, mockStorage);
  assert.equal(shieldUse.shieldActivated, true);
  assert.equal(shieldUse.nextState.starterShieldCharges, 0);

  // Reloading from storage restores everything accurately
  const persisted = loadMarketState(mockStorage);
  assert.equal(persisted.vaultGold, 120);
  assert.equal(persisted.equippedCharacter, 'busra');
  assert.equal(persisted.unlockedCharacters.includes('busra'), true);
  assert.equal(persisted.equippedOutfit, 'royal_gold');
  assert.equal(persisted.equippedSkateboard, 'flame');
  assert.equal(persisted.starterShieldCharges, 0);
  assert.equal(persisted.activePerks.includes('magnet_coin_boost'), true);
});

test('resolveSurfaceAndWallBounds keeps player on overpass topY inside handrails, blocks underside clipping, and enforces ramp/bridge walls', () => {
  const overpass = { z: 0, rampLane: 0, deckLanes: [0, 1] as const, deckHeight: 2.75 };

  // Continuous deck topY even directly between lane 0 (-2.6) and lane 1 (0)
  const midDeck = resolveSurfaceAndWallBounds({
    playerX: -1.3,
    playerY: 2.75,
    playerVy: 0,
    playerHeight: 1.72,
    targetLane: 1,
    overpasses: [overpass],
    bridges: [],
  });
  assert.equal(midDeck.floorY, 2.75);

  // Handrail lateral clamp when walking on overpass topY toward edge (lane 2 side)
  const maxDeckX = (LANE_X_POSITIONS[1] ?? 0) + 1.24;
  const clampedRight = resolveSurfaceAndWallBounds({
    playerX: maxDeckX - 0.1,
    playerY: 2.75,
    playerVy: 0,
    playerHeight: 1.72,
    targetLane: 2,
    overpasses: [overpass],
    bridges: [],
  });
  assert.ok(clampedRight.playerX <= maxDeckX - 0.42 + 0.0001);
  assert.equal(clampedRight.targetLane, 1);

  // High jump above handrail (>= deckHeight + 0.78) clears railing cleanly
  const highJumpClear = resolveSurfaceAndWallBounds({
    playerX: maxDeckX - 0.1,
    playerY: 2.75 + 0.85,
    playerVy: 2,
    playerHeight: 1.72,
    targetLane: 2,
    overpasses: [overpass],
    bridges: [],
  });
  assert.equal(highJumpClear.playerX, maxDeckX - 0.1);
  assert.equal(highJumpClear.targetLane, 2);

  // Running underneath overpass deck clamps head below deck bottom slab (2.75 - 0.34 = 2.41)
  const underDeck = resolveSurfaceAndWallBounds({
    playerX: 0,
    playerY: 1.2,
    playerVy: 6,
    playerHeight: 1.72,
    targetLane: 1,
    overpasses: [overpass],
    bridges: [],
  });
  assert.ok(underDeck.playerY + 1.72 <= 2.75 - 0.34 + 0.0001);
  assert.equal(underDeck.playerVy, 0);

  // Ramp side wall blocks adjacent lane from clipping into mid-ramp
  const rampMidOverpass = { z: -11, rampLane: 0, deckLanes: [0, 1] as const, deckHeight: 2.75 };
  const rampWall = resolveSurfaceAndWallBounds({
    playerX: LANE_X_POSITIONS[0] + 0.9,
    playerY: 0,
    playerVy: 0,
    playerHeight: 1.72,
    targetLane: 0,
    overpasses: [rampMidOverpass],
    bridges: [],
  });
  assert.ok(rampWall.playerX >= LANE_X_POSITIONS[0] + 1.32 - 0.0001);
  assert.equal(rampWall.targetLane, 1);

  // Stone river bridge raised walkway curb blocks ground lane player from clipping laterally
  const bridge = { z: 0, raisedLane: 2, deckHeight: 0.42, raisedHeight: 1.08 };
  const bridgeCurb = resolveSurfaceAndWallBounds({
    playerX: LANE_X_POSITIONS[2] - 0.9,
    playerY: 0.42,
    playerVy: 0,
    playerHeight: 1.72,
    targetLane: 2,
    overpasses: [],
    bridges: [bridge],
  });
  assert.ok(bridgeCurb.playerX <= LANE_X_POSITIONS[2] - 1.32 + 0.0001);
  assert.equal(bridgeCurb.targetLane, 1);
});

test('500-level procedural generator spans 5 Hatay themes, 4 rotating modes, and milestone chest rewards', () => {
  assert.equal(getStoryThemeForLevel(1).id, 'antakya_bazaar');
  assert.equal(getStoryThemeForLevel(100).id, 'antakya_bazaar');
  assert.equal(getStoryThemeForLevel(101).id, 'asi_bridges');
  assert.equal(getStoryThemeForLevel(200).id, 'asi_bridges');
  assert.equal(getStoryThemeForLevel(201).id, 'iskenderun_coast');
  assert.equal(getStoryThemeForLevel(301).id, 'harbiye_highlands');
  assert.equal(getStoryThemeForLevel(401).id, 'hatay_summit');
  assert.equal(getStoryThemeForLevel(500).id, 'hatay_summit');

  assert.equal(getLevelConfig(1).mode, 'collect');
  assert.equal(getLevelConfig(2).mode, 'chase');
  assert.equal(getLevelConfig(3).mode, 'parkour');
  assert.equal(getLevelConfig(4).mode, 'time_trial');
  assert.equal(getLevelConfig(5).mode, 'collect');

  assert.equal(getLevelConfig(9).milestoneChestGold, 0);
  assert.ok(getLevelConfig(10).milestoneChestGold >= 100);
  assert.ok(getLevelConfig(500).milestoneChestGold > getLevelConfig(10).milestoneChestGold);
  assert.ok(getLevelConfig(500).speedMultiplier > getLevelConfig(1).speedMultiplier);
});

test('story level progress persists acikBolum and bolumYildizlari without downgrading best stars', () => {
  const map = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
  };

  assert.deepEqual(loadStoryProgress(mockStorage), {
    acikBolum: 1,
    bolumYildizlari: {},
  });

  const afterL1 = saveStoryLevelResult(1, 3, mockStorage);
  assert.equal(afterL1.acikBolum, 2);
  assert.equal(afterL1.bolumYildizlari[1], 3);
  assert.equal(map.get(STORY_UNLOCKED_STORAGE_KEY), '2');
  assert.ok(map.get(STORY_STARS_STORAGE_KEY)?.includes('"1":3'));

  // Replaying level 1 with fewer stars keeps 3 stars and keeps unlocked level at 2
  const replayL1 = saveStoryLevelResult(1, 1, mockStorage);
  assert.equal(replayL1.acikBolum, 2);
  assert.equal(replayL1.bolumYildizlari[1], 3);

  assert.equal(
    computeLevelStars({ stumbles: 0, timeRemainingSeconds: null, timeTotalSeconds: null }),
    3,
  );
  assert.equal(
    computeLevelStars({ stumbles: 1, timeRemainingSeconds: 4, timeTotalSeconds: 30 }),
    2,
  );
});

test('overpass ramp-to-deck transition keeps runner on upper deck without snapping underneath', () => {
  const overpass = { z: -7.9, rampLane: 0, deckLanes: [0, 1] as const, deckHeight: 2.75 };

  // Runner reaching top of ramp slightly below 2.75 (e.g. 2.25m) transitions cleanly onto deck topY
  const topRamp = resolveSurfaceAndWallBounds({
    playerX: LANE_X_POSITIONS[0],
    playerY: 2.25,
    playerVy: 0,
    playerHeight: 1.72,
    targetLane: 0,
    overpasses: [overpass],
    bridges: [],
  });
  assert.equal(topRamp.playerY, 2.25);
  assert.equal(topRamp.floorY, 2.75);

  // Runner airborne above 1.75m (e.g. trampoline/jump) is never snapped down to 0.69m under the deck
  const highAir = resolveSurfaceAndWallBounds({
    playerX: LANE_X_POSITIONS[1],
    playerY: 1.95,
    playerVy: 4,
    playerHeight: 1.72,
    targetLane: 1,
    overpasses: [overpass],
    bridges: [],
  });
  assert.equal(highAir.playerY, 1.95);
  assert.equal(highAir.playerVy, 4);

  // Mid-ramp ground check: player at ground level (y=0) under upper ramp does not snap up to y=2.0
  const midRamp = { z: -9.5, rampLane: 1, deckLanes: [0, 1] as const, deckHeight: 2.75 };
  assert.equal(computeSurfaceHeightAt(LANE_X_POSITIONS[1], 0, [midRamp], []), 0);
});

test('shuffled music playlist covers all 6 .m4a files, prevents back-to-back repeats, and plans mixed segment durations', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const {
    createShuffledTrackQueue,
    MAX_MUSIC_SEGMENT_SEC,
    MIN_MUSIC_SEGMENT_SEC,
    planTrackSegment,
    resolveMusicAssetUrl,
    RUN_MUSIC_TRACKS,
  } = await import('./music');

  assert.equal(RUN_MUSIC_TRACKS.length, 6);
  for (const track of RUN_MUSIC_TRACKS) {
    const filePath = path.resolve(process.cwd(), 'public/assets/aistudio', track.fileName);
    assert.equal(fs.existsSync(filePath), true, `Missing audio file: ${filePath}`);
    assert.equal(
      resolveMusicAssetUrl(track.fileName, './'),
      `./assets/aistudio/${track.fileName}`,
    );
  }

  for (let lastIdx = 0; lastIdx < RUN_MUSIC_TRACKS.length; lastIdx++) {
    const q = createShuffledTrackQueue(RUN_MUSIC_TRACKS.length, lastIdx);
    assert.equal(q.length, 6);
    assert.notEqual(q[0], lastIdx);
    assert.deepEqual([...q].sort((a, b) => a - b), [0, 1, 2, 3, 4, 5]);
  }

  // Known track duration clamps offset and duration cleanly inside bounds
  const seg = planTrackSegment({
    trackDurationSec: 72,
    preferredDurationSec: 28,
    preferredStartRatio: 0.45,
  });
  assert.ok(seg.targetDurationSec >= MIN_MUSIC_SEGMENT_SEC && seg.targetDurationSec <= MAX_MUSIC_SEGMENT_SEC);
  assert.ok(seg.startOffsetSec >= 0 && seg.startOffsetSec + seg.targetDurationSec < 72);

  // Unknown metadata falls back safely to startOffsetSec=0 and randomized segment duration
  const unknownSeg = planTrackSegment({ rng: () => 0.5 });
  assert.equal(unknownSeg.startOffsetSec, 0);
  assert.ok(
    unknownSeg.targetDurationSec >= MIN_MUSIC_SEGMENT_SEC &&
      unknownSeg.targetDurationSec <= MAX_MUSIC_SEGMENT_SEC,
  );
});

test('multi-zone scene manager covers all 6 distinct zones including Taş Köprü across 500 levels and endless runs', () => {
  assert.equal(SCENE_ZONE_ORDER.length, 6);
  assert.ok(SCENE_ZONE_SEGMENT_METERS >= 120);

  for (const zoneId of SCENE_ZONE_ORDER) {
    const cfg = getSceneZoneConfig(zoneId);
    assert.equal(cfg.id, zoneId);
    assert.ok(cfg.name.length > 3);
    assert.ok(cfg.subtitle.length > 5);
  }
  assert.equal(SCENE_ZONES.tas_kopru.preferBridgeSetpiece, true);
  assert.equal(SCENE_ZONES.uzun_carsi.preferArchSpawn, true);
  assert.equal(SCENE_ZONES.harbiye_yayla.preferParkourSetpiece, true);

  // Consecutive story levels rotate starting zones instead of repeating 1-2 scenes
  const seenZones = new Set<string>();
  for (const lvl of [1, 2, 3, 4, 101, 201, 301, 401]) {
    seenZones.add(getInitialSceneZoneForLevel(lvl));
  }
  assert.equal(seenZones.size, 6);
  assert.notEqual(
    getInitialSceneZoneForLevel(1),
    getInitialSceneZoneForLevel(2),
  );

  // Mid-run endless progression cycles through all 6 regions without getting stuck
  let endlessZone = getInitialSceneZoneForEndless('antakya');
  const visitedEndless = new Set<string>([endlessZone]);
  for (let step = 0; step < SCENE_ZONE_ORDER.length; step++) {
    endlessZone = getNextSceneZone(endlessZone, 'endless');
    visitedEndless.add(endlessZone);
  }
  assert.equal(visitedEndless.size, 6);
  assert.equal(getInitialSceneZoneForEndless('iskenderun'), 'iskenderun_sahil');
});

test('all 22 characters have unique procedural appearances synced 1:1 with roster metadata', async () => {
  const { CHARACTER_APPEARANCES } = await import('./characterSpecs');

  const signatures = new Set<string>();
  for (const char of CHARACTERS) {
    const spec = CHARACTER_APPEARANCES[char.id];
    assert.ok(spec, `Missing appearance spec for ${char.id}`);
    assert.equal(spec.id, char.id);
    assert.equal(spec.name, char.name);
    assert.equal(spec.gender, char.gender);
    assert.equal(spec.price, char.price);
    assert.equal(spec.isFemale, char.gender === 'female');
    assert.equal(spec.isBeetle, char.id === 'hamdi');

    const signature = [
      spec.isFemale,
      spec.isBeetle,
      spec.shirtHex,
      spec.accentColor,
      spec.torsoStyle,
      spec.headStyle,
      spec.hairStyle,
      spec.facialHair,
      spec.eyewear,
      spec.extraAccessory,
    ].join('|');
    assert.equal(
      signatures.has(signature),
      false,
      `Duplicate visual signature for ${char.id}: ${signature}`,
    );
    signatures.add(signature);
  }
  assert.equal(signatures.size, 22);
});

test('buildCharacterById builds unified standard skeleton and animates all 22 characters procedurally without external .glb', async () => {
  const THREE = await import('three');
  const { applyStandardCharacterMotionPose, buildCharacterById } = await import(
    './characterFactory'
  );
  const { OUTFIT_ACCENT_STYLES } = await import('./threeHelpers');

  const dummyTex = () =>
    new THREE.Texture() as unknown as import('three').CanvasTexture;

  const characterTextures = Object.fromEntries(
    CHARACTERS.map((char) => [
      char.id,
      {
        fabricTex: dummyTex(),
        pantsTex: dummyTex(),
        shoeTex: dummyTex(),
        faceTex: dummyTex(),
      },
    ]),
  );

  const outfitTextures = Object.fromEntries(
    Object.keys(OUTFIT_ACCENT_STYLES).map((outfitId) => [
      outfitId,
      {
        fabricTex: dummyTex(),
        pantsTex: dummyTex(),
      },
    ]),
  );

  const skateboardDeckTextures = Object.fromEntries(
    MARKET_SKATEBOARDS.map((board) => [board.id, dummyTex()]),
  );

  const mockTextures = new Proxy(
    {
      fabricBump: dummyTex(),
      scarfStripeTex: dummyTex(),
      beetleShellTex: dummyTex(),
      skateboardDeckTex: dummyTex(),
      producerPurpleTex: dummyTex(),
      characterTextures,
      outfitTextures,
      skateboardDeckTextures,
      dispose: () => {},
    },
    {
      get(target, prop, receiver) {
        if (prop in target) {
          return Reflect.get(target, prop, receiver);
        }
        return dummyTex();
      },
    },
  ) as unknown as import('./textures').ProceduralTexturePack;

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial(),
  );

  for (const char of CHARACTERS) {
    const rig = buildCharacterById(char.id, mockTextures);
    assert.ok(rig.root);
    assert.ok(rig.visual);
    assert.ok(rig.torso);
    assert.ok(rig.head);
    assert.ok(rig.leftArm && rig.rightArm);
    assert.ok(rig.leftElbow && rig.rightElbow);
    assert.ok(rig.leftLeg && rig.rightLeg);
    assert.ok(rig.leftKnee && rig.rightKnee);
    assert.ok(rig.auraMesh && rig.shieldMesh && rig.magnetRing);
    assert.ok(rig.skateboard && rig.skateboardWheels.length === 4);

    if (char.id === 'hamdi') {
      assert.ok(rig.leftAntenna && rig.rightAntenna);
    }

    rig.applyOutfit(MARKET_OUTFITS[1].id);
    rig.applyOutfit('holiday_knit');
    rig.applySkateboardSkin(MARKET_SKATEBOARDS[1].id);
    rig.applySkateboardSkin('classic');

    // Exercise run, jump, slide, and skateboard poses on the standardized rig
    for (const pose of [
      { isGrounded: true, isSliding: false, isSkateActive: false },
      { isGrounded: false, isSliding: false, isSkateActive: false },
      { isGrounded: true, isSliding: true, isSkateActive: false },
      { isGrounded: true, isSliding: false, isSkateActive: true },
    ]) {
      applyStandardCharacterMotionPose(rig, {
        playerX: 0,
        playerY: pose.isGrounded ? 0 : 1.4,
        currentFloorY: 0,
        lateralTilt: 0.05,
        isGrounded: pose.isGrounded,
        isSliding: pose.isSliding,
        isSkateActive: pose.isSkateActive,
        graceTimer: 0,
        runPhase: 1.5,
        currentSpeed: 18,
        trampolineFlipTimer: 0,
        squashX: 1,
        squashY: 1,
        isBeetle: char.id === 'hamdi',
        donerActive: false,
        starterShieldActive: false,
        isPlaying: true,
        magnetActive: false,
        shadowMesh: shadow,
      });
    }
  }

  // Optional .glb hook safely falls back to procedural skeleton even if hook throws
  const fallbackRig = buildCharacterById('hakan', mockTextures, {
    modelUrlMap: { hakan: '/models/hakan.glb' },
    resolveExternalModel: () => {
      throw new Error('Missing external glb');
    },
  });
  assert.ok(fallbackRig.root && fallbackRig.visual && fallbackRig.torso);
});

test('loadCharacter(charId) resolves manifest & .glb models with Turkish/English keys, diagnostics, orientation auto-detect, and articulated motion', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const THREE = await import('three');
  const { applyStandardCharacterMotionPose } = await import('./characterFactory');
  const {
    CHARACTER_GLB_FILENAMES,
    MANIFEST_SEARCH_CANDIDATES,
    STANDARD_CHARACTER_GLB_CONFIG,
    clearCharacterLoaderCaches,
    getCharacterGlbCandidateFiles,
    getCharacterGlbCandidateNames,
    loadCharacter,
  } = await import('./characterLoader');
  const { OUTFIT_ACCENT_STYLES } = await import('./threeHelpers');

  clearCharacterLoaderCaches();

  // 1. All 22 characters map to unique numbered files and manifest candidates cover expected paths
  assert.equal(CHARACTER_GLB_FILENAMES.hakan, '01_hakan.glb');
  assert.equal(CHARACTER_GLB_FILENAMES.esra, '22_esra.glb');
  assert.equal(new Set(Object.values(CHARACTER_GLB_FILENAMES)).size, 22);
  assert.deepEqual(getCharacterGlbCandidateFiles('hakan'), ['01_hakan.glb', 'hakan.glb']);
  assert.deepEqual(getCharacterGlbCandidateFiles('esra'), ['22_esra.glb', 'esra.glb']);
  assert.deepEqual(
    MANIFEST_SEARCH_CANDIDATES.map((c) => c.manifestUrl),
    [
      './models/characters/manifest.json',
      './modeller/karakter/manifest.json',
      './modeller/karakterler/manifest.json',
      './varlıklar/manifest.json',
    ],
  );

  // Verify real public/models/characters/manifest.json & 01_hakan.glb bundled assets on disk
  const publicManifestPath = path.join(process.cwd(), 'public', 'models', 'characters', 'manifest.json');
  assert.equal(fs.existsSync(publicManifestPath), true);
  const diskManifest = JSON.parse(fs.readFileSync(publicManifestPath, 'utf8'));
  assert.ok(diskManifest.characters && diskManifest.karakterler);
  assert.ok(Array.isArray(diskManifest.files) && Array.isArray(diskManifest.dosyalar));
  const diskGlbPath = path.join(process.cwd(), 'public', 'models', 'characters', '01_hakan.glb');
  const diskGlbHead = fs.readFileSync(diskGlbPath).subarray(0, 4).toString('ascii');
  assert.equal(diskGlbHead, 'glTF');

  const farukCandidates = getCharacterGlbCandidateNames('hamdi');
  assert.equal(farukCandidates.includes('hamdi'), true);
  assert.equal(farukCandidates.includes('avci_bocek_faruk'), true);

  const dummyTex = () =>
    new THREE.Texture() as unknown as import('three').CanvasTexture;
  const mockTextures = new Proxy(
    {
      fabricBump: dummyTex(),
      scarfStripeTex: dummyTex(),
      beetleShellTex: dummyTex(),
      skateboardDeckTex: dummyTex(),
      producerPurpleTex: dummyTex(),
      characterTextures: Object.fromEntries(
        CHARACTERS.map((char) => [
          char.id,
          {
            fabricTex: dummyTex(),
            pantsTex: dummyTex(),
            shoeTex: dummyTex(),
            faceTex: dummyTex(),
          },
        ]),
      ),
      outfitTextures: Object.fromEntries(
        Object.keys(OUTFIT_ACCENT_STYLES).map((outfitId) => [
          outfitId,
          { fabricTex: dummyTex(), pantsTex: dummyTex() },
        ]),
      ),
      skateboardDeckTextures: Object.fromEntries(
        MARKET_SKATEBOARDS.map((board) => [board.id, dummyTex()]),
      ),
      dispose: () => {},
    },
    {
      get(target, prop, receiver) {
        return prop in target ? Reflect.get(target, prop, receiver) : dummyTex();
      },
    },
  ) as unknown as import('./textures').ProceduralTexturePack;

  // 2. Empty manifest -> immediate procedural fallback with diagnostic reason
  const noGlbRes = await loadCharacter('furkan', {
    textures: mockTextures,
    manifestOverride: { characters: {}, files: [] },
  });
  assert.equal(noGlbRes.source, 'procedural_fallback');
  assert.equal(noGlbRes.modelUrl, null);
  assert.match(noGlbRes.reason, /furkan/i);
  assert.ok(noGlbRes.rig.visual.children.length > 0);

  // 3. 404 or Vite HTML fallback response -> safe procedural fallback + exact failure reason & attemptedUrls
  const probedUrls: string[] = [];
  const htmlFallbackRes = await loadCharacter('hakan', {
    textures: mockTextures,
    manifestOverride: null,
    probeWithoutManifest: true,
    fetchFn: (async (url: string | URL) => {
      probedUrls.push(String(url));
      return new Response('<!doctype html><html></html>', {
        status: 200,
        headers: { 'content-type': 'text/html' },
      });
    }) as unknown as typeof fetch,
  });
  assert.equal(htmlFallbackRes.source, 'procedural_fallback');
  assert.equal(probedUrls[0], './models/characters/01_hakan.glb');
  assert.equal(htmlFallbackRes.attemptedUrls[0], './models/characters/01_hakan.glb');
  assert.match(htmlFallbackRes.reason, /HTML döndü/i);

  // 4. GLTFLoader parse failure -> preserves exact loader error in reason & keeps procedural fallback
  const validGlbBytes = new Uint8Array([0x67, 0x6c, 0x54, 0x46, 2, 0, 0, 0, 12, 0, 0, 0]).buffer;
  const loaderFailRes = await loadCharacter('mustafa', {
    textures: mockTextures,
    manifestOverride: {
      karakterler: { mustafa: '09_mustafa.glb' },
    },
    fetchFn: (async () =>
      new Response(validGlbBytes, {
        status: 200,
        headers: { 'content-type': 'model/gltf-binary' },
      })) as unknown as typeof fetch,
    gltfLoader: {
      parseAsync: async () => {
        throw new Error('Malformed GLB chunk');
      },
    },
  });
  assert.equal(loaderFailRes.source, 'procedural_fallback');
  assert.match(loaderFailRes.reason, /GLTFLoader hatası.*09_mustafa\.glb.*Malformed GLB chunk/);

  // 5. Valid GLB payload via Turkish 'dosyalar' key -> central scale, ground alignment, orientation, and clip animation
  const mockScene = new THREE.Group();
  mockScene.name = 'CustomModelRoot';
  const bodyMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1.2, 4.0, 0.8),
    new THREE.MeshStandardMaterial({ color: 0xff5500 }),
  );
  bodyMesh.name = 'HeroBody';
  bodyMesh.position.set(1.5, 4.5, -0.7);
  mockScene.add(bodyMesh);

  const idleTrack = new THREE.NumberKeyframeTrack('HeroBody.position[y]', [0, 0.5], [4.5, 4.55]);
  const runTrack = new THREE.NumberKeyframeTrack('HeroBody.position[y]', [0, 0.25, 0.5], [4.5, 4.7, 4.5]);
  const idleClip = new THREE.AnimationClip('Idle', 0.5, [idleTrack]);
  const runClip = new THREE.AnimationClip('Run', 0.5, [runTrack]);

  const glbRes = await loadCharacter('esra', {
    textures: mockTextures,
    manifestOverride: {
      dosyalar: ['01_hakan.glb', '22_esra.glb'],
    },
    fetchFn: (async () =>
      new Response(validGlbBytes, {
        status: 200,
        headers: { 'content-type': 'model/gltf-binary' },
      })) as unknown as typeof fetch,
    gltfLoader: {
      parseAsync: async () =>
        ({
          scene: mockScene,
          scenes: [mockScene],
          animations: [idleClip, runClip],
          cameras: [],
          asset: { version: '2.0' },
          parser: {} as unknown,
          userData: {},
        }) as unknown as import('three/examples/jsm/loaders/GLTFLoader.js').GLTF,
    },
  });

  assert.equal(glbRes.source, 'glb');
  assert.equal(glbRes.modelUrl, './models/characters/22_esra.glb');
  assert.equal(glbRes.clipCount, 2);
  assert.ok(glbRes.rig.externalModel?.active);
  assert.equal(
    Math.abs(
      glbRes.rig.externalModel!.mountGroup.rotation.y -
        STANDARD_CHARACTER_GLB_CONFIG.forwardRotationY,
    ) < 0.0001,
    true,
  );

  glbRes.rig.visual.updateMatrixWorld(true);
  const normalizedBox = new THREE.Box3().setFromObject(glbRes.rig.externalModel!.mountGroup);
  const normalizedSize = normalizedBox.getSize(new THREE.Vector3());
  const normalizedCenter = normalizedBox.getCenter(new THREE.Vector3());
  assert.equal(
    Math.abs(normalizedSize.y - STANDARD_CHARACTER_GLB_CONFIG.targetHeight) < 0.01,
    true,
  );
  assert.equal(Math.abs(normalizedBox.min.y) < 0.01, true);
  assert.equal(Math.abs(normalizedCenter.x) < 0.01, true);
  assert.equal(Math.abs(normalizedCenter.z) < 0.01, true);

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial(),
  );
  for (const isGrounded of [true, false]) {
    applyStandardCharacterMotionPose(glbRes.rig, {
      playerX: 0,
      playerY: isGrounded ? 0 : 1.5,
      currentFloorY: 0,
      lateralTilt: 0.04,
      isGrounded,
      isSliding: false,
      isSkateActive: false,
      graceTimer: 0,
      runPhase: 2.0,
      currentSpeed: 20,
      trampolineFlipTimer: 0,
      squashX: 1,
      squashY: 1,
      isBeetle: false,
      donerActive: false,
      starterShieldActive: false,
      isPlaying: true,
      magnetActive: false,
      shadowMesh: shadow,
      dt: 0.016,
    });
  }
  glbRes.rig.externalModel!.dispose();

  // 6. Articulated static GLB (-Z facing via Beard/Shoe_L cues, 0 clips) keeps forwardRotationY=0 & swings Arm_L/Leg_L/Shoe_L
  const articulatedScene = new THREE.Group();
  const makeNode = (name: string, x: number, y: number, z: number, sx = 0.2, sy = 0.6, sz = 0.2) => {
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(sx, sy, sz),
      new THREE.MeshStandardMaterial({ color: 0x3b82f6 }),
    );
    m.name = name;
    m.position.set(x, y, z);
    articulatedScene.add(m);
    return m;
  };
  makeNode('Body', 0, 1.0, 0, 0.5, 0.7, 0.3);
  makeNode('Head', 0, 1.6, 0, 0.36, 0.36, 0.36);
  makeNode('Beard', 0, 1.48, -0.22, 0.2, 0.14, 0.06);
  makeNode('HairBack', 0, 1.56, 0.26, 0.3, 0.3, 0.1);
  const armL = makeNode('Arm_L', -0.35, 1.0, 0);
  makeNode('Arm_R', 0.35, 1.0, 0);
  const legL = makeNode('Leg_L', -0.14, 0.36, 0);
  makeNode('Leg_R', 0.14, 0.36, 0);
  const shoeL = makeNode('Shoe_L', -0.14, 0.06, -0.04, 0.16, 0.1, 0.24);
  makeNode('Shoe_R', 0.14, 0.06, -0.04, 0.16, 0.1, 0.24);

  const staticGlbRes = await loadCharacter('hakan', {
    textures: mockTextures,
    manifestOverride: {
      karakterler: { hakan: '01_hakan.glb' },
    },
    fetchFn: (async () =>
      new Response(validGlbBytes, {
        status: 200,
        headers: { 'content-type': 'model/gltf-binary' },
      })) as unknown as typeof fetch,
    gltfLoader: {
      parseAsync: async () =>
        ({
          scene: articulatedScene,
          scenes: [articulatedScene],
          animations: [],
          cameras: [],
          asset: { version: '2.0' },
          parser: {} as unknown,
          userData: {},
        }) as unknown as import('three/examples/jsm/loaders/GLTFLoader.js').GLTF,
    },
  });
  assert.equal(staticGlbRes.source, 'glb');
  assert.equal(staticGlbRes.modelUrl, './models/characters/01_hakan.glb');
  assert.equal(staticGlbRes.clipCount, 0);
  assert.equal(Math.abs(staticGlbRes.rig.externalModel!.mountGroup.rotation.y) < 0.0001, true);

  applyStandardCharacterMotionPose(staticGlbRes.rig, {
    playerX: 0,
    playerY: 0,
    currentFloorY: 0,
    lateralTilt: 0,
    isGrounded: true,
    isSliding: false,
    isSkateActive: false,
    graceTimer: 0,
    runPhase: 1.0,
    currentSpeed: 18,
    trampolineFlipTimer: 0,
    squashX: 1,
    squashY: 1,
    isBeetle: false,
    donerActive: false,
    starterShieldActive: false,
    isPlaying: true,
    magnetActive: false,
    shadowMesh: shadow,
    dt: 0.08,
  });
  assert.ok(Math.abs(armL.rotation.x) > 0.05);
  assert.ok(Math.abs(legL.rotation.x) > 0.05);
  assert.ok(Math.abs(shoeL.rotation.x) > 0.05);
  staticGlbRes.rig.externalModel!.dispose();
});






