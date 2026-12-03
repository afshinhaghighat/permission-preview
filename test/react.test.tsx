import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup } from '@testing-library/react';
import { createPreviewStore } from '../src/core';
import { Can, PermissionPreviewProvider, RoleSwitcher, usePermission } from '../src/react';
import { permissions } from '../example/src/permissions';

afterEach(cleanup);

function Toolbar() {
  const del = usePermission('doc.delete');
  return (
    <div>
      <Can capability="doc.edit" fallback={<span>edit hidden</span>}>
        <button>Edit</button>
      </Can>
      <button disabled={!del.allowed}>Delete</button>
      {del.reason && <small>{del.reason}</small>}
    </div>
  );
}

describe('React bindings', () => {
  it('re-renders controls when the role changes', () => {
    const store = createPreviewStore(permissions, { storageKey: false, readUrl: false });
    render(
      <PermissionPreviewProvider config={permissions} store={store}>
        <Toolbar />
      </PermissionPreviewProvider>,
    );
    expect(screen.getByRole('button', { name: 'Edit' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Delete' }).hasAttribute('disabled')).toBe(true);
    expect(screen.getByText('Only workspace admins can delete documents.')).toBeTruthy();

    act(() => store.setRole('guest'));
    expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull();
    expect(screen.getByText('edit hidden')).toBeTruthy();

    act(() => store.setRole('admin'));
    expect(screen.getByRole('button', { name: 'Delete' }).hasAttribute('disabled')).toBe(false);
  });

  it('RoleSwitcher updates the shared store', () => {
    const store = createPreviewStore(permissions, { storageKey: false, readUrl: false });
    render(
      <PermissionPreviewProvider config={permissions} store={store}>
        <RoleSwitcher enabled />
      </PermissionPreviewProvider>,
    );
    fireEvent.change(screen.getByLabelText('Role'), { target: { value: 'support' } });
    fireEvent.change(screen.getByLabelText('API scenario'), { target: { value: 'unauthorized' } });
    expect(store.getState()).toEqual({ role: 'support', scenario: 'unauthorized' });
  });

  it('RoleSwitcher renders nothing when disabled (production)', () => {
    const { container } = render(
      <PermissionPreviewProvider config={permissions}>
        <RoleSwitcher enabled={false} />
      </PermissionPreviewProvider>,
    );
    expect(container.innerHTML).toBe('');
  });

  it('throws a helpful error without a provider', () => {
    expect(() => render(<Toolbar />)).toThrow(/PermissionPreviewProvider/);
  });
});
