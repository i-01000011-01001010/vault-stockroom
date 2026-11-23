-- Plans keep their exact in-game names, craftable items and standard mods link to the plan that teaches them,
-- and a plan you know makes everything linked to it available. Plans for items already in the craftable lists are added.
UPDATE items SET name = 'Plan: ' || name WHERE section_id = 'plans' AND name NOT LIKE 'Plan: %';
ALTER TABLE items ADD COLUMN plan_id TEXT;
ALTER TABLE items ADD COLUMN variant_of TEXT;
ALTER TABLE gear_mods ADD COLUMN plan_id TEXT;
INSERT OR IGNORE INTO items (id, section_id, source, name, categories, catalog_version, deleted) VALUES
  ('pl-50-cal-machine-gun', 'plans', 'catalog', 'Plan: .50 Cal Machine Gun', '["weapons"]', '2026.11.16.4', 0),
  ('pl-10mm-pistol', 'plans', 'catalog', 'Plan: 10mm Pistol', '["weapons"]', '2026.11.16.4', 0),
  ('pl-alien-blaster', 'plans', 'catalog', 'Plan: Alien Blaster', '["weapons"]', '2026.11.16.4', 0),
  ('pl-alien-disintegrator', 'plans', 'catalog', 'Plan: Alien Disintegrator', '["weapons"]', '2026.11.16.4', 0),
  ('pl-apocalyptic-farmer-headwear', 'plans', 'catalog', 'Plan: Apocalyptic Farmer Headwear', '["armor"]', '2026.11.16.4', 0),
  ('pl-apocalyptic-farmer-outfit', 'plans', 'catalog', 'Plan: Apocalyptic Farmer Outfit', '["armor"]', '2026.11.16.4', 0),
  ('pl-arctic-marine-armor-helmet', 'plans', 'catalog', 'Plan: Arctic Marine Armor Helmet', '["armor"]', '2026.11.16.4', 0),
  ('pl-assaultron-blade', 'plans', 'catalog', 'Plan: Assaultron Blade', '["weapons"]', '2026.11.16.4', 0),
  ('pl-auto-grenade-launcher', 'plans', 'catalog', 'Plan: Auto Grenade Launcher', '["weapons"]', '2026.11.16.4', 0),
  ('pl-baseball-bat', 'plans', 'catalog', 'Plan: Baseball Bat', '["weapons"]', '2026.11.16.4', 0),
  ('pl-bear-arm', 'plans', 'catalog', 'Plan: Bear Arm', '["weapons"]', '2026.11.16.4', 0),
  ('pl-blackpowder-pistol', 'plans', 'catalog', 'Plan: Blackpowder Pistol', '["weapons"]', '2026.11.16.4', 0),
  ('pl-blackpowder-rifle', 'plans', 'catalog', 'Plan: Blackpowder Rifle', '["weapons"]', '2026.11.16.4', 0),
  ('pl-blue-devil-outfit', 'plans', 'catalog', 'Plan: Blue Devil Outfit', '["armor"]', '2026.11.16.4', 0),
  ('pl-blue-devil-pelt-hood', 'plans', 'catalog', 'Plan: Blue Devil Pelt Hood', '["armor"]', '2026.11.16.4', 0),
  ('pl-blue-ridge-scout-helmet', 'plans', 'catalog', 'Plan: Blue Ridge Scout Helmet', '["armor"]', '2026.11.16.4', 0),
  ('pl-blue-ridge-scout-outfit', 'plans', 'catalog', 'Plan: Blue Ridge Scout Outfit', '["armor"]', '2026.11.16.4', 0),
  ('pl-bone-chill-skull-mask', 'plans', 'catalog', 'Plan: Bone Chill Skull Mask', '["armor"]', '2026.11.16.4', 0),
  ('pl-bow', 'plans', 'catalog', 'Plan: Bow', '["weapons"]', '2026.11.16.4', 0),
  ('pl-bowie-knife', 'plans', 'catalog', 'Plan: Bowie Knife', '["weapons"]', '2026.11.16.4', 0),
  ('pl-boxing-glove', 'plans', 'catalog', 'Plan: Boxing Glove', '["weapons"]', '2026.11.16.4', 0),
  ('pl-broadsider', 'plans', 'catalog', 'Plan: Broadsider', '["weapons"]', '2026.11.16.4', 0),
  ('pl-brotherhood-civvies', 'plans', 'catalog', 'Plan: Brotherhood Civvies', '["armor"]', '2026.11.16.4', 0),
  ('pl-brotherhood-recon-helmet', 'plans', 'catalog', 'Plan: Brotherhood Recon Helmet', '["armor"]', '2026.11.16.4', 0),
  ('pl-burnt-vault-chemist-coat', 'plans', 'catalog', 'Plan: Burnt Vault Chemist Coat', '["armor"]', '2026.11.16.4', 0),
  ('pl-burnt-vault-lab-coat', 'plans', 'catalog', 'Plan: Burnt Vault Lab Coat', '["armor"]', '2026.11.16.4', 0),
  ('pl-centurion-helmet', 'plans', 'catalog', 'Plan: Centurion Helmet', '["armor"]', '2026.11.16.4', 0),
  ('pl-chinese-officer-sword', 'plans', 'catalog', 'Plan: Chinese Officer Sword', '["weapons"]', '2026.11.16.4', 0),
  ('pl-chinese-stealth-helmet', 'plans', 'catalog', 'Plan: Chinese Stealth Helmet', '["armor"]', '2026.11.16.4', 0),
  ('pl-civil-engineer-armor-helmet', 'plans', 'catalog', 'Plan: Civil Engineer Armor Helmet', '["armor"]', '2026.11.16.4', 0),
  ('pl-civil-engineer-underarmor', 'plans', 'catalog', 'Plan: Civil Engineer Underarmor', '["armor"]', '2026.11.16.4', 0),
  ('pl-civil-war-era-dress', 'plans', 'catalog', 'Plan: Civil War Era Dress', '["armor"]', '2026.11.16.4', 0),
  ('pl-civil-war-era-suit', 'plans', 'catalog', 'Plan: Civil War Era Suit', '["armor"]', '2026.11.16.4', 0),
  ('pl-civil-war-era-top-hat', 'plans', 'catalog', 'Plan: Civil War Era Top Hat', '["armor"]', '2026.11.16.4', 0),
  ('pl-combat-shotgun', 'plans', 'catalog', 'Plan: Combat Shotgun', '["weapons"]', '2026.11.16.4', 0),
  ('pl-compound-bow', 'plans', 'catalog', 'Plan: Compound Bow', '["weapons"]', '2026.11.16.4', 0),
  ('pl-confederate-hat', 'plans', 'catalog', 'Plan: Confederate Hat', '["armor"]', '2026.11.16.4', 0),
  ('pl-confederate-uniform', 'plans', 'catalog', 'Plan: Confederate Uniform', '["armor"]', '2026.11.16.4', 0),
  ('pl-costume-witch-hat', 'plans', 'catalog', 'Plan: Costume Witch Hat', '["armor"]', '2026.11.16.4', 0),
  ('pl-cowboy-chaps', 'plans', 'catalog', 'Plan: Cowboy Chaps', '["armor"]', '2026.11.16.4', 0),
  ('pl-cowboy-duster', 'plans', 'catalog', 'Plan: Cowboy Duster', '["armor"]', '2026.11.16.4', 0),
  ('pl-cowboy-hat', 'plans', 'catalog', 'Plan: Cowboy Hat', '["armor"]', '2026.11.16.4', 0),
  ('pl-crossbow', 'plans', 'catalog', 'Plan: Crossbow', '["weapons"]', '2026.11.16.4', 0),
  ('pl-crude-skull-mask', 'plans', 'catalog', 'Plan: Crude Skull Mask', '["armor"]', '2026.11.16.4', 0),
  ('pl-cryolator', 'plans', 'catalog', 'Plan: Cryolator', '["weapons"]', '2026.11.16.4', 0),
  ('pl-cryptid-hunter-boonie-hat', 'plans', 'catalog', 'Plan: Cryptid Hunter Boonie Hat', '["armor"]', '2026.11.16.4', 0),
  ('pl-cultist-adept-hood', 'plans', 'catalog', 'Plan: Cultist Adept Hood', '["armor"]', '2026.11.16.4', 0),
  ('pl-cultist-adept-robes', 'plans', 'catalog', 'Plan: Cultist Adept Robes', '["armor"]', '2026.11.16.4', 0),
  ('pl-cultist-blade', 'plans', 'catalog', 'Plan: Cultist Blade', '["weapons"]', '2026.11.16.4', 0),
  ('pl-cultist-dagger', 'plans', 'catalog', 'Plan: Cultist Dagger', '["weapons"]', '2026.11.16.4', 0),
  ('pl-cultist-enlightened-hood', 'plans', 'catalog', 'Plan: Cultist Enlightened Hood', '["armor"]', '2026.11.16.4', 0),
  ('pl-cultist-enlightened-robes', 'plans', 'catalog', 'Plan: Cultist Enlightened Robes', '["armor"]', '2026.11.16.4', 0),
  ('pl-cultist-eventide-hood', 'plans', 'catalog', 'Plan: Cultist Eventide Hood', '["armor"]', '2026.11.16.4', 0),
  ('pl-cultist-eventide-robes', 'plans', 'catalog', 'Plan: Cultist Eventide Robes', '["armor"]', '2026.11.16.4', 0),
  ('pl-cultist-incarnate-helmet', 'plans', 'catalog', 'Plan: Cultist Incarnate Helmet', '["armor"]', '2026.11.16.4', 0),
  ('pl-cultist-monarch-mask', 'plans', 'catalog', 'Plan: Cultist Monarch Mask', '["armor"]', '2026.11.16.4', 0),
  ('pl-cultist-monarch-outfit', 'plans', 'catalog', 'Plan: Cultist Monarch Outfit', '["armor"]', '2026.11.16.4', 0),
  ('pl-cultist-neophyte-hood', 'plans', 'catalog', 'Plan: Cultist Neophyte Hood', '["armor"]', '2026.11.16.4', 0),
  ('pl-cultist-neophyte-robes', 'plans', 'catalog', 'Plan: Cultist Neophyte Robes', '["armor"]', '2026.11.16.4', 0),
  ('pl-death-tambo', 'plans', 'catalog', 'Plan: Death Tambo', '["weapons"]', '2026.11.16.4', 0),
  ('pl-deathclaw-skin-outfit', 'plans', 'catalog', 'Plan: Deathclaw Skin Outfit', '["armor"]', '2026.11.16.4', 0),
  ('pl-deathclaw-tamer-hat', 'plans', 'catalog', 'Plan: Deathclaw Tamer Hat', '["armor"]', '2026.11.16.4', 0),
  ('pl-deathclaw-tamer-outfit', 'plans', 'catalog', 'Plan: Deathclaw Tamer Outfit', '["armor"]', '2026.11.16.4', 0),
  ('pl-deputy-s-hat', 'plans', 'catalog', 'Plan: Deputy''s Hat', '["armor"]', '2026.11.16.4', 0),
  ('pl-enforcer-s-outfit', 'plans', 'catalog', 'Plan: Enforcer''s Outfit', '["armor"]', '2026.11.16.4', 0),
  ('pl-executioner-mask', 'plans', 'catalog', 'Plan: Executioner Mask', '["armor"]', '2026.11.16.4', 0),
  ('pl-fatman', 'plans', 'catalog', 'Plan: Fatman', '["weapons"]', '2026.11.16.4', 0),
  ('pl-fire-axe', 'plans', 'catalog', 'Plan: Fire Axe', '["weapons"]', '2026.11.16.4', 0),
  ('pl-flannel-shirt-and-jeans', 'plans', 'catalog', 'Plan: Flannel Shirt and Jeans', '["armor"]', '2026.11.16.4', 0),
  ('pl-flare-gun', 'plans', 'catalog', 'Plan: Flare Gun', '["weapons"]', '2026.11.16.4', 0),
  ('pl-flower-crown-candykill', 'plans', 'catalog', 'Plan: Flower Crown - Candykill', '["armor"]', '2026.11.16.4', 0),
  ('pl-flower-crown-carnal-weeper', 'plans', 'catalog', 'Plan: Flower Crown - Carnal Weeper', '["armor"]', '2026.11.16.4', 0),
  ('pl-flower-crown-crystalcup', 'plans', 'catalog', 'Plan: Flower Crown - Crystalcup', '["armor"]', '2026.11.16.4', 0),
  ('pl-flower-crown-embergold', 'plans', 'catalog', 'Plan: Flower Crown - Embergold', '["armor"]', '2026.11.16.4', 0),
  ('pl-flower-crown-gigablossom', 'plans', 'catalog', 'Plan: Flower Crown - Gigablossom', '["armor"]', '2026.11.16.4', 0),
  ('pl-flower-crown-glorybell', 'plans', 'catalog', 'Plan: Flower Crown - Glorybell', '["armor"]', '2026.11.16.4', 0),
  ('pl-flower-crown-green-invader', 'plans', 'catalog', 'Plan: Flower Crown - Green Invader', '["armor"]', '2026.11.16.4', 0),
  ('pl-flower-crown-radlily', 'plans', 'catalog', 'Plan: Flower Crown - Radlily', '["armor"]', '2026.11.16.4', 0),
  ('pl-flower-crown-seesprout', 'plans', 'catalog', 'Plan: Flower Crown - Seesprout', '["armor"]', '2026.11.16.4', 0),
  ('pl-flower-crown-starlace', 'plans', 'catalog', 'Plan: Flower Crown - Starlace', '["armor"]', '2026.11.16.4', 0),
  ('pl-flower-suit', 'plans', 'catalog', 'Plan: Flower Suit', '["armor"]', '2026.11.16.4', 0),
  ('pl-flower-printed-sundress', 'plans', 'catalog', 'Plan: Flower-Printed Sundress', '["armor"]', '2026.11.16.4', 0),
  ('pl-gatling-laser', 'plans', 'catalog', 'Plan: Gatling Laser', '["weapons"]', '2026.11.16.4', 0),
  ('pl-gatling-plasma', 'plans', 'catalog', 'Plan: Gatling Plasma', '["weapons"]', '2026.11.16.4', 0),
  ('pl-gauss-rifle', 'plans', 'catalog', 'Plan: Gauss Rifle', '["weapons"]', '2026.11.16.4', 0),
  ('pl-ghillie-suit', 'plans', 'catalog', 'Plan: Ghillie Suit', '["armor"]', '2026.11.16.4', 0),
  ('pl-ghillie-suit-hood', 'plans', 'catalog', 'Plan: Ghillie Suit Hood', '["armor"]', '2026.11.16.4', 0),
  ('pl-gladiator-mask', 'plans', 'catalog', 'Plan: Gladiator Mask', '["armor"]', '2026.11.16.4', 0),
  ('pl-glowing-skeleton-costume', 'plans', 'catalog', 'Plan: Glowing Skeleton Costume', '["armor"]', '2026.11.16.4', 0),
  ('pl-glowing-skeleton-hood', 'plans', 'catalog', 'Plan: Glowing Skeleton Hood', '["armor"]', '2026.11.16.4', 0),
  ('pl-golf-club', 'plans', 'catalog', 'Plan: Golf Club', '["weapons"]', '2026.11.16.4', 0),
  ('pl-guitar-sword', 'plans', 'catalog', 'Plan: Guitar Sword', '["weapons"]', '2026.11.16.4', 0),
  ('pl-gulper-skin-hood', 'plans', 'catalog', 'Plan: Gulper Skin Hood', '["armor"]', '2026.11.16.4', 0),
  ('pl-gulper-skin-outfit', 'plans', 'catalog', 'Plan: Gulper Skin Outfit', '["armor"]', '2026.11.16.4', 0),
  ('pl-gulper-smacker', 'plans', 'catalog', 'Plan: Gulper Smacker', '["weapons"]', '2026.11.16.4', 0),
  ('pl-gulper-smacker-chain-wrapped', 'plans', 'catalog', 'Plan: Gulper Smacker Chain-Wrapped', '["weaponmods"]', '2026.11.16.4', 0),
  ('pl-gulper-smacker-sharp', 'plans', 'catalog', 'Plan: Gulper Smacker Sharp', '["weaponmods"]', '2026.11.16.4', 0),
  ('pl-gulper-smacker-spiked', 'plans', 'catalog', 'Plan: Gulper Smacker Spiked', '["weaponmods"]', '2026.11.16.4', 0),
  ('pl-halloween-skull-mask', 'plans', 'catalog', 'Plan: Halloween Skull Mask', '["armor"]', '2026.11.16.4', 0),
  ('pl-hammered-skull-mask', 'plans', 'catalog', 'Plan: Hammered Skull Mask', '["armor"]', '2026.11.16.4', 0),
  ('pl-harness', 'plans', 'catalog', 'Plan: Harness', '["armor"]', '2026.11.16.4', 0),
  ('pl-harpoon-gun', 'plans', 'catalog', 'Plan: Harpoon Gun', '["weapons"]', '2026.11.16.4', 0),
  ('pl-hazmat-suit', 'plans', 'catalog', 'Plan: HazMat Suit', '["armor"]', '2026.11.16.4', 0),
  ('pl-hazmat-suit-pink', 'plans', 'catalog', 'Plan: Hazmat Suit - Pink', '["armor"]', '2026.11.16.4', 0),
  ('pl-hazmat-suit-teal', 'plans', 'catalog', 'Plan: Hazmat Suit - Teal', '["armor"]', '2026.11.16.4', 0),
  ('pl-hog-splitter', 'plans', 'catalog', 'Plan: Hog Splitter', '["weapons"]', '2026.11.16.4', 0),
  ('pl-hunter-s-hanbok-outfit', 'plans', 'catalog', 'Plan: Hunter''s Hanbok Outfit', '["armor"]', '2026.11.16.4', 0),
  ('pl-insurgent-hat', 'plans', 'catalog', 'Plan: Insurgent Hat', '["armor"]', '2026.11.16.4', 0),
  ('pl-insurgent-outfit', 'plans', 'catalog', 'Plan: Insurgent Outfit', '["armor"]', '2026.11.16.4', 0),
  ('pl-jitterbug-judy-outfit', 'plans', 'catalog', 'Plan: Jitterbug Judy Outfit', '["armor"]', '2026.11.16.4', 0),
  ('pl-knuckles', 'plans', 'catalog', 'Plan: Knuckles', '["weapons"]', '2026.11.16.4', 0),
  ('pl-lead-pipe', 'plans', 'catalog', 'Plan: Lead Pipe', '["weapons"]', '2026.11.16.4', 0),
  ('pl-lederhosen-outfit', 'plans', 'catalog', 'Plan: Lederhosen Outfit', '["armor"]', '2026.11.16.4', 0),
  ('pl-lederhosen-outfit-hat', 'plans', 'catalog', 'Plan: Lederhosen Outfit Hat', '["armor"]', '2026.11.16.4', 0),
  ('pl-light-machine-gun-bruising-stock', 'plans', 'catalog', 'Plan: Light Machine Gun Bruising Stock', '["weaponmods"]', '2026.11.16.4', 0),
  ('pl-light-machine-gun-large-magazine', 'plans', 'catalog', 'Plan: Light Machine Gun Large Magazine', '["weaponmods"]', '2026.11.16.4', 0),
  ('pl-light-machine-gun-long-barrel', 'plans', 'catalog', 'Plan: Light Machine Gun Long Barrel', '["weaponmods"]', '2026.11.16.4', 0),
  ('pl-light-machine-gun-perforating-magazine', 'plans', 'catalog', 'Plan: Light Machine Gun Perforating Magazine', '["weaponmods"]', '2026.11.16.4', 0),
  ('pl-light-machine-gun-stabilized-stock', 'plans', 'catalog', 'Plan: Light Machine Gun Stabilized Stock', '["weaponmods"]', '2026.11.16.4', 0),
  ('pl-long-johns', 'plans', 'catalog', 'Plan: Long Johns', '["armor"]', '2026.11.16.4', 0),
  ('pl-m79-grenade-launcher', 'plans', 'catalog', 'Plan: M79 Grenade Launcher', '["weapons"]', '2026.11.16.4', 0),
  ('pl-makeshift-ronin-helmet', 'plans', 'catalog', 'Plan: Makeshift Ronin Helmet', '["armor"]', '2026.11.16.4', 0),
  ('pl-marine-armor-helmet', 'plans', 'catalog', 'Plan: Marine Armor Helmet', '["armor"]', '2026.11.16.4', 0),
  ('pl-marine-tactical-helmet', 'plans', 'catalog', 'Plan: Marine Tactical Helmet', '["armor"]', '2026.11.16.4', 0),
  ('pl-marine-wetsuit', 'plans', 'catalog', 'Plan: Marine Wetsuit', '["armor"]', '2026.11.16.4', 0),
  ('pl-meat-cleaver', 'plans', 'catalog', 'Plan: Meat Cleaver', '["weapons"]', '2026.11.16.4', 0),
  ('pl-meat-hook', 'plans', 'catalog', 'Plan: Meat Hook', '["weapons"]', '2026.11.16.4', 0),
  ('pl-mercenary-outfit', 'plans', 'catalog', 'Plan: Mercenary Outfit', '["armor"]', '2026.11.16.4', 0),
  ('pl-milkman-hat', 'plans', 'catalog', 'Plan: Milkman Hat', '["armor"]', '2026.11.16.4', 0),
  ('pl-milkman-outfit', 'plans', 'catalog', 'Plan: Milkman Outfit', '["armor"]', '2026.11.16.4', 0),
  ('pl-minigun', 'plans', 'catalog', 'Plan: Minigun', '["weapons"]', '2026.11.16.4', 0),
  ('pl-missile-launcher', 'plans', 'catalog', 'Plan: Missile Launcher', '["weapons"]', '2026.11.16.4', 0),
  ('pl-mole-miner-gauntlet', 'plans', 'catalog', 'Plan: Mole Miner Gauntlet', '["weapons"]', '2026.11.16.4', 0),
  ('pl-mr-handy-buzz-blade', 'plans', 'catalog', 'Plan: Mr. Handy Buzz Blade', '["weapons"]', '2026.11.16.4', 0),
  ('pl-muni-drudger-outfit', 'plans', 'catalog', 'Plan: Muni Drudger Outfit', '["armor"]', '2026.11.16.4', 0),
  ('pl-muni-operator-outfit', 'plans', 'catalog', 'Plan: Muni Operator Outfit', '["armor"]', '2026.11.16.4', 0),
  ('pl-muni-worker-outfit', 'plans', 'catalog', 'Plan: Muni Worker Outfit', '["armor"]', '2026.11.16.4', 0),
  ('pl-nuclear-winter-beanie', 'plans', 'catalog', 'Plan: Nuclear Winter Beanie', '["armor"]', '2026.11.16.4', 0),
  ('pl-nuclear-winter-letterman-jacket', 'plans', 'catalog', 'Plan: Nuclear Winter Letterman Jacket', '["armor"]', '2026.11.16.4', 0),
  ('pl-nuka-world-cowboy-duster', 'plans', 'catalog', 'Plan: Nuka-World Cowboy Duster', '["armor"]', '2026.11.16.4', 0),
  ('pl-nuka-world-cowboy-hat', 'plans', 'catalog', 'Plan: Nuka-World Cowboy Hat', '["armor"]', '2026.11.16.4', 0),
  ('pl-ogua-hunter-hood', 'plans', 'catalog', 'Plan: Ogua Hunter Hood', '["armor"]', '2026.11.16.4', 0),
  ('pl-ogua-hunter-outfit', 'plans', 'catalog', 'Plan: Ogua Hunter Outfit', '["armor"]', '2026.11.16.4', 0),
  ('pl-pepper-shaker', 'plans', 'catalog', 'Plan: Pepper Shaker', '["weapons"]', '2026.11.16.4', 0),
  ('pl-pickaxe', 'plans', 'catalog', 'Plan: Pickaxe', '["weapons"]', '2026.11.16.4', 0),
  ('pl-pint-sized-phantom-outfit', 'plans', 'catalog', 'Plan: Pint-Sized Phantom Outfit', '["armor"]', '2026.11.16.4', 0),
  ('pl-pint-sized-slasher-hat-blue', 'plans', 'catalog', 'Plan: Pint-Sized Slasher Hat - Blue', '["armor"]', '2026.11.16.4', 0),
  ('pl-pint-sized-slasher-hat-green', 'plans', 'catalog', 'Plan: Pint-Sized Slasher Hat - Green', '["armor"]', '2026.11.16.4', 0),
  ('pl-pint-sized-slasher-hat-orange', 'plans', 'catalog', 'Plan: Pint-Sized Slasher Hat - Orange', '["armor"]', '2026.11.16.4', 0),
  ('pl-pint-sized-slasher-hat-red', 'plans', 'catalog', 'Plan: Pint-Sized Slasher Hat - Red', '["armor"]', '2026.11.16.4', 0),
  ('pl-pipe-wrench', 'plans', 'catalog', 'Plan: Pipe Wrench', '["weapons"]', '2026.11.16.4', 0),
  ('pl-pitchfork', 'plans', 'catalog', 'Plan: Pitchfork', '["weapons"]', '2026.11.16.4', 0),
  ('pl-pool-cue', 'plans', 'catalog', 'Plan: Pool Cue', '["weapons"]', '2026.11.16.4', 0),
  ('pl-power-fist', 'plans', 'catalog', 'Plan: Power Fist', '["weapons"]', '2026.11.16.4', 0),
  ('pl-rad-skull-rider-helmet', 'plans', 'catalog', 'Plan: Rad Skull Rider Helmet', '["armor"]', '2026.11.16.4', 0),
  ('pl-raider-leathers', 'plans', 'catalog', 'Plan: Raider Leathers', '["armor"]', '2026.11.16.4', 0),
  ('pl-railway-rifle', 'plans', 'catalog', 'Plan: Railway Rifle', '["weapons"]', '2026.11.16.4', 0),
  ('pl-redcoat-hat', 'plans', 'catalog', 'Plan: Redcoat Hat', '["armor"]', '2026.11.16.4', 0),
  ('pl-redcoat-outfit', 'plans', 'catalog', 'Plan: Redcoat Outfit', '["armor"]', '2026.11.16.4', 0),
  ('pl-responders-padded-jacket', 'plans', 'catalog', 'Plan: Responders'' Padded Jacket', '["armor"]', '2026.11.16.4', 0),
  ('pl-ripper', 'plans', 'catalog', 'Plan: Ripper', '["weapons"]', '2026.11.16.4', 0),
  ('pl-road-leathers', 'plans', 'catalog', 'Plan: Road Leathers', '["armor"]', '2026.11.16.4', 0),
  ('pl-rolling-pin', 'plans', 'catalog', 'Plan: Rolling Pin', '["weapons"]', '2026.11.16.4', 0),
  ('pl-rust-raider-heavy-outfit', 'plans', 'catalog', 'Plan: Rust Raider Heavy Outfit', '["armor"]', '2026.11.16.4', 0),
  ('pl-rust-raider-light-outfit', 'plans', 'catalog', 'Plan: Rust Raider Light Outfit', '["armor"]', '2026.11.16.4', 0),
  ('pl-rust-raider-medium-outfit', 'plans', 'catalog', 'Plan: Rust Raider Medium Outfit', '["armor"]', '2026.11.16.4', 0),
  ('pl-saltwater-taffy-outfit', 'plans', 'catalog', 'Plan: Saltwater Taffy Outfit', '["armor"]', '2026.11.16.4', 0),
  ('pl-seasoned-survivor-outfit', 'plans', 'catalog', 'Plan: Seasoned Survivor Outfit', '["armor"]', '2026.11.16.4', 0),
  ('pl-secret-service-helmet', 'plans', 'catalog', 'Plan: Secret Service Helmet', '["armor"]', '2026.11.16.4', 0),
  ('pl-sheepsquatch-club', 'plans', 'catalog', 'Plan: Sheepsquatch Club', '["weapons"]', '2026.11.16.4', 0),
  ('pl-sheepsquatch-shard', 'plans', 'catalog', 'Plan: Sheepsquatch Shard', '["weapons"]', '2026.11.16.4', 0),
  ('pl-sheepsquatch-staff', 'plans', 'catalog', 'Plan: Sheepsquatch Staff', '["weapons"]', '2026.11.16.4', 0),
  ('pl-shenandoah-t-shirt-and-jeans', 'plans', 'catalog', 'Plan: Shenandoah T-Shirt and Jeans', '["armor"]', '2026.11.16.4', 0),
  ('pl-shepherd-s-crook', 'plans', 'catalog', 'Plan: Shepherd''s Crook', '["weapons"]', '2026.11.16.4', 0),
  ('pl-sheriff-s-hat', 'plans', 'catalog', 'Plan: Sheriff''s Hat', '["armor"]', '2026.11.16.4', 0),
  ('pl-shishkebab', 'plans', 'catalog', 'Plan: Shishkebab', '["weapons"]', '2026.11.16.4', 0),
  ('pl-sickle', 'plans', 'catalog', 'Plan: Sickle', '["weapons"]', '2026.11.16.4', 0),
  ('pl-single-action-revolver', 'plans', 'catalog', 'Plan: Single-Action Revolver', '["weapons"]', '2026.11.16.4', 0),
  ('pl-ski-sword', 'plans', 'catalog', 'Plan: Ski Sword', '["weapons"]', '2026.11.16.4', 0),
  ('pl-sledge-hammer', 'plans', 'catalog', 'Plan: Sledge Hammer', '["weapons"]', '2026.11.16.4', 0),
  ('pl-snake-wrangler-hat', 'plans', 'catalog', 'Plan: Snake Wrangler Hat', '["armor"]', '2026.11.16.4', 0),
  ('pl-snake-wrangler-outfit', 'plans', 'catalog', 'Plan: Snake Wrangler Outfit', '["armor"]', '2026.11.16.4', 0),
  ('pl-socialite-outfit', 'plans', 'catalog', 'Plan: Socialite Outfit', '["armor"]', '2026.11.16.4', 0),
  ('pl-spear', 'plans', 'catalog', 'Plan: Spear', '["weapons"]', '2026.11.16.4', 0),
  ('pl-spectacular-performer-s-headwear', 'plans', 'catalog', 'Plan: Spectacular Performer''s Headwear', '["armor"]', '2026.11.16.4', 0),
  ('pl-spectacular-performer-s-outfit', 'plans', 'catalog', 'Plan: Spectacular Performer''s Outfit', '["armor"]', '2026.11.16.4', 0),
  ('pl-spooky-scarecrow-headpiece', 'plans', 'catalog', 'Plan: Spooky Scarecrow Headpiece', '["armor"]', '2026.11.16.4', 0),
  ('pl-spooky-scarecrow-outfit', 'plans', 'catalog', 'Plan: Spooky Scarecrow Outfit', '["armor"]', '2026.11.16.4', 0),
  ('pl-submachine-gun', 'plans', 'catalog', 'Plan: Submachine Gun', '["weapons"]', '2026.11.16.4', 0),
  ('pl-submachine-gun-scorched-killer-s-receiver', 'plans', 'catalog', 'Plan: Submachine Gun Scorched Killer''s Receiver', '["weaponmods"]', '2026.11.16.4', 0),
  ('pl-sunburst-sequin-dress', 'plans', 'catalog', 'Plan: Sunburst Sequin Dress', '["armor"]', '2026.11.16.4', 0),
  ('pl-super-sledge', 'plans', 'catalog', 'Plan: Super Sledge', '["weapons"]', '2026.11.16.4', 0),
  ('pl-switchblade', 'plans', 'catalog', 'Plan: Switchblade', '["weapons"]', '2026.11.16.4', 0),
  ('pl-tesla-rifle', 'plans', 'catalog', 'Plan: Tesla Rifle', '["weapons"]', '2026.11.16.4', 0),
  ('pl-the-fixer', 'plans', 'catalog', 'Plan: The Fixer', '["weapons"]', '2026.11.16.4', 0),
  ('pl-tinkerer-s-goggles', 'plans', 'catalog', 'Plan: Tinkerer''s Goggles', '["armor"]', '2026.11.16.4', 0),
  ('pl-tinkerer-s-overalls', 'plans', 'catalog', 'Plan: Tinkerer''s Overalls', '["armor"]', '2026.11.16.4', 0),
  ('pl-tire-iron', 'plans', 'catalog', 'Plan: Tire Iron', '["weapons"]', '2026.11.16.4', 0),
  ('pl-tomahawk', 'plans', 'catalog', 'Plan: Tomahawk', '["weapons"]', '2026.11.16.4', 0),
  ('pl-treasure-hunter-outfit', 'plans', 'catalog', 'Plan: Treasure Hunter Outfit', '["armor"]', '2026.11.16.4', 0),
  ('pl-treasure-hunter-outfit-hat', 'plans', 'catalog', 'Plan: Treasure Hunter Outfit Hat', '["armor"]', '2026.11.16.4', 0),
  ('pl-trench-runner-s-coat', 'plans', 'catalog', 'Plan: Trench Runner''s Coat', '["armor"]', '2026.11.16.4', 0),
  ('pl-trench-runner-s-hood', 'plans', 'catalog', 'Plan: Trench Runner''s Hood', '["armor"]', '2026.11.16.4', 0),
  ('pl-trucker-uniform', 'plans', 'catalog', 'Plan: Trucker Uniform', '["armor"]', '2026.11.16.4', 0),
  ('pl-ultracite-gatling-laser', 'plans', 'catalog', 'Plan: Ultracite Gatling Laser', '["weapons"]', '2026.11.16.4', 0),
  ('pl-umbrella-hat', 'plans', 'catalog', 'Plan: Umbrella Hat', '["armor"]', '2026.11.16.4', 0),
  ('pl-undershirt-jeans', 'plans', 'catalog', 'Plan: Undershirt & Jeans', '["armor"]', '2026.11.16.4', 0),
  ('pl-union-hat', 'plans', 'catalog', 'Plan: Union Hat', '["armor"]', '2026.11.16.4', 0),
  ('pl-union-helmet', 'plans', 'catalog', 'Plan: Union Helmet', '["armor"]', '2026.11.16.4', 0),
  ('pl-union-uniform', 'plans', 'catalog', 'Plan: Union Uniform', '["armor"]', '2026.11.16.4', 0),
  ('pl-vault-51-jumpsuit', 'plans', 'catalog', 'Plan: Vault 51 Jumpsuit', '["armor"]', '2026.11.16.4', 0),
  ('pl-vault-63-burnt-jumpsuit', 'plans', 'catalog', 'Plan: Vault 63 Burnt Jumpsuit', '["armor"]', '2026.11.16.4', 0),
  ('pl-vault-63-hazmat-suit', 'plans', 'catalog', 'Plan: Vault 63 Hazmat Suit', '["armor"]', '2026.11.16.4', 0),
  ('pl-vault-63-recon-helmet', 'plans', 'catalog', 'Plan: Vault 63 Recon Helmet', '["armor"]', '2026.11.16.4', 0),
  ('pl-vault-63-recon-outfit', 'plans', 'catalog', 'Plan: Vault 63 Recon Outfit', '["armor"]', '2026.11.16.4', 0),
  ('pl-vault-63-riot-control-helmet', 'plans', 'catalog', 'Plan: Vault 63 Riot Control Helmet', '["armor"]', '2026.11.16.4', 0),
  ('pl-vault-63-riot-control-outfit', 'plans', 'catalog', 'Plan: Vault 63 Riot Control Outfit', '["armor"]', '2026.11.16.4', 0),
  ('pl-vault-63-security-helmet', 'plans', 'catalog', 'Plan: Vault 63 Security Helmet', '["armor"]', '2026.11.16.4', 0),
  ('pl-vault-63-security-outfit', 'plans', 'catalog', 'Plan: Vault 63 Security Outfit', '["armor"]', '2026.11.16.4', 0),
  ('pl-vault-76-jumpsuit', 'plans', 'catalog', 'Plan: Vault 76 Jumpsuit', '["armor"]', '2026.11.16.4', 0),
  ('pl-vault-94-jumpsuit', 'plans', 'catalog', 'Plan: Vault 94 Jumpsuit', '["armor"]', '2026.11.16.4', 0),
  ('pl-vault-tec-university-jumpsuit', 'plans', 'catalog', 'Plan: Vault Tec University Jumpsuit', '["armor"]', '2026.11.16.4', 0),
  ('pl-vault-tec-jumpsuit', 'plans', 'catalog', 'Plan: Vault-Tec Jumpsuit', '["armor"]', '2026.11.16.4', 0),
  ('pl-vera-s-outfit', 'plans', 'catalog', 'Plan: Vera''s Outfit', '["armor"]', '2026.11.16.4', 0),
  ('pl-walking-cane', 'plans', 'catalog', 'Plan: Walking Cane', '["weapons"]', '2026.11.16.4', 0),
  ('pl-war-drum', 'plans', 'catalog', 'Plan: War Drum', '["weapons"]', '2026.11.16.4', 0),
  ('pl-wasteland-florist-apron', 'plans', 'catalog', 'Plan: Wasteland Florist Apron', '["armor"]', '2026.11.16.4', 0),
  ('pl-wasteland-florist-sunhat', 'plans', 'catalog', 'Plan: Wasteland Florist Sunhat', '["armor"]', '2026.11.16.4', 0);
