import type { Meta, StoryObj } from '@storybook/react-vite';
import { RoleSwitcher } from 'permission-preview/react';
import { MatrixTable } from '../example/src/App';

const meta: Meta = { title: 'Components/Role matrix & switcher' };
export default meta;

export const Matrix: StoryObj = { render: () => <MatrixTable /> };
export const Switcher: StoryObj = { render: () => <RoleSwitcher enabled placement="inline" /> };
