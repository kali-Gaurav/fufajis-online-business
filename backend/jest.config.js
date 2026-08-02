module.exports = {
  setupFiles: ['<rootDir>/src/__tests__/setupEnv.js'],
  testPathIgnorePatterns: ['/node_modules/', '/setup.js', '/setupEnv.js'],
  moduleNameMapper: {
    '^uuid$': '<rootDir>/src/__tests__/uuid-mock.js',
    '^@sendgrid/mail$': '<rootDir>/src/__tests__/sendgrid-mock.js'
  }
};
