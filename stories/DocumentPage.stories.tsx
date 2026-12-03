import type { Meta, StoryObj } from '@storybook/react-vite';
import { DocumentPage } from '../example/src/App';

/**
 * The same page rendered as each role. Use the **Role** and **API** toolbar
 * menus to switch interactively, or open a story pinned to a role below.
 */
const meta: Meta<typeof DocumentPage> = {
  title: 'Demo/Document page',
  component: DocumentPage,
};
export default meta;
type Story = StoryObj<typeof DocumentPage>;

export const Interactive: Story = {};
export const Admin: Story = { parameters: { role: 'admin' } };
export const Editor: Story = { parameters: { role: 'editor' } };
export const SupportStaff: Story = { parameters: { role: 'support' } };
export const Guest: Story = { parameters: { role: 'guest' } };
export const Loading: Story = { parameters: { scenario: 'loading' } };
export const Unauthorized: Story = { parameters: { scenario: 'unauthorized' } };
