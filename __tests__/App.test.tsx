/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import App from '../App';

jest.mock('@op-engineering/op-sqlite', () => ({
  open: jest.fn(() => ({
    execute: jest.fn(async () => ({ rows: [] })),
    transaction: jest.fn(async (fn: (tx: unknown) => Promise<void>) =>
      fn({ execute: jest.fn(async () => ({ rows: [] })) }),
    ),
    close: jest.fn(),
    delete: jest.fn(),
  })),
}));

test('renders correctly', async () => {
  await ReactTestRenderer.act(async () => {
    ReactTestRenderer.create(<App />);
  });
});
