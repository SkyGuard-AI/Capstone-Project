export function buildReceiptHtml(receipt, profile) {
  const paidDate = receipt.started_at
    ? new Date(receipt.started_at).toLocaleString()
    : new Date().toLocaleString();
  const validUntil = receipt.ends_at
    ? new Date(receipt.ends_at).toLocaleDateString()
    : '90 Days';

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>SkyGuard AI Receipt - ${receipt.receipt_no || receipt.razorpay_ref}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #0b1120; color: #0f172a; padding: 40px 16px; margin: 0; }
    .card { max-width: 540px; margin: 0 auto; background: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 20px 50px rgba(0,0,0,0.4); }
    .header { background: linear-gradient(135deg, #040814, #0f1c3f); color: #fff; padding: 28px 32px; }
    .badge { display: inline-block; background: rgba(16,185,129,0.2); color: #34d399; border: 1px solid rgba(52,211,153,0.4); padding: 4px 10px; border-radius: 999px; font-size: 11px; font-weight: 700; letter-spacing: 0.06em; }
    h1 { margin: 12px 0 4px; font-size: 22px; }
    .sub { color: #94a3b8; font-size: 12px; }
    .body { padding: 28px 32px; }
    .amount-box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px 20px; display: flex; justify-content: space-between; align-items: center; margin-bottom: 22px; }
    .amount { font-size: 28px; font-weight: 800; color: #0f172a; }
    .row { display: flex; justify-content: space-between; padding: 10px 0; border-bottom: 1px dashed #e2e8f0; font-size: 13px; }
    .label { color: #64748b; }
    .val { font-weight: 600; color: #0f172a; font-family: ui-monospace, SFMono-Regular, monospace; }
    .footer { background: #f1f5f9; padding: 16px 32px; font-size: 11px; color: #64748b; text-align: center; }
  </style>
</head>
<body>
  <div class="card">
    <div class="header">
      <span class="badge">RAZORPAY PAYMENT CONFIRMED</span>
      <h1>SkyGuard AI — Official Receipt</h1>
      <div class="sub">SIH26073 · Automatic Weather Station Intelligence Platform</div>
    </div>
    <div class="body">
      <div class="amount-box">
        <div>
          <div style="font-size:11px;color:#64748b;text-transform:uppercase;font-weight:700;">Plan Activated</div>
          <div style="font-size:16px;font-weight:700;margin-top:2px;">${String(receipt.plan || 'pro').toUpperCase()} TIER</div>
        </div>
        <div class="amount">₹${Number(receipt.amount_inr || 0).toFixed(2)}</div>
      </div>
      <div class="row"><span class="label">Receipt Number</span><span class="val">${receipt.receipt_no || 'RCPT-SKYGUARD'}</span></div>
      <div class="row"><span class="label">Razorpay Payment ID</span><span class="val">${receipt.razorpay_ref}</span></div>
      <div class="row"><span class="label">Razorpay Order ID</span><span class="val">${receipt.razorpay_order_id}</span></div>
      <div class="row"><span class="label">Payment Method</span><span class="val">${receipt.payment_method || 'Razorpay'}</span></div>
      <div class="row"><span class="label">Signature Check</span><span class="val">${receipt.verified_signature ? 'HMAC-SHA256 VERIFIED' : 'CAPTURED'}</span></div>
      <div class="row"><span class="label">Operator</span><span class="val">${receipt.payer_name || profile?.name || 'Operator'}</span></div>
      <div class="row"><span class="label">Email</span><span class="val">${receipt.payer_email || profile?.email || '-'}</span></div>
      <div class="row"><span class="label">Paid On</span><span class="val">${paidDate}</span></div>
      <div class="row" style="border-bottom:none;"><span class="label">Valid Until</span><span class="val">${validUntil}</span></div>
    </div>
    <div class="footer">
      Processed securely via Razorpay Gateway · SkyGuard AI Mission Control
    </div>
  </div>
</body>
</html>`;
}

export function downloadReceiptFile(receipt, profile) {
  const html = buildReceiptHtml(receipt, profile);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `SkyGuard-Receipt-${receipt.receipt_no || receipt.razorpay_ref || 'payment'}.html`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function printReceiptWindow(receipt, profile) {
  const html = buildReceiptHtml(receipt, profile);
  const win = window.open('', '_blank', 'width=640,height=820');
  if (!win) return;
  win.document.open();
  win.document.write(html);
  win.document.close();
  setTimeout(() => {
    win.focus();
    win.print();
  }, 300);
}
