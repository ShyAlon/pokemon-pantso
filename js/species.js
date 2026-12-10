'use strict';

// ============================================================
//  js/species.js — Pokémon species, types, and effectiveness
// ============================================================

const SPRITE_BASE = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/';

// Type colours for UI badges
const TYPE_COLORS = {
  Normal:'#A8A878', Fire:'#F08030', Water:'#6890F0', Electric:'#F8D030',
  Grass:'#78C850', Ice:'#98D8D8', Fighting:'#C03028', Poison:'#A040A0',
  Ground:'#E0C068', Flying:'#A890F0', Psychic:'#F85888', Bug:'#A8B820',
  Rock:'#B8A038', Ghost:'#705898', Dragon:'#7038F8', Dark:'#705848',
  Steel:'#B8B8D0', Fairy:'#EE99AC',
};

// Type effectiveness: attacker type → { defender type → multiplier }
const TYPE_CHART = {
  Normal:   { Rock:0.5, Ghost:0, Steel:0.5 },
  Fire:     { Fire:0.5, Water:0.5, Grass:2, Ice:2, Bug:2, Rock:0.5, Dragon:0.5, Steel:2 },
  Water:    { Fire:2, Water:0.5, Grass:0.5, Ground:2, Rock:2, Dragon:0.5 },
  Electric: { Water:2, Electric:0.5, Grass:0.5, Ground:0, Flying:2, Dragon:0.5 },
  Grass:    { Fire:0.5, Water:2, Grass:0.5, Poison:0.5, Ground:2, Flying:0.5, Bug:0.5, Rock:2, Dragon:0.5, Steel:0.5 },
  Ice:      { Fire:0.5, Water:0.5, Grass:2, Ice:0.5, Ground:2, Flying:2, Dragon:2, Steel:0.5 },
  Fighting: { Normal:2, Ice:2, Poison:0.5, Flying:0.5, Psychic:0.5, Bug:0.5, Rock:2, Ghost:0, Dark:2, Steel:2, Fairy:0.5 },
  Poison:   { Grass:2, Poison:0.5, Ground:0.5, Rock:0.5, Ghost:0.5, Steel:0, Fairy:2 },
  Ground:   { Fire:2, Electric:2, Grass:0.5, Poison:2, Flying:0, Rock:2, Bug:0.5, Steel:2 },
  Flying:   { Electric:0.5, Grass:2, Fighting:2, Bug:2, Rock:0.5, Steel:0.5 },
  Psychic:  { Fighting:2, Poison:2, Psychic:0.5, Dark:0, Steel:0.5 },
  Bug:      { Fire:0.5, Grass:2, Fighting:0.5, Poison:0.5, Flying:0.5, Psychic:2, Ghost:0.5, Dark:2, Steel:0.5, Fairy:0.5 },
  Rock:     { Fire:2, Ice:2, Fighting:0.5, Ground:0.5, Flying:2, Bug:2, Steel:0.5 },
  Ghost:    { Normal:0, Psychic:2, Ghost:2, Dark:0.5 },
  Dragon:   { Dragon:2, Steel:0.5, Fairy:0 },
  Dark:     { Fighting:0.5, Psychic:2, Ghost:2, Dark:0.5, Fairy:0.5 },
  Steel:    { Fire:0.5, Water:0.5, Electric:0.5, Ice:2, Rock:2, Steel:0.5, Fairy:2 },
  Fairy:    { Fire:0.5, Fighting:2, Poison:0.5, Dragon:2, Dark:2, Steel:0.5 },
};

const ATTACK_MOVES = {
  Normal:   { name:'Tackle',        icon:'💥', motion:'impact', tones:[150, 85], noise:0.09 },
  Fire:     { name:'Ember',         icon:'🔥', motion:'rise',   tones:[240, 120], noise:0.36 },
  Water:    { name:'Water Gun',     icon:'💦', motion:'spray',  tones:[640, 290], noise:0.19 },
  Electric: { name:'Thunder Shock', icon:'⚡', motion:'strike', tones:[960, 1250, 780], voice:'square', noise:0.08 },
  Grass:    { name:'Razor Leaf',    icon:'🍃', motion:'spray',  tones:[340, 470], noise:0.15 },
  Ice:      { name:'Ice Shard',     icon:'❄️', motion:'strike', tones:[1440, 1060, 820] },
  Fighting: { name:'Rock Smash',    icon:'👊', motion:'impact', tones:[195, 105], noise:0.12 },
  Poison:   { name:'Poison Sting',  icon:'🟣', motion:'rise',   tones:[240, 310, 370] },
  Ground:   { name:'Mud-Slap',      icon:'🟤', motion:'spray',  tones:[120, 68], noise:0.22 },
  Flying:   { name:'Gust',          icon:'🌪️', motion:'spray',  tones:[520, 320], noise:0.28 },
  Psychic:  { name:'Confusion',     icon:'🔮', motion:'pulse',  tones:[460, 690, 460], voice:'sine' },
  Bug:      { name:'Bug Bite',      icon:'🐛', motion:'impact', tones:[610, 220], voice:'square' },
  Rock:     { name:'Rock Throw',    icon:'🪨', motion:'strike', tones:[135, 90], noise:0.17 },
  Ghost:    { name:'Shadow Ball',   icon:'👻', motion:'pulse',  tones:[310, 215, 145], voice:'sine' },
  Dragon:   { name:'Dragon Breath', icon:'🐉', motion:'spray',  tones:[280, 180, 100], voice:'sawtooth', noise:0.2 },
  Dark:     { name:'Dark Pulse',    icon:'🌑', motion:'pulse',  tones:[175, 130, 95], voice:'square' },
  Steel:    { name:'Metal Claw',    icon:'✦', motion:'strike', tones:[1130, 590], noise:0.08 },
  Fairy:    { name:'Fairy Wind',    icon:'✨', motion:'rise',   tones:[660, 880, 1320], voice:'sine' },
};

function getAttackTypes(species) {
  if (species.types.length > 1) return species.types;
  const coverage = species.types[0] === 'Normal' ? 'Fighting' : 'Normal';
  return [...species.types, coverage];
}

