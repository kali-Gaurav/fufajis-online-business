// Applies a percentage coupon to an order total.
function applyCoupon(total, coupon) {
  // coupon: { percent: number, maxDiscount: number }
  const discount = total * (coupon.percent / 100);
  // BUG (caught by CI): maxDiscount cap is not applied
  return Math.round(total - discount);
}

module.exports = { applyCoupon };
