import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Shell } from '../components/Shell';
import { PageHead } from '../components/ui';

// Checked with the EIP-55 checksum on 2026-12-03. Change only by copying from the wallet app.
export const DONATION = {
  address: '0x3D788Dbbcd10102E69290d12328DfA97706C4AdF',
  network: 'BNB Smart Chain (BEP20)',
  asset: 'USDT',
};

export function Support() {
  const [qr, setQr] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let live = true;
    QRCode.toDataURL(DONATION.address, { margin: 1, width: 440, color: { dark: '#121212', light: '#ffffff' } })
      .then((url) => live && setQr(url))
      .catch(() => live && setQr(null));
    return () => {
      live = false;
    };
  }, []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(DONATION.address);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  }

  return (
    <Shell narrow>
      <PageHead
        kicker="Optional"
        title="Keep Samewave playing"
        lede="Samewave is free and stays free. If you want to chip in, it goes to the domain name and the database, nothing else."
      />
      <div className="support">
        {qr ? <img className="support__qr" src={qr} width={220} height={220} alt="QR code of the donation address" /> : null}
        <div className="support__body">
          <p className="support__label">
            {DONATION.asset} on {DONATION.network}
          </p>
          <code className="support__address">{DONATION.address}</code>
          <button type="button" className="btn btn--primary" onClick={copy}>
            {copied ? 'Copied' : 'Copy address'}
          </button>
          <p className="support__warn" role="note">
            Send only {DONATION.asset} on {DONATION.network}. Anything sent on another network is lost and cannot be
            returned.
          </p>
        </div>
      </div>
      <p className="support__fine">
        Donations are voluntary, unlock nothing in the app and cannot be refunded. Thank you either way.
      </p>
    </Shell>
  );
}