// ---- Species definitions ----
const SPECIES = [
  {"id": "nidoran-f", "name": "Nidoran ♀", "types": ["Poison"], "dex": 29, "color": "#A77AC0", "emoji": "🦔", "baseHp": 95, "baseDmg": 23, "lore": "Its sensitive ears listen for nearby sounds."},
  {"id": "nidoran-m", "name": "Nidoran ♂", "types": ["Poison"], "dex": 32, "color": "#A77AC0", "emoji": "🦔", "baseHp": 95, "baseDmg": 23, "lore": "It lifts its big ears to listen in every direction."},
  {"id": "cleffa", "name": "Cleffa", "types": ["Fairy"], "dex": 173, "color": "#E7A6CE", "emoji": "⭐", "baseHp": 95, "baseDmg": 23, "lore": "This tiny star-shaped Pokémon loves the night sky."},
  {"id": "vulpix", "name": "Vulpix", "types": ["Fire"], "dex": 37, "color": "#DF8654", "emoji": "🦊", "baseHp": 95, "baseDmg": 23, "lore": "Its six little tails grow warm with fire."},
  {"id": "bellsprout", "name": "Bellsprout", "types": ["Grass", "Poison"], "dex": 69, "color": "#86B96B", "emoji": "🌱", "baseHp": 95, "baseDmg": 23, "lore": "Its flexible stem sways as it walks on rootlike feet."},
  {"id": "shellder", "name": "Shellder", "types": ["Water"], "dex": 90, "color": "#77AAD4", "emoji": "🐚", "baseHp": 95, "baseDmg": 23, "lore": "Its hard shell closes tightly to protect its soft body."},
  {"id": "exeggcute", "name": "Exeggcute", "types": ["Grass", "Psychic"], "dex": 102, "color": "#86B96B", "emoji": "🥚", "baseHp": 95, "baseDmg": 23, "lore": "Six little companions communicate with psychic power."},
  {"id": "staryu", "name": "Staryu", "types": ["Water"], "dex": 120, "color": "#77AAD4", "emoji": "⭐", "baseHp": 95, "baseDmg": 23, "lore": "The jewel at its center glows when the stars come out."},
  {"id": "sunkern", "name": "Sunkern", "types": ["Grass"], "dex": 191, "color": "#86B96B", "emoji": "🌻", "baseHp": 95, "baseDmg": 23, "lore": "It saves its energy and drinks the morning dew."},
  {"id": "murkrow", "name": "Murkrow", "types": ["Dark", "Flying"], "dex": 198, "color": "#807C9A", "emoji": "🐦‍⬛", "baseHp": 95, "baseDmg": 23, "lore": "It likes shiny objects and hides them in a secret spot."},
  {"id": "misdreavus", "name": "Misdreavus", "types": ["Ghost"], "dex": 200, "color": "#8E80B5", "emoji": "👻", "baseHp": 95, "baseDmg": 23, "lore": "It floats through the night playing surprising tricks."},
  {"id": "lotad", "name": "Lotad", "types": ["Water", "Grass"], "dex": 270, "color": "#77AAD4", "emoji": "🪷", "baseHp": 95, "baseDmg": 23, "lore": "The leaf on its head lets it float on a quiet pond."},
  {"id": "seedot", "name": "Seedot", "types": ["Grass"], "dex": 273, "color": "#86B96B", "emoji": "🌰", "baseHp": 95, "baseDmg": 23, "lore": "It hangs from a branch, looking just like an acorn."},
  {"id": "nosepass", "name": "Nosepass", "types": ["Rock"], "dex": 299, "color": "#AFA08B", "emoji": "🗿", "baseHp": 95, "baseDmg": 23, "lore": "Its magnetic nose always points north."},
  {"id": "skitty", "name": "Skitty", "types": ["Normal"], "dex": 300, "color": "#C6ABAE", "emoji": "🐱", "baseHp": 95, "baseDmg": 23, "lore": "It loves chasing its own fluffy tail."},
  {"id": "budew", "name": "Budew", "types": ["Grass", "Poison"], "dex": 406, "color": "#86B96B", "emoji": "🌱", "baseHp": 95, "baseDmg": 23, "lore": "Warm sunshine helps the small bud on its head open."},
  {"id": "happiny", "name": "Happiny", "types": ["Normal"], "dex": 440, "color": "#C6ABAE", "emoji": "🥚", "baseHp": 95, "baseDmg": 23, "lore": "It carefully carries a little round stone in its pouch."},
  {"id": "pansage", "name": "Pansage", "types": ["Grass"], "dex": 511, "color": "#86B96B", "emoji": "🐒", "baseHp": 95, "baseDmg": 23, "lore": "The leaves on its head can help a tired friend feel better."},
  {"id": "pansear", "name": "Pansear", "types": ["Fire"], "dex": 513, "color": "#DF8654", "emoji": "🐒", "baseHp": 95, "baseDmg": 23, "lore": "The tuft on its head stores enough heat to warm food."},
  {"id": "panpour", "name": "Panpour", "types": ["Water"], "dex": 515, "color": "#77AAD4", "emoji": "🐒", "baseHp": 95, "baseDmg": 23, "lore": "It stores water in the tuft on its head."},
  {"id": "munna", "name": "Munna", "types": ["Psychic"], "dex": 517, "color": "#C58CC4", "emoji": "💤", "baseHp": 95, "baseDmg": 23, "lore": "It eats dreams and releases a soft mist."},
  {"id": "cottonee", "name": "Cottonee", "types": ["Grass", "Fairy"], "dex": 546, "color": "#86B96B", "emoji": "☁️", "baseHp": 95, "baseDmg": 23, "lore": "Its fluffy body drifts along with the breeze."},
  {"id": "petilil", "name": "Petilil", "types": ["Grass"], "dex": 548, "color": "#86B96B", "emoji": "🌱", "baseHp": 95, "baseDmg": 23, "lore": "The leaves on its head grow back after they fall."},
  {"id": "minccino", "name": "Minccino", "types": ["Normal"], "dex": 572, "color": "#C6ABAE", "emoji": "🐭", "baseHp": 95, "baseDmg": 23, "lore": "It sweeps dusty places clean with its fluffy tail."},
  {"id": "tynamo", "name": "Tynamo", "types": ["Electric"], "dex": 602, "color": "#E5C56A", "emoji": "⚡", "baseHp": 95, "baseDmg": 23, "lore": "These tiny swimmers gather in groups to share electric power."},
  {"id": "litwick", "name": "Litwick", "types": ["Ghost", "Fire"], "dex": 607, "color": "#8E80B5", "emoji": "🕯️", "baseHp": 95, "baseDmg": 23, "lore": "A little purple flame flickers above its candle body."},
  {"id": "flabebe", "name": "Flabébé", "types": ["Fairy"], "dex": 669, "color": "#E7A6CE", "emoji": "🌸", "baseHp": 95, "baseDmg": 23, "lore": "It chooses a flower and cares for it throughout its life."},
  {"id": "honedge", "name": "Honedge", "types": ["Steel", "Ghost"], "dex": 679, "color": "#95A2BC", "emoji": "🗡️", "baseHp": 95, "baseDmg": 23, "lore": "A mysterious spirit lives inside this old sword."},
  {"id": "helioptile", "name": "Helioptile", "types": ["Electric", "Normal"], "dex": 694, "color": "#E5C56A", "emoji": "🦎", "baseHp": 95, "baseDmg": 23, "lore": "It uses the sun to generate electricity."},
  {"id": "grubbin", "name": "Grubbin", "types": ["Bug"], "dex": 736, "color": "#A3B969", "emoji": "🐛", "baseHp": 95, "baseDmg": 23, "lore": "Its strong jaws help it dig through the soil."},
  {"id": "crabrawler", "name": "Crabrawler", "types": ["Fighting"], "dex": 739, "color": "#BC8C78", "emoji": "🦀", "baseHp": 95, "baseDmg": 23, "lore": "It uses its big claws to gather food and train."},
  {"id": "tadbulb", "name": "Tadbulb", "types": ["Electric"], "dex": 938, "color": "#E5C56A", "emoji": "💡", "baseHp": 95, "baseDmg": 23, "lore": "It floats in the air and makes its head glow."},
  {"id": "capsakid", "name": "Capsakid", "types": ["Grass"], "dex": 951, "color": "#86B96B", "emoji": "🌶️", "baseHp": 95, "baseDmg": 23, "lore": "This small Pokémon likes to gather spicy plant food."},
  {"id": "cetoddle", "name": "Cetoddle", "types": ["Ice"], "dex": 974, "color": "#A2D4DE", "emoji": "🐳", "baseHp": 95, "baseDmg": 23, "lore": "It wanders snowy places with its little herd."},
  {"id": "pichu", "name": "Pichu", "types": ["Electric"], "dex": 172, "color": "#E5C56A", "emoji": "⚡", "baseHp": 90, "baseDmg": 20, "lore": "It is still learning to control the sparks in its cheeks."},
  {"id": "igglybuff", "name": "Igglybuff", "types": ["Normal", "Fairy"], "dex": 174, "color": "#C6ABAE", "emoji": "🎵", "baseHp": 90, "baseDmg": 20, "lore": "It practices singing with a soft, bouncy body."},
  {"id": "pineco", "name": "Pineco", "types": ["Bug"], "dex": 204, "color": "#A3B969", "emoji": "🌲", "baseHp": 90, "baseDmg": 20, "lore": "Its pinecone-like shell keeps it safe while it hangs from a branch."},

  { id:'pikachu',    name:'Pikachu',    types:['Electric'],             dex:25,  color:'#FFD700', emoji:'⚡', baseHp:100, baseDmg:25, lore:'Stores electricity in its cheeks. Raises its tail to check its surroundings.' },
  { id:'charmander', name:'Charmander', types:['Fire'],                 dex:4,   color:'#FF6B35', emoji:'🔥', baseHp:95,  baseDmg:26, lore:'The flame on its tail shows its health. Born with fiery power.' },
  { id:'bulbasaur',  name:'Bulbasaur',  types:['Grass','Poison'],       dex:1,   color:'#4CAF50', emoji:'🌿', baseHp:105, baseDmg:23, lore:'A seed on its back grows with it. Soaks up sun for energy.' },
  { id:'squirtle',   name:'Squirtle',   types:['Water'],                dex:7,   color:'#2196F3', emoji:'💧', baseHp:100, baseDmg:24, lore:'Its shell is not just for defense. Grooved surface helps it swim fast.' },
  { id:'jigglypuff', name:'Jigglypuff', types:['Normal','Fairy'],       dex:39,  color:'#FFB6C1', emoji:'🎵', baseHp:115, baseDmg:20, lore:'Sings a lullaby that makes everyone fall asleep. Very bouncy!' },
  { id:'meowth',     name:'Meowth',     types:['Normal'],               dex:52,  color:'#FFF8DC', emoji:'😺', baseHp:90,  baseDmg:22, lore:'Loves shiny coins. The gold coin on its head brings good luck.' },
  { id:'psyduck',    name:'Psyduck',    types:['Water'],                dex:54,  color:'#FFD700', emoji:'🤯', baseHp:95,  baseDmg:23, lore:'Always has a headache. When it gets too bad, amazing powers awaken!' },
  { id:'growlithe',  name:'Growlithe',  types:['Fire'],                 dex:58,  color:'#FF8C00', emoji:'🐕', baseHp:100, baseDmg:25, lore:'Brave and loyal. Barks to protect its trainer from danger.' },
  { id:'abra',       name:'Abra',       types:['Psychic'],              dex:63,  color:'#8B6914', emoji:'🔮', baseHp:85,  baseDmg:28, lore:'Sleeps 18 hours a day. Can teleport even while dreaming!' },
  { id:'machop',     name:'Machop',     types:['Fighting'],             dex:66,  color:'#808080', emoji:'💪', baseHp:110, baseDmg:24, lore:'Trains by lifting heavy rocks. Its muscles never get tired.' },
  { id:'geodude',    name:'Geodude',    types:['Rock','Ground'],        dex:74,  color:'#A0522D', emoji:'🪨', baseHp:105, baseDmg:22, lore:'Lives on mountain paths. Looks like a rock, so watch your step!' },
  { id:'ponyta',     name:'Ponyta',     types:['Fire'],                 dex:77,  color:'#FFE4B5', emoji:'🐴', baseHp:95,  baseDmg:26, lore:'Its fiery mane grows hotter when it runs fast. Very gentle.' },
  { id:'slowpoke',   name:'Slowpoke',   types:['Water','Psychic'],      dex:79,  color:'#FFB6C1', emoji:'🦥', baseHp:120, baseDmg:20, lore:'Very slow and dreamy. It takes 5 seconds to feel pain!' },
  { id:'magnemite',  name:'Magnemite',  types:['Electric','Steel'],     dex:81,  color:'#C0C0C0', emoji:'🧲', baseHp:90,  baseDmg:26, lore:'Floats using magnetic waves. Its two magnets never miss a signal.' },
  { id:'doduo',      name:'Doduo',      types:['Normal','Flying'],      dex:84,  color:'#8B7355', emoji:'🐦', baseHp:95,  baseDmg:24, lore:'Two heads work together. Runs super fast on long legs.' },
  { id:'seel',       name:'Seel',       types:['Water'],                dex:86,  color:'#F0F8FF', emoji:'🦭', baseHp:105, baseDmg:22, lore:'Loves cold water. Its thick fur keeps it warm in the iciest seas.' },
  { id:'grimer',     name:'Grimer',     types:['Poison'],               dex:88,  color:'#800080', emoji:'🟣', baseHp:110, baseDmg:23, lore:'Born from sludge. Wherever it slides by, no plants will ever grow.' },
  { id:'gastly',     name:'Gastly',     types:['Ghost','Poison'],       dex:92,  color:'#4B0082', emoji:'👻', baseHp:85,  baseDmg:27, lore:'Made of gas! It can slip through any wall. Loves to surprise people.' },
  { id:'onix',       name:'Onix',       types:['Rock','Ground'],        dex:95,  color:'#696969', emoji:'🐍', baseHp:115, baseDmg:21, lore:'A giant rock snake. Digs tunnels underground at 50 miles per hour!' },
  { id:'eevee',      name:'Eevee',      types:['Normal'],               dex:133, color:'#C4A46C', emoji:'🦊', baseHp:100, baseDmg:25, lore:'Its DNA is special. Can evolve into many different forms!' },
  { id:'azurill',    name:'Azurill',    types:['Normal','Fairy'],       dex:298, color:'#69B9E8', emoji:'🫧', baseHp:90,  baseDmg:20, lore:'Bounces on its big, rubbery tail and uses it as a float in water.' },
  { id:'togepi',     name:'Togepi',     types:['Fairy'],                dex:175, color:'#FFF0C2', emoji:'🥚', baseHp:95,  baseDmg:20, lore:'Its eggshell holds the happiness it gathers from those around it.' },
  { id:'carbink',    name:'Carbink',    types:['Rock','Fairy'],         dex:703, color:'#92BFD6', emoji:'💎', baseHp:120, baseDmg:22, lore:'Born deep underground, it sparkles with jewels embedded in its body.' },
  { id:'oddish', name:'Oddish', types:['Grass','Poison'], dex:43, color:'#5471A8', emoji:'🌱', baseHp:95, baseDmg:22, lore:'It rests in the soil by day and wanders under the moonlight.' },
  { id:'poliwag', name:'Poliwag', types:['Water'], dex:60, color:'#6293CD', emoji:'🌀', baseHp:95, baseDmg:23, lore:'Its round belly has a spiral pattern. Its tail helps it swim.' },
  { id:'tyrogue', name:'Tyrogue', types:['Fighting'], dex:236, color:'#B6A2B7', emoji:'🥊', baseHp:90, baseDmg:24, lore:'This little fighter practices every day to find its favorite fighting style.' },
  { id:'ralts', name:'Ralts', types:['Psychic','Fairy'], dex:280, color:'#8BB59A', emoji:'💚', baseHp:85, baseDmg:25, lore:'The horns on its head sense the feelings of people and Pokémon.' },
  { id:'snorunt', name:'Snorunt', types:['Ice'], dex:361, color:'#E5C66E', emoji:'🥶', baseHp:95, baseDmg:23, lore:'It gathers with friends in snowy places and eats snow and ice.' },
  { id:'applin', name:'Applin', types:['Grass','Dragon'], dex:840, color:'#9BB357', emoji:'🍎', baseHp:95, baseDmg:22, lore:'A tiny Pokémon shelters inside an apple and eats its sweet flesh.' },
  { id:'forretress', name:'Forretress', types:['Bug','Steel'],          dex:205, color:'#A894B8', emoji:'🛡️', baseHp:125, baseDmg:24, lore:'Its sturdy steel shell protects its body. It clings to trees and surprises foes.' },
];

