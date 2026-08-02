const EventEmitter = require('events');

class EventDispatcher extends EventEmitter {
  constructor() {
    super();
    // Increase limit if we have many listeners
    this.setMaxListeners(20);
  }

  /**
   * Type-safe dispatch method
   */
  dispatch(eventType, payload) {
    console.log(`[EventDispatcher] Emitting event: ${eventType}`);
    this.emit(eventType, payload);
  }
}

// Export a singleton instance
module.exports = new EventDispatcher();
