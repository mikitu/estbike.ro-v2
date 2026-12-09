const assert = require('node:assert/strict');
const { test } = require('node:test');
const { emailLoginConfig } = require('../dist/modules/identity/email-login-config');

const local = {
  ENVIRONMENT: 'development',
  NODE_ENV: 'development',
  KM0_EMAIL_LOGIN_ENABLED: 'true',
  KM0_ORIGIN: 'http://127.0.0.1:3013',
  KM0_AUTH_BRIDGE_SECRET: 'a'.repeat(64),
  KM0_SMTP_HOST: '127.0.0.1',
  KM0_SMTP_PORT: '1026',
  KM0_SMTP_FROM: 'km0@example.test',
};
const ses = {
  ...local, KM0_SMTP_HOST: 'email-smtp.eu-north-1.amazonaws.com', KM0_SMTP_PORT: '587',
  KM0_SMTP_USER: 'fixture-user', KM0_SMTP_PASSWORD: 'fixture-password',
};

test('loopback KM0 can send through SES while remote SMTP still requires TLS and credentials', () => {
  const config = emailLoginConfig(ses);
  assert.equal(config.secure, false);
  assert.equal(config.requireTLS, true);
  assert.throws(() => emailLoginConfig({ ...ses, KM0_SMTP_USER: undefined, KM0_SMTP_PASSWORD: undefined }));
  const implicitTLS = emailLoginConfig({ ...ses, KM0_SMTP_PORT: '465' });
  assert.equal(implicitTLS.secure, true);
  assert.equal(implicitTLS.requireTLS, false);
});

test('local Mailpit is allowed while deployed KM0 requires HTTPS', () => {
  const mailpit = emailLoginConfig(local);
  assert.equal(mailpit.secure, false);
  assert.equal(mailpit.requireTLS, false);
  assert.throws(() => emailLoginConfig({ ...ses, NODE_ENV: 'production' }));
  assert.equal(emailLoginConfig({ ...ses, ENVIRONMENT: 'production', KM0_ORIGIN: 'https://km0.example.test' }).requireTLS, true);
});