// Legendary and mythical Pokémon appear rarely in wild encounters.
const LEGENDARY_SPECIES = [
  { id:'ronny-hamudi', name:'Ronny Hamudi', types:['Ground'], sprite:'sprites/ronny-hamudi.png', color:'#B6814C', emoji:'🐹', baseHp:380, baseDmg:24, legendary:true, useBaseHpInWild:true, lore:'A mythical Pokémon whose big eyes help him find his way through the burrows he digs with his tiny paws.' },
  { id:'articuno',  name:'Articuno',  types:['Ice','Flying'],      dex:144, color:'#82C9EE', emoji:'❄️', baseHp:145, baseDmg:36, legendary:true, lore:'A legendary bird whose icy wings can make snow fall.' },
  { id:'zapdos',    name:'Zapdos',    types:['Electric','Flying'], dex:145, color:'#E7C52C', emoji:'⚡', baseHp:140, baseDmg:38, legendary:true, lore:'A legendary bird that gains power from thunderstorms.' },
  { id:'moltres',   name:'Moltres',   types:['Fire','Flying'],     dex:146, color:'#E66B32', emoji:'🔥', baseHp:145, baseDmg:37, legendary:true, lore:'A legendary bird whose fiery wings light up the sky.' },
  { id:'mewtwo',    name:'Mewtwo',    types:['Psychic'],           dex:150, color:'#A88BC7', emoji:'🔮', baseHp:155, baseDmg:42, legendary:true, lore:'A tremendously powerful Pokémon created through science.' },
  { id:'mew',       name:'Mew',       types:['Psychic'],           dex:151, color:'#E8A8C8', emoji:'✨', baseHp:145, baseDmg:39, legendary:true, lore:'A playful mythical Pokémon said to contain every Pokémon gene.' },
  { id:'lugia',     name:'Lugia',     types:['Psychic','Flying'],  dex:249, color:'#D8E1ED', emoji:'🌊', baseHp:165, baseDmg:39, legendary:true, lore:'The guardian of the seas sleeps quietly in deep ocean trenches.' },
  { id:'ho-oh',     name:'Ho-Oh',     types:['Fire','Flying'],     dex:250, color:'#D95A37', emoji:'🌈', baseHp:160, baseDmg:40, legendary:true, lore:'Its rainbow wings are said to bring happiness.' },
  { id:'rayquaza',  name:'Rayquaza',  types:['Dragon','Flying'],   dex:384, color:'#3E9A78', emoji:'🐉', baseHp:160, baseDmg:43, legendary:true, lore:'It soars high above the clouds and watches over the world.' },
  { id:'diancie',   name:'Diancie',   types:['Rock','Fairy'],      dex:719, color:'#E8A0C4', emoji:'💎', baseHp:145, baseDmg:38, legendary:true, lore:'A mythical Pokémon that creates sparkling diamonds by compressing the air.' },
  { id:'type-null', name:'Type: Null', types:['Normal'],            dex:772, color:'#8C8A7E', emoji:'🛡️', baseHp:135, baseDmg:34, legendary:true, lore:'A rare Pokémon wearing a heavy control mask.' },
  { id:'meltan',    name:'Meltan',    types:['Steel'],             dex:808, color:'#AEB8C2', emoji:'🔩', baseHp:125, baseDmg:33, legendary:true, lore:'A tiny mythical Pokémon that absorbs metal into its body.' },
  { id:'kubfu',     name:'Kubfu',     types:['Fighting'],          dex:891, color:'#D8D2C8', emoji:'🥋', baseHp:130, baseDmg:35, legendary:true, lore:'It trains hard to strengthen its body and spirit.' },
  { id:'eternatus', name:'Eternatus', types:['Poison','Dragon'],    dex:890, color:'#AE395F', emoji:'☄️', baseHp:170, baseDmg:42, legendary:true, lore:'A mysterious legendary Pokémon whose core releases tremendous energy.' },
];

