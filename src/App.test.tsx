import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import App from './App';

describe('Release Readiness Dashboard', () => {
  it('loads Checkout v2.4 by default with a Go call', () => {
    render(<App />);
    expect(screen.getAllByText('Checkout v2.4').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('94')).toBeTruthy();
    expect(screen.getAllByText('Go').length).toBeGreaterThan(0);
  });

  it('switching to Billing shows No-Go and the hard blockers', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Billing v3\.1/ }));
    expect(screen.getByText('48')).toBeTruthy();
    expect(screen.getAllByText(/Hard blocker/).length).toBeGreaterThanOrEqual(2);
  });

  it('editing a scored input marks a custom scenario and reset restores the sample', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Increase P0 defects' }));
    expect(screen.getByText(/custom scenario/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Reset to sample' }));
    expect(screen.queryByText(/custom scenario/)).toBeNull();
    expect(screen.getByText('94')).toBeTruthy();
  });

  it('export opens the release note dialog', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Export release note' }));
    expect(screen.getByRole('dialog', { name: 'Release note' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Download release note (.html)' })).toBeTruthy();
  });
});
