/**
 * The line icons a category or goal can have (LED-391). The database keeps an emoji, so nothing saved has to
 * change: the first emoji of each entry is the one the icon picker saves, the rest are drawn as the same icon.
 */
export const CATEGORY_GLYPHS = [
  { id: 'tag', label: 'Tag', emoji: '🏷 🔖' },
  { id: 'cart', label: 'Groceries', emoji: '🛒' },
  { id: 'utensils', label: 'Food', emoji: '🍔 🍽 🍴 🥢 🥄 🌶 🌽' },
  { id: 'coffee', label: 'Coffee', emoji: '☕ 🍵 🫖 🧋 🥤 🧃 🧉' },
  { id: 'beer', label: 'Drinks', emoji: '🍺 🍻 🍷 🍸 🍹 🥂 🥃 🍾 🍶' },
  { id: 'cake', label: 'Celebrations', emoji: '🎂 🍰 🧁 🎉 🎊 🎈 🥳 🎃 🎄 🎆 🎇 🪅' },
  { id: 'bag', label: 'Shopping', emoji: '👗 🛍 👜 👛 👝 🏪 🏬' },
  { id: 'shirt', label: 'Clothes', emoji: '👕 🧥 🧦 🧣 🧤 🥻 🩱 🩲 🩳 🥾 🥿 🩴 🎩 🧢 🕶' },
  { id: 'house', label: 'Home', emoji: '🏠 🏡 🏘 🏚 🛖 🔑 🗝 🚪 🪟' },
  { id: 'sofa', label: 'Furniture', emoji: '🛋 🪑 🛏 🛌 🪞 🖼' },
  { id: 'wrench', label: 'Repairs', emoji: '🔧 🛠 🔨 🪛 🧰 ⚒ 🔩 🪚 🪜 ⚙ 🧱 🏗 🚧 👷' },
  { id: 'washer', label: 'Cleaning and laundry', emoji: '🧺 🧹 🧼 🧽 🧴 🧻 🪣 🫧 🗑 🚽 🪠' },
  { id: 'plug', label: 'Electricity', emoji: '💡 🔌 ⚡ 🔋 🪫 🔦 🕯' },
  { id: 'droplet', label: 'Water', emoji: '💧 💦 🚰 🚿 🛁 🛀 🌊' },
  { id: 'flame', label: 'Gas and heating', emoji: '🔥 ♨ 🌡' },
  { id: 'wifi', label: 'Internet', emoji: '🌐 📡 🛜 📶 🛰' },
  { id: 'phone', label: 'Phone', emoji: '📱 📲 ☎ 📞 📟' },
  { id: 'car', label: 'Car', emoji: '🚗 🏎 🛞 🅿' },
  { id: 'fuel', label: 'Fuel', emoji: '⛽ 🛢' },
  { id: 'bus', label: 'Public transport', emoji: '🚌 🚍 🚎 🚐 🚏 🚂 🚃 🚄 🚅 🚆 🚇 🚈 🚉 🚊 🚝 🚞 🚋 🎫' },
  { id: 'bike', label: 'Bike', emoji: '🚲 🚴 🚵 🛴 🛵 🏍 🛹 🛼' },
  { id: 'plane', label: 'Travel', emoji: '✈ 🛩 🛫 🛬 🧳 🛂 🏖 🏝 🗺 🧭 🏨 🚢 🛳 ⛴ ⛵ 🌍 🌎 🌏 🏕 ⛺ ⛱ 🏔 ⛰ 🏞 🗼 🌅' },
  { id: 'health', label: 'Health', emoji: '💊 🏥 🩺 💉 🩹 🩸 🩻 🩼 🚑 🦷 😷 🤒 🤕 ⚕ 👓' },
  { id: 'dumbbell', label: 'Fitness and sports', emoji: '🏋 💪 🧘 🏃 🏊 🚶 🧗 🏄 ⚽ ⚾ ⛳ ⛸ ⛷ ⛹ 🎳 🎣 👟 🎽 🎿 🛷' },
  { id: 'scissors', label: 'Hair and beauty', emoji: '✂ 💇 💈 💅 💄 💆 🧖 💋 🪒 🪮' },
  { id: 'baby', label: 'Children', emoji: '👶 🍼 🧸 🚼 🧒 👧 👦 🤱 🤰' },
  { id: 'users', label: 'People', emoji: '👥 👤 👪 🧑 🫂 🤝 💃 🕺 💬 🗣 🤗' },
  { id: 'heart', label: 'Love', emoji: '❤ 🧡 💛 💚 💙 💜 🖤 🤍 🤎 🩷 🩵 🩶 💍 🫶 🥰 😍 😘 💐 🌹 💒' },
  { id: 'paw', label: 'Pets', emoji: '🐾 🦴' },
  { id: 'gift', label: 'Gifts', emoji: '🎁 🎀' },
  { id: 'giving', label: 'Donations', emoji: '🤲 🙏 🎗 ⛪ 🕌 🛕 🕍 ⛩ 🕋 📿' },
  { id: 'education', label: 'Education', emoji: '🎓 🏫 🎒 ✏ 🧑‍🎓 👨‍🎓 👩‍🎓 🧑‍🏫 👨‍🏫 👩‍🏫' },
  { id: 'book', label: 'Books', emoji: '📚 📖 📕 📗 📘 📙 📔 📓 📒 📰 🗞' },
  { id: 'gamepad', label: 'Games', emoji: '🎮 🕹 🎲 🎰 🃏 🧩 👾 ♟ 🎱' },
  { id: 'film', label: 'Films and shows', emoji: '🎬 🎥 📺 🍿 🎞 📽 🎟 🎭 🎪 📼' },
  { id: 'music', label: 'Music', emoji: '🎵 🎶 🎧 🎤 🎼 🎸 🎹 🎷 🎺 🎻 🥁 📻 🎙' },
  { id: 'palette', label: 'Hobbies', emoji: '🎨 🖌 🖍 🧵 🪡 🧶 📷 📸' },
  { id: 'repeat', label: 'Subscriptions', emoji: '🔁 🔄 🔂 🔃 ♻' },
  { id: 'receipt', label: 'Bills', emoji: '🧾 📄 📃 📑 📜 📝 📋 📁 📂 ✉ 📧 ⚖' },
  { id: 'calendar', label: 'Calendar', emoji: '📅 📆 🗓 ⏰ ⌚ ⏳ ⌛' },
  { id: 'card', label: 'Card', emoji: '💳' },
  { id: 'banknote', label: 'Cash', emoji: '💵 💴 💶 💷 💰 💸 💱 💲 🤑 🏧' },
  { id: 'loan', label: 'Loans', emoji: '🧧' },
  { id: 'piggy', label: 'Savings', emoji: '🐖 🐷 🪙' },
  { id: 'bank', label: 'Bank', emoji: '🏦 🏛' },
  { id: 'shield', label: 'Insurance', emoji: '🛡 ☂ ☔ 🌂 🔒 🔐' },
  { id: 'briefcase', label: 'Work', emoji: '💼 👔' },
  { id: 'laptop', label: 'Computer', emoji: '💻 🖥 ⌨ 🖱 🖨 💾 💿 🤖 🧑‍💻 👨‍💻 👩‍💻' },
  { id: 'trend', label: 'Investments', emoji: '📈 📊 📉 💹 💎' },
  { id: 'building', label: 'Business', emoji: '🏢 🏭 🏙' },
  { id: 'package', label: 'Deliveries', emoji: '📦 📫 📪 📬 📭 📮 🚚 🚛' },
  { id: 'leaf', label: 'Garden and nature', emoji: '🌱 🪴 🌲 🌳 🌴 🌵 🌿 ☘ 🍀 🌸 🌻 🌷 🌼 🌺 🪷 🪻 🍂 🍁 🍃 🌾' },
  { id: 'star', label: 'Favorites', emoji: '⭐ 🌟 ✨ 🏆 🏅 🥇 🎖 💫' },
  { id: 'smile', label: 'Fun', emoji: '🙂 🎡 🎢 🎠' },
  { id: 'target', label: 'Goal', emoji: '🎯' },
  { id: 'lifebuoy', label: 'Emergency', emoji: '🛟 🚨 🆘 ⚠ 🧯' },
] as const

