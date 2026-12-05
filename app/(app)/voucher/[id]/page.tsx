import { VoucherDetail } from "@/components/trip/voucher-views";
import { allVoucherIds } from "@/lib/mock/tripData";

export function generateStaticParams() {
  return allVoucherIds().map((id) => ({ id }));
}

export default function VoucherPage({ params }: { params: { id: string } }) {
  return <VoucherDetail id={params.id} />;
}
