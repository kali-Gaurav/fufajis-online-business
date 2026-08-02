module.exports = {
  // Order Lifecycle
  ORDER_CONFIRMED: 'order.confirmed',
  ORDER_CANCELLED: 'order.cancelled',
  ORDER_PICKING_STARTED: 'order.picking.started',
  ORDER_PICKED: 'order.picked',
  ORDER_PACKING_STARTED: 'order.packing.started',
  ORDER_PACKED: 'order.packed',

  // Delivery Lifecycle
  DELIVERY_ASSIGNED: 'delivery.assigned',
  DELIVERY_ACCEPTED: 'delivery.accepted',
  DELIVERY_STARTED: 'delivery.started',
  DELIVERY_ARRIVED: 'delivery.arrived',
  DELIVERY_COMPLETED: 'delivery.completed',
  DELIVERY_EXCEPTION: 'delivery.exception',

  // Payment & Inventory
  PAYMENT_SUCCEEDED: 'payment.succeeded',
  INVENTORY_RESERVED: 'inventory.reserved',

  // Notifications
  NOTIFICATION_EMAIL_REQUESTED: 'notification.email.requested'
};
