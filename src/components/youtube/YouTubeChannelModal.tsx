import { Youtube } from 'lucide-react';
import type { AppToastType } from '../../lib/toast';
import { Dialog } from '../ui/Dialog';
import { YouTubeChannelPanel } from './YouTubeChannelPanel';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  workspaceId: string;
  workspaceName?: string;
  canManage: boolean;
  announceReturn?: boolean;
  onNotify?: (message: string, type?: AppToastType) => void;
}

export function YouTubeChannelModal({ isOpen, onClose, workspaceId, workspaceName, canManage, announceReturn, onNotify }: Props) {
  if (!isOpen || !workspaceId) return null;
  return (
    <Dialog title={`Kênh YouTube${workspaceName ? ` của "${workspaceName}"` : ''}`} label="Kênh YouTube" icon={Youtube} onClose={onClose}>
      <YouTubeChannelPanel workspaceId={workspaceId} canManage={canManage} announceReturn={announceReturn} onNotify={onNotify} />
    </Dialog>
  );
}