export type CategoryGlyph = (typeof CATEGORY_GLYPHS)[number]['id']

const BY_EMOJI = new Map<string, CategoryGlyph>(
  CATEGORY_GLYPHS.flatMap(({ id, emoji }) => emoji.split(' ').map((one) => [one, id] as const)),
)

/** Unicode keeps related emoji together, so one that is not listed still lands on a fitting icon. */
export const EMOJI_BLOCKS: [from: number, to: number, glyph: CategoryGlyph][] = [
  [0x1f32d, 0x1f330, 'utensils'],
  [0x1f331, 0x1f344, 'leaf'],
  [0x1f345, 0x1f37f, 'utensils'],
  [0x1f3bd, 0x1f3d3, 'dumbbell'],
  [0x1f3e0, 0x1f3f0, 'building'],
  [0x1f3f8, 0x1f3f9, 'dumbbell'],
  [0x1f400, 0x1f43f, 'paw'],
  [0x1f451, 0x1f462, 'shirt'],
  [0x1f464, 0x1f487, 'users'],
  [0x1f48b, 0x1f49f, 'heart'],
  [0x1f4b0, 0x1f4b8, 'banknote'],
  [0x1f600, 0x1f637, 'smile'],
  [0x1f638, 0x1f640, 'paw'],
  [0x1f641, 0x1f64f, 'smile'],
  [0x1f680, 0x1f6a8, 'car'],
  [0x1f6f0, 0x1f6fc, 'car'],
  [0x1f910, 0x1f92f, 'smile'],
  [0x1f930, 0x1f937, 'users'],
  [0x1f938, 0x1f945, 'dumbbell'],
  [0x1f947, 0x1f949, 'star'],
  [0x1f94a, 0x1f94f, 'dumbbell'],
  [0x1f950, 0x1f96f, 'utensils'],
  [0x1f970, 0x1f97a, 'smile'],
  [0x1f980, 0x1f9ae, 'paw'],
  [0x1f9b8, 0x1f9b9, 'users'],
  [0x1f9c0, 0x1f9cb, 'utensils'],
  [0x1f9cd, 0x1f9cf, 'users'],
  [0x1f9d1, 0x1f9df, 'users'],
  [0x1fab0, 0x1fab3, 'paw'],
  [0x1face, 0x1facf, 'paw'],
  [0x1fad0, 0x1fadc, 'utensils'],
]

/** The line icon for a saved emoji: null when nothing is saved, a tag when the emoji fits no other icon. */
export function categoryGlyph(icon: string | null | undefined): CategoryGlyph | null {
  // "✈️" is stored with a variation selector, and a person may carry a skin tone.
  const bare = icon?.replace(/\uFE0F|[\u{1F3FB}-\u{1F3FF}]/gu, '').trim()
  if (!bare) return null
  const listed = BY_EMOJI.get(bare)
  if (listed) return listed
  // "👨‍👩‍👧" is several emoji joined; the first one says enough.
  const [first] = bare
  const code = first.codePointAt(0)!
  return BY_EMOJI.get(first) ?? EMOJI_BLOCKS.find(([from, to]) => code >= from && code <= to)?.[2] ?? 'tag'
}

/** What the picker saves for an icon. */
export function glyphEmoji(id: CategoryGlyph): string {
  return CATEGORY_GLYPHS.find((glyph) => glyph.id === id)!.emoji.split(' ')[0]
}
