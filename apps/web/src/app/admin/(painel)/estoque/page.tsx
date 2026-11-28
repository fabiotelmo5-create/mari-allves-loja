import Link from 'next/link';
import { Boxes, Pencil } from 'lucide-react';
import { prisma } from '@mari-allves/db';
import { requireAdmin } from '@/lib/auth';

export const metadata = { title: 'Estoque — Painel Mari Allves' };
export const dynamic = 'force-dynamic';

const statusLabel = {
  RASCUNHO: 'Rascunho',
  PUBLICADO: 'Publicado',
  INATIVO: 'Inativo',
  ARQUIVADO: 'Arquivado',
} as const;

export default async function AdminStockPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; baixo?: string }>;
}) {
  await requireAdmin();

  const params = await searchParams;
  const query = (params.q ?? '').trim().slice(0, 100);
  const onlyLow = params.baixo === '1';

  const variants = await prisma.productVariant.findMany({
    where: query
      ? {
          active: true,
          OR: [
            { product: { name: { contains: query, mode: 'insensitive' } } },
            { sku: { contains: query, mode: 'insensitive' } },
            { product: { sku: { contains: query, mode: 'insensitive' } } },
          ],
        }
      : { active: true },
    include: {
      product: { select: { id: true, name: true, slug: true, sku: true, status: true } },
      stock: true,
    },
    orderBy: [{ product: { name: 'asc' } }, { size: 'asc' }, { color: 'asc' }],
  });

  const rows = variants
    .map((variant) => {
      const quantity = variant.stock?.quantity ?? 0;
      const threshold = variant.stock?.lowStockThreshold ?? 5;
      return {
        id: variant.id,
        productId: variant.product.id,
        productName: variant.product.name,
        productSku: variant.product.sku,
        productStatus: variant.product.status,
        size: variant.size,
        color: variant.color,
        sku: variant.sku,
        quantity,
        threshold,
        situation: quantity <= 0 ? 'ESGOTADO' : quantity <= threshold ? 'BAIXO' : 'OK',
      };
    })
    .filter((row) => !onlyLow || row.situation !== 'OK');

  const lowCount = variants.filter((variant) => {
    const quantity = variant.stock?.quantity ?? 0;
    return quantity <= (variant.stock?.lowStockThreshold ?? 5);
  }).length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-serif text-rosé-700">Estoque</h1>
        <p className="text-sm text-muted-foreground">
          Acompanhe o saldo de cada tamanho/cor. {lowCount} variação(ões) no limite ou esgotada(s).
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <form method="get" className="flex flex-1 flex-wrap items-center gap-2">
          <input
            name="q"
            defaultValue={query}
            placeholder="Buscar por produto ou SKU..."
            className="input max-w-md flex-1"
            aria-label="Buscar estoque"
          />
          {onlyLow && <input type="hidden" name="baixo" value="1" />}
          <button
            type="submit"
            className="rounded-lg bg-rosé-700 px-4 py-2 text-sm font-medium text-white hover:bg-rosé-600"
          >
            Buscar
          </button>
          {(query || onlyLow) && (
            <Link
              href="/admin/estoque"
              className="rounded-lg px-3 py-2 text-sm font-medium text-rosé-700 hover:bg-rosé-50"
            >
              Limpar
            </Link>
          )}
        </form>
        <Link
          href={onlyLow ? '/admin/estoque' : '/admin/estoque?baixo=1'}
          className={`rounded-full px-3 py-2 text-xs font-medium transition-colors ${
            onlyLow
              ? 'bg-amber-100 text-amber-800'
              : 'bg-white text-muted-foreground hover:bg-rosé-50'
          }`}
        >
          {onlyLow ? 'Ver todos' : 'Só estoque baixo'}
        </Link>
      </div>

      {rows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-rosé-200 bg-white px-6 py-14 text-center">
          <Boxes className="mx-auto h-9 w-9 text-rosé-400" />
          <h2 className="mt-3 font-medium text-foreground">Nenhuma variação encontrada</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Ajuste a busca ou o filtro de estoque baixo.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-white">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b border-border bg-rosé-50/50 text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">Produto</th>
                  <th className="px-4 py-3 font-medium">Tamanho / Cor</th>
                  <th className="px-4 py-3 font-medium">SKU</th>
                  <th className="w-20 px-3 py-3 font-medium">QTD</th>
                  <th className="min-w-[170px] px-4 py-3 font-medium">Situação</th>
                  <th className="px-4 py-3 text-right font-medium">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((row) => (
                  <tr key={row.id} className="hover:bg-rosé-50/30">
                    <td className="px-4 py-3">
                      <Link
                        href={`/admin/produtos/${row.productId}`}
                        className="font-medium text-foreground hover:text-rosé-700"
                      >
                        {row.productName}
                      </Link>
                      <p className="text-xs text-muted-foreground">
                        {statusLabel[row.productStatus]} · {row.productSku}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {[row.size, row.color].filter(Boolean).join(' / ') || '—'}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{row.sku}</td>
                    <td className="w-20 px-3 py-3 font-medium">{row.quantity}</td>
                    <td className="min-w-[170px] px-4 py-3">
                      <span
                        className={`inline-block whitespace-nowrap rounded-full px-2 py-1 text-[10px] font-medium uppercase tracking-wide ${
                          row.situation === 'OK'
                            ? 'bg-emerald-50 text-emerald-700'
                            : row.situation === 'BAIXO'
                              ? 'bg-amber-50 text-amber-700'
                              : 'bg-red-50 text-red-700'
                        }`}
                      >
                        {row.situation === 'OK'
                          ? 'Normal'
                          : row.situation === 'BAIXO'
                            ? `Baixo (≤ ${row.threshold})`
                            : 'Esgotado'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/admin/produtos/${row.productId}`}
                        className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium text-rosé-700 hover:bg-rosé-50"
                      >
                        <Pencil className="h-3.5 w-3.5" /> Editar saldo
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
