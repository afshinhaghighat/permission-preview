import { createPreviewStore } from 'permission-preview';
import { createHandlers } from 'permission-preview/msw';
import { permissions } from './permissions';

export const store = createPreviewStore(permissions, { storageKey: 'permission-preview-demo' });
export const handlers = createHandlers(permissions, { store });
