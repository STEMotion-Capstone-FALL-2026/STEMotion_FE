import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Dialog } from './Dialog';
import { Select } from './Select';

afterEach(cleanup);

const roles = <>
  <option value="WRITER" data-hint="Soạn kịch bản">Writer</option>
  <option value="REVIEWER">Reviewer</option>
  <option value="PRODUCER" disabled>Producer</option>
</>;
const trigger = () => screen.getByRole('combobox', { name: /Vai trò/ });

describe('ui/Select', () => {
  it('turns its arrow with the list and marks the chosen entry', () => {
    render(<Select aria-label="Vai trò" value="WRITER">{roles}</Select>);
    expect(trigger().getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(trigger());
    expect(trigger().getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByRole('option', { name: /Writer/ }).getAttribute('aria-selected')).toBe('true');
    fireEvent.click(trigger());
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('is driven by the keyboard and skips a disabled entry', () => {
    const change = vi.fn();
    render(<Select aria-label="Vai trò" value="WRITER" onChange={change}>{roles}</Select>);
    fireEvent.keyDown(trigger(), { key: 'ArrowDown' });
    fireEvent.keyDown(trigger(), { key: 'ArrowDown' });
    fireEvent.keyDown(trigger(), { key: 'ArrowDown' });
    fireEvent.keyDown(trigger(), { key: 'Enter' });
    expect(change).toHaveBeenCalledWith({ target: { value: 'REVIEWER', name: undefined } });
  });

  it('finds an entry without Vietnamese marks once the list is long', () => {
    const change = vi.fn();
    render(<Select aria-label="Yêu cầu" value="" onChange={change}>
      {['Điện', 'Nhiệt', 'Ánh sáng', 'Âm thanh', 'Lực', 'Năng lượng', 'Nước', 'Đất', 'Không khí', 'Thực vật'].map((name) => <option key={name} value={name}>{name}</option>)}
    </Select>);
    fireEvent.click(screen.getByRole('combobox', { name: /Yêu cầu/ }));
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'dien' } });
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual(['Điện']);
  });

  it('Escape closes the open list and leaves the dialog around it alone', () => {
    const close = vi.fn();
    render(<Dialog title="Thêm thành viên" onClose={close}><Select aria-label="Vai trò" value="WRITER">{roles}</Select></Dialog>);
    fireEvent.click(trigger());
    fireEvent.keyDown(trigger(), { key: 'Escape' });
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(close).not.toHaveBeenCalled();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(close).toHaveBeenCalledOnce();
  });
});
