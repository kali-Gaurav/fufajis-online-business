const ResendService = require('./ResendService');
// Import push and SMS services as needed later
// const PushNotificationService = require('./PushNotificationService');
// const SmsService = require('./SmsService');

class NotificationService {
  constructor() {
    this.resendService = new ResendService();
  }

  /**
   * Send an order confirmation notification.
   * Dispatches to preferred channels (Email, Push, SMS)
   */
  async sendOrderConfirmation(userEmail, userId, orderDetails) {
    const results = [];
    
    // 1. Email Channel
    if (userEmail) {
      try {
        const emailRes = await this.resendService.sendOrderConfirmationEmail(userEmail, orderDetails);
        results.push({ channel: 'email', success: emailRes.success, error: emailRes.error });
      } catch (err) {
        console.error(`[NotificationService] Email error for user ${userId}:`, err);
        results.push({ channel: 'email', success: false, error: err.message });
      }
    }

    // 2. Push Notification Channel (Future)
    // if (userId) {
    //   await PushNotificationService.sendToUser(userId, 'Order Confirmed!', `Your order ${orderDetails.order_number} has been placed.`);
    // }

    return results;
  }
}

module.exports = new NotificationService();
