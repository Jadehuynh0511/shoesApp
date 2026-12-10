export default function bagQuantity(items) {
  return items.reduce((total, item) => total + Math.max(0, Number(item.quantity) || 0), 0);
}
