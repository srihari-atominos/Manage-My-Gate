/**
 * Design-system token & structure snapshots  [NAHOM P1-3]
 *
 * WHAT THIS IS FOR
 * Phase 1 and Phase 2 change colour tokens across the app (P1-2 clears 1,357 hardcoded
 * hex literals; P2-1 settles the brand colour; P1-5 consolidates two Buttons into one).
 * Those changes are invisible to `tsc` and to behavioural tests, so without a net they
 * can silently restyle screens. These snapshots capture the rendered tree of each
 * canonical component, including its resolved `className` tokens, so any change to a
 * token, variant or structure shows up as a reviewable diff.
 *
 * WHAT THIS IS NOT
 * This is NOT pixel-level visual regression. Under Jest, NativeWind passes `className`
 * through as a string rather than compiling it to styles, so these snapshots prove that
 * the *token contract* is unchanged — not that the rendered pixels are. True visual
 * verification still needs the device/screenshot pass (gates G8/G9) and the Maestro
 * flows in P3-9. Do not treat a green run here as evidence that the UI looks right.
 *
 * WHY BOTH SCHEMES ARE RENDERED
 * Dark mode is driven by a `dark` class on an ancestor View (see app/_layout.tsx), and
 * components carry their dark styling inline as `dark:` variants. Rendering both wrappers
 * documents that, and makes an accidental loss of a `dark:` variant visible in the diff.
 *
 * MAINTENANCE
 * A diff here is not a failure — it is a question. Read it, confirm the change was
 * intended, then update with `npm test -- -u`. Never update without reading the diff.
 */

import React from 'react';
import { render } from '@testing-library/react-native';
import { View } from 'react-native';

import { Text } from '../ui/text';

import { Button } from '../ui/button';
import { StatusBadge, type StatusVariant } from '../ui/StatusBadge';
import { KPICard } from '../ui/KPICard';
import { Skeleton } from '../ui/Skeleton';
import { TextInput } from '../forms/TextInput';

/** Renders `ui` inside the same ancestor-class mechanism the app uses for theming. */
const inScheme = async (scheme: 'light' | 'dark', ui: React.ReactElement) => {
  const view = await render(<View className={scheme === 'dark' ? 'dark' : undefined}>{ui}</View>);
  return view.toJSON();
};

const SCHEMES: ('light' | 'dark')[] = ['light', 'dark'];

