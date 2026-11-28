import Link from 'next/link';
import { ChevronRight, ShoppingCart } from 'lucide-react';
import { Prisma, prisma } from '@mari-allves/db';
import { requireAdmin } from '@/lib/auth';
import { formatPrice } from '@/lib/utils';
import {
  ALL_ORDER_STATUSES,
  isOrderStatus,
  ORDER_STATUS_BADGE_CLASSES,
  ORDER_STATUS_LABELS,
  type OrderStatusValue,
} from '@/lib/order-status';

export const metadata = { title: 'Pedidos — Painel Mari Allves' };
export const dynamic = 'force-dynamic';

function formatDate(date: Date) {
  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'America/Bahia',
  }).format(date);
}

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string }>;
}) {
  await requireAdmin();

  const { status, q } = await searchParams;
  const filter = status && isOrderStatus(status) ? status : undefined;
  const query = (q ?? '').trim().slice(0, 100);

  const where: Prisma.OrderWhereInput = {};
  if (filter) where.status = filter;
  if (query) {
    where.OR = [
      { code: { contains: query, mode: 'insensitive' } },
      { guestName: { contains: query, mode: 'insensitive' } },
      { guestEmail: { contains: query, mode: 'insensitive' } },
      { profile: { fullName: { contains: query, mode: 'insensitive' } } },
      { profile: { email: { contains: query, mode: 'insensitive' } } },
    ];
  }

  const orders = await prisma.order.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    take: 100,
    include: {
      items: { select: { quantity: true } },
      profile: { select: { fullName: true, email: true } },
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-serif text-rosé-700">Pedidos</h1>
        <p className="text-sm text-muted-foreground">
          {orders.length} pedido(s){filter ? ` com status "${ORDER_STATUS_LABELS[filter]}"` : ''}
          {query ? ` para "${query}"` : ''}.
        </p>
      </div>

      <form method="get" className="flex flex-wrap items-center gap-2">
        <input
          name="q"
          defaultValue={query}
          placeholder="Buscar por pedido, cliente ou e-mail..."
          className="input max-w-md flex-1"
          aria-label="Buscar pedidos"
        />
        {filter && <input type="hidden" name="status" value={filter} />}
        <button
          type="submit"
          className="rounded-lg bg-rosé-700 px-4 py-2 text-sm font-medium text-white hover:bg-rosé-600"
        >
          Buscar
        </button>
        {(query || filter) && (
          <Link
            href="/admin/pedidos"
            className="rounded-lg px-3 py-2 text-sm font-medium text-rosé-700 hover:bg-rosé-50"
          >
            Limpar
          </Link>
        )}
      </form>

      <div className="flex flex-wrap gap-2">
        <Link
          href={query ? `/admin/pedidos?q=${encodeURIComponent(query)}` : '/admin/pedidos'}
          className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
            !filter
              ? 'bg-rosé-700 text-white'
              : 'bg-white text-muted-foreground hover:bg-rosé-50'
          }`}
        >
          Todos
        </Link>
        {ALL_ORDER_STATUSES.map((value) => (
          <Link
            key={value}
            href={`/admin/pedidos?status=${value}${query ? `&q=${encodeURIComponent(query)}` : ''}`}
            className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
              filter === value
                ? 'bg-rosé-700 text-white'
                : 'bg-white text-muted-foreground hover:bg-rosé-50'
            }`}
          >
            {ORDER_STATUS_LABELS[value]}
          </Link>
        ))}
      </div>

      {orders.length === 0 ? (
        <div className="rounded-xl border border-border bg-white py-16 text-center">
          <ShoppingCart className="mx-auto mb-4 h-10 w-10 text-muted-foreground" />
          <p className="text-muted-foreground">Nenhum pedido encontrado.</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-white">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="border-b border-border bg-rosé-50/60 text-left text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">Pedido</th>
                <th className="px-4 py-3 font-medium">Cliente</th>
                <th className="px-4 py-3 font-medium">Itens</th>
                <th className="px-4 py-3 font-medium">Total</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {orders.map((order) => {
                const statusValue = order.status as OrderStatusValue;
                const itemCount = order.items.reduce((total, item) => total + item.quantity, 0);
                const customerName =
                  order.guestName ?? order.profile?.fullName ?? 'Cliente';
                const customerEmail =
                  order.guestEmail ?? order.profile?.email ?? '—';

                return (
                  <tr key={order.id} className="hover:bg-rosé-50/30">
                    <td className="px-4 py-3">
                      <p className="font-medium">{order.code}</p>
                      <p className="text-xs text-muted-foreground">{formatDate(order.createdAt)}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p>{customerName}</p>
                      <p className="text-xs text-muted-foreground">{customerEmail}</p>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{itemCount}</td>
                    <td className="px-4 py-3 font-medium">{formatPrice(order.totalCents)}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-block rounded-full px-2.5 py-1 text-xs font-medium ${
                          ORDER_STATUS_BADGE_CLASSES[statusValue] ?? 'bg-rosé-100 text-rosé-700'
                        }`}
                      >
                        {ORDER_STATUS_LABELS[statusValue] ?? order.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/admin/pedidos/${order.id}`}
                        className="inline-flex items-center gap-1 text-xs font-medium text-rosé-700 hover:underline"
                      >
                        Ver <ChevronRight className="h-3 w-3" />
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