// Evolved forms are available to the player's collection but not the wild pool.
const EVOLVED_SPECIES = [
  {"id": "nidorina", "name": "Nidorina", "types": ["Poison"], "dex": 30, "color": "#A77AC0", "emoji": "🦔", "baseHp": 115, "baseDmg": 27, "lore": "It relaxes its spines when resting with its family."},
  {"id": "nidoqueen", "name": "Nidoqueen", "types": ["Poison", "Ground"], "dex": 31, "color": "#A77AC0", "emoji": "🦏", "baseHp": 135, "baseDmg": 32, "lore": "Its sturdy armor helps it protect its young."},
  {"id": "nidorino", "name": "Nidorino", "types": ["Poison"], "dex": 33, "color": "#A77AC0", "emoji": "🦔", "baseHp": 115, "baseDmg": 27, "lore": "Its strong horn can break through hard rocks."},
  {"id": "nidoking", "name": "Nidoking", "types": ["Poison", "Ground"], "dex": 34, "color": "#A77AC0", "emoji": "🦏", "baseHp": 135, "baseDmg": 32, "lore": "Its powerful tail helps it keep its balance."},
  {"id": "clefairy", "name": "Clefairy", "types": ["Fairy"], "dex": 35, "color": "#E7A6CE", "emoji": "🌙", "baseHp": 115, "baseDmg": 27, "lore": "It gathers with friends to dance beneath the moon."},
  {"id": "clefable", "name": "Clefable", "types": ["Fairy"], "dex": 36, "color": "#E7A6CE", "emoji": "🌙", "baseHp": 135, "baseDmg": 32, "lore": "Its sensitive ears can hear even very distant sounds."},
  {"id": "ninetales", "name": "Ninetales", "types": ["Fire"], "dex": 38, "color": "#DF8654", "emoji": "🦊", "baseHp": 135, "baseDmg": 32, "lore": "Its nine flowing tails gleam like gold."},
  {"id": "weepinbell", "name": "Weepinbell", "types": ["Grass", "Poison"], "dex": 70, "color": "#86B96B", "emoji": "🌿", "baseHp": 115, "baseDmg": 27, "lore": "It hangs from a branch using the hook on its head."},
  {"id": "victreebel", "name": "Victreebel", "types": ["Grass", "Poison"], "dex": 71, "color": "#86B96B", "emoji": "🍃", "baseHp": 135, "baseDmg": 32, "lore": "Its sweet scent attracts insects to its leafy mouth."},
  {"id": "cloyster", "name": "Cloyster", "types": ["Water", "Ice"], "dex": 91, "color": "#77AAD4", "emoji": "🐚", "baseHp": 135, "baseDmg": 32, "lore": "Its spiky shell guards it in the cold sea."},
  {"id": "exeggutor", "name": "Exeggutor", "types": ["Grass", "Psychic"], "dex": 103, "color": "#86B96B", "emoji": "🌴", "baseHp": 135, "baseDmg": 32, "lore": "Its three heads enjoy the sunshine together."},
  {"id": "starmie", "name": "Starmie", "types": ["Water", "Psychic"], "dex": 121, "color": "#77AAD4", "emoji": "🌟", "baseHp": 135, "baseDmg": 32, "lore": "Its central jewel shines in many different colors."},
  {"id": "sunflora", "name": "Sunflora", "types": ["Grass"], "dex": 192, "color": "#86B96B", "emoji": "🌻", "baseHp": 135, "baseDmg": 32, "lore": "It turns toward the sun to gather energy."},
  {"id": "honchkrow", "name": "Honchkrow", "types": ["Dark", "Flying"], "dex": 430, "color": "#807C9A", "emoji": "🎩", "baseHp": 135, "baseDmg": 32, "lore": "A flock of Murkrow follows its call."},
  {"id": "mismagius", "name": "Mismagius", "types": ["Ghost"], "dex": 429, "color": "#8E80B5", "emoji": "🪄", "baseHp": 135, "baseDmg": 32, "lore": "Its mysterious cries sound like magical chants."},
  {"id": "lombre", "name": "Lombre", "types": ["Water", "Grass"], "dex": 271, "color": "#77AAD4", "emoji": "🪷", "baseHp": 115, "baseDmg": 27, "lore": "It rests by the water during the day."},
  {"id": "ludicolo", "name": "Ludicolo", "types": ["Water", "Grass"], "dex": 272, "color": "#77AAD4", "emoji": "💃", "baseHp": 135, "baseDmg": 32, "lore": "A lively rhythm makes its whole body start dancing."},
  {"id": "nuzleaf", "name": "Nuzleaf", "types": ["Grass", "Dark"], "dex": 274, "color": "#86B96B", "emoji": "🍂", "baseHp": 115, "baseDmg": 27, "lore": "It makes music with the leaf on its head."},
  {"id": "shiftry", "name": "Shiftry", "types": ["Grass", "Dark"], "dex": 275, "color": "#86B96B", "emoji": "🍃", "baseHp": 135, "baseDmg": 32, "lore": "Its leafy fans can whip up powerful gusts of wind."},
  {"id": "probopass", "name": "Probopass", "types": ["Rock", "Steel"], "dex": 476, "color": "#AFA08B", "emoji": "🧲", "baseHp": 135, "baseDmg": 32, "lore": "It guides its little magnetic companions with strong magnetism."},
  {"id": "delcatty", "name": "Delcatty", "types": ["Normal"], "dex": 301, "color": "#C6ABAE", "emoji": "🐈", "baseHp": 135, "baseDmg": 32, "lore": "It chooses a comfortable place to rest each day."},
  {"id": "roselia", "name": "Roselia", "types": ["Grass", "Poison"], "dex": 315, "color": "#86B96B", "emoji": "🌹", "baseHp": 115, "baseDmg": 27, "lore": "The flowers on its arms give off a gentle scent."},
  {"id": "roserade", "name": "Roserade", "types": ["Grass", "Poison"], "dex": 407, "color": "#86B96B", "emoji": "💐", "baseHp": 135, "baseDmg": 32, "lore": "It moves gracefully while waving its flower bouquets."},
  {"id": "chansey", "name": "Chansey", "types": ["Normal"], "dex": 113, "color": "#C6ABAE", "emoji": "🥚", "baseHp": 115, "baseDmg": 27, "lore": "This kind Pokémon shares its nutritious eggs."},
  {"id": "blissey", "name": "Blissey", "types": ["Normal"], "dex": 242, "color": "#C6ABAE", "emoji": "💗", "baseHp": 135, "baseDmg": 32, "lore": "It brings comfort to anyone who feels sad."},
  {"id": "simisage", "name": "Simisage", "types": ["Grass"], "dex": 512, "color": "#86B96B", "emoji": "🐒", "baseHp": 135, "baseDmg": 32, "lore": "Its leafy crest stands tall above its head."},
  {"id": "simisear", "name": "Simisear", "types": ["Fire"], "dex": 514, "color": "#DF8654", "emoji": "🐒", "baseHp": 135, "baseDmg": 32, "lore": "It scatters embers from its warm body as it moves."},
  {"id": "simipour", "name": "Simipour", "types": ["Water"], "dex": 516, "color": "#77AAD4", "emoji": "🐒", "baseHp": 135, "baseDmg": 32, "lore": "Its tail can send out a powerful stream of water."},
  {"id": "musharna", "name": "Musharna", "types": ["Psychic"], "dex": 518, "color": "#C58CC4", "emoji": "💤", "baseHp": 135, "baseDmg": 32, "lore": "The mist around it holds the dreams it has eaten."},
  {"id": "whimsicott", "name": "Whimsicott", "types": ["Grass", "Fairy"], "dex": 547, "color": "#86B96B", "emoji": "☁️", "baseHp": 135, "baseDmg": 32, "lore": "It rides on the wind and enjoys playful tricks."},
  {"id": "lilligant", "name": "Lilligant", "types": ["Grass"], "dex": 549, "color": "#86B96B", "emoji": "🌺", "baseHp": 135, "baseDmg": 32, "lore": "Its beautiful flower gives off a relaxing scent."},
  {"id": "cinccino", "name": "Cinccino", "types": ["Normal"], "dex": 573, "color": "#C6ABAE", "emoji": "🧣", "baseHp": 135, "baseDmg": 32, "lore": "Its silky fur stays smooth and clean."},
  {"id": "eelektrik", "name": "Eelektrik", "types": ["Electric"], "dex": 603, "color": "#E5C56A", "emoji": "⚡", "baseHp": 115, "baseDmg": 27, "lore": "The spots on its body can release electricity."},
  {"id": "eelektross", "name": "Eelektross", "types": ["Electric"], "dex": 604, "color": "#E5C56A", "emoji": "⚡", "baseHp": 135, "baseDmg": 32, "lore": "Its strong arms help it pull itself from the water."},
  {"id": "lampent", "name": "Lampent", "types": ["Ghost", "Fire"], "dex": 608, "color": "#8E80B5", "emoji": "🏮", "baseHp": 115, "baseDmg": 27, "lore": "It drifts through the air like a floating lantern."},
  {"id": "chandelure", "name": "Chandelure", "types": ["Ghost", "Fire"], "dex": 609, "color": "#8E80B5", "emoji": "🕯️", "baseHp": 135, "baseDmg": 32, "lore": "Its ghostly flames sway from its curling arms."},
  {"id": "floette", "name": "Floette", "types": ["Fairy"], "dex": 670, "color": "#E7A6CE", "emoji": "🌷", "baseHp": 115, "baseDmg": 27, "lore": "It tends flowers and helps them bloom."},
  {"id": "florges", "name": "Florges", "types": ["Fairy"], "dex": 671, "color": "#E7A6CE", "emoji": "💐", "baseHp": 135, "baseDmg": 32, "lore": "It makes beautiful gardens filled with flowers."},
  {"id": "doublade", "name": "Doublade", "types": ["Steel", "Ghost"], "dex": 680, "color": "#95A2BC", "emoji": "⚔️", "baseHp": 115, "baseDmg": 27, "lore": "Its two blades move together with a shared spirit."},
  {"id": "aegislash", "name": "Aegislash", "types": ["Steel", "Ghost"], "dex": 681, "color": "#95A2BC", "emoji": "🛡️", "baseHp": 135, "baseDmg": 32, "lore": "It carries a shield and a blade to guard its trainer."},
  {"id": "heliolisk", "name": "Heliolisk", "types": ["Electric", "Normal"], "dex": 695, "color": "#E5C56A", "emoji": "☀️", "baseHp": 135, "baseDmg": 32, "lore": "Spreading its frill helps it gather sunlight."},
  {"id": "charjabug", "name": "Charjabug", "types": ["Bug", "Electric"], "dex": 737, "color": "#A3B969", "emoji": "🔋", "baseHp": 115, "baseDmg": 27, "lore": "It stores electric power inside its sturdy body."},
  {"id": "vikavolt", "name": "Vikavolt", "types": ["Bug", "Electric"], "dex": 738, "color": "#A3B969", "emoji": "🪲", "baseHp": 135, "baseDmg": 32, "lore": "It flies through the forest and releases electric beams."},
  {"id": "crabominable", "name": "Crabominable", "types": ["Fighting", "Ice"], "dex": 740, "color": "#BC8C78", "emoji": "🦀", "baseHp": 135, "baseDmg": 32, "lore": "Its fluffy fur keeps it warm on snowy mountains."},
  {"id": "bellibolt", "name": "Bellibolt", "types": ["Electric"], "dex": 939, "color": "#E5C56A", "emoji": "🐸", "baseHp": 135, "baseDmg": 32, "lore": "Its stretchy belly helps it generate electricity."},
  {"id": "scovillain", "name": "Scovillain", "types": ["Grass", "Fire"], "dex": 952, "color": "#86B96B", "emoji": "🌶️", "baseHp": 135, "baseDmg": 32, "lore": "Its two pepper heads can unleash fiery power."},
  {"id": "cetitan", "name": "Cetitan", "types": ["Ice"], "dex": 975, "color": "#A2D4DE", "emoji": "🐳", "baseHp": 135, "baseDmg": 32, "lore": "Its thick body and strong legs carry it across the snow."},

  { id:'gloom', name:'Gloom', types:['Grass','Poison'], dex:44, color:'#6679AD', emoji:'🌺', baseHp:115, baseDmg:27, lore:'The flower on its head gives off a powerful smell.' },
  { id:'vileplume', name:'Vileplume', types:['Grass','Poison'], dex:45, color:'#CC6876', emoji:'🌺', baseHp:135, baseDmg:32, lore:'Its giant flower scatters clouds of pollen when it moves.' },
  { id:'bellossom', name:'Bellossom', types:['Grass'], dex:182, color:'#77B568', emoji:'🌼', baseHp:135, baseDmg:32, lore:'It dances in warm sunlight, making its flower petals shine.' },
  { id:'poliwhirl', name:'Poliwhirl', types:['Water'], dex:61, color:'#6293CD', emoji:'🌀', baseHp:115, baseDmg:27, lore:'It can live on land but prefers swimming in cool water.' },
  { id:'poliwrath', name:'Poliwrath', types:['Water','Fighting'], dex:62, color:'#4C76B5', emoji:'🥊', baseHp:140, baseDmg:32, lore:'Its strong arms and legs make it a tireless swimmer.' },
  { id:'politoed', name:'Politoed', types:['Water'], dex:186, color:'#87B652', emoji:'🐸', baseHp:140, baseDmg:32, lore:'Its cheerful croaking brings Poliwag and Poliwhirl together.' },
  { id:'hitmonlee', name:'Hitmonlee', types:['Fighting'], dex:106, color:'#B4936B', emoji:'🦵', baseHp:115, baseDmg:32, lore:'Its springy legs stretch to deliver long-reaching kicks.' },
  { id:'hitmonchan', name:'Hitmonchan', types:['Fighting'], dex:107, color:'#BA9C7D', emoji:'🥊', baseHp:115, baseDmg:32, lore:'It throws quick punches with the spirit of a champion boxer.' },
  { id:'hitmontop', name:'Hitmontop', types:['Fighting'], dex:237, color:'#8EABC4', emoji:'🌀', baseHp:115, baseDmg:32, lore:'It spins on its head and balances while delivering kicks.' },
  { id:'kirlia', name:'Kirlia', types:['Psychic','Fairy'], dex:281, color:'#8BB59A', emoji:'💃', baseHp:105, baseDmg:29, lore:'Happy feelings give it the energy to dance and use psychic powers.' },
  { id:'gardevoir', name:'Gardevoir', types:['Psychic','Fairy'], dex:282, color:'#87BCA3', emoji:'💚', baseHp:125, baseDmg:34, lore:'Its psychic powers help it protect a trainer it trusts.' },
  { id:'gallade', name:'Gallade', types:['Psychic','Fighting'], dex:475, color:'#75A887', emoji:'⚔️', baseHp:125, baseDmg:34, lore:'It uses the blades on its elbows to protect others.' },
  { id:'glalie', name:'Glalie', types:['Ice'], dex:362, color:'#B4D1DE', emoji:'🧊', baseHp:125, baseDmg:31, lore:'A hard shell of ice covers its round body.' },
  { id:'froslass', name:'Froslass', types:['Ice','Ghost'], dex:478, color:'#C0D9E8', emoji:'👻', baseHp:125, baseDmg:31, lore:'It glides quietly through snowy mountains on icy winds.' },
  { id:'flapple', name:'Flapple', types:['Grass','Dragon'], dex:841, color:'#A8BC60', emoji:'🍏', baseHp:120, baseDmg:31, lore:'It uses pieces of apple peel as wings to glide through the air.' },
  { id:'appletun', name:'Appletun', types:['Grass','Dragon'], dex:842, color:'#94AE64', emoji:'🥧', baseHp:140, baseDmg:29, lore:'Its sweet apple body gives off a scent that attracts Bug Pokémon.' },
  { id:'dipplin', name:'Dipplin', types:['Grass','Dragon'], dex:1011, color:'#BE6C55', emoji:'🍯', baseHp:115, baseDmg:27, lore:'Two little Pokémon share an apple coated in sticky syrup.' },
  { id:'hydrapple', name:'Hydrapple', types:['Grass','Dragon'], dex:1019, color:'#AE6954', emoji:'🐉', baseHp:140, baseDmg:33, lore:'Seven small dragonlike Pokémon live together in an apple made of syrup.' },
  { id:'espeon', name:'Espeon', types:['Psychic'], dex:196, color:'#BD91C9', emoji:'🔮', baseHp:110, baseDmg:34, lore:'It senses tiny changes in the air with its fine fur.' },
  { id:'umbreon', name:'Umbreon', types:['Dark'], dex:197, color:'#454454', emoji:'🌙', baseHp:140, baseDmg:28, lore:'The rings on its body glow in the moonlight.' },
  { id:'sylveon', name:'Sylveon', types:['Fairy'], dex:700, color:'#E9A4C6', emoji:'🎀', baseHp:130, baseDmg:31, lore:'Its ribbonlike feelers send out a soothing aura.' },
  { id:'slowking', name:'Slowking', types:['Water','Psychic'], dex:199, color:'#D98FAB', emoji:'👑', baseHp:140, baseDmg:25, lore:'The Shellder on its head awakened remarkable intelligence.' },
  { id:'urshifu-rapid-strike', name:'Urshifu (Rapid Strike)', types:['Fighting','Water'], dex:892, sprite:SPRITE_BASE + '10191.png', color:'#547A9A', emoji:'🌊', baseHp:155, baseDmg:43, legendary:true, lore:'Its flowing martial arts deliver a rapid series of strikes.' },
  { id:'vaporeon', name:'Vaporeon', types:['Water'], dex:134, color:'#559DD9', emoji:'💧', baseHp:140, baseDmg:28, lore:'Its body blends into the water when it swims.' },
  { id:'jolteon', name:'Jolteon', types:['Electric'], dex:135, color:'#EAC344', emoji:'⚡', baseHp:105, baseDmg:33, lore:'Its spiky fur crackles with electricity.' },
  { id:'flareon', name:'Flareon', types:['Fire'], dex:136, color:'#E87C42', emoji:'🔥', baseHp:115, baseDmg:32, lore:'It stores heat inside its body to breathe fire.' },
  { id:'leafeon', name:'Leafeon', types:['Grass'], dex:470, color:'#87B566', emoji:'🍃', baseHp:120, baseDmg:29, lore:'It makes its own energy from sunlight like a plant.' },
  { id:'glaceon', name:'Glaceon', types:['Ice'], dex:471, color:'#84C8DE', emoji:'❄️', baseHp:115, baseDmg:31, lore:'It chills the air around it to make tiny ice crystals.' },
  { id:'king-ronny', name:'King Ronny', types:['Ground'], sprite:'sprites/king-ronny.png', color:'#B6814C', emoji:'👑', baseHp:540, baseDmg:45, legendary:true, lore:'This mythical king wears a golden crown and a giant ruby ring. A stomp from his tiny paws can shake an entire burrow.' },
  { id:'marill',     name:'Marill',     types:['Water','Fairy'],     dex:183, color:'#69B9E8', emoji:'🫧', baseHp:110, baseDmg:25, lore:'Its round tail keeps it afloat while it dives for food.' },
  { id:'azumarill',  name:'Azumarill',  types:['Water','Fairy'],     dex:184, color:'#499CDD', emoji:'🫧', baseHp:135, baseDmg:30, bellyDrumming:true, lore:'Its long ears pick up faint sounds even when it swims underwater.' },
  { id:'togetic',    name:'Togetic',    types:['Fairy','Flying'],   dex:176, color:'#F1E9DA', emoji:'🪽', baseHp:115, baseDmg:25, lore:'It flies in search of kind people and shares happiness wherever it lands.' },
  { id:'togekiss',   name:'Togekiss',   types:['Fairy','Flying'],   dex:468, color:'#E2E8F8', emoji:'🕊️', baseHp:140, baseDmg:32, lore:'It glides on broad wings and visits places where people live in peace.' },
  { id:'raichu',     name:'Raichu',     types:['Electric'],          dex:26,  color:'#E6A23C', emoji:'⚡', baseHp:110, baseDmg:30, lore:'Its long tail grounds its powerful electricity.' },
  { id:'charmeleon', name:'Charmeleon', types:['Fire'],              dex:5,   color:'#E65A36', emoji:'🔥', baseHp:110, baseDmg:30, lore:'A fiery fighter whose tail flame burns brighter in battle.' },
  { id:'ivysaur',    name:'Ivysaur',    types:['Grass','Poison'],    dex:2,   color:'#4FAF68', emoji:'🌺', baseHp:120, baseDmg:27, lore:'Sunlight helps the large bud on its back grow strong.' },
  { id:'wartortle',  name:'Wartortle',  types:['Water'],             dex:8,   color:'#5796D1', emoji:'💧', baseHp:115, baseDmg:28, lore:'Its fluffy tail is a symbol of long life.' },
  { id:'wigglytuff', name:'Wigglytuff', types:['Normal','Fairy'],    dex:40,  color:'#EFA4C3', emoji:'🎵', baseHp:135, baseDmg:24, lore:'Its soft body can inflate like a balloon.' },
  { id:'persian',    name:'Persian',    types:['Normal'],            dex:53,  color:'#E8D79D', emoji:'🐈', baseHp:105, baseDmg:27, lore:'An elegant and quick Pokémon with a shining forehead gem.' },
  { id:'golduck',    name:'Golduck',    types:['Water'],             dex:55,  color:'#3E78C4', emoji:'🌊', baseHp:115, baseDmg:28, lore:'A powerful swimmer that uses mysterious psychic skill.' },
  { id:'arcanine',   name:'Arcanine',   types:['Fire'],              dex:59,  color:'#E87832', emoji:'🐕', baseHp:125, baseDmg:31, lore:'A brave, legendary-looking Pokémon that runs like the wind.' },
  { id:'kadabra',    name:'Kadabra',    types:['Psychic'],           dex:64,  color:'#D5A33E', emoji:'🥄', baseHp:100, baseDmg:33, lore:'Its spoon focuses strong psychic waves.' },
  { id:'machoke',    name:'Machoke',    types:['Fighting'],          dex:67,  color:'#687E94', emoji:'💪', baseHp:130, baseDmg:29, lore:'Its powerful muscles can lift enormous weights.' },
  { id:'graveler',   name:'Graveler',   types:['Rock','Ground'],     dex:75,  color:'#887462', emoji:'🪨', baseHp:125, baseDmg:27, lore:'It rolls down mountain paths without slowing down.' },
  { id:'rapidash',   name:'Rapidash',   types:['Fire'],              dex:78,  color:'#F4D9A2', emoji:'🐎', baseHp:115, baseDmg:31, lore:'Its blazing mane streams behind it as it races.' },
  { id:'slowbro',    name:'Slowbro',    types:['Water','Psychic'],   dex:80,  color:'#D98FAB', emoji:'🦥', baseHp:140, baseDmg:25, lore:'A Shellder on its tail awakened stronger powers.' },
  { id:'magneton',   name:'Magneton',   types:['Electric','Steel'], dex:82,  color:'#AEB8C2', emoji:'🧲', baseHp:110, baseDmg:31, lore:'Three Magnemite combine to create powerful magnetism.' },
  { id:'dodrio',     name:'Dodrio',     types:['Normal','Flying'],   dex:85,  color:'#8A654D', emoji:'🐦', baseHp:115, baseDmg:29, lore:'Three heads plan together while its strong legs sprint.' },
  { id:'dewgong',    name:'Dewgong',    types:['Water','Ice'],       dex:87,  color:'#DDECF4', emoji:'🦭', baseHp:125, baseDmg:27, lore:'It glides through icy seas using its streamlined body.' },
  { id:'muk',        name:'Muk',        types:['Poison'],            dex:89,  color:'#694080', emoji:'🟣', baseHp:130, baseDmg:28, lore:'Its thick body absorbs waste and grows even larger.' },
  { id:'haunter',    name:'Haunter',    types:['Ghost','Poison'],    dex:93,  color:'#624286', emoji:'👻', baseHp:100, baseDmg:32, lore:'It floats through walls and loves playing spooky tricks.' },
  { id:'steelix',    name:'Steelix',    types:['Steel','Ground'],    dex:208, color:'#8C99A3', emoji:'⛓️', baseHp:140, baseDmg:26, lore:'Its underground body became harder than steel.' },
  { id:'charizard',  name:'Charizard',  types:['Fire','Flying'],     dex:6,   color:'#DF6A32', emoji:'🐉', baseHp:130, baseDmg:35, lore:'It flies across the sky and breathes intensely hot flames.' },
  { id:'venusaur',   name:'Venusaur',   types:['Grass','Poison'],    dex:3,   color:'#4B9E72', emoji:'🌺', baseHp:140, baseDmg:31, lore:'Its great flower gathers sunlight and releases a soothing scent.' },
  { id:'blastoise',  name:'Blastoise',  types:['Water'],             dex:9,   color:'#4678A9', emoji:'💦', baseHp:135, baseDmg:32, lore:'Powerful water cannons rise from its sturdy shell.' },
  { id:'alakazam',   name:'Alakazam',   types:['Psychic'],           dex:65,  color:'#C99132', emoji:'🥄', baseHp:115, baseDmg:37, lore:'Its remarkable mind controls two spoons with psychic power.' },
  { id:'machamp',    name:'Machamp',    types:['Fighting'],          dex:68,  color:'#61798A', emoji:'💪', baseHp:150, baseDmg:33, lore:'Four powerful arms let it unleash many punches at once.' },
  { id:'golem',      name:'Golem',      types:['Rock','Ground'],     dex:76,  color:'#756755', emoji:'🪨', baseHp:145, baseDmg:31, lore:'Its heavy shell is tough enough to withstand explosions.' },
  { id:'magnezone',  name:'Magnezone',  types:['Electric','Steel'], dex:462, color:'#8294A6', emoji:'🧲', baseHp:130, baseDmg:35, lore:'A powerful magnetic field lets it hover through the air.' },
  { id:'gengar',     name:'Gengar',     types:['Ghost','Poison'],    dex:94,  color:'#51406F', emoji:'👻', baseHp:115, baseDmg:36, lore:'It hides in shadows with a wide and mischievous grin.' },
  { id:'silvally',   name:'Silvally',   types:['Normal'],            dex:773, color:'#C5C8C3', emoji:'🛡️', baseHp:155, baseDmg:40, legendary:true, lore:'Trust broke its control mask and awakened its true power.' },
  { id:'melmetal',   name:'Melmetal',   types:['Steel'],             dex:809, color:'#9EA8AE', emoji:'⚙️', baseHp:165, baseDmg:42, legendary:true, lore:'Its liquid-metal body can deliver extraordinarily heavy punches.' },
  { id:'urshifu',    name:'Urshifu (Single Strike)',    types:['Fighting','Dark'],  dex:892, color:'#4F5660', emoji:'🥋', baseHp:155, baseDmg:43, legendary:true, lore:'Years of training turned its movements into powerful martial arts.' },
];

