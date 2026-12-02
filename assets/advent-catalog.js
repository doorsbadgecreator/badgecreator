export const defaults = {
  theme: 'original', shape: 'system', trail: 'none', websiteFont: 'Arial',
  badgeOutline: 'none', websiteOutline: 'none',
};

const frames = [
  ['garland', 'Christmas Garland'], ['candy', 'Candy Cane Stripes'],
  ['holly', 'Holly & Berries'], ['gold', 'Golden Christmas Frame'], ['snow', 'Frosted Ice Vines'],
];

export const categories = [
  ['theme', 'Website theme', [['christmas', 'Christmas Theme']]],
  ['shape', 'Cursor', [['❄', 'Snowflake'], ['✦', 'Christmas Sparkle'], ['🎄', 'Christmas Tree'], ['🎁', 'Wrapped Gift'], ['🔔', 'Sleigh Bell'], ['🕯', 'Candlelight']]],
  ['trail', 'Cursor trail', [['snow', 'Snowflakes'], ['sparkles', 'Christmas Sparkles'], ['holly', 'Holly Confetti'], ['starlight', 'Falling Stars']]],
  ['websiteFont', 'Website font', [['ChristmasLightsIndoor', 'Christmas Lights Indoor'], ['Fredoka', 'Fredoka'], ['Caveat', 'Caveat'], ['Yellowtail', 'Yellowtail']]],
  ['badgeOutline', 'Badge frame', frames],
  ['websiteOutline', 'Website outline', frames],
];

export const badgeFonts = [
  ['Oswald', 'Oswald'], ['Fredoka', 'Fredoka'], ['Arial', 'Arial'], ['Verdana', 'Verdana'],
  ['Georgia', 'Georgia'], ['Impact', 'Impact'], ['Rblxdoorsnewfont', 'DOORS'],
  ['MinecraftFont', 'Minecraft'], ['Caveat', 'Caveat'], ['Yellowtail', 'Yellowtail'],
];

const christmasValues = {
  theme: ['christmas'],
  shape: ['✦', '🎄', '🎁', '🔔'],
  trail: ['sparkles', 'holly'],
  websiteFont: ['ChristmasLightsIndoor'],
  badgeOutline: ['garland', 'candy', 'holly', 'gold'],
  websiteOutline: ['garland', 'candy', 'holly', 'gold'],
};

export const rewards = categories.flatMap(([key, category, items]) =>
  items.map(([value, label]) => ({ key, value, label, category, christmas: christmasValues[key].includes(value) })));
