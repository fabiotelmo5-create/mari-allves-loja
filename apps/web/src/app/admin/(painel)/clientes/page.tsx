import Link from 'next/link';
import { Search, Users } from 'lucide-react';
import { prisma } from '@mari-allves/db';
import { requireAdmin } from '@/lib/auth';
import { formatPrice } from '@/lib/utils';

export const metadata = { title: 'Clientes — Painel Mari Allves' };
export const dynamic = 'force-dynamic';

const PAID_STATUSES = ['PAGAMENTO_CONFIRMADO', 'EM_PREPARACAO', 'ENVIADO', 'ENTREGUE'];

type ClientRow = {
  key: string;
  name: string;
  email: string;
  phone: string;
  origin: 'Conta' | 'Visitante';
  orders: number;
  totalCents: number;
  lastOrderAt: Date | null;
};

function formatDate(date: Date | null) {
  if (!date) return '—';
  return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short' }).format(date);
}

export default async function AdminCustomersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  await requireAdmin();

  const { q } = await searchParams;
  const query = (q ?? '').trim().slice(0, 100);

  const [profiles, guestOrders] = await Promise.all([
    prisma.profile.findMany({
      include: {
        orders: {
          select: { id: true, status: true, totalCents: true, createdAt: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.order.findMany({
      where: { profileId: null, guestEmail: { not: null } },
      select: {
        guestEmail: true,
        guestName: true,
        guestPhone: true,
        status: true,
        totalCents: true,
        createdAt: true,
      },
    }),
  ]);

  const rows: ClientRow[] = profiles.map((profile) => ({
    key: profile.id,
    name: profile.fullName || 'Cliente sem nome',
    email: profile.email || '—',
    phone: profile.phone || '—',
    origin: 'Conta',
    orders: profile.orders.length,
    totalCents: profile.orders
      .filter((order) => PAID_STATUSES.includes(order.status))
      .reduce((sum, order) => sum + order.totalCents, 0),
    lastOrderAt: profile.orders.reduce<Date | null>(
      (latest, order) => (!latest || order.createdAt > latest ? order.createdAt : latest),
      null
    ),
  }));

  const guests = new Map<string, ClientRow>();
  for (const order of guestOrders) {
    const email = order.guestEmail!.trim().toLowerCase();
    const existing = guests.get(email);
    if (existing) {
      existing.orders += 1;
      if (PAID_STATUSES.includes(order.status)) existing.totalCents += order.totalCents;
      if (!existing.lastOrderAt || order.createdAt > existing.lastOrderAt) {
        existing.lastOrderAt = order.createdAt;
      }
      continue;
    }
    guests.set(email, {
      key: `guest:${email}`,
      name: order.guestName || 'Visitante',
      email,
      phone: order.guestPhone || '—',
      origin: 'Visitante',
      orders: 1,
      totalCents: PAID_STATUSES.includes(order.status) ? order.totalCents : 0,
      lastOrderAt: order.createdAt,
    });
  }

  const allRows = [...rows, ...guests.values()].sort((a, b) => {
    const dateA = a.lastOrderAt?.getTime() ?? 0;
    const dateB = b.lastOrderAt?.getTime() ?? 0;
    return dateB - dateA;
  });

  const filtered = query
    ? allRows.filter((row) =>
        [row.name, row.email, row.phone].some((value) =>
          value.toLowerCase().includes(query.toLowerCase())
        )
      )
    : allRows;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-serif text-rosé-700">Clientes</h1>
        <p className="text-sm text-muted-foreground">
          {filtered.length} cliente(s) encontrado(s) entre contas e compras como visitante.
        </p>
      </div>

      <form method="get" className="flex flex-wrap items-center gap-2">
        <input
          name="q"
          defaultValue={query}
          placeholder="Buscar por nome, e-mail ou telefone..."
          className="input max-w-md flex-1"
          aria-label="Buscar clientes"
        />
        <button
          type="submit"
          className="rounded-lg bg-rosé-700 px-4 py-2 text-sm font-medium text-white hover:bg-rosé-600"
        >
          Buscar
        </button>
        {query && (
          <Link
            href="/admin/clientes"
            className="rounded-lg px-3 py-2 text-sm font-medium text-rosé-700 hover:bg-rosé-50"
          >
            Limpar
          </Link>
        )}
      </form>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-rosé-200 bg-white px-6 py-14 text-center">
          <Users className="mx-auto h-9 w-9 text-rosé-400" />
          <h2 className="mt-3 font-medium text-foreground">Nenhum cliente encontrado</h2>
          <p className="mt-1 text-sm text-muted-foreground">Tente outro nome, e-mail ou telefone.</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-white">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead className="border-b border-border bg-rosé-50/50 text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">Cliente</th>
                  <th className="px-4 py-3 font-medium">Contato</th>
                  <th className="px-4 py-3 font-medium">Origem</th>
                  <th className="px-4 py-3 font-medium">Pedidos</th>
                  <th className="px-4 py-3 font-medium">Total confirmado</th>
                  <th className="px-4 py-3 font-medium">Último pedido</th>
                  <th className="px-4 py-3 text-right font-medium">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((row) => (
                  <tr key={row.key} className="hover:bg-rosé-50/30">
                    <td className="px-4 py-3 font-medium">{row.name}</td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {row.email}
                      <br />
                      {row.phone}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{row.origin}</td>
                    <td className="px-4 py-3">{row.orders}</td>
                    <td className="px-4 py-3 font-medium">{formatPrice(row.totalCents)}</td>
                    <td className="px-4 py-3 text-muted-foreground">{formatDate(row.lastOrderAt)}</td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/admin/pedidos?q=${encodeURIComponent(row.email === '—' ? row.name : row.email)}`}
                        className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium text-rosé-700 hover:bg-rosé-50"
                      >
                        <Search className="h-3.5 w-3.5" /> Ver pedidos
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
