import { useCallback, useEffect, useState } from 'react';
import { adminService } from '../services/adminService';
import { resolveTemplateFromDto, type ResolvedTemplateItem } from '../lib/templateCatalog';
import { notifyError } from '../lib/toast';

export interface UseActiveTemplatesResult {
  templates: ResolvedTemplateItem[];
  loading: boolean;
  error: string | null;
  reload: () => Promise<void>;
}

/**
 * Loads ONLY the active templates controlled by Admin from Backend (`GET /templates?activeOnly=true`).
 * Never falls back to hardcoded local templates when BE returns an empty list or fails.
 */
export function useActiveTemplates(enabled = true): UseActiveTemplatesResult {
  const [templates, setTemplates] = useState<ResolvedTemplateItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const reload = useCallback(async () => {
    setReloadTick((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    setLoading(true);
    setError(null);

    adminService
      .getAdminTemplates(true)
      .then((rows) => {
        if (!active) return;
        const resolved = (Array.isArray(rows) ? rows : [])
          .filter((r) => r.isActive !== false)
          .map(resolveTemplateFromDto)
          .filter((item): item is ResolvedTemplateItem => item !== null);
        setTemplates(resolved);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setTemplates([]);
        const msg =
          err instanceof Error && err.message
            ? err.message
            : 'Không tải được danh mục mẫu phân cảnh từ máy chủ.';
        setError(msg);
        notifyError(err, 'Không tải được danh mục mẫu phân cảnh từ máy chủ.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [enabled, reloadTick]);

  return { templates, loading, error, reload };
}
