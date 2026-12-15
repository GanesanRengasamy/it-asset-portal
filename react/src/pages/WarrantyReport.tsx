import { useCallback, useMemo, useState } from 'react';
import type { FC } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ColumnDirective,
  ColumnsDirective,
  GridComponent,
  Inject,
  Page,
  Sort,
} from '@syncfusion/ej2-react-grids';
import PageHeader from '../components/PageHeader';
import AssetsToast from '../components/assets/AssetsToast';
import AssetDetailModal from '../components/assets/AssetDetailModal';
import useAssetDetail from '../components/assets/useAssetDetail';
import useWarrantyReportData from '../components/warrantyReport/useWarrantyReportData';
import { ASSET_DETAIL_TABS } from '../types/assets';
import type { AssetDetailTabId } from '../types/assets';
import type { Toast, ToastPayload } from '../types/dashboard';
import type {
  WarrantyPeriod,
  WarrantyReportRow,
  WarrantyStatus,
} from '../types/warranty';
import './WarrantyReport.css';

const PAGE_SETTINGS = { pageSize: 10 };
const EMPTY_MESSAGE = 'No assets match this warranty period';
const NO_DATA = '—';

const PERIOD_OPTIONS: { value: WarrantyPeriod; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'expired', label: 'Expired' },
  { value: 'next30', label: 'Next 30 days' },
  { value: 'next60', label: 'Next 60 days' },
  { value: 'next90', label: 'Next 90 days' },
  { value: 'custom', label: 'Custom range' },
];

const STATUS_BADGE: Record<WarrantyStatus, string> = {
  Expired: 'badge--danger',
  'Expiring soon': 'badge--warning',
  Active: 'badge--success',
  'No warranty data': 'badge--neutral',
};

interface GridRow {
  id: string;
  title: string;
  sub: string;
  type: string;
  owner: string;
  location: string;
  startsAt: string;
  endsAt: string;
  daysRemaining: number | null;
  status: WarrantyStatus;
}

function toGridRow(r: WarrantyReportRow): GridRow {
  return {
    id: r.asset.id,
    title: r.asset.title,
    sub: r.asset.id,
    type: r.asset.type,
    owner: r.asset.owner.name,
    location: r.asset.location,
    startsAt: r.startsAt ?? NO_DATA,
    endsAt: r.endsAt ?? NO_DATA,
    daysRemaining: r.daysRemaining,
    status: r.status,
  };
}