const STONES = {
  water:   { name: 'Water Stone',   icon: '💧', color: '#74ceff', terrain: 'river' },
  thunder: { name: 'Thunder Stone', icon: '⚡', color: '#ffe278', terrain: 'storm' },
  fire:    { name: 'Fire Stone',    icon: '🔥', color: '#ff9b68', terrain: 'fire' },
  leaf:    { name: 'Leaf Stone',    icon: '🍃', color: '#a9ec78', terrain: 'trees' },
  ice:     { name: 'Ice Stone',     icon: '❄️', color: '#b0f0ff', terrain: 'iceberg' },
  moon:    { name: 'Moon Stone',    icon: '🌙', color: '#c8c6e3', terrain: 'rocks' },
  sun:     { name: 'Sun Stone',     icon: '☀️', color: '#ffc56a', terrain: 'fire' },
  dusk:    { name: 'Dusk Stone',    icon: '🌆', color: '#a68bd4', terrain: 'rocks' },
  oval:    { name: 'Oval Stone',    icon: '🥚', color: '#f0d9c1', terrain: 'grass', special: true },
  dawn:    { name: 'Dawn Stone',    icon: '🌅', color: '#a8e3dc', terrain: 'river' },
  shiny:   { name: 'Shiny Stone',   icon: '✨', color: '#fff5d1' },
};