INSERT OR IGNORE INTO item_state (item_id, qty_want, updated_at) SELECT id, 1, datetime('now') FROM items WHERE section_id = 'plans' AND catalog_version = '2026.11.16.4';
UPDATE items SET plan_id = 'pl-apocalyptic-farmer-headwear' WHERE id = 'ap-apocalyptic-farmer-headwear';
UPDATE items SET plan_id = 'pl-apocalyptic-farmer-outfit' WHERE id = 'ap-apocalyptic-farmer-outfit';
UPDATE items SET plan_id = 'pl-arctic-marine-armor-helmet' WHERE id = 'ap-arctic-marine-armor-helmet';
UPDATE items SET plan_id = 'pl-blue-devil-outfit' WHERE id = 'ap-blue-devil-outfit';
UPDATE items SET plan_id = 'pl-blue-devil-pelt-hood' WHERE id = 'ap-blue-devil-pelt-hood';
UPDATE items SET plan_id = 'pl-blue-ridge-scout-helmet' WHERE id = 'ap-blue-ridge-scout-helmet';
UPDATE items SET plan_id = 'pl-blue-ridge-scout-outfit' WHERE id = 'ap-blue-ridge-scout-outfit';
UPDATE items SET plan_id = 'pl-bone-chill-skull-mask' WHERE id = 'ap-bone-chill-skull-mask';
UPDATE items SET plan_id = 'pl-brotherhood-civvies' WHERE id = 'ap-brotherhood-civvies';
UPDATE items SET plan_id = 'pl-brotherhood-recon-helmet' WHERE id = 'ap-brotherhood-recon-helmet';
UPDATE items SET plan_id = 'pl-burnt-vault-chemist-coat' WHERE id = 'ap-burnt-vault-chemist-coat';
UPDATE items SET plan_id = 'pl-burnt-vault-lab-coat' WHERE id = 'ap-burnt-vault-lab-coat';
UPDATE items SET plan_id = 'pl-centurion-helmet' WHERE id = 'ap-centurion-helmet';
UPDATE items SET plan_id = 'pl-chinese-stealth-helmet' WHERE id = 'ap-chinese-stealth-helmet';
UPDATE items SET plan_id = 'pl-civil-engineer-armor-helmet' WHERE id = 'ap-civil-engineer-armor-helmet';
UPDATE items SET plan_id = 'pl-civil-war-era-dress' WHERE id = 'ap-civil-war-era-dress';
UPDATE items SET plan_id = 'pl-civil-war-era-suit' WHERE id = 'ap-civil-war-era-suit';
UPDATE items SET plan_id = 'pl-civil-war-era-top-hat' WHERE id = 'ap-civil-war-era-top-hat';
UPDATE items SET plan_id = 'pl-confederate-hat' WHERE id = 'ap-confederate-hat';
UPDATE items SET plan_id = 'pl-confederate-uniform' WHERE id = 'ap-confederate-uniform';
UPDATE items SET plan_id = 'pl-cowboy-chaps' WHERE id = 'ap-cowboy-chaps';
UPDATE items SET plan_id = 'pl-cowboy-duster' WHERE id = 'ap-cowboy-duster';
UPDATE items SET plan_id = 'pl-cowboy-hat' WHERE id = 'ap-cowboy-hat';
UPDATE items SET plan_id = 'pl-crude-skull-mask' WHERE id = 'ap-crude-skull-mask';
UPDATE items SET plan_id = 'pl-cryptid-hunter-boonie-hat' WHERE id = 'ap-cryptid-hunter-boonie-hat';
UPDATE items SET plan_id = 'pl-cultist-adept-hood' WHERE id = 'ap-cultist-adept-hood';
UPDATE items SET plan_id = 'pl-cultist-adept-robes' WHERE id = 'ap-cultist-adept-robes';
UPDATE items SET plan_id = 'pl-cultist-enlightened-hood' WHERE id = 'ap-cultist-enlightened-hood';
UPDATE items SET plan_id = 'pl-cultist-enlightened-robes' WHERE id = 'ap-cultist-enlightened-robes';
UPDATE items SET plan_id = 'pl-cultist-eventide-hood' WHERE id = 'ap-cultist-eventide-hood';
UPDATE items SET plan_id = 'pl-cultist-eventide-robes' WHERE id = 'ap-cultist-eventide-robes';
UPDATE items SET plan_id = 'pl-cultist-incarnate-helmet' WHERE id = 'ap-cultist-incarnate-helmet';
UPDATE items SET plan_id = 'pl-cultist-monarch-mask' WHERE id = 'ap-cultist-monarch-mask';
UPDATE items SET plan_id = 'pl-cultist-monarch-outfit' WHERE id = 'ap-cultist-monarch-outfit';
UPDATE items SET plan_id = 'pl-cultist-neophyte-hood' WHERE id = 'ap-cultist-neophyte-hood';
UPDATE items SET plan_id = 'pl-cultist-neophyte-robes' WHERE id = 'ap-cultist-neophyte-robes';
UPDATE items SET plan_id = 'pl-deathclaw-skin-outfit' WHERE id = 'ap-deathclaw-skin-outfit';
UPDATE items SET plan_id = 'pl-deathclaw-tamer-hat' WHERE id = 'ap-deathclaw-tamer-hat';
UPDATE items SET plan_id = 'pl-deathclaw-tamer-outfit' WHERE id = 'ap-deathclaw-tamer-outfit';
UPDATE items SET plan_id = 'pl-deputy-s-hat' WHERE id = 'ap-deputys-hat';
UPDATE items SET plan_id = 'pl-enforcer-s-outfit' WHERE id = 'ap-enforcers-outfit';
UPDATE items SET plan_id = 'pl-executioner-mask' WHERE id = 'ap-executioners-mask';
UPDATE items SET plan_id = 'pl-flower-crown-candykill' WHERE id = 'ap-flower-crown-candykill';
UPDATE items SET plan_id = 'pl-flower-crown-carnal-weeper' WHERE id = 'ap-flower-crown-carnal-weeper';
UPDATE items SET plan_id = 'pl-flower-crown-crystalcup' WHERE id = 'ap-flower-crown-crystalcup';
UPDATE items SET plan_id = 'pl-flower-crown-embergold' WHERE id = 'ap-flower-crown-embergold';
UPDATE items SET plan_id = 'pl-flower-crown-gigablossom' WHERE id = 'ap-flower-crown-gigablossom';
UPDATE items SET plan_id = 'pl-flower-crown-glorybell' WHERE id = 'ap-flower-crown-glorybell';
UPDATE items SET plan_id = 'pl-flower-crown-green-invader' WHERE id = 'ap-flower-crown-green-invader';
UPDATE items SET plan_id = 'pl-flower-crown-radlily' WHERE id = 'ap-flower-crown-radlily';
UPDATE items SET plan_id = 'pl-flower-crown-seesprout' WHERE id = 'ap-flower-crown-seesprout';
UPDATE items SET plan_id = 'pl-flower-crown-starlace' WHERE id = 'ap-flower-crown-starlace';
UPDATE items SET plan_id = 'pl-flower-printed-sundress' WHERE id = 'ap-flower-printed-sundress';
UPDATE items SET plan_id = 'pl-flower-suit' WHERE id = 'ap-flower-suit';
UPDATE items SET plan_id = 'pl-ghillie-suit' WHERE id = 'ap-ghillie-suit';
UPDATE items SET plan_id = 'pl-ghillie-suit-hood' WHERE id = 'ap-ghillie-suit-hood';
UPDATE items SET plan_id = 'pl-gladiator-mask' WHERE id = 'ap-gladiator-mask';
UPDATE items SET plan_id = 'pl-glowing-skeleton-costume' WHERE id = 'ap-glowing-skeleton-costume';
UPDATE items SET plan_id = 'pl-glowing-skeleton-hood' WHERE id = 'ap-glowing-skeleton-hood';
UPDATE items SET plan_id = 'pl-gulper-skin-hood' WHERE id = 'ap-gulper-skin-hood';
UPDATE items SET plan_id = 'pl-gulper-skin-outfit' WHERE id = 'ap-gulper-skin-outfit';
UPDATE items SET plan_id = 'pl-halloween-skull-mask' WHERE id = 'ap-halloween-costume-skull';
UPDATE items SET plan_id = 'pl-costume-witch-hat' WHERE id = 'ap-halloween-costume-witch-hat';
UPDATE items SET plan_id = 'pl-hammered-skull-mask' WHERE id = 'ap-hammered-skull-mask';
UPDATE items SET plan_id = 'pl-hazmat-suit' WHERE id = 'ap-hazmat-suit';
UPDATE items SET plan_id = 'pl-hazmat-suit-pink' WHERE id = 'ap-hazmat-suit-pink';
UPDATE items SET plan_id = 'pl-hazmat-suit-teal' WHERE id = 'ap-hazmat-suit-teal';
UPDATE items SET plan_id = 'pl-hunter-s-hanbok-outfit' WHERE id = 'ap-hunters-hanbok-outfit';
UPDATE items SET plan_id = 'pl-insurgent-hat' WHERE id = 'ap-insurgent-hat';
UPDATE items SET plan_id = 'pl-insurgent-outfit' WHERE id = 'ap-insurgent-outfit';
UPDATE items SET plan_id = 'pl-jitterbug-judy-outfit' WHERE id = 'ap-jitterbug-judy-outfit';
UPDATE items SET plan_id = 'pl-lederhosen-outfit-hat' WHERE id = 'ap-lederhosen-hat';
UPDATE items SET plan_id = 'pl-lederhosen-outfit' WHERE id = 'ap-lederhosen-outfit';
UPDATE items SET plan_id = 'pl-makeshift-ronin-helmet' WHERE id = 'ap-makeshift-ronin-helmet';
UPDATE items SET plan_id = 'pl-marine-armor-helmet' WHERE id = 'ap-marine-armor-helmet';
UPDATE items SET plan_id = 'pl-marine-tactical-helmet' WHERE id = 'ap-marine-tactical-helmet';
UPDATE items SET plan_id = 'pl-mercenary-outfit' WHERE id = 'ap-mercenary-outfit';
UPDATE items SET plan_id = 'pl-milkman-hat' WHERE id = 'ap-milkman-hat';
UPDATE items SET plan_id = 'pl-milkman-outfit' WHERE id = 'ap-milkman-outfit';
UPDATE items SET plan_id = 'pl-muni-drudger-outfit' WHERE id = 'ap-muni-drudger-outfit';
UPDATE items SET plan_id = 'pl-muni-operator-outfit' WHERE id = 'ap-muni-operator-outfit';
UPDATE items SET plan_id = 'pl-muni-worker-outfit' WHERE id = 'ap-muni-worker-outfit';
UPDATE items SET plan_id = 'pl-nuclear-winter-beanie' WHERE id = 'ap-nuclear-winter-beanie';
UPDATE items SET plan_id = 'pl-nuclear-winter-letterman-jacket' WHERE id = 'ap-nuclear-winter-letterman-jacket';
UPDATE items SET plan_id = 'pl-nuka-world-cowboy-duster' WHERE id = 'ap-nuka-world-cowboy-duster';
UPDATE items SET plan_id = 'pl-nuka-world-cowboy-hat' WHERE id = 'ap-nuka-world-cowboy-hat';
UPDATE items SET plan_id = 'pl-ogua-hunter-hood' WHERE id = 'ap-ogua-hunter-hood';
UPDATE items SET plan_id = 'pl-ogua-hunter-outfit' WHERE id = 'ap-ogua-hunter-outfit';
UPDATE items SET plan_id = 'pl-pint-sized-phantom-outfit' WHERE id = 'ap-pint-sized-phantom-outfit';
UPDATE items SET plan_id = 'pl-pint-sized-slasher-hat-blue' WHERE id = 'ap-pint-sized-slasher-hat-blue';
UPDATE items SET plan_id = 'pl-pint-sized-slasher-hat-green' WHERE id = 'ap-pint-sized-slasher-hat-green';
UPDATE items SET plan_id = 'pl-pint-sized-slasher-hat-orange' WHERE id = 'ap-pint-sized-slasher-hat-orange';
UPDATE items SET plan_id = 'pl-pint-sized-slasher-hat-red' WHERE id = 'ap-pint-sized-slasher-hat-red';
UPDATE items SET plan_id = 'pl-rad-skull-rider-helmet' WHERE id = 'ap-rad-skull-rider-helmet';
UPDATE items SET plan_id = 'pl-redcoat-hat' WHERE id = 'ap-redcoat-hat';
UPDATE items SET plan_id = 'pl-redcoat-outfit' WHERE id = 'ap-redcoat-outfit';
UPDATE items SET plan_id = 'pl-responders-padded-jacket' WHERE id = 'ap-responders-padded-jacket';
UPDATE items SET plan_id = 'pl-rust-raider-heavy-outfit' WHERE id = 'ap-rust-raider-heavy-outfit';
UPDATE items SET plan_id = 'pl-rust-raider-light-outfit' WHERE id = 'ap-rust-raider-light-outfit';
UPDATE items SET plan_id = 'pl-rust-raider-medium-outfit' WHERE id = 'ap-rust-raider-medium-outfit';
UPDATE items SET plan_id = 'pl-saltwater-taffy-outfit' WHERE id = 'ap-saltwater-taffy-outfit';
UPDATE items SET plan_id = 'pl-seasoned-survivor-outfit' WHERE id = 'ap-seasoned-survivor-outfit';
UPDATE items SET plan_id = 'pl-secret-service-helmet' WHERE id = 'ap-secret-service-helmet';
UPDATE items SET plan_id = 'pl-shenandoah-t-shirt-and-jeans' WHERE id = 'ap-shenandoah-t-shirt-and-jeans';
UPDATE items SET plan_id = 'pl-sheriff-s-hat' WHERE id = 'ap-sheriffs-hat';
UPDATE items SET plan_id = 'pl-skiing-outfit' WHERE id = 'ap-skiing-purple-and-white-outfit';
UPDATE items SET plan_id = 'pl-snake-wrangler-hat' WHERE id = 'ap-snake-wrangler-hat';
UPDATE items SET plan_id = 'pl-snake-wrangler-outfit' WHERE id = 'ap-snake-wrangler-outfit';
UPDATE items SET plan_id = 'pl-socialite-outfit' WHERE id = 'ap-socialite-outfit';
UPDATE items SET plan_id = 'pl-spectacular-performer-s-headwear' WHERE id = 'ap-spectacular-performers-headwear';
UPDATE items SET plan_id = 'pl-spectacular-performer-s-outfit' WHERE id = 'ap-spectacular-performers-outfit';
UPDATE items SET plan_id = 'pl-spooky-scarecrow-headpiece' WHERE id = 'ap-spooky-scarecrow-headpiece';
UPDATE items SET plan_id = 'pl-spooky-scarecrow-outfit' WHERE id = 'ap-spooky-scarecrow-outfit';
UPDATE items SET plan_id = 'pl-sunburst-sequin-dress' WHERE id = 'ap-sunburst-sequin-dress';
UPDATE items SET plan_id = 'pl-tinkerer-s-goggles' WHERE id = 'ap-tinkerers-goggles';
UPDATE items SET plan_id = 'pl-tinkerer-s-overalls' WHERE id = 'ap-tinkerers-overalls';
UPDATE items SET plan_id = 'pl-treasure-hunter-outfit-hat' WHERE id = 'ap-treasure-hunter-hat';
UPDATE items SET plan_id = 'pl-treasure-hunter-outfit' WHERE id = 'ap-treasure-hunter-outfit';
UPDATE items SET plan_id = 'pl-trench-runner-s-coat' WHERE id = 'ap-trench-runners-coat';
UPDATE items SET plan_id = 'pl-trench-runner-s-hood' WHERE id = 'ap-trench-runners-hood';
UPDATE items SET plan_id = 'pl-trucker-uniform' WHERE id = 'ap-trucker-uniform';
UPDATE items SET plan_id = 'pl-umbrella-hat' WHERE id = 'ap-umbrella-hat';
UPDATE items SET plan_id = 'pl-union-hat' WHERE id = 'ap-union-hat';
UPDATE items SET plan_id = 'pl-union-helmet' WHERE id = 'ap-union-helmet';
UPDATE items SET plan_id = 'pl-union-uniform' WHERE id = 'ap-union-uniform';
UPDATE items SET plan_id = 'pl-vault-63-burnt-jumpsuit' WHERE id = 'ap-vault-63-burnt-jumpsuit';
UPDATE items SET plan_id = 'pl-vault-63-hazmat-suit' WHERE id = 'ap-vault-63-hazmat-suit';
UPDATE items SET plan_id = 'pl-vault-63-recon-outfit' WHERE id = 'ap-vault-63-recon-outfit';
UPDATE items SET plan_id = 'pl-vault-63-recon-helmet' WHERE id = 'ap-vault-63-recon-outfit-helmet';
UPDATE items SET plan_id = 'pl-vault-63-riot-control-outfit' WHERE id = 'ap-vault-63-riot-control-outfit';
UPDATE items SET plan_id = 'pl-vault-63-riot-control-helmet' WHERE id = 'ap-vault-63-riot-control-outfit-helmet';
UPDATE items SET plan_id = 'pl-vault-63-security-outfit' WHERE id = 'ap-vault-63-security-outfit';
UPDATE items SET plan_id = 'pl-vault-63-security-helmet' WHERE id = 'ap-vault-63-security-outfit-helmet';
UPDATE items SET plan_id = 'pl-vault-tec-jumpsuit' WHERE id = 'ap-vault-tec-jumpsuit';
UPDATE items SET plan_id = 'pl-vera-s-outfit' WHERE id = 'ap-veras-outfit';
UPDATE items SET plan_id = 'pl-wasteland-florist-apron' WHERE id = 'ap-wasteland-florist-apron';
UPDATE items SET plan_id = 'pl-wasteland-florist-sunhat' WHERE id = 'ap-wasteland-florist-sunhat';
UPDATE items SET plan_id = 'pl-civil-engineer-underarmor' WHERE id = 'ua-civil-engineer-underarmor';
UPDATE items SET plan_id = 'pl-flannel-shirt-and-jeans' WHERE id = 'ua-flannel-shirt-and-jeans';
UPDATE items SET plan_id = 'pl-harness' WHERE id = 'ua-harness';
UPDATE items SET plan_id = 'pl-long-johns' WHERE id = 'ua-long-johns';
UPDATE items SET plan_id = 'pl-marine-wetsuit' WHERE id = 'ua-marine-wetsuit';
UPDATE items SET plan_id = 'pl-raider-leathers' WHERE id = 'ua-raider-leathers';
UPDATE items SET plan_id = 'pl-road-leathers' WHERE id = 'ua-road-leathers';
UPDATE items SET plan_id = 'pl-undershirt-jeans' WHERE id = 'ua-undershirt-jeans';
UPDATE items SET plan_id = 'pl-vault-51-jumpsuit' WHERE id = 'ua-vault-51-jumpsuit';
UPDATE items SET plan_id = 'pl-vault-76-jumpsuit' WHERE id = 'ua-vault-76-jumpsuit';
UPDATE items SET plan_id = 'pl-vault-94-jumpsuit' WHERE id = 'ua-vault-94-jumpsuit';
UPDATE items SET plan_id = 'pl-vault-tec-university-jumpsuit' WHERE id = 'ua-vaulttec-university-jumpsuit';
UPDATE items SET plan_id = 'pl-10mm-pistol' WHERE id = 'wp-10mm-pistol';
UPDATE items SET plan_id = 'pl-50-cal-machine-gun' WHERE id = 'wp-50-cal-machine-gun';
UPDATE items SET plan_id = 'pl-alien-blaster' WHERE id = 'wp-alien-blaster';
UPDATE items SET plan_id = 'pl-alien-disintegrator' WHERE id = 'wp-alien-disintegrator';
UPDATE items SET plan_id = 'pl-assaultron-blade' WHERE id = 'wp-assaultron-blade';
UPDATE items SET plan_id = 'pl-auto-grenade-launcher' WHERE id = 'wp-auto-grenade-launcher';
UPDATE items SET plan_id = 'pl-baseball-bat' WHERE id = 'wp-baseball-bat';
UPDATE items SET plan_id = 'pl-bear-arm' WHERE id = 'wp-bear-arm';
UPDATE items SET plan_id = 'pl-blackpowder-pistol' WHERE id = 'wp-black-powder-pistol';
UPDATE items SET plan_id = 'pl-blackpowder-rifle' WHERE id = 'wp-black-powder-rifle';
UPDATE items SET plan_id = 'pl-bow' WHERE id = 'wp-bow';
UPDATE items SET plan_id = 'pl-bowie-knife' WHERE id = 'wp-bowie-knife';
UPDATE items SET plan_id = 'pl-boxing-glove' WHERE id = 'wp-boxing-glove';
UPDATE items SET plan_id = 'pl-broadsider' WHERE id = 'wp-broadsider';
UPDATE items SET plan_id = 'pl-chinese-officer-sword' WHERE id = 'wp-chinese-officer-sword';
UPDATE items SET plan_id = 'pl-combat-shotgun' WHERE id = 'wp-combat-shotgun';
UPDATE items SET plan_id = 'pl-compound-bow' WHERE id = 'wp-compound-bow';
UPDATE items SET plan_id = 'pl-crossbow' WHERE id = 'wp-crossbow';
UPDATE items SET plan_id = 'pl-cryolator' WHERE id = 'wp-cryolator';
UPDATE items SET plan_id = 'pl-cultist-blade' WHERE id = 'wp-cultist-blade';
UPDATE items SET plan_id = 'pl-cultist-dagger' WHERE id = 'wp-cultist-dagger';
UPDATE items SET plan_id = 'pl-death-tambo' WHERE id = 'wp-death-tambo';
UPDATE items SET plan_id = 'pl-fatman' WHERE id = 'wp-fat-man';
UPDATE items SET plan_id = 'pl-fire-axe' WHERE id = 'wp-fire-axe';
UPDATE items SET plan_id = 'pl-flare-gun' WHERE id = 'wp-flare-gun';
UPDATE items SET plan_id = 'pl-gatling-laser' WHERE id = 'wp-gatling-laser';
UPDATE items SET plan_id = 'pl-gatling-plasma' WHERE id = 'wp-gatling-plasma';
UPDATE items SET plan_id = 'pl-gauss-rifle' WHERE id = 'wp-gauss-rifle';
UPDATE items SET plan_id = 'pl-golf-club' WHERE id = 'wp-golf-club';
UPDATE items SET plan_id = 'pl-guitar-sword' WHERE id = 'wp-guitar-sword';
UPDATE items SET plan_id = 'pl-gulper-smacker' WHERE id = 'wp-gulper-smacker';
UPDATE items SET plan_id = 'pl-harpoon-gun' WHERE id = 'wp-harpoon-gun';
UPDATE items SET plan_id = 'pl-hog-splitter' WHERE id = 'wp-hog-splitter';
UPDATE items SET plan_id = 'pl-knuckles' WHERE id = 'wp-knuckles';
UPDATE items SET plan_id = 'pl-lead-pipe' WHERE id = 'wp-lead-pipe';
UPDATE items SET plan_id = 'pl-m79-grenade-launcher' WHERE id = 'wp-m79-grenade-launcher';
UPDATE items SET plan_id = 'pl-meat-cleaver' WHERE id = 'wp-meat-cleaver';
UPDATE items SET plan_id = 'pl-meat-hook' WHERE id = 'wp-meat-hook';
UPDATE items SET plan_id = 'pl-minigun' WHERE id = 'wp-minigun';
UPDATE items SET plan_id = 'pl-missile-launcher' WHERE id = 'wp-missile-launcher';
UPDATE items SET plan_id = 'pl-mole-miner-gauntlet' WHERE id = 'wp-mole-miner-gauntlet';
UPDATE items SET plan_id = 'pl-mr-handy-buzz-blade' WHERE id = 'wp-mr-handy-buzz-blade';
UPDATE items SET plan_id = 'pl-pepper-shaker' WHERE id = 'wp-pepper-shaker';
UPDATE items SET plan_id = 'pl-pickaxe' WHERE id = 'wp-pickaxe';
UPDATE items SET plan_id = 'pl-pipe-wrench' WHERE id = 'wp-pipe-wrench';
UPDATE items SET plan_id = 'pl-pitchfork' WHERE id = 'wp-pitchfork';
UPDATE items SET plan_id = 'pl-pool-cue' WHERE id = 'wp-pool-cue';
UPDATE items SET plan_id = 'pl-power-fist' WHERE id = 'wp-power-fist';
UPDATE items SET plan_id = 'pl-railway-rifle' WHERE id = 'wp-railway-rifle';
UPDATE items SET plan_id = 'pl-ripper' WHERE id = 'wp-ripper';
UPDATE items SET plan_id = 'pl-rolling-pin' WHERE id = 'wp-rolling-pin';
UPDATE items SET plan_id = 'pl-sheepsquatch-club' WHERE id = 'wp-sheepsquatch-club';
UPDATE items SET plan_id = 'pl-sheepsquatch-shard' WHERE id = 'wp-sheepsquatch-shard';
UPDATE items SET plan_id = 'pl-sheepsquatch-staff' WHERE id = 'wp-sheepsquatch-staff';
UPDATE items SET plan_id = 'pl-shepherd-s-crook' WHERE id = 'wp-shepherds-crook';
UPDATE items SET plan_id = 'pl-shishkebab' WHERE id = 'wp-shishkebab';
UPDATE items SET plan_id = 'pl-10mm-submachine-gun' WHERE id = 'wp-short-10mm-submachine-gun';
UPDATE items SET plan_id = 'pl-assault-rifle' WHERE id = 'wp-short-assault-rifle';
UPDATE items SET plan_id = 'pl-combat-rifle' WHERE id = 'wp-short-combat-rifle';
UPDATE items SET plan_id = 'pl-double-barrel-shotgun' WHERE id = 'wp-short-doublebarrel-shotgun';
UPDATE items SET plan_id = 'pl-flamer' WHERE id = 'wp-short-flamer';
UPDATE items SET plan_id = 'pl-gamma-gun' WHERE id = 'wp-short-gamma-gun';
UPDATE items SET plan_id = 'pl-gatling-gun' WHERE id = 'wp-short-gatling-gun';
UPDATE items SET plan_id = 'pl-hunting-rifle' WHERE id = 'wp-short-hunting-rifle';
UPDATE items SET plan_id = 'pl-pump-action-shotgun' WHERE id = 'wp-short-pump-action-shotgun';
UPDATE items SET plan_id = 'pl-radium-rifle' WHERE id = 'wp-short-radium-rifle';
UPDATE items SET plan_id = 'pl-sickle' WHERE id = 'wp-sickle';
UPDATE items SET plan_id = 'pl-single-action-revolver' WHERE id = 'wp-single-action-revolver';
UPDATE items SET plan_id = 'pl-ski-sword' WHERE id = 'wp-ski-sword';
UPDATE items SET plan_id = 'pl-sledge-hammer' WHERE id = 'wp-sledgehammer';
UPDATE items SET plan_id = 'pl-spear' WHERE id = 'wp-spear';
UPDATE items SET plan_id = 'pl-submachine-gun' WHERE id = 'wp-submachine-gun';
UPDATE items SET plan_id = 'pl-super-sledge' WHERE id = 'wp-super-sledge';
UPDATE items SET plan_id = 'pl-switchblade' WHERE id = 'wp-switchblade';
UPDATE items SET plan_id = 'pl-tesla-rifle' WHERE id = 'wp-tesla-rifle';
UPDATE items SET plan_id = 'pl-the-fixer' WHERE id = 'wp-the-fixer';
UPDATE items SET plan_id = 'pl-tire-iron' WHERE id = 'wp-tire-iron';
UPDATE items SET plan_id = 'pl-tomahawk' WHERE id = 'wp-tomahawk';
UPDATE items SET plan_id = 'pl-ultracite-gatling-laser' WHERE id = 'wp-ultracite-gatling-laser';
UPDATE items SET plan_id = 'pl-walking-cane' WHERE id = 'wp-walking-cane';
UPDATE items SET plan_id = 'pl-war-drum' WHERE id = 'wp-war-drum';
UPDATE gear_mods SET plan_id = 'pl-50-cal-machine-gun-aligned-long-barrel' WHERE id = 'wp-50-cal-machine-gun/all/barrel/aligned-long-barrel';
UPDATE gear_mods SET plan_id = 'pl-50-cal-machine-gun-aligned-short-barrel' WHERE id = 'wp-50-cal-machine-gun/all/barrel/aligned-short-barrel';
UPDATE gear_mods SET plan_id = 'pl-50-cal-machine-gun-aligned-grip' WHERE id = 'wp-50-cal-machine-gun/all/grip/aligned-grip';
UPDATE gear_mods SET plan_id = 'pl-50-cal-machine-gun-forceful-grip' WHERE id = 'wp-50-cal-machine-gun/all/grip/forceful-grip';
UPDATE gear_mods SET plan_id = 'pl-50-cal-machine-gun-precise-grip' WHERE id = 'wp-50-cal-machine-gun/all/grip/precise-grip';
UPDATE gear_mods SET plan_id = 'pl-50-cal-machine-gun-piercing-magazine' WHERE id = 'wp-50-cal-machine-gun/all/magazine/piercing-magazine';
UPDATE gear_mods SET plan_id = 'pl-50-cal-machine-gun-stinging-magazine' WHERE id = 'wp-50-cal-machine-gun/all/magazine/stinging-magazine';
UPDATE gear_mods SET plan_id = 'pl-50-cal-machine-gun-swift-magazine' WHERE id = 'wp-50-cal-machine-gun/all/magazine/swift-magazine';
UPDATE gear_mods SET plan_id = 'pl-50-cal-machine-gun-refined-receiver' WHERE id = 'wp-50-cal-machine-gun/all/receiver/refined-receiver';
UPDATE gear_mods SET plan_id = 'pl-50-cal-machine-gun-severe-receiver' WHERE id = 'wp-50-cal-machine-gun/all/receiver/severe-receiver';
UPDATE gear_mods SET plan_id = 'pl-50-cal-machine-gun-vicious-receiver' WHERE id = 'wp-50-cal-machine-gun/all/receiver/vicious-receiver';
UPDATE gear_mods SET plan_id = 'pl-alien-blaster-fusion-mag' WHERE id = 'wp-alien-blaster/all/magazine/fusion-mag';
UPDATE gear_mods SET plan_id = 'pl-assaultron-blade-agile-grip' WHERE id = 'wp-assaultron-blade/all/grip/agile-grip';
UPDATE gear_mods SET plan_id = 'pl-assaultron-blade-firm-grip' WHERE id = 'wp-assaultron-blade/all/grip/firm-grip';
UPDATE gear_mods SET plan_id = 'pl-baseball-bat-heated-coil' WHERE id = 'wp-baseball-bat/all/upgrade/heated-coil';
UPDATE gear_mods SET plan_id = 'pl-baseball-bat-rocket' WHERE id = 'wp-baseball-bat/all/upgrade/rocket';
UPDATE gear_mods SET plan_id = 'pl-baseball-bat-searing-puncturing-rocket' WHERE id = 'wp-baseball-bat/all/upgrade/searing-puncturing-rocket';
UPDATE gear_mods SET plan_id = 'pl-bow-cryo-arrows' WHERE id = 'wp-bow/all/bolt/cryo-arrows';
UPDATE gear_mods SET plan_id = 'pl-bow-explosive-arrows' WHERE id = 'wp-bow/all/bolt/explosive-arrows';
UPDATE gear_mods SET plan_id = 'pl-bow-flaming-arrows' WHERE id = 'wp-bow/all/bolt/flaming-arrows';
UPDATE gear_mods SET plan_id = 'pl-bow-plasma-arrows' WHERE id = 'wp-bow/all/bolt/plasma-arrows';
UPDATE gear_mods SET plan_id = 'pl-bow-poison-arrows' WHERE id = 'wp-bow/all/bolt/poison-arrows';
UPDATE gear_mods SET plan_id = 'pl-bow-ultracite-arrows' WHERE id = 'wp-bow/all/bolt/ultracite-arrows';
UPDATE gear_mods SET plan_id = 'pl-bow-glow-sights' WHERE id = 'wp-bow/all/scope/glow-sights';
UPDATE gear_mods SET plan_id = 'pl-boxing-glove-lead-lining' WHERE id = 'wp-boxing-glove/all/upgrade/lead-lining';
UPDATE gear_mods SET plan_id = 'pl-broadsider-multi-shot-canister' WHERE id = 'wp-broadsider/all/magazine/multi-shot-canister';
UPDATE gear_mods SET plan_id = 'pl-chinese-officer-sword-agile-grip' WHERE id = 'wp-chinese-officer-sword/all/grip/agile-grip';
UPDATE gear_mods SET plan_id = 'pl-chinese-officer-sword-firm-grip' WHERE id = 'wp-chinese-officer-sword/all/grip/firm-grip';
UPDATE gear_mods SET plan_id = 'pl-chinese-officer-sword-electrified-blade' WHERE id = 'wp-chinese-officer-sword/all/upgrade/electrified-blade';
UPDATE gear_mods SET plan_id = 'pl-chinese-officer-sword-electrified-serrated-blade' WHERE id = 'wp-chinese-officer-sword/all/upgrade/electrified-serrated-blade';
UPDATE gear_mods SET plan_id = 'pl-combat-knife-agile-grip' WHERE id = 'wp-combat-knife/all/grip/agile-grip';
UPDATE gear_mods SET plan_id = 'pl-combat-knife-firm-grip' WHERE id = 'wp-combat-knife/all/grip/firm-grip';
UPDATE gear_mods SET plan_id = 'pl-compound-bow-cryo-arrows' WHERE id = 'wp-compound-bow/all/bolt/cryo-arrows';
UPDATE gear_mods SET plan_id = 'pl-compound-bow-explosive-arrows' WHERE id = 'wp-compound-bow/all/bolt/explosive-arrows';
UPDATE gear_mods SET plan_id = 'pl-compound-bow-flaming-arrows' WHERE id = 'wp-compound-bow/all/bolt/flaming-arrows';
UPDATE gear_mods SET plan_id = 'pl-compound-bow-plasma-arrows' WHERE id = 'wp-compound-bow/all/bolt/plasma-arrows';
UPDATE gear_mods SET plan_id = 'pl-compound-bow-ultracite-arrows' WHERE id = 'wp-compound-bow/all/bolt/ultracite-arrows';
UPDATE gear_mods SET plan_id = 'pl-compound-bow-glow-sights' WHERE id = 'wp-compound-bow/all/scope/glow-sights';
UPDATE gear_mods SET plan_id = 'pl-cultist-blade-agile-grip' WHERE id = 'wp-cultist-blade/all/grip/agile-grip';
UPDATE gear_mods SET plan_id = 'pl-cultist-blade-firm-grip' WHERE id = 'wp-cultist-blade/all/grip/firm-grip';
UPDATE gear_mods SET plan_id = 'pl-cultist-dagger-agile-grip' WHERE id = 'wp-cultist-dagger/all/grip/agile-grip';
UPDATE gear_mods SET plan_id = 'pl-cultist-dagger-firm-grip' WHERE id = 'wp-cultist-dagger/all/grip/firm-grip';
UPDATE gear_mods SET plan_id = 'pl-death-tambo-agile-grip' WHERE id = 'wp-death-tambo/all/grip/agile-grip';
UPDATE gear_mods SET plan_id = 'pl-death-tambo-firm-grip' WHERE id = 'wp-death-tambo/all/grip/firm-grip';
UPDATE gear_mods SET plan_id = 'pl-fatman-mirv-launcher' WHERE id = 'wp-fat-man/all/barrel/mirv-launcher';
UPDATE gear_mods SET plan_id = 'pl-gatling-laser-refined-beta-wave-tuner' WHERE id = 'wp-gatling-laser/all/receiver/refined-beta-wave-tuner';
UPDATE gear_mods SET plan_id = 'pl-gatling-laser-severe-beta-wave-tuner' WHERE id = 'wp-gatling-laser/all/receiver/severe-beta-wave-tuner';
UPDATE gear_mods SET plan_id = 'pl-gatling-plasma-large-core-receptacle' WHERE id = 'wp-gatling-plasma/all/magazine/large-core-receptacle';
UPDATE gear_mods SET plan_id = 'pl-gatling-plasma-stinging-core-receptacle' WHERE id = 'wp-gatling-plasma/all/magazine/stinging-core-receptacle';
UPDATE gear_mods SET plan_id = 'pl-gatling-plasma-swift-core-receptacle' WHERE id = 'wp-gatling-plasma/all/magazine/swift-core-receptacle';
UPDATE gear_mods SET plan_id = 'pl-gatling-plasma-accelerated-nozzle' WHERE id = 'wp-gatling-plasma/all/muzzle/accelerated-nozzle';
UPDATE gear_mods SET plan_id = 'pl-gatling-plasma-calibrated-capacitor' WHERE id = 'wp-gatling-plasma/all/receiver/calibrated-capacitor';
UPDATE gear_mods SET plan_id = 'pl-gatling-plasma-gamma-wave-emitter' WHERE id = 'wp-gatling-plasma/all/receiver/gamma-wave-emitter';
UPDATE gear_mods SET plan_id = 'pl-gulper-smacker-chain-wrapped' WHERE id = 'wp-gulper-smacker/all/blade/chain-wrapped';
UPDATE gear_mods SET plan_id = 'pl-gulper-smacker-sharp' WHERE id = 'wp-gulper-smacker/all/blade/sharp';
UPDATE gear_mods SET plan_id = 'pl-gulper-smacker-spiked' WHERE id = 'wp-gulper-smacker/all/blade/spiked';
UPDATE gear_mods SET plan_id = 'pl-harpoon-gun-flechettes' WHERE id = 'wp-harpoon-gun/all/magazine/flechettes';
UPDATE gear_mods SET plan_id = 'pl-hatchet-electro-fusion' WHERE id = 'wp-hatchet/all/upgrade/electro-fusion';
UPDATE gear_mods SET plan_id = 'pl-hog-splitter-agile-grip' WHERE id = 'wp-hog-splitter/all/grip/agile-grip';
UPDATE gear_mods SET plan_id = 'pl-hog-splitter-firm-grip' WHERE id = 'wp-hog-splitter/all/grip/firm-grip';
UPDATE gear_mods SET plan_id = 'pl-hog-splitter-electrified' WHERE id = 'wp-hog-splitter/all/melee/electrified';
UPDATE gear_mods SET plan_id = 'pl-hog-splitter-saw-bladed' WHERE id = 'wp-hog-splitter/all/melee/saw-bladed';
UPDATE gear_mods SET plan_id = 'pl-hog-splitter-spiked' WHERE id = 'wp-hog-splitter/all/melee/spiked';
UPDATE gear_mods SET plan_id = 'pl-light-machine-gun-long-barrel' WHERE id = 'wp-light-machine-gun/all/barrel/long-barrel';
UPDATE gear_mods SET plan_id = 'pl-light-machine-gun-bruising-stock' WHERE id = 'wp-light-machine-gun/all/grip/bruising-stock';
UPDATE gear_mods SET plan_id = 'pl-light-machine-gun-stabilized-stock' WHERE id = 'wp-light-machine-gun/all/grip/stabilized-stock';
UPDATE gear_mods SET plan_id = 'pl-light-machine-gun-large-magazine' WHERE id = 'wp-light-machine-gun/all/magazine/large-magazine';
UPDATE gear_mods SET plan_id = 'pl-light-machine-gun-perforating-magazine' WHERE id = 'wp-light-machine-gun/all/magazine/perforating-magazine';
UPDATE gear_mods SET plan_id = 'pl-machete-agile-grip' WHERE id = 'wp-machete/all/grip/agile-grip';
UPDATE gear_mods SET plan_id = 'pl-machete-firm-grip' WHERE id = 'wp-machete/all/grip/firm-grip';
UPDATE gear_mods SET plan_id = 'pl-machete-sacrificial-blade' WHERE id = 'wp-machete/all/upgrade/sacrificial-blade';
UPDATE gear_mods SET plan_id = 'pl-minigun-tri-barrel' WHERE id = 'wp-minigun/all/barrel/tri-barrel';
UPDATE gear_mods SET plan_id = 'pl-missile-launcher-quad-barrel' WHERE id = 'wp-missile-launcher/all/barrel/quad-barrel';
UPDATE gear_mods SET plan_id = 'pl-missile-launcher-triple-barrel' WHERE id = 'wp-missile-launcher/all/barrel/triple-barrel';
UPDATE gear_mods SET plan_id = 'pl-missile-launcher-targeting-computer' WHERE id = 'wp-missile-launcher/all/scope/targeting-computer';
UPDATE gear_mods SET plan_id = 'pl-mr-handy-buzz-blade-agile-grip' WHERE id = 'wp-mr-handy-buzz-blade/all/grip/agile-grip';
UPDATE gear_mods SET plan_id = 'pl-mr-handy-buzz-blade-firm-grip' WHERE id = 'wp-mr-handy-buzz-blade/all/grip/firm-grip';
UPDATE gear_mods SET plan_id = 'pl-pepper-shaker-dual-barrel' WHERE id = 'wp-pepper-shaker/all/barrel/dual-barrel';
UPDATE gear_mods SET plan_id = 'pl-pepper-shaker-hex-barrel' WHERE id = 'wp-pepper-shaker/all/barrel/hex-barrel';
UPDATE gear_mods SET plan_id = 'pl-pepper-shaker-single-barrel' WHERE id = 'wp-pepper-shaker/all/barrel/single-barrel';
UPDATE gear_mods SET plan_id = 'pl-pepper-shaker-laser-magazine' WHERE id = 'wp-pepper-shaker/all/magazine/laser-magazine';
UPDATE gear_mods SET plan_id = 'pl-pepper-shaker-plasma-magazine' WHERE id = 'wp-pepper-shaker/all/magazine/plasma-magazine';
UPDATE gear_mods SET plan_id = 'pl-pepper-shaker-gunner-sight' WHERE id = 'wp-pepper-shaker/all/scope/gunner-sight';
UPDATE gear_mods SET plan_id = 'pl-pickaxe-agile-grip' WHERE id = 'wp-pickaxe/all/grip/agile-grip';
UPDATE gear_mods SET plan_id = 'pl-pickaxe-firm-grip' WHERE id = 'wp-pickaxe/all/grip/firm-grip';
UPDATE gear_mods SET plan_id = 'pl-pipe-revolver-38-receiver' WHERE id = 'wp-pipe-revolver/all/receiver/38-receiver';
UPDATE gear_mods SET plan_id = 'pl-pipe-revolver-critical-38-receiver' WHERE id = 'wp-pipe-revolver/all/receiver/critical-38-receiver';
UPDATE gear_mods SET plan_id = 'pl-pipe-revolver-hasty-38-receiver' WHERE id = 'wp-pipe-revolver/all/receiver/hasty-38-receiver';
UPDATE gear_mods SET plan_id = 'pl-pipe-revolver-precise-38-receiver' WHERE id = 'wp-pipe-revolver/all/receiver/precise-38-receiver';
UPDATE gear_mods SET plan_id = 'pl-pipe-revolver-refined-38-receiver' WHERE id = 'wp-pipe-revolver/all/receiver/refined-38-receiver';
UPDATE gear_mods SET plan_id = 'pl-pipe-wrench-agile-grip' WHERE id = 'wp-pipe-wrench/all/grip/agile-grip';
UPDATE gear_mods SET plan_id = 'pl-pipe-wrench-firm-grip' WHERE id = 'wp-pipe-wrench/all/grip/firm-grip';
UPDATE gear_mods SET plan_id = 'pl-powerfist-heating-coil' WHERE id = 'wp-power-fist/all/upgrade/heating-coil';
UPDATE gear_mods SET plan_id = 'pl-railway-rifle-automatic-piston-receiver' WHERE id = 'wp-railway-rifle/all/receiver/automatic-piston-receiver';
UPDATE gear_mods SET plan_id = 'pl-revolutionary-sword-agile-grip' WHERE id = 'wp-revolutionary-sword/all/grip/agile-grip';
UPDATE gear_mods SET plan_id = 'pl-revolutionary-sword-firm-grip' WHERE id = 'wp-revolutionary-sword/all/grip/firm-grip';
UPDATE gear_mods SET plan_id = 'pl-ripper-agile-grip' WHERE id = 'wp-ripper/all/grip/agile-grip';
UPDATE gear_mods SET plan_id = 'pl-ripper-firm-grip' WHERE id = 'wp-ripper/all/grip/firm-grip';
UPDATE gear_mods SET plan_id = 'pl-ripper-extended-blade' WHERE id = 'wp-ripper/all/upgrade/extended-blade';
UPDATE gear_mods SET plan_id = 'pl-shishkebab-agile-grip' WHERE id = 'wp-shishkebab/all/grip/agile-grip';
UPDATE gear_mods SET plan_id = 'pl-shishkebab-firm-grip' WHERE id = 'wp-shishkebab/all/grip/firm-grip';
UPDATE gear_mods SET plan_id = 'pl-shishkebab-extra-flame-jets' WHERE id = 'wp-shishkebab/all/upgrade/extra-flame-jets';
UPDATE gear_mods SET plan_id = 'pl-10mm-submachine-gun-drum-magazine' WHERE id = 'wp-short-10mm-submachine-gun/all/magazine/drum-magazine';
UPDATE gear_mods SET plan_id = 'pl-assault-rifle-fierce-receiver' WHERE id = 'wp-short-assault-rifle/all/receiver/fierce-receiver';
UPDATE gear_mods SET plan_id = 'pl-assault-rifle-scorched-killer-s-receiver' WHERE id = 'wp-short-assault-rifle/all/receiver/scorched-killer-s-receiver';
UPDATE gear_mods SET plan_id = 'pl-assault-rifle-steadfast-receiver' WHERE id = 'wp-short-assault-rifle/all/receiver/steadfast-receiver';
UPDATE gear_mods SET plan_id = 'pl-assault-rifle-vigorous-receiver' WHERE id = 'wp-short-assault-rifle/all/receiver/vigorous-receiver';
UPDATE gear_mods SET plan_id = 'pl-combat-rifle-38-receiver' WHERE id = 'wp-short-combat-rifle/all/receiver/38-receiver';
UPDATE gear_mods SET plan_id = 'pl-combat-rifle-automatic-38-receiver' WHERE id = 'wp-short-combat-rifle/all/receiver/automatic-38-receiver';
UPDATE gear_mods SET plan_id = 'pl-combat-rifle-critical-38-receiver' WHERE id = 'wp-short-combat-rifle/all/receiver/critical-38-receiver';
UPDATE gear_mods SET plan_id = 'pl-combat-rifle-hasty-38-receiver' WHERE id = 'wp-short-combat-rifle/all/receiver/hasty-38-receiver';
UPDATE gear_mods SET plan_id = 'pl-combat-rifle-precise-38-receiver' WHERE id = 'wp-short-combat-rifle/all/receiver/precise-38-receiver';
UPDATE gear_mods SET plan_id = 'pl-combat-rifle-refined-38-receiver' WHERE id = 'wp-short-combat-rifle/all/receiver/refined-38-receiver';
UPDATE gear_mods SET plan_id = 'pl-combat-rifle-scorched-killer-s-receiver' WHERE id = 'wp-short-combat-rifle/all/receiver/scorched-killer-s-receiver';
UPDATE gear_mods SET plan_id = 'pl-combat-rifle-snappy-receiver' WHERE id = 'wp-short-combat-rifle/all/receiver/snappy-receiver';
UPDATE gear_mods SET plan_id = 'pl-combat-rifle-long-recon-scope' WHERE id = 'wp-short-combat-rifle/all/scope/long-recon-scope';
UPDATE gear_mods SET plan_id = 'pl-flamer-napalm-tank' WHERE id = 'wp-short-flamer/all/receiver/napalm-tank';
UPDATE gear_mods SET plan_id = 'pl-gamma-gun-electric-signal-carrier-antennae' WHERE id = 'wp-short-gamma-gun/all/muzzle/electric-signal-carrier-antennae';
UPDATE gear_mods SET plan_id = 'pl-hunting-rifle-38-receiver' WHERE id = 'wp-short-hunting-rifle/all/receiver/38-receiver';
UPDATE gear_mods SET plan_id = 'pl-hunting-rifle-50-receiver' WHERE id = 'wp-short-hunting-rifle/all/receiver/50-receiver';
UPDATE gear_mods SET plan_id = 'pl-hunting-rifle-critical-38-receiver' WHERE id = 'wp-short-hunting-rifle/all/receiver/critical-38-receiver';
UPDATE gear_mods SET plan_id = 'pl-hunting-rifle-critical-50-receiver' WHERE id = 'wp-short-hunting-rifle/all/receiver/critical-50-receiver';
UPDATE gear_mods SET plan_id = 'pl-hunting-rifle-hasty-38-receiver' WHERE id = 'wp-short-hunting-rifle/all/receiver/hasty-38-receiver';
UPDATE gear_mods SET plan_id = 'pl-hunting-rifle-hasty-50-receiver' WHERE id = 'wp-short-hunting-rifle/all/receiver/hasty-50-receiver';
UPDATE gear_mods SET plan_id = 'pl-hunting-rifle-precise-38-receiver' WHERE id = 'wp-short-hunting-rifle/all/receiver/precise-38-receiver';
UPDATE gear_mods SET plan_id = 'pl-hunting-rifle-precise-50-receiver' WHERE id = 'wp-short-hunting-rifle/all/receiver/precise-50-receiver';
UPDATE gear_mods SET plan_id = 'pl-hunting-rifle-refined-38-receiver' WHERE id = 'wp-short-hunting-rifle/all/receiver/refined-38-receiver';
UPDATE gear_mods SET plan_id = 'pl-hunting-rifle-refined-50-receiver' WHERE id = 'wp-short-hunting-rifle/all/receiver/refined-50-receiver';
UPDATE gear_mods SET plan_id = 'pl-hunting-rifle-scorched-killer-s-receiver' WHERE id = 'wp-short-hunting-rifle/all/receiver/scorched-killer-s-receiver';
UPDATE gear_mods SET plan_id = 'pl-single-action-revolver-aligned-long-barrel' WHERE id = 'wp-single-action-revolver/all/barrel/aligned-long-barrel';
UPDATE gear_mods SET plan_id = 'pl-single-action-revolver-aligned-grip' WHERE id = 'wp-single-action-revolver/all/grip/aligned-grip';
UPDATE gear_mods SET plan_id = 'pl-single-action-revolver-forceful-grip' WHERE id = 'wp-single-action-revolver/all/grip/forceful-grip';
UPDATE gear_mods SET plan_id = 'pl-single-action-revolver-precise-grip' WHERE id = 'wp-single-action-revolver/all/grip/precise-grip';
UPDATE gear_mods SET plan_id = 'pl-single-action-revolver-fierce-receiver' WHERE id = 'wp-single-action-revolver/all/receiver/fierce-receiver';
UPDATE gear_mods SET plan_id = 'pl-single-action-revolver-refined-receiver' WHERE id = 'wp-single-action-revolver/all/receiver/refined-receiver';
UPDATE gear_mods SET plan_id = 'pl-single-action-revolver-severe-receiver' WHERE id = 'wp-single-action-revolver/all/receiver/severe-receiver';
UPDATE gear_mods SET plan_id = 'pl-single-action-revolver-steadfast-receiver' WHERE id = 'wp-single-action-revolver/all/receiver/steadfast-receiver';
UPDATE gear_mods SET plan_id = 'pl-single-action-revolver-vicious-receiver' WHERE id = 'wp-single-action-revolver/all/receiver/vicious-receiver';
UPDATE gear_mods SET plan_id = 'pl-single-action-revolver-vigorous-receiver' WHERE id = 'wp-single-action-revolver/all/receiver/vigorous-receiver';
UPDATE gear_mods SET plan_id = 'pl-ski-sword-agile-grip' WHERE id = 'wp-ski-sword/all/grip/agile-grip';
UPDATE gear_mods SET plan_id = 'pl-ski-sword-firm-grip' WHERE id = 'wp-ski-sword/all/grip/firm-grip';
UPDATE gear_mods SET plan_id = 'pl-ski-sword-skate-blade' WHERE id = 'wp-ski-sword/all/upgrade/skate-blade';
UPDATE gear_mods SET plan_id = 'pl-sledgehammer-agile-grip' WHERE id = 'wp-sledgehammer/all/grip/agile-grip';
UPDATE gear_mods SET plan_id = 'pl-sledgehammer-firm-grip' WHERE id = 'wp-sledgehammer/all/grip/firm-grip';
UPDATE gear_mods SET plan_id = 'pl-sledgehammer-heavy-searing-sharp-rocket' WHERE id = 'wp-sledgehammer/all/upgrade/heavy-searing-sharp-rocket';
UPDATE gear_mods SET plan_id = 'pl-sledgehammer-heavy-sharp-rocket' WHERE id = 'wp-sledgehammer/all/upgrade/heavy-sharp-rocket';
UPDATE gear_mods SET plan_id = 'pl-sledgehammer-heavy-spiked-rocket' WHERE id = 'wp-sledgehammer/all/upgrade/heavy-spiked-rocket';
UPDATE gear_mods SET plan_id = 'pl-spear-agile-grip' WHERE id = 'wp-spear/all/grip/agile-grip';
UPDATE gear_mods SET plan_id = 'pl-spear-firm-grip' WHERE id = 'wp-spear/all/grip/firm-grip';
UPDATE gear_mods SET plan_id = 'pl-submachine-gun-armor-piercing-receiver' WHERE id = 'wp-submachine-gun/all/receiver/armor-piercing-receiver';
UPDATE gear_mods SET plan_id = 'pl-submachine-gun-hardened-receiver' WHERE id = 'wp-submachine-gun/all/receiver/hardened-receiver';
UPDATE gear_mods SET plan_id = 'pl-submachine-gun-scorched-killer-s-receiver' WHERE id = 'wp-submachine-gun/all/receiver/scorched-killer-s-receiver';
UPDATE gear_mods SET plan_id = 'pl-super-sledge-agile-grip' WHERE id = 'wp-super-sledge/all/grip/agile-grip';
UPDATE gear_mods SET plan_id = 'pl-super-sledge-firm-grip' WHERE id = 'wp-super-sledge/all/grip/firm-grip';
UPDATE gear_mods SET plan_id = 'pl-switchblade-serrated-blade' WHERE id = 'wp-switchblade/all/upgrade/serrated-blade';
UPDATE gear_mods SET plan_id = 'pl-tesla-rifle-charging-shotgun-barrel' WHERE id = 'wp-tesla-rifle/all/barrel/charging-shotgun-barrel';
UPDATE gear_mods SET plan_id = 'pl-tesla-rifle-lobber-barrel' WHERE id = 'wp-tesla-rifle/all/barrel/lobber-barrel';
UPDATE gear_mods SET plan_id = 'pl-ultracite-gatling-laser-refined-beta-wave-tuner' WHERE id = 'wp-ultracite-gatling-laser/all/receiver/refined-beta-wave-tuner';
UPDATE gear_mods SET plan_id = 'pl-ultracite-gatling-laser-severe-beta-wave-tuner' WHERE id = 'wp-ultracite-gatling-laser/all/receiver/severe-beta-wave-tuner';
UPDATE items SET variant_of = 'wp-short-combat-rifle' WHERE id = 'wp-the-fixer';
-- Nothing is lost: anything already learned makes its plan known.
INSERT INTO item_state (item_id, learned, updated_at) SELECT i.plan_id, 1, datetime('now') FROM items i JOIN item_state s ON s.item_id = i.id AND s.learned = 1 WHERE i.plan_id IS NOT NULL ON CONFLICT(item_id) DO UPDATE SET learned = 1;
INSERT INTO item_state (item_id, learned, updated_at) SELECT g.plan_id, 1, datetime('now') FROM gear_mods g JOIN mod_state m ON m.mod_id = g.id AND m.learned = 1 WHERE g.plan_id IS NOT NULL ON CONFLICT(item_id) DO UPDATE SET learned = 1;
INSERT INTO settings (key, value) VALUES ('catalog_version', '2026.11.16.4') ON CONFLICT(key) DO UPDATE SET value = excluded.value;
