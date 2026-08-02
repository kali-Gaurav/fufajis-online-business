const EventDispatcher = require('../../events/EventDispatcher');

describe('EventDispatcher', () => {
  it('should register a listener and dispatch an event', () => {
    const mockListener = jest.fn();
    const eventType = 'TEST_EVENT';
    const payload = { data: 'test_data' };

    EventDispatcher.on(eventType, mockListener);
    EventDispatcher.dispatch(eventType, payload);

    expect(mockListener).toHaveBeenCalledTimes(1);
    expect(mockListener).toHaveBeenCalledWith(payload);
  });
});
