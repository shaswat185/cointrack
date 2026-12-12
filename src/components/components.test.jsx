import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ErrorBoundary } from './ErrorBoundary';
import { PriceChart } from './PriceChart';

describe('PriceChart', () => {
  it('reads the value under the pointer and resets on leave', () => {
    render(<PriceChart prices={[[1, 10], [2, 20], [3, 30]]} currency="usd" label="X" />);
    const chart = screen.getByRole('img');
    chart.getBoundingClientRect = () => ({ left: 0, width: 100 });
    const selected = screen.getByRole('status');
    fireEvent(chart, new MouseEvent('pointermove', { bubbles: true, clientX: 0 }));
    expect(selected).toHaveTextContent('$10.00');
    fireEvent.pointerOut(chart, { relatedTarget: document.body });
    expect(selected).toHaveTextContent('$30.00');
  });

  it('keeps the reading on screen after a finger lifts', () => {
    render(<PriceChart prices={[[1, 10], [2, 20], [3, 30]]} currency="usd" label="X" />);
    const chart = screen.getByRole('img');
    chart.getBoundingClientRect = () => ({ left: 0, width: 100 });
    const touch = (type) => {
      const event = new MouseEvent(type, { bubbles: true, clientX: 0, relatedTarget: document.body });
      Object.defineProperty(event, 'pointerType', { value: 'touch' });
      fireEvent(chart, event);
    };
    touch('pointerdown');
    touch('pointerout');
    expect(screen.getByRole('status')).toHaveTextContent('$10.00');
  });

  it('explains when there is not enough data', () => {
    render(<PriceChart prices={[]} currency="usd" label="X" />);
    expect(screen.getByText(/no chart data/i)).toBeInTheDocument();
  });
});

describe('ErrorBoundary', () => {
  it('shows a recovery screen instead of a blank page', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const Broken = () => {
      throw new Error('boom');
    };
    render(<ErrorBoundary><Broken /></ErrorBoundary>);
    expect(screen.getByRole('alert')).toHaveTextContent(/something went wrong/i);
    expect(screen.getByRole('button', { name: /reload/i })).toBeInTheDocument();
  });
});