const EVOLUTION_MAP = {
  'nidoran-f': { none: 'nidorina' },
  'nidorina': { moon: 'nidoqueen' },
  'nidoran-m': { none: 'nidorino' },
  'nidorino': { moon: 'nidoking' },
  'cleffa': { none: 'clefairy' },
  'clefairy': { moon: 'clefable' },
  'vulpix': { fire: 'ninetales' },
  'bellsprout': { none: 'weepinbell' },
  'weepinbell': { leaf: 'victreebel' },
  'shellder': { water: 'cloyster' },
  'exeggcute': { leaf: 'exeggutor' },
  'staryu': { water: 'starmie' },
  'sunkern': { sun: 'sunflora' },
  'murkrow': { dusk: 'honchkrow' },
  'misdreavus': { dusk: 'mismagius' },
  'lotad': { none: 'lombre' },
  'lombre': { water: 'ludicolo' },
  'seedot': { none: 'nuzleaf' },
  'nuzleaf': { leaf: 'shiftry' },
  'nosepass': { thunder: 'probopass' },
  'skitty': { moon: 'delcatty' },
  'budew': { none: 'roselia' },
  'roselia': { shiny: 'roserade' },
  'happiny': { oval: 'chansey' },
  'chansey': { none: 'blissey' },
  'pansage': { leaf: 'simisage' },
  'pansear': { fire: 'simisear' },
  'panpour': { water: 'simipour' },
  'munna': { moon: 'musharna' },
  'cottonee': { sun: 'whimsicott' },
  'petilil': { sun: 'lilligant' },
  'minccino': { shiny: 'cinccino' },
  'tynamo': { none: 'eelektrik' },
  'eelektrik': { thunder: 'eelektross' },
  'litwick': { none: 'lampent' },
  'lampent': { dusk: 'chandelure' },
  'flabebe': { none: 'floette' },
  'floette': { shiny: 'florges' },
  'honedge': { none: 'doublade' },
  'doublade': { dusk: 'aegislash' },
  'helioptile': { sun: 'heliolisk' },
  'grubbin': { none: 'charjabug' },
  'charjabug': { thunder: 'vikavolt' },
  'crabrawler': { ice: 'crabominable' },
  'tadbulb': { thunder: 'bellibolt' },
  'capsakid': { fire: 'scovillain' },
  'cetoddle': { ice: 'cetitan' },
  'pichu': { none: 'pikachu' },
  'igglybuff': { none: 'jigglypuff' },
  'pineco': { none: 'forretress' },
  oddish: { none: 'gloom' }, gloom: { leaf: 'vileplume', sun: 'bellossom' },
  poliwag: { none: 'poliwhirl' }, poliwhirl: { water: 'poliwrath', kings: 'politoed' },
  tyrogue: { kick: 'hitmonlee', punch: 'hitmonchan', spin: 'hitmontop' },
  ralts: { none: 'kirlia' }, kirlia: { none: 'gardevoir', dawn: 'gallade' },
  snorunt: { none: 'glalie', dawn: 'froslass' },
  applin: { tart: 'flapple', sweet: 'appletun', syrup: 'dipplin' }, dipplin: { none: 'hydrapple' },
  eevee: { water: 'vaporeon', thunder: 'jolteon', fire: 'flareon', leaf: 'leafeon', ice: 'glaceon', psychic: 'espeon', dark: 'umbreon', fairy: 'sylveon' },
  azurill: { none: 'marill' }, marill: { none: 'azumarill' },
  togepi: { none: 'togetic' }, togetic: { shiny: 'togekiss' },
  pikachu: { thunder: 'raichu' }, charmander: { none: 'charmeleon' },
  bulbasaur: { none: 'ivysaur' }, squirtle: { none: 'wartortle' },
  jigglypuff: { moon: 'wigglytuff' }, meowth: { none: 'persian' },
  psyduck: { none: 'golduck' }, growlithe: { fire: 'arcanine' },
  abra: { none: 'kadabra' }, machop: { none: 'machoke' }, geodude: { none: 'graveler' },
  ponyta: { none: 'rapidash' }, slowpoke: { none: 'slowbro', kings: 'slowking' },
  magnemite: { none: 'magneton' }, doduo: { none: 'dodrio' }, seel: { none: 'dewgong' },
  grimer: { none: 'muk' }, gastly: { none: 'haunter' }, onix: { none: 'steelix' },
  charmeleon: { none: 'charizard' }, ivysaur: { none: 'venusaur' }, wartortle: { none: 'blastoise' },
  kadabra: { none: 'alakazam' }, machoke: { none: 'machamp' }, graveler: { none: 'golem' },
  magneton: { thunder: 'magnezone' }, haunter: { none: 'gengar' },
  'type-null': { none: 'silvally' }, meltan: { none: 'melmetal' }, kubfu: { none: 'urshifu', rapid: 'urshifu-rapid-strike' },
  'ronny-hamudi': { none: 'king-ronny' },
};

