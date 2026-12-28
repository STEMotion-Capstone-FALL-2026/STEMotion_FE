import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Menu } from './Menu';

afterEach(cleanup);

it('closes on Escape wherever the focus is, and keeps the key from what lies behind', () => {
  const behind = vi.fn();
  window.addEventListener('keydown', behind);
  render(<Menu label="Thêm khối" items={[{ label: 'Ghi chú', onSelect: vi.fn() }]} />);
  const trigger = screen.getByRole('button', { name: 'Thêm khối' });
  fireEvent.click(trigger);
  expect(screen.getByRole('menuitem', { name: 'Ghi chú' })).toBeTruthy();
  trigger.focus();
  fireEvent.keyDown(trigger, { key: 'Escape' });
  expect(screen.queryByRole('menuitem')).toBeNull();
  expect(document.activeElement).toBe(trigger);
  expect(behind).not.toHaveBeenCalled();
  window.removeEventListener('keydown', behind);
});
