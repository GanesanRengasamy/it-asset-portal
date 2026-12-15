import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import WarrantyReport from '../pages/WarrantyReport';
import { breadcrumbsForPathname } from '../types/navigation';

let gridProps: Record<string, unknown> = {};
let columnHeaders: string[] = [];

vi.mock('@syncfusion/ej2-react-grids', async () => {
  const React = await import('react');
  const Grid = (props: Record<string, unknown>) => {
    gridProps = props;
    columnHeaders = [];
    return <div data-testid="grid">{props.children as React.ReactNode}</div>;
  };
  const Column = (props: { headerText?: string }) => {
    if (props.headerText) columnHeaders.push(props.headerText);
    return null;
  };
  const Pass = (props: { children?: React.ReactNode }) => <>{props.children}</>;
  return {
    GridComponent: Grid,
    ColumnsDirective: Pass,
    ColumnDirective: Column,
    Inject: () => null,
    Page: {},
    Sort: {},
  };
});

const renderPage = () =>
  render(
    <MemoryRouter initialEntries={['/warranty-report']}>
      <WarrantyReport />
    </MemoryRouter>,
  );

const dataRows = () => gridProps.dataSource as { daysRemaining: number | null }[];

describe('WarrantyReport page', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-15T10:00:00Z'));
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('shows the title and the eight columns', () => {
    renderPage();
    expect(screen.getByText('Warranty expiration report')).toBeTruthy();
    expect(columnHeaders).toEqual([
      'Asset',
      'Type',
      'Owner',
      'Location',
      'Warranty start',
      'Warranty end',
      'Days remaining',
      'Warranty status',
    ]);
  });

  it('selects Next 30 days by default', () => {
    renderPage();
    const select = screen.getByLabelText('Expiration period') as HTMLSelectElement;
    expect(select.value).toBe('next30');
    expect(dataRows().length).toBeGreaterThan(0);
    expect(dataRows().every((r) => r.daysRemaining! >= 0 && r.daysRemaining! <= 30)).toBe(true);
  });

  it('applies filter changes and shows custom range pickers', () => {
    renderPage();
    const select = screen.getByLabelText('Expiration period');
    fireEvent.change(select, { target: { value: 'expired' } });
    expect(dataRows().every((r) => r.daysRemaining! < 0)).toBe(true);
    fireEvent.change(select, { target: { value: 'custom' } });
    expect(screen.getByLabelText('From')).toBeTruthy();
    expect(screen.getByLabelText('To')).toBeTruthy();
  });

  it('shows an inline error for an invalid range', () => {
    renderPage();
    fireEvent.change(screen.getByLabelText('Expiration period'), { target: { value: 'custom' } });
    fireEvent.change(screen.getByLabelText('From'), { target: { value: '2027-02-01' } });
    fireEvent.change(screen.getByLabelText('To'), { target: { value: '2027-01-01' } });
    expect(screen.getByRole('alert').textContent).toContain('To date');
  });

  it('shows the empty state when nothing matches', () => {
    renderPage();
    fireEvent.change(screen.getByLabelText('Expiration period'), { target: { value: 'custom' } });
    fireEvent.change(screen.getByLabelText('From'), { target: { value: '1999-01-01' } });
    fireEvent.change(screen.getByLabelText('To'), { target: { value: '1999-01-02' } });
    expect(screen.getByText('No assets match this warranty period')).toBeTruthy();
  });

  it('applies the Expired filter from a summary tile', () => {
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: /^Expired/ }));
    expect((screen.getByLabelText('Expiration period') as HTMLSelectElement).value).toBe('expired');
  });

  it('has a breadcrumb for the route', () => {
    expect(breadcrumbsForPathname('/warranty-report').map((b) => b.label)).toEqual([
      'Home',
      'Warranty report',
    ]);
  });
});
