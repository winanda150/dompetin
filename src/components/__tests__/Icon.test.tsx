// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Icon } from '../Icon';
import { MATERIAL_SYMBOL_PATHS } from '../materialSymbolIcons';
import { CATEGORY_ICONS, WALLET_TYPE_ICONS } from '../../types/finance';

afterEach(cleanup);

describe('Icon (Material Symbols SVG)', () => {
  it('merender path outlined dan filled sesuai mode', () => {
    const { container, rerender } = render(<Icon name="home" size={20} />);
    const svg = container.querySelector('svg');
    const path = container.querySelector('path');

    expect(svg).not.toBeNull();
    expect(svg?.getAttribute('width')).toBe('20');
    expect(svg?.getAttribute('height')).toBe('20');
    expect(svg?.getAttribute('aria-hidden')).toBe('true');
    expect(path?.getAttribute('d')).toBe(MATERIAL_SYMBOL_PATHS.home.outlined);

    rerender(<Icon name="home" filled size={22} />);
    expect(container.querySelector('path')?.getAttribute('d')).toBe(
      MATERIAL_SYMBOL_PATHS.home.filled
    );
  });

  it('menerapkan atribut aksesibilitas ketika ariaLabel diberikan', () => {
    render(<Icon name="verified_user" ariaLabel="Terverifikasi" />);
    const img = screen.getByRole('img', { name: 'Terverifikasi' });
    expect(img.tagName.toLowerCase()).toBe('svg');
    expect(img.getAttribute('aria-hidden')).toBeNull();
  });

  it('jatuh kembali ke ikon category jika nama ikon tidak dikenal', () => {
    const { container } = render(<Icon name="ikon_tidak_dikenal" />);
    expect(container.querySelector('path')?.getAttribute('d')).toBe(
      MATERIAL_SYMBOL_PATHS.category.outlined
    );
  });

  it('memiliki definisi SVG untuk seluruh ikon kategori dan tipe dompet', () => {
    for (const iconName of Object.values(CATEGORY_ICONS)) {
      expect(MATERIAL_SYMBOL_PATHS).toHaveProperty(iconName);
    }
    for (const iconName of Object.values(WALLET_TYPE_ICONS)) {
      expect(MATERIAL_SYMBOL_PATHS).toHaveProperty(iconName);
    }
  });
});
