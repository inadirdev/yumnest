import { useEffect, useState } from 'react';
import { Copy, Download, Printer } from 'lucide-react';
import { toast } from 'sonner';
import QRCode from 'qrcode';
import type { TableRecord } from '../../services/platformService';

export function TableQrCard({ table, appUrl }: { table: TableRecord; appUrl: string }) {
  const [qrResult, setQrResult] = useState<{ url: string; dataUrl: string } | null>(null);
  const [failedUrl, setFailedUrl] = useState('');
  const orderingUrl = `${appUrl.replace(/\/$/, '')}/table/${encodeURIComponent(table.qrToken)}`;
  const qrDataUrl = qrResult?.url === orderingUrl ? qrResult.dataUrl : '';
  const qrError = failedUrl === orderingUrl;

  useEffect(() => {
    let active = true;
    void QRCode.toDataURL(orderingUrl, {
      width: 220,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#102e25', light: '#ffffff' },
    }).then((dataUrl) => {
      if (active) setQrResult({ url: orderingUrl, dataUrl });
    }).catch(() => {
      if (active) setFailedUrl(orderingUrl);
    });
    return () => { active = false; };
  }, [orderingUrl]);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(orderingUrl);
      toast.success('Table ordering link copied.');
    } catch {
      toast.error('Clipboard access is unavailable in this browser.');
    }
  }

  function printCard() {
    if (!qrDataUrl) return;
    const printWindow = window.open('', '_blank', 'width=460,height=620');
    if (!printWindow) {
      toast.error('Allow pop-ups to print the table card.');
      return;
    }
    printWindow.opener = null;
    const escape = (value: string) => value.replace(/[&<>"']/g, (character) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    })[character] ?? character);
    printWindow.document.write(`<!doctype html><html><head><title>${escape(table.restaurantName)} · ${escape(table.label)}</title><style>body{font-family:Arial,sans-serif;color:#172b24;text-align:center;padding:30px}.card{width:320px;margin:auto;padding:24px;border:1px solid #dfe7e2;border-radius:16px}.brand{font-size:23px;font-weight:700;color:#183d32}.brand span{color:#f4a261}.table{margin:18px 0 8px;font-size:20px;font-weight:700}.hint{font-size:13px;color:#64748b}img{width:220px;height:220px;margin:12px auto}@media print{body{padding:0}.card{border:0}}</style></head><body><main class="card"><div class="brand">Yum<span>nest</span></div><div class="table">${escape(table.restaurantName)} · ${escape(table.label)}</div><img src="${qrDataUrl}" alt="Table ordering QR code"><div class="hint">Scan to view the menu and order</div></main></body></html>`);
    printWindow.document.close();
    window.setTimeout(() => {
      printWindow.focus();
      printWindow.print();
    }, 250);
  }

  function downloadQr() {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = `yumnest-${table.label.replace(/[^a-z0-9_-]+/gi, '-')}-qr.png`;
    link.click();
  }

  return (
    <article className="table-qr-card">
      <div className="table-qr-card-heading"><div><strong>{table.label}</strong><span>{table.seats} seats · {table.isActive ? 'Active' : 'Inactive'}</span></div><span className={`role-status-badge role-status-badge--${table.isActive ? 'success' : 'neutral'}`}>{table.isActive ? 'Active' : 'Inactive'}</span></div>
      <div className="table-qr-preview">{qrDataUrl ? <img alt={`Local QR code for ${table.restaurantName}, ${table.label}`} height={156} src={qrDataUrl} width={156} /> : <span>{qrError ? 'QR code could not be generated' : 'Creating secure QR code…'}</span>}</div>
      <p className="table-qr-restaurant">{table.restaurantName}</p>
      <div className="table-qr-actions">
        <button className="role-button" disabled={!qrDataUrl} onClick={() => void copyLink()} type="button"><Copy size={14} /> Copy link</button>
        <button aria-label={`Download QR code for ${table.label}`} className="role-button" disabled={!qrDataUrl} onClick={downloadQr} type="button"><Download size={14} /> Download</button>
        <button aria-label={`Print QR card for ${table.label}`} className="role-button" disabled={!qrDataUrl} onClick={printCard} type="button"><Printer size={14} /> Print</button>
      </div>
    </article>
  );
}