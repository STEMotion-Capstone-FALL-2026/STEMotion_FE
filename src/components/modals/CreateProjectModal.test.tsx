import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CreateProjectModal } from './CreateProjectModal';
import { AppToaster } from '../layout/ToastContainer';
import { dismissAppToast } from '../../lib/toast';

afterEach(() => {
  dismissAppToast();
  cleanup();
});

describe('creating a project', () => {
  it('fills the title with a topic typed on the dashboard when it opens', () => {
    render(<CreateProjectModal isOpen onClose={vi.fn()} onCreate={vi.fn()} initialTitle="  Quang hợp ở thực vật " />);
    expect((screen.getByLabelText('Chủ đề bài học STEM:') as HTMLInputElement).value).toBe('Quang hợp ở thực vật');
  });

  it('keeps the form and title after failure, and closes only after a successful retry', async () => {
    const create = vi.fn().mockRejectedValueOnce(new Error('Offline')).mockResolvedValueOnce(undefined);
    const close = vi.fn();
    render(<><AppToaster /><CreateProjectModal isOpen onClose={close} onCreate={create} /></>);
    const title = screen.getByLabelText('Chủ đề bài học STEM:');
    fireEvent.change(title, { target: { value: 'Định luật Ôm' } });
    fireEvent.click(screen.getByRole('button', { name: 'Tạo & mở Writer Studio' }));
    expect((await screen.findByRole('alert')).textContent).toContain('Offline');
    expect((title as HTMLInputElement).value).toBe('Định luật Ôm');
    expect(close).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Tạo & mở Writer Studio' }));
    await waitFor(() => expect(close).toHaveBeenCalledTimes(1));
    expect(create).toHaveBeenLastCalledWith('Định luật Ôm', 'Physics', 'Lớp 8', false, 0, undefined);
  });

  it('updates available grades when switching education level', async () => {
    const create = vi.fn().mockResolvedValueOnce(undefined);
    const close = vi.fn();
    render(<CreateProjectModal isOpen onClose={close} onCreate={create} />);
    fireEvent.change(screen.getByLabelText('Chủ đề bài học STEM:'), { target: { value: 'Năng lượng mặt trời' } });
    fireEvent.change(screen.getByLabelText('Cấp học (GDPT 2018):'), { target: { value: 'PRIMARY' } });
    expect((screen.getByLabelText('Khối lớp:') as HTMLSelectElement).value).toBe('Lớp 4');
    fireEvent.change(screen.getByLabelText('Khối lớp:'), { target: { value: 'Lớp 5' } });
    fireEvent.click(screen.getByRole('button', { name: 'Tạo & mở Writer Studio' }));
    await waitFor(() => expect(close).toHaveBeenCalledTimes(1));
    expect(create).toHaveBeenLastCalledWith('Năng lượng mặt trời', 'Physics', 'Lớp 5', false, 0, undefined);
  });

  it('filters subjects strictly by CT GDPT 2018 level and grade (no separate Physics/Chemistry/Biology in Primary or Lower Secondary)', () => {
    render(<CreateProjectModal isOpen onClose={vi.fn()} onCreate={vi.fn()} />);
    const subjectSelect = screen.getByLabelText('Môn Học:') as HTMLSelectElement;

    // Default LOWER_SECONDARY (Lớp 8): integrated KHTN, Math, IT, Technology — NO separate Physics/Chemistry/Biology
    const lowerSecLabels = Array.from(subjectSelect.options).map((o) => o.textContent);
    expect(lowerSecLabels).toEqual(['Khoa học Tự nhiên (KHTN)', 'Toán học', 'Tin học', 'Công nghệ']);

    // PRIMARY Lớp 4: Khoa học, Toán, Tin học và Công nghệ
    fireEvent.change(screen.getByLabelText('Cấp học (GDPT 2018):'), { target: { value: 'PRIMARY' } });
    expect(Array.from(subjectSelect.options).map((o) => o.textContent)).toEqual([
      'Khoa học',
      'Toán',
      'Tin học và Công nghệ',
    ]);

    // PRIMARY Lớp 2: Tự nhiên và Xã hội, Toán, Tin học và Công nghệ
    fireEvent.change(screen.getByLabelText('Khối lớp:'), { target: { value: 'Lớp 2' } });
    expect(Array.from(subjectSelect.options).map((o) => o.textContent)).toEqual([
      'Tự nhiên và Xã hội',
      'Toán',
      'Tin học và Công nghệ',
    ]);

    // UPPER_SECONDARY (Lớp 10): separate Vật lí, Hóa học, Sinh học, Toán học, Tin học, Công nghệ
    fireEvent.change(screen.getByLabelText('Cấp học (GDPT 2018):'), { target: { value: 'UPPER_SECONDARY' } });
    expect(Array.from(subjectSelect.options).map((o) => o.textContent)).toEqual([
      'Vật lí',
      'Hóa học',
      'Sinh học',
      'Toán học',
      'Tin học',
      'Công nghệ',
    ]);
  });

  it('ignores repeated form submissions and prevents closing or editing while waiting', async () => {
    let finish!: () => void;
    const create = vi.fn(() => new Promise<void>(resolve => { finish = resolve; }));
    const close = vi.fn();
    render(<CreateProjectModal isOpen onClose={close} onCreate={create} />);
    const input = screen.getByLabelText('Chủ đề bài học STEM:');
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
