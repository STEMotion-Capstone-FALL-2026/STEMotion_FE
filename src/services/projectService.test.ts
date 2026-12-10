import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from './apiClient';
import { authService } from './authService';
import { projectService } from './projectService';
import { workspaceService } from './workspaceService';
import type { STEMScript } from '../types/stem';

const makeScript = (id: string, title: string, subject: STEMScript['subject'] = 'Math'): STEMScript => ({
  id,
  title,
  subject,
  gradeLevel: 'Lớp 8',
  scriptStatus: 'DRAFT',
  scenes: [],
});

describe('projectService.getMyScripts (scoped to active workspace)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns only scripts authored by the current user that belong to the active workspace', async () => {
    vi.spyOn(authService, 'getCurrentUser').mockReturnValue({
      id: 'u-writer',
      name: 'Writer',
      email: 'writer@stemotion.vn',
      role: 'writer',
      systemRole: 'USER',
    } as any);
    vi.spyOn(workspaceService, 'resolveActiveWorkspaceId').mockResolvedValue('ws-demo');
    vi.spyOn(apiClient, 'get').mockImplementation(async (endpoint: string) => {
      if (endpoint === '/scripts/mine') {
        return [
          makeScript('p-in-demo-1', 'Định luật Ôm', 'Physics'),
          makeScript('p-other-ws', 'Định lý Vi-ét (nhóm khác)', 'Math'),
          makeScript('p-in-demo-2', 'Nguyên lí Pascal', 'Physics'),
        ] as any;
      }
      if (endpoint === '/workspaces/ws-demo/scripts') {
        return [
          makeScript('p-in-demo-1', 'Định luật Ôm', 'Physics'),
          makeScript('p-in-demo-2', 'Nguyên lí Pascal', 'Physics'),
          makeScript('p-teammate', 'Bài của đồng đội trong Team Demo', 'Biology'),
        ] as any;
      }
      return [] as any;
    });

    const result = await projectService.getMyScripts();
    expect(result.map((p) => p.id)).toEqual(['p-in-demo-1', 'p-in-demo-2']);
  });

  it('applies optional subject filter after scoping to the active workspace', async () => {
    vi.spyOn(authService, 'getCurrentUser').mockReturnValue({ systemRole: 'USER' } as any);
    vi.spyOn(workspaceService, 'resolveActiveWorkspaceId').mockResolvedValue('ws-demo');
    vi.spyOn(apiClient, 'get').mockImplementation(async (endpoint: string) => {
      if (endpoint === '/scripts/mine') {
        return [
          makeScript('p-math', 'Pytago', 'Math'),
          makeScript('p-phys', 'Định luật Ôm', 'Physics'),
        ] as any;
      }
      return [
        makeScript('p-math', 'Pytago', 'Math'),
        makeScript('p-phys', 'Định luật Ôm', 'Physics'),
      ] as any;
    });

    const mathOnly = await projectService.getMyScripts('Math');
    expect(mathOnly.map((p) => p.id)).toEqual(['p-math']);
  });

  it('returns an empty list when no active workspace can be resolved', async () => {
    vi.spyOn(authService, 'getCurrentUser').mockReturnValue({ systemRole: 'USER' } as any);
    vi.spyOn(workspaceService, 'resolveActiveWorkspaceId').mockResolvedValue(null);
    const getSpy = vi.spyOn(apiClient, 'get');

    const result = await projectService.getMyScripts();
    expect(result).toEqual([]);
    expect(getSpy).not.toHaveBeenCalled();
  });
});
