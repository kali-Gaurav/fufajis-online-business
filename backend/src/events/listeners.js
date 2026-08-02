const EventDispatcher = require('./EventDispatcher');
const EVENT_TYPES = require('./eventTypes');
const NotificationService = require('../services/NotificationService');
const DeliveryService = require('../services/DeliveryService');

/**
 * Register all event listeners
 */
function registerListeners() {
  
  // ---------------------------------------------------------
  // Notifications Listener (Decoupled)
  // ---------------------------------------------------------
  EventDispatcher.on(EVENT_TYPES.NOTIFICATION_EMAIL_REQUESTED, async (payload) => {
    console.log(`[EventListener] Handling ${EVENT_TYPES.NOTIFICATION_EMAIL_REQUESTED} - Type: ${payload.templateType}`);
    try {
      if (payload.templateType === 'ORDER_CONFIRMATION') {
        await NotificationService.sendOrderConfirmation(payload.userEmail, payload.userId, payload.data);
      } else if (payload.templateType === 'ORDER_PACKED') {
        // Placeholder for future email templates
        console.log(`[NotificationService] Would send ORDER_PACKED email to ${payload.userEmail}`);
      } else if (payload.templateType === 'OUT_FOR_DELIVERY') {
        // Placeholder for future email templates
        console.log(`[NotificationService] Would send OUT_FOR_DELIVERY email to ${payload.userEmail}`);
      } else if (payload.templateType === 'ORDER_DELIVERED') {
        // Placeholder for future email templates
        console.log(`[NotificationService] Would send ORDER_DELIVERED email to ${payload.userEmail}`);
      }
    } catch (err) {
      console.error(`[EventListener] Error sending notification:`, err);
    }
  });

  // ---------------------------------------------------------
  // Order Domain Listeners
  // ---------------------------------------------------------
  EventDispatcher.on(EVENT_TYPES.ORDER_CONFIRMED, async (payload) => {
    console.log(`[EventListener] Handling ${EVENT_TYPES.ORDER_CONFIRMED} for order: ${payload.orderId}`);
    
    EventDispatcher.dispatch(EVENT_TYPES.NOTIFICATION_EMAIL_REQUESTED, {
      templateType: 'ORDER_CONFIRMATION',
      userEmail: payload.userEmail,
      userId: payload.userId,
      data: {
        order_number: payload.orderNumber,
        total_amount: payload.totalAmount,
        payment_method: payload.paymentMethod,
        status: payload.status
      }
    });

    // 2. Future: Trigger Warehouse pick list generation here or let a cron pick it up
    // ...
  });

  EventDispatcher.on(EVENT_TYPES.ORDER_PACKED, async (payload) => {
    console.log(`[EventListener] Handling ${EVENT_TYPES.ORDER_PACKED} for order: ${payload.orderId}`);
    
    // Trigger notification
    if (payload.userEmail) {
      EventDispatcher.dispatch(EVENT_TYPES.NOTIFICATION_EMAIL_REQUESTED, {
        templateType: 'ORDER_PACKED',
        userEmail: payload.userEmail,
        userId: payload.userId,
        data: { order_number: payload.orderNumber }
      });
    }

    try {
      await DeliveryService.createDeliveryTask(payload.orderId);
      console.log(`[EventListener] Successfully created delivery task for order: ${payload.orderId}`);
    } catch (err) {
      console.error(`[EventListener] Failed to create delivery task for order: ${payload.orderId}`, err);
    }
  });

  EventDispatcher.on(EVENT_TYPES.DELIVERY_STARTED, async (payload) => {
    console.log(`[EventListener] Handling ${EVENT_TYPES.DELIVERY_STARTED} for delivery task: ${payload.deliveryId}`);
    // Trigger notification
    if (payload.userEmail) {
      EventDispatcher.dispatch(EVENT_TYPES.NOTIFICATION_EMAIL_REQUESTED, {
        templateType: 'OUT_FOR_DELIVERY',
        userEmail: payload.userEmail,
        userId: payload.userId,
        data: { order_number: payload.orderNumber, tracking_url: payload.trackingUrl }
      });
    }
  });

  EventDispatcher.on(EVENT_TYPES.DELIVERY_COMPLETED, async (payload) => {
    console.log(`[EventListener] Handling ${EVENT_TYPES.DELIVERY_COMPLETED} for delivery task: ${payload.deliveryId}`);
    // Trigger notification
    if (payload.userEmail) {
      EventDispatcher.dispatch(EVENT_TYPES.NOTIFICATION_EMAIL_REQUESTED, {
        templateType: 'ORDER_DELIVERED',
        userEmail: payload.userEmail,
        userId: payload.userId,
        data: { order_number: payload.orderNumber }
      });
    }
  });
}

module.exports = { registerListeners };