// Branch keys identify a choice independently of its resource cost. These
// non-stone routes retain Bantso's simplified, immediate evolution rules.
const EVOLUTION_CHOICES = {
  kick: '🦵 Kicking path · No stone needed',
  punch: '🥊 Punching path · No stone needed',
  spin: '🌀 Spinning path · No stone needed',
  tart: '🍏 Tart apple path · No stone needed',
  sweet: '🥧 Sweet apple path · No stone needed',
  syrup: '🍯 Syrup apple path · No stone needed',
  psychic: '☀️ Psychic path · No stone needed',
  dark: '🌙 Dark path · No stone needed',
  fairy: '🎀 Fairy path · No stone needed',
  kings: '👑 King path · No stone needed',
  rapid: '🌊 Rapid Strike · No stone needed',
};

// Every path starts at a family root and follows direct edges only. Shared
// National Dex numbers (Urshifu styles) are separate forms, never extra stages.
function getEvolutionPaths(speciesId) {
  let root = speciesId;
  const ancestors = new Set();
  while (!ancestors.has(root)) {
    ancestors.add(root);
    const parent = Object.keys(EVOLUTION_MAP).find(id => Object.values(EVOLUTION_MAP[id]).includes(root));
    if (!parent) break;
    root = parent;
  }
  function walk(id, path) {
    if (path.includes(id)) return [];
    const next = [...path, id];
    const children = Object.values(EVOLUTION_MAP[id] || {});
    return children.length ? children.flatMap(child => walk(child, next)) : [next];
  }
  return walk(root, []);
}