describe('design system — token & structure snapshots', () => {
  describe('Button (canonical: components/ui/button.tsx, 181 importers)', () => {
    // The variants that carry brand or semantic colour. If P2-1 changes the brand
    // colour, or P1-2 replaces a token with a literal, these diffs are where it shows.
    const VARIANTS = [
      'default',
      'primary',
      'destructive',
      'success',
      'warning',
      'info',
      'outline',
      'secondary',
      'ghost',
      'link',
    ] as const;

    it.each(VARIANTS)('variant "%s" is unchanged in both schemes', async (variant) => {
      for (const scheme of SCHEMES) {
        expect(
          await inScheme(scheme, <Button variant={variant} onPress={() => {}}>
              <Text>{`${variant} action`}</Text>
            </Button>)
        ).toMatchSnapshot(`${variant}-${scheme}`);
      }
    });

    // Size tokens are an accessibility contract, not just styling: every size must keep
    // a >=44pt touch target (min-h-12 = 48, min-h-11 = 44, icon = h-11 w-11 = 44).
    // Note this is why the Gemini spec's "sm: 36px" was NOT adopted -- it would drop
    // the compact size below the 44pt floor this component already enforces.
    const SIZES = ['default', 'sm', 'lg', 'icon'] as const;

    it.each(SIZES)('size "%s" keeps its touch-target tokens', async (size) => {
      expect(
        await inScheme('light', <Button size={size} onPress={() => {}}>
            <Text>{`size ${size}`}</Text>
          </Button>)
      ).toMatchSnapshot(`size-${size}`);
    });
  });

  describe('StatusBadge (the live status palette, 145 *-status-* usages)', () => {
    // Guards the decision in NAHOM_COMPONENT_REFACTORING_PLAN.md §4.2: keep the LIVE
    // tailwind.config.js status palette (success #10b981, danger #f43f5e Rose, ...) and
    // do NOT adopt the Gemini table, which came from a dead token file and would have
    // silently restyled every one of these call sites.
    const VARIANTS: StatusVariant[] = [
      'success',
      'warning',
      'danger',
      'info',
      'neutral',
      'critical',
      'gold',
    ];

    it.each(VARIANTS)('variant "%s" is unchanged in both schemes', async (variant) => {
      for (const scheme of SCHEMES) {
        expect(
          await inScheme(scheme, <StatusBadge variant={variant} label={variant} />)
        ).toMatchSnapshot(`${variant}-${scheme}`);
      }
    });
  });

  describe('KPICard', () => {
    it.each(SCHEMES)('renders unchanged in %s scheme', async (scheme) => {
      expect(
        await inScheme(scheme, <KPICard label="Outstanding dues" value="₹12,400" />)
      ).toMatchSnapshot(scheme);
    });
  });

  describe('Skeleton (loading state)', () => {
    it.each(SCHEMES)('renders unchanged in %s scheme', async (scheme) => {
      expect(await inScheme(scheme, <Skeleton variant="listItem" count={2} />)).toMatchSnapshot(scheme);
    });
  });

  describe('TextInput (canonical: components/forms/TextInput.tsx, 91 importers)', () => {
    it.each(SCHEMES)('renders unchanged in %s scheme', async (scheme) => {
      expect(
        await inScheme(scheme, <TextInput label="Flat number" placeholder="e.g. A-204" value="" onChangeText={() => {}} />)
      ).toMatchSnapshot(scheme);
    });

    it('error state is unchanged', async () => {
      expect(
        await inScheme(
          'light',
          <TextInput
            label="Flat number"
            value="??"
            onChangeText={() => {}}
            error="Enter a valid flat number"
          />
        )
      ).toMatchSnapshot('error');
    });
  });
});

describe('design system — guardrails', () => {
  // These assert the invariants the lint rules enforce repo-wide, at the one place where
  // a regression would be most damaging: the shared components everything else builds on.
  it('canonical Button exposes an accessible button role', async () => {
    const { getByRole } = await render(
      <Button onPress={() => {}}>
        <Text>Pay dues</Text>
      </Button>
    );
    expect(getByRole('button', { name: 'Pay dues' })).toBeTruthy();
  });

  it('canonical Button size tokens never fall below the 44pt touch-target floor', async () => {
    // min-h-11 == 44pt, min-h-12 == 48pt, icon == h-11 w-11 == 44pt.
    const ACCEPTABLE = ['min-h-11', 'min-h-12', 'min-h-14', 'h-11'];
    for (const size of ['default', 'sm', 'lg', 'icon'] as const) {
      const { getByRole } = await render(
        <Button size={size} onPress={() => {}}>
          <Text>{size}</Text>
        </Button>
      );
      const className: string = getByRole('button').props.className ?? '';
      expect(
        ACCEPTABLE.some((token) => className.includes(token))
      ).toBe(true);
    }
  });

  it('StatusBadge renders its label for screen readers', async () => {
    const { getByText } = await render(<StatusBadge variant="success" label="Approved" />);
    expect(getByText('Approved')).toBeTruthy();
  });

  it('shared components are styled from theme tokens, which carry dark mode', async () => {
    // Dark mode comes from the CSS variables in global.css (`.dark:root`), so a
    // component is dark-mode safe when it uses semantic token classes rather than
    // fixed palette colours. A token class lost here is a silent dark-mode regression.
    const view = await render(
        <View>
          <Button variant="outline" onPress={() => {}}>
            <Text>Cancel</Text>
          </Button>
          <Button onPress={() => {}}>
            <Text>Confirm</Text>
          </Button>
        </View>
    );
    const tree = JSON.stringify(view.toJSON());
    // `bg-foreground/[...]` is the quiet button's glass tint: still a theme
    // token, so it inverts with the canvas, which is what this guards.
    for (const token of [
      'bg-foreground/',
      'border-input',
      'text-foreground',
      'bg-primary',
      'text-primary-foreground',
    ]) {
      expect(tree).toContain(token);
    }
  });
});