function nextToastId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `toast-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
}

function parseTabParam(value: string | null): AssetDetailTabId {
  if (value && (ASSET_DETAIL_TABS as readonly string[]).includes(value)) {
    return value as AssetDetailTabId;
  }
  return 'timeline';
}

const assetCell = (row: GridRow) => (
  <div className="warranty-asset-cell">
    <span className="warranty-asset-cell__title">{row.title}</span>
    <span className="warranty-asset-cell__sub">{row.id}</span>
  </div>
);

const daysCell = (row: GridRow) => (
  <span>{row.daysRemaining === null ? NO_DATA : row.daysRemaining}</span>
);

const statusCell = (row: GridRow) => (
  <span className={`badge ${STATUS_BADGE[row.status]}`}>{row.status}</span>
);

/**
 * Warranty expiration report — summary tiles, an expiration-period
 * filter and a grid with one row per asset. The page keeps only the
 * filter state; `useWarrantyReportData` owns the data and the rules.
 * Clicking a row opens the shared asset detail modal through the
 * `?asset=<id>` query string, the same way the Assets page does.
 */
const WarrantyReport: FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [period, setPeriod] = useState<WarrantyPeriod>('next30');
  const [from, setFrom] = useState<string>('');
  const [to, setTo] = useState<string>('');
  const [toast, setToast] = useState<Toast | null>(null);

  const { rows, counts, summary, error } = useWarrantyReportData({
    period,
    from: from || undefined,
    to: to || undefined,
  });
  const gridRows = useMemo(() => rows.map(toGridRow), [rows]);

  const detailAssetId = searchParams.get('asset');
  const detailTab = parseTabParam(searchParams.get('tab'));
  const { asset: detailAsset, viewModel: detailViewModel } =
    useAssetDetail(detailAssetId);

  // Re-keying the grid on the applied filter returns it to page 1.
  const gridKey = error ? 'invalid' : `${period}|${from}|${to}`;

  const showToast = useCallback((body: ToastPayload) => {
    setToast({ id: nextToastId(), kind: body.kind ?? 'info', ...body });
  }, []);

  const openAssetDetail = useCallback(
    (assetId: string) => {
      const next = new URLSearchParams(searchParams);
      next.set('asset', assetId);
      if (!next.get('tab')) next.set('tab', 'timeline');
      setSearchParams(next);
    },
    [searchParams, setSearchParams],
  );

  const closeAssetDetail = useCallback(() => {
    const next = new URLSearchParams(searchParams);
    next.delete('asset');
    next.delete('tab');
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams]);

  const handleTabChange = useCallback(
    (tab: AssetDetailTabId) => {
      const next = new URLSearchParams(searchParams);
      next.set('tab', tab);
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams],
  );

  const handleStartHandover = useCallback(() => {
    const id = detailAssetId;
    closeAssetDetail();
    navigate(id ? `/handover?asset=${encodeURIComponent(id)}` : '/handover');
  }, [detailAssetId, closeAssetDetail, navigate]);

  const handleRecordClick = useCallback(
    (args: { rowData?: { id?: string } }) => {
      const id = args?.rowData?.id;
      if (id) openAssetDetail(id);
    },
    [openAssetDetail],
  );

  return (
    <>
      <PageHeader
        title="Warranty expiration report"
        description="Track warranty start and end dates and status for every asset, and plan renewals before coverage lapses."
      />
      <div className="page-body warranty-body">
        <div className="warranty-tiles" role="group" aria-label="Warranty summary">
          <button
            type="button"
            className="warranty-tile warranty-tile--danger"
            onClick={() => setPeriod('expired')}
          >
            <span className="warranty-tile__label">Expired</span>
            <span className="warranty-tile__value">{summary.expired}</span>
          </button>
          <button
            type="button"
            className="warranty-tile warranty-tile--warning"
            onClick={() => setPeriod('next30')}
          >
            <span className="warranty-tile__label">Expiring soon (30 days)</span>
            <span className="warranty-tile__value">{summary.expiringSoon}</span>
          </button>
          <div className="warranty-tile warranty-tile--success">
            <span className="warranty-tile__label">Active</span>
            <span className="warranty-tile__value">{summary.active}</span>
          </div>
        </div>

        <div className="warranty-filter">
          <label className="warranty-filter__field">
            <span>Expiration period</span>
            <select
              value={period}
              onChange={(e) => setPeriod(e.target.value as WarrantyPeriod)}
            >
              {PERIOD_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label} ({counts[o.value]})
                </option>
              ))}
            </select>
          </label>
          {period === 'custom' ? (
            <>
              <label className="warranty-filter__field">
                <span>From</span>
                <input
                  type="date"
                  value={from}
                  onChange={(e) => setFrom(e.target.value)}
                />
              </label>
              <label className="warranty-filter__field">
                <span>To</span>
                <input
                  type="date"
                  value={to}
                  onChange={(e) => setTo(e.target.value)}
                  aria-invalid={error ? true : undefined}
                  aria-describedby={error ? 'warranty-range-error' : undefined}
                />
              </label>
            </>
          ) : null}
        </div>
        {error ? (
          <p id="warranty-range-error" className="warranty-error" role="alert">
            {error.message}
          </p>
        ) : null}

        <div
          className="data-table-wrap warranty-grid-wrap"
          role="region"
          aria-label="Warranty expiration report"
        >
          {gridRows.length === 0 ? (
            <div className="data-table-empty" role="status">
              {EMPTY_MESSAGE}
            </div>
          ) : (
            <GridComponent
              key={gridKey}
              id="warranty-grid"
              dataSource={gridRows}
              allowPaging
              allowSorting
              pageSettings={PAGE_SETTINGS}
              cssClass="asset-grid"
              gridLines="None"
              recordClick={handleRecordClick}
            >
              <ColumnsDirective>
                <ColumnDirective
                  field="title"
                  headerText="Asset"
                  width="260"
                  template={assetCell}
                />
                <ColumnDirective field="type" headerText="Type" width="110" />
                <ColumnDirective field="owner" headerText="Owner" width="160" />
                <ColumnDirective field="location" headerText="Location" width="170" />
                <ColumnDirective field="startsAt" headerText="Warranty start" width="140" />
                <ColumnDirective field="endsAt" headerText="Warranty end" width="140" />
                <ColumnDirective
                  field="daysRemaining"
                  headerText="Days remaining"
                  width="140"
                  textAlign="Right"
                  template={daysCell}
                />
                <ColumnDirective
                  field="status"
                  headerText="Warranty status"
                  width="160"
                  template={statusCell}
                />
              </ColumnsDirective>
              <Inject services={[Page, Sort]} />
            </GridComponent>
          )}
        </div>
      </div>
      <div className="assets-toast-stack">
        <AssetsToast toast={toast} onDismiss={() => setToast(null)} />
      </div>
      <AssetDetailModal
        open={Boolean(detailAssetId && detailAsset)}
        asset={detailAsset}
        viewModel={detailViewModel}
        activeTab={detailTab}
        onClose={closeAssetDetail}
        onTabChange={handleTabChange}
        onStartHandover={handleStartHandover}
        onOpenPdf={() => showToast({ title: 'Open PDF', text: 'PDF viewer is reserved for a future change.' })}
        onOpenTicket={(id) =>
          showToast({ title: 'Open request', text: `${id} — Request detail is reserved for a future change.` })
        }
      />
    </>
  );
};

export default WarrantyReport;