const WILD_SPECIES = [...SPECIES, ...LEGENDARY_SPECIES];
const ALL_SPECIES = [...WILD_SPECIES, ...EVOLVED_SPECIES];

console.log('[Bantso:species] Loaded', SPECIES.length, 'regular and', LEGENDARY_SPECIES.length, 'legendary species');

function getSpecies(id) {
  const s = ALL_SPECIES.find(s => s.id === id);
  if (!s) console.warn('[Bantso:species] Unknown species id:', id);
  return s || SPECIES[0];
}

function getEvolution(speciesId, stoneType) {
  const options = EVOLUTION_MAP[speciesId];
  if (!options) return null;
  const types = Object.keys(options);
  const type = stoneType ?? (types.length === 1 ? types[0] : '');
  const evolvedId = Object.hasOwn(options, type) ? options[type] : null;
  return evolvedId ? getSpecies(evolvedId) : null;
}

function getSpriteUrl(speciesId) {
  const s = getSpecies(speciesId);
  return s.sprite ?? (SPRITE_BASE + s.dex + '.png');
}

// ---- Type effectiveness ----
// Returns { multiplier, label } where label is '' / 'Super effective!' / 'Not very effective…'
function getTypeEffectiveness(atkTypes, defTypes) {
  let mult = 1;
  for (const atk of atkTypes) {
    for (const def of defTypes) {
      const m = (TYPE_CHART[atk] && TYPE_CHART[atk][def]) ?? 1;
      mult *= m;
    }
  }
  if (mult > 1.5)  return { multiplier: mult, label: 'Super effective!' };
  if (mult < 0.75) return { multiplier: mult, label: 'Not very effective…' };
  return { multiplier: mult, label: '' };
}

// Render type badges as small coloured pills — returns HTML string
function renderTypeBadges(types) {
  return types.map(t => {
    const c = TYPE_COLORS[t] || '#888';
    return `<span class="type-badge" style="background:${c}">${t.substring(0,3).toUpperCase()}</span>`;
  }).join('');
}
