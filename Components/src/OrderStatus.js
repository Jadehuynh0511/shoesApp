export function orderStatus(status) {
  switch (Number(status)) {
    case 0: return "Order received";
    case 1: return "On the way";
    case 2: return "Delivered";
    case 3: return "Cancelled";
    default: return "Status pending";
  }
}
