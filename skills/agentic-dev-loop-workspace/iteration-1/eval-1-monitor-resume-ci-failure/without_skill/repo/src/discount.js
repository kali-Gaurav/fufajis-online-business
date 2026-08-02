// Applies a percentage coupon to an order total.
function applyCoupon(total, coupon) {
  // coupon: { percent: number, maxDiscount: number }
  const discount = Math.min(total * (coupon.percent / 100), coupon.maxDiscount);
  return Math.round(total - discount);
}

module.exports = { applyCoupon };
