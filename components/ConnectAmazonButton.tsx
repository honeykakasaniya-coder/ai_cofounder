'use client';

import { useState } from 'react';
import { createClient } from '@supabase/supabase-js';

export default function ConnectAmazonButton({ storeId }: { storeId?: string }) {
  const [region, setRegion] = useState('IN');

  const handleConnect = async () => {
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    );
    const { data: { user } } = await supabase.auth.getUser();
    const userId = user?.id || '';

    const connectUrl = new URL(
      `/api/integrations/amazon/connect?region=${region}&storeId=${storeId || ''}&userId=${userId}`,
      window.location.origin
    );
    window.location.href = connectUrl.toString();
  };

   
  return (
    <div className="flex flex-wrap items-center gap-3">
      <select
        value={region}
        onChange={(e) => setRegion(e.target.value)}
        className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-white"
      >
        <option value="IN">Amazon India (.in)</option>
        <option value="NA">Amazon North America (.com / .ca)</option>
        <option value="EU">Amazon Europe / UK (.eu / .co.uk)</option>
        <option value="FE">Amazon Far East (.jp / .au)</option>
      </select>

      <button
        onClick={handleConnect}
        className="rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-black hover:bg-amber-400"
      >
        Connect Amazon Seller Account
      </button>
    </div>
  );
}