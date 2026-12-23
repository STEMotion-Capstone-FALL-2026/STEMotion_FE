import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CreateProjectModal } from './CreateProjectModal';
import { HEAT_OUTCOME, pickHeatOutcome } from '../curriculum/curriculumTestKit';
import { AppToaster } from '../layout/ToastContainer';
import { dismissAppToast } from '../../lib/toast';

afterEach(() => {
  dismissAppToast();
  cleanup();
});

describe('creating a project', () => {
  it('starts the search and the title with what was typed on the dashboard', () => {
    render(<CreateProjectModal isOpen onClose={vi.fn()} onCreate={vi.fn()} initialTitle="  Quang hợp " />);
    expect((screen.getByLabelText('Tên dự án') as HTMLInputElement).value).toBe('Quang hợp');
    expect((screen.getByLabelText('Kiến thức cần dạy') as HTMLInputElement).value).toBe('Quang hợp');
  });

  it('cannot create a project without a requirement, and asks for no grade or subject', async () => {
    const create = vi.fn();
    render(<CreateProjectModal isOpen onClose={vi.fn()} onCreate={create} />);
    const title = screen.getByLabelText('Tên dự án');
    fireEvent.change(title, { target: { value: 'Bình giữ nhiệt mini' } });
    const submit = screen.getByRole('button', { name: 'Tạo & mở Writer Studio' });
    expect(submit.hasAttribute('disabled')).toBe(true);
    fireEvent.submit(title.closest('form')!);
    expect(create).not.toHaveBeenCalled();
    expect(screen.queryByRole('combobox')).toBeNull();
    await pickHeatOutcome();
    expect(submit.hasAttribute('disabled')).toBe(false);
    expect((title as HTMLInputElement).value).toBe('Bình giữ nhiệt mini');
  });

  it('keeps the form after failure, and closes only after a successful retry', async () => {
    const create = vi.fn().mockRejectedValueOnce(new Error('Offline')).mockResolvedValueOnce(undefined);
    const close = vi.fn();
    render(<><AppToaster /><CreateProjectModal isOpen onClose={close} onCreate={create} /></>);
    await pickHeatOutcome();
    const title = screen.getByLabelText('Tên dự án');
    fireEvent.change(title, { target: { value: 'Bình giữ nhiệt mini' } });
    fireEvent.click(screen.getByRole('button', { name: 'Tạo & mở Writer Studio' }));
    expect((await screen.findByRole('alert')).textContent).toContain('Offline');
    expect((title as HTMLInputElement).value).toBe('Bình giữ nhiệt mini');
    expect(close).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Tạo & mở Writer Studio' }));
    await waitFor(() => expect(close).toHaveBeenCalledTimes(1));
    expect(create).toHaveBeenLastCalledWith('Bình giữ nhiệt mini', HEAT_OUTCOME, false, 0, undefined);
  });

  it('ignores repeated form submissions and prevents closing or editing while waiting', async () => {
    let finish!: () => void;
    const create = vi.fn(() => new Promise<void>(resolve => { finish = resolve; }));
    const close = vi.fn();
    render(<CreateProjectModal isOpen onClose={close} onCreate={create} />);
    await pickHeatOutcome();
    const input = screen.getByLabelText('Tên dự án');
    fireEvent.change(input, { target: { value: 'Topic' } });
    const form = input.closest('form')!;
    act(() => { fireEvent.submit(form); fireEvent.submit(form); });
    expect(create).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Đóng tạo dự án' }).hasAttribute('disabled')).toBe(true);
    expect(input.closest('fieldset')?.disabled).toBe(true);
    await act(async () => finish());
    expect(close).toHaveBeenCalledTimes(1);
  });
});
