const env = require('../../config/env');
const { SHOPPING_GROUPS, toClientList } = require('../../services/shared/shoppingGroups');
const { servingsSummary } = require('../servings');

const PLURAL = { tin: 'tins', pack: 'packs', bunch: 'bunches', clove: 'cloves', handful: 'handfuls', sprig: 'sprigs', pinch: 'pinches', splash: 'splashes', jar: 'jars', punnet: 'punnets' };
const amountText = (item) => {
  if (!item.quantity) return item.unit;
  const word = item.quantity > 1 && PLURAL[item.unit] ? PLURAL[item.unit] : item.unit;
  const unit = word && word !== 'pcs' ? ` ${word}` : '';
  return `${item.quantity}${unit}${item.packInfo ? ` (${item.packInfo})` : ''}`;
};
const lineText = (item) => `- ${item.name}${amountText(item) ? `: ${amountText(item)}` : ''}${item.substitution ? ` (Sub: ${item.substitution})` : ''}`;

// Main list grouped by section, then Check at Home on its own; the client's version, without amounts for seasonings
function formatGroupedList(savedList = []) {
  const list = toClientList(savedList);
  const main = list.filter((i) => !i.isPantry);
  const pantry = list.filter((i) => i.isPantry);
  const blocks = SHOPPING_GROUPS
    .map((g) => ({ g, items: main.filter((i) => i.group === g) }))
    .filter((b) => b.items.length)
    .map((b) => `${b.g}\n${b.items.map(lineText).join('\n')}`);
  if (pantry.length) {
    blocks.push(`Check at Home\nPlease check what you already have at home and buy only what is missing.\n${pantry.map(lineText).join('\n')}`);
  }
  return blocks.join('\n\n');
}

const template = ({ user, visit, shoppingList }) => {
  const visitDateFormatted = new Date(visit.visitDate).toLocaleDateString('en-GB', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  const itemsText = formatGroupedList(shoppingList);

  const subject = `Private Chef Missy - Your Shopping List for ${visitDateFormatted}`;
  const message = `
Hello ${user.name},

Chef Missy has finalized and approved your shopping list for your upcoming menu on ${visitDateFormatted}!

Booking Summary:
- Servings: ${servingsSummary(visit)}
- Time slot: ${visit.arrivalWindow || 'To be confirmed'}

Your Shopping List:
${itemsText}

You can also view your menu anytime on your client portal:
${env.CLIENT_URL}/visits/${visit._id}#shopping-list

Warm regards,
Private Chef Missy
`;

  return { subject, text: message.trim() };
};

module.exports = template;
module.exports.formatGroupedList = formatGroupedList;
