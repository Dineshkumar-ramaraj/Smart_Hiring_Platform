import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import SystemDesignWhiteboard from './SystemDesignWhiteboard.jsx';

describe('SystemDesignWhiteboard', () => {
  it('draws shapes and supports undo, redo, and clear', () => {
    const { container } = render(
      <SystemDesignWhiteboard questionText="Design a URL shortener" />
    );
    const canvas = screen.getByRole('img', { name: 'System design drawing canvas' });

    expect(screen.getByText('Design a URL shortener')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Rectangle' }));
    fireEvent.pointerDown(canvas, { pointerId: 1, clientX: 100, clientY: 100 });
    fireEvent.pointerMove(canvas, { pointerId: 1, clientX: 300, clientY: 220 });
    fireEvent.pointerUp(canvas, { pointerId: 1 });
    expect(container.querySelectorAll('rect[data-shape-id]')).toHaveLength(1);

    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(container.querySelectorAll('rect[data-shape-id]')).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: 'Redo' }));
    expect(container.querySelectorAll('rect[data-shape-id]')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Clear whiteboard' }));
    expect(container.querySelectorAll('[data-shape-id]')).toHaveLength(0);
  });
});
