import { LinkButton } from "@/components/ui/LinkButton";

export interface RepHeroProps {
  repName: string;
}

export function RepHero({ repName }: RepHeroProps) {
  return <section className="overview flex flex-wrap items-center justify-between gap-5 rounded-3xl p-5 text-white sm:p-7">
    <div>
      <p className="text-sm font-bold text-cyan-200">لوحة المندوب</p>
      <h1 className="mt-1 text-2xl font-extrabold"><bdi>{repName}</bdi></h1>
    </div>
    <div className="grid w-full grid-cols-2 gap-2 sm:w-auto sm:grid-cols-4">
      <LinkButton href="/rep/sales/new" className="bg-cyan-300 px-2 text-chrome hover:bg-cyan-200">+ بيع جديد</LinkButton>
      <LinkButton href="/rep/merchants" variant="secondary" className="px-2">التجار والدفعات</LinkButton>
      <LinkButton href="/rep/requests/new" className="border-white/40 px-2 text-white" variant="outline">طلب تزويد</LinkButton>
      <LinkButton href="/rep/stock" className="border-white/40 px-2 text-white" variant="outline">مخزون السيارة</LinkButton>
    </div>
  </section>;
}
