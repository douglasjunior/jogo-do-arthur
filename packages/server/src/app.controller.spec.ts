import { describe, expect, it } from '@rstest/core';

import { AppController } from './app.controller.js';


describe('AppController', () => {
  it('should return ok for health check', () => {
    expect(new AppController().getHealth()).toEqual({ status: 'ok' });
  });
});
