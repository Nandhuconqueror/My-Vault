import React from 'react';
import { Text } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import { ErrorBoundary } from '../core/errors/ErrorBoundary';

function ThrowingChild({ shouldThrow }: { shouldThrow: boolean }) {
  if (shouldThrow) {
    throw new Error('Test render error');
  }
  return <Text>Healthy Child</Text>;
}

describe('ErrorBoundary', () => {
  it('renders fallback UI when a child throws', async () => {
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    let renderer!: ReactTestRenderer.ReactTestRenderer;

    await ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <ErrorBoundary>
          <ThrowingChild shouldThrow />
        </ErrorBoundary>,
      );
    });

    const texts = renderer.root
      .findAllByType(Text)
      .map(node => node.props.children);
    expect(texts).toContain('Something went wrong');
    expect(texts).toContain('Try Again');

    consoleSpy.mockRestore();
  });
});
