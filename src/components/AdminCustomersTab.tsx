import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { formatINR } from '../lib/catalog';
import { DataTable, type ColumnDef } from './ui/DataTable';

interface CustomerRow {
  email: string;
  ordersCount: number;
  totalSpentPaise: number;
  lastOrderAt: string;
}

export default function AdminCustomersTab() {
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  async function load(q = search) {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/customers?q=${encodeURIComponent(q.trim())}`);
      if (!res.ok) return;
      const json = await res.json();
      if (Array.isArray(json.items)) setCustomers(json.items);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load('');
  }, []);

  function exportCsv() {
    const rows = [
      ['Email', 'Orders', 'Lifetime Spend (INR)', 'Last Order'].join(','),
      ...customers.map((c) =>
        [
          c.email,
          c.ordersCount,
          Math.round(c.totalSpentPaise / 100),
          new Date(c.lastOrderAt).toISOString(),
        ].join(','),
      ),
    ];
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `vectr-customers-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  }

  const columns: ColumnDef<CustomerRow>[] = [
    { id: 'email', header: 'Customer Email', accessorKey: 'email' },
    { id: 'orders', header: 'Orders', accessorKey: 'ordersCount' },
    {
      id: 'ltv',
      header: 'Lifetime Spend',
      render: (c) => <span className="font-bold">{formatINR(c.totalSpentPaise)}</span>,
    },
    {
      id: 'last',
      header: 'Last Order',
      render: (c) => new Date(c.lastOrderAt).toLocaleDateString('en-IN'),
    },
  ];

  return (
    <DataTable
      columns={columns}
      data={customers}
      keyExtractor={(c) => c.email}
      isLoading={loading}
      emptyMessage="No customer records found."
      searchQuery={search}
      placeholderText="Search customer email..."
      onSearchChange={(val) => {
        setSearch(val);
        void load(val);
      }}
      headerActions={
        <button type="button" onClick={exportCsv} className="btn-outline px-4 py-2 text-xs">
          <Download className="h-3.5 w-3.5" />
          Export CSV
        </button>
      }
    />
  );
}
