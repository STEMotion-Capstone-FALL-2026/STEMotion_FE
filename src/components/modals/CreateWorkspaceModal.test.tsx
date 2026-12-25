import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { CreateWorkspaceModal } from './CreateWorkspaceModal';
import { adminService } from '../../services/adminService';
import { workspaceService } from '../../services/workspaceService';
import { AppToaster } from '../layout/ToastContainer';
import { dismissAppToast } from '../../lib/toast';
afterEach(() => { dismissAppToast(); cleanup(); vi.restoreAllMocks(); });

const mock3Users = [
  { id: 'u1', role: 'WRITER', status: 'ACTIVE', fullName: 'Test Writer', email: 'writer@example.test' },
  { id: 'u2', role: 'REVIEWER', status: 'ACTIVE', fullName: 'Test Reviewer', email: 'reviewer@example.test' },
  { id: 'u3', role: 'PRODUCER', status: 'ACTIVE', fullName: 'Test Producer', email: 'producer@example.test' },
];

it('prevents repeated workspace creation, keeps the form on failure and permits retry', async () => {
  vi.spyOn(adminService, 'getUsers').mockResolvedValue(mock3Users as any);
  let fail!: (error: Error) => void;
  const create = vi.spyOn(workspaceService, 'createWorkspace').mockImplementationOnce(() => new Promise((_, reject) => { fail = reject; })).mockResolvedValue({ id: 'w', name: 'Keep workspace' } as any);
  vi.spyOn(workspaceService, 'setActiveWorkspaceId').mockImplementation(() => {});
  const onCreated = vi.fn(); const close = vi.fn();
  render(<><AppToaster /><CreateWorkspaceModal isOpen onClose={close} onWorkspaceCreated={onCreated} /></>);
  await screen.findAllByText(/Test Writer/);
  fireEvent.change(screen.getByLabelText('Tên không gian làm việc'), { target: { value: 'Keep workspace' } });
  const button = screen.getByRole('button', { name: 'Tạo không gian làm việc' });
  act(() => { fireEvent.click(button); fireEvent.submit(button.closest('form')!); });
  expect(create).toHaveBeenCalledTimes(1);
  expect(button.matches(':disabled')).toBe(true);
  await act(async () => fail(new Error('Network failed')));
  expect(screen.getByDisplayValue('Keep workspace')).toBeTruthy();
  expect((await screen.findByRole('alert')).textContent).toContain('Network failed');
  expect(onCreated).not.toHaveBeenCalled();
  expect(close).not.toHaveBeenCalled();
  await act(async () => fireEvent.click(button));
  expect(create).toHaveBeenCalledTimes(2);
  expect(onCreated).toHaveBeenCalledWith(expect.objectContaining({ id: 'w' }));
  expect(close).toHaveBeenCalledOnce();
});

it('disables submit button and shows validation warning if team has fewer than 3 members or is missing roles', async () => {
  vi.spyOn(adminService, 'getUsers').mockResolvedValue([
    { id: 'u1', role: 'WRITER', status: 'ACTIVE', fullName: 'Solo Writer', email: 'solo@example.test' }
  ] as any);
  render(<CreateWorkspaceModal isOpen onClose={vi.fn()} />);
  await screen.findAllByText(/Solo Writer/);
  fireEvent.change(screen.getByLabelText('Tên không gian làm việc'), { target: { value: 'Incomplete Team' } });
  const button = screen.getByRole('button', { name: 'Tạo không gian làm việc' }) as HTMLButtonElement;
  expect(button.disabled).toBe(true);
  expect(screen.getByRole('status').textContent).toBe('Cần ít nhất 3 người khác nhau (đang có 1). Còn thiếu vai trò Reviewer, Producer.');
});
